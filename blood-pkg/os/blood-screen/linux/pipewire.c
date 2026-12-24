#include "source.h"
#include <pipewire/pipewire.h>
#include <spa/param/video/format-utils.h>
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

struct Video {
    struct pw_thread_loop *loop;
    struct pw_context *context;
    struct pw_core *core;
    struct pw_stream *stream;
    struct spa_hook hook, core_hook;
    uint32_t sequence;
    Region area;
    struct spa_video_info_raw format;
    uint8_t *pixels;
    int running, ready, error;
};

static void state(void *data, enum pw_stream_state old, enum pw_stream_state next, const char *why) {
    Video *v = data;
    if (next == PW_STREAM_STATE_ERROR || (next == PW_STREAM_STATE_UNCONNECTED && old >= PW_STREAM_STATE_PAUSED)) {
        v->error = 6;
        pw_thread_loop_signal(v->loop, false);
    }
}

static void format(void *data, uint32_t id, const struct spa_pod *param) {
    Video *v = data;
    if (id != SPA_PARAM_Format || !param) return;
    struct spa_video_info_raw f = {0};
    Region a = v->area;
    if (spa_format_video_raw_parse(param, &f) < 0 ||
        f.size.width > 16384 || f.size.height > 16384 ||
        a.x + a.width > f.size.width || a.y + a.height > f.size.height ||
        (f.format != SPA_VIDEO_FORMAT_BGRA && f.format != SPA_VIDEO_FORMAT_BGRx &&
         f.format != SPA_VIDEO_FORMAT_RGBA && f.format != SPA_VIDEO_FORMAT_RGBx)) {
        v->error = 4;
        pw_thread_loop_signal(v->loop, false);
        return;
    }
    if (!v->area.width && !v->area.height) {
        uint64_t count=(uint64_t)f.size.width*f.size.height;
        if (!count || count>16777216 || !(v->pixels=malloc(count*4))) {
            v->error=4;
            pw_thread_loop_signal(v->loop,false);
            return;
        }
        v->area.width=f.size.width;
        v->area.height=f.size.height;
    }
    v->format = f;
    v->ready = 0;
    uint8_t buf[512];
    struct spa_pod_builder b = SPA_POD_BUILDER_INIT(buf, sizeof buf);
    const struct spa_pod *params[] = {
        spa_pod_builder_add_object(&b, SPA_TYPE_OBJECT_ParamBuffers, SPA_PARAM_Buffers,
            SPA_PARAM_BUFFERS_blocks, SPA_POD_Int(1),
            SPA_PARAM_BUFFERS_dataType, SPA_POD_CHOICE_FLAGS_Int((1 << SPA_DATA_MemFd) | (1 << SPA_DATA_MemPtr)))
    };
    if (pw_stream_update_params(v->stream, params, 1) < 0) v->error = 4;
}

static void copy_frame(Video *v, struct spa_buffer *buffer) {
    if (!v->format.size.width || buffer->n_datas != 1) return;
    struct spa_data *d = &buffer->datas[0];
    struct spa_chunk *c = d->chunk;
    if (!c || !c->size || (c->flags & (SPA_CHUNK_FLAG_CORRUPTED | SPA_CHUNK_FLAG_EMPTY))) return;
    uint64_t stride = llabs((int64_t)c->stride);
    uint64_t row = v->format.size.width * 4;
    uint32_t height = v->format.size.height;
    if (!d->data || (d->type != SPA_DATA_MemFd && d->type != SPA_DATA_MemPtr) ||
        c->offset > d->maxsize || c->size > d->maxsize - c->offset ||
        stride < row || (height - 1) * stride + row > c->size) {
        v->error = 7;
        return;
    }
    Region a = v->area;
    int swap = v->format.format == SPA_VIDEO_FORMAT_RGBA || v->format.format == SPA_VIDEO_FORMAT_RGBx;
    for (uint32_t y = 0; y < a.height; ++y) {
        uint32_t sy = c->stride < 0 ? height - 1 - (y+a.y) : y+a.y;
        const uint8_t *src = (uint8_t *)d->data + c->offset + stride*sy + 4*a.x;
        uint8_t *dst = v->pixels + y*a.width*4;
        memcpy(dst, src, a.width*4);
        for (uint32_t x = 0; x < a.width*4; x+=4) {
            if (swap) { dst[x] = src[x+2]; dst[x+2] = src[x]; }
            dst[x+3] = 255;
        }
    }
    v->sequence++;
    v->ready = 1;
}

static void process(void *data) {
    Video *v = data;
    struct pw_buffer *b = pw_stream_dequeue_buffer(v->stream);
    if (!b) return;
    copy_frame(v, b->buffer);
    pw_stream_queue_buffer(v->stream, b);
    pw_thread_loop_signal(v->loop, false);
}

static void failed(void *data, uint32_t id, int seq, int res, const char *why) {
    Video *v = data;
    if (id == PW_ID_CORE || res == -EPIPE) {
        v->error = 6;
        pw_thread_loop_signal(v->loop, false);
    }
}

static const struct pw_core_events core_events = {
    PW_VERSION_CORE_EVENTS, .error = failed
};

static const struct pw_stream_events events = {
    PW_VERSION_STREAM_EVENTS, .state_changed = state, .param_changed = format, .process = process
};

void video_close(Video *v) {
    if (v->running) pw_thread_loop_stop(v->loop);
    if (v->stream) { spa_hook_remove(&v->hook); pw_stream_destroy(v->stream); }
    if (v->core) { spa_hook_remove(&v->core_hook); pw_core_disconnect(v->core); }
    if (v->context) pw_context_destroy(v->context);
    if (v->loop) pw_thread_loop_destroy(v->loop);
    free(v->pixels);
    free(v);
}

static pthread_once_t once = PTHREAD_ONCE_INIT;
static void init(void) { pw_init(NULL, NULL); }

Video *video_open(int fd, uint32_t node, const Region *region) {
    pthread_once(&once, init);
    Video *v = calloc(1, sizeof *v);
    if (!v) { close(fd); return NULL; }
    v->area = *region;
    if (region->width) v->pixels = malloc((size_t)region->width * region->height * 4);
    v->loop = pw_thread_loop_new("blood-screen", NULL);
    if (v->loop) v->context = pw_context_new(pw_thread_loop_get_loop(v->loop), NULL, 0);
    if (!v->context || (region->width && !v->pixels)) { close(fd); goto fail; }
    v->core = pw_context_connect_fd(v->context, fd, NULL, 0);
    if (!v->core) goto fail;
    pw_core_add_listener(v->core, &v->core_hook, &core_events, v);
    v->stream = pw_stream_new(v->core, "Blood screen", pw_properties_new(
        PW_KEY_MEDIA_TYPE, "Video", PW_KEY_MEDIA_CATEGORY, "Capture", PW_KEY_MEDIA_ROLE, "Screen", NULL));
    if (!v->stream) goto fail;
    pw_stream_add_listener(v->stream, &v->hook, &events, v);
    uint8_t buf[1024];
    struct spa_pod_builder b = SPA_POD_BUILDER_INIT(buf, sizeof buf);
    const struct spa_pod *params[] = {
        spa_pod_builder_add_object(&b, SPA_TYPE_OBJECT_Format, SPA_PARAM_EnumFormat,
            SPA_FORMAT_mediaType, SPA_POD_Id(SPA_MEDIA_TYPE_video),
            SPA_FORMAT_mediaSubtype, SPA_POD_Id(SPA_MEDIA_SUBTYPE_raw),
            SPA_FORMAT_VIDEO_format, SPA_POD_CHOICE_ENUM_Id(5, SPA_VIDEO_FORMAT_BGRx,
                SPA_VIDEO_FORMAT_BGRx, SPA_VIDEO_FORMAT_BGRA, SPA_VIDEO_FORMAT_RGBA, SPA_VIDEO_FORMAT_RGBx))
    };
    if (pw_stream_connect(v->stream, PW_DIRECTION_INPUT, node,
            PW_STREAM_FLAG_AUTOCONNECT | PW_STREAM_FLAG_MAP_BUFFERS, params, 1) < 0) goto fail;
    if (pw_thread_loop_start(v->loop) < 0) goto fail;
    v->running = 1;
    return v;
fail:
    video_close(v);
    return NULL;
}

int video_read(Video *v, uint8_t *dst, uint32_t *sequence) {
    pw_thread_loop_lock(v->loop);
    struct timespec deadline;
    pw_thread_loop_get_time(v->loop, &deadline, 10000000000LL);
    while (!v->ready && !v->error)
        if (pw_thread_loop_timed_wait_full(v->loop, &deadline) < 0) { v->error = 5; break; }
    // A stationary desktop can send a single frame for the whole recording.
    if (!v->error && dst) memcpy(dst, v->pixels, v->area.width*v->area.height*4);
    *sequence = v->sequence;
    int status = v->error;
    pw_thread_loop_unlock(v->loop);
    return status;
}

int video_size(Video *v,uint32_t *width,uint32_t *height) {
    uint32_t sequence;
    int status=video_read(v,NULL,&sequence);
    if (!status) {
        *width=v->area.width;
        *height=v->area.height;
    }
    return status;
}

int video_crop(Video *v,const Region *a,uint8_t *dst,size_t cap,uint32_t *sequence) {
    if (!a->width || !a->height || (uint64_t)a->x+a->width>v->area.width ||
        (uint64_t)a->y+a->height>v->area.height || (uint64_t)a->width*a->height*4>cap) return 4;
    int status=video_read(v,NULL,sequence);
    if (status) return status;
    pw_thread_loop_lock(v->loop);
    if (!v->ready || v->error) status=6;
    else {
        for (size_t y=0;y<a->height;y++)
            memcpy(dst+y*a->width*4,v->pixels+((y+a->y)*v->area.width+a->x)*4,a->width*4);
        *sequence=v->sequence;
    }
    pw_thread_loop_unlock(v->loop);
    return status;
}
