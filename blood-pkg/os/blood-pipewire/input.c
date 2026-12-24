#include <pipewire/pipewire.h>
#include <spa/param/audio/format-utils.h>
#include <pthread.h>
#include <math.h>
#include <string.h>
#include <stdlib.h>

// 2 seconds of interleaved stereo. Callbacks run on the thread loop, never on a disk writer.
#define CAP 768000
typedef struct {
    struct pw_thread_loop *loop;
    struct pw_stream *stream;
    unsigned char fifo[CAP];
    size_t pos, used;
    int running, error, monitor;
    float peak;
} Input;

static void state(void *ctx, enum pw_stream_state old, enum pw_stream_state next, const char *why) {
    Input *s = ctx;

    if (next != PW_STREAM_STATE_STREAMING) {
        s->peak = 0;
        if (s->monitor == 3) memset(s->fifo,0,1024);
    }
    if (next == PW_STREAM_STATE_STREAMING) pw_thread_loop_signal(s->loop,false);
    if (next == PW_STREAM_STATE_ERROR || (next == PW_STREAM_STATE_UNCONNECTED && old >= PW_STREAM_STATE_PAUSED)) {
        s->error = 1;
        pw_thread_loop_signal(s->loop, false);
    }
}

static void process(void *ctx) {
    Input *s = ctx;

    struct pw_buffer *buf = pw_stream_dequeue_buffer(s->stream);
    if (!buf) return;
    if (buf->buffer->n_datas != 1) { s->error = 1; goto done; }
    struct spa_data *d = buf->buffer->datas;
    struct spa_chunk *c = d->chunk;
    if (!c || !c->size) goto done;
    size_t n = c->size;
    if (c->offset > d->maxsize || n > d->maxsize-c->offset || n%8 ||
        (!s->monitor && n > CAP-s->used) || !d->data || (c->flags & SPA_CHUNK_FLAG_CORRUPTED)) {
        s->error = 1;
        goto done;
    }
    const unsigned char *p = (const unsigned char *)d->data+c->offset;
    bool empty = c->flags & SPA_CHUNK_FLAG_EMPTY;
    if (s->monitor) {
        if (s->monitor == 3) {
            // Keep just the newest 128 stereo frames for a nonblocking meter read.
            size_t take = n < 1024 ? n : 1024;
            memmove(s->fifo,s->fifo+take,1024-take);
            if (empty) memset(s->fifo+1024-take,0,take);
            else memcpy(s->fifo+1024-take,p+n-take,take);
        }
        float peak = 0;
        for (size_t i=0; !empty && i<n; i+=4) {
            float sample;
            memcpy(&sample, p+i, 4);
            if (isfinite(sample) && fabsf(sample)>peak) peak = fabsf(sample);
        }
        s->peak = peak > 1 ? 1 : peak;
    } else {
        size_t tail = (s->pos+s->used)%CAP;
        size_t a = n < CAP-tail ? n : CAP-tail;
        if (empty) {
            memset(s->fifo+tail,0,a);
            memset(s->fifo,0,n-a);
        } else {
            memcpy(s->fifo+tail,p,a);
            memcpy(s->fifo,p+a,n-a);
        }
        s->used += n;
    }
done:
    pw_stream_queue_buffer(s->stream,buf);
    pw_thread_loop_signal(s->loop,false);
}

static const struct pw_stream_events events = {
    PW_VERSION_STREAM_EVENTS, .state_changed = state, .process = process
};
static pthread_once_t once = PTHREAD_ONCE_INIT;
static void init(void) { pw_init(NULL,NULL); }

void blood_pw_close(uint64_t handle) {
    Input *s = (Input *)(uintptr_t)handle;
    if (!s) return;
    if (s->running) pw_thread_loop_stop(s->loop);
    if (s->stream) pw_stream_destroy(s->stream);
    if (s->loop) pw_thread_loop_destroy(s->loop);
    free(s);
}

uint64_t blood_pw_open(uint32_t source,const char *device) {
    pthread_once(&once,init);
    Input *s = calloc(1,sizeof *s);
    if (!s) return 0;
    s->monitor = source >= 2 ? source : 0;
    s->loop = pw_thread_loop_new("blood-audio",NULL);
    if (!s->loop) goto fail;
    struct pw_properties *props = pw_properties_new(PW_KEY_MEDIA_TYPE,"Audio",
        PW_KEY_MEDIA_CATEGORY,"Capture",PW_KEY_MEDIA_ROLE,"Music",NULL);
    if (!props) goto fail;
    if (source == 1 || source == 2) pw_properties_set(props,PW_KEY_STREAM_CAPTURE_SINK,"true");
    if (device && *device) {
        pw_properties_set(props,PW_KEY_TARGET_OBJECT,device);
        pw_properties_set(props,PW_KEY_NODE_DONT_RECONNECT,"true");
        pw_properties_set(props,"node.dont-fallback","true");
    }
    s->stream = pw_stream_new_simple(pw_thread_loop_get_loop(s->loop),
        (source == 1 || source == 2) ? "Blood system audio" : "Blood microphone", props, &events,s);
    if (!s->stream) goto fail;
    uint8_t bytes[1024];
    struct spa_pod_builder b = SPA_POD_BUILDER_INIT(bytes,sizeof bytes);
    struct spa_audio_info_raw raw = {.format=SPA_AUDIO_FORMAT_F32_LE, .rate=48000, .channels=2,
        .position={SPA_AUDIO_CHANNEL_FL,SPA_AUDIO_CHANNEL_FR}};
    const struct spa_pod *param = spa_format_audio_raw_build(&b,SPA_PARAM_EnumFormat,&raw);
    if (!param || pw_stream_connect(s->stream,PW_DIRECTION_INPUT,PW_ID_ANY,
        PW_STREAM_FLAG_AUTOCONNECT|PW_STREAM_FLAG_MAP_BUFFERS,&param,1)<0) goto fail;
    if (pw_thread_loop_start(s->loop)<0) goto fail;
    s->running=1;
    pw_thread_loop_lock(s->loop);
    struct timespec deadline;
    pw_thread_loop_get_time(s->loop,&deadline,10000000000LL);
    while (!s->error && pw_stream_get_state(s->stream,NULL) != PW_STREAM_STATE_STREAMING)
        if (pw_thread_loop_timed_wait_full(s->loop,&deadline)<0) { s->error=1; break; }
    int failed = s->error;
    pw_thread_loop_unlock(s->loop);
    if (!failed) return (uintptr_t)s;
fail:
    blood_pw_close((uintptr_t)s);
    return 0;
}

int32_t blood_pw_read(uint64_t handle,uint8_t *dst,size_t len) {
    Input *s=(Input *)(uintptr_t)handle;
    if (!s || !dst || !len || len%8 || len>CAP) return -1;
    if (s->monitor) {
        if (s->monitor!=3 || len!=1024) return -1;
        pw_thread_loop_lock(s->loop);
        int error=s->error;
        if (!error) memcpy(dst,s->fifo,len);
        pw_thread_loop_unlock(s->loop);
        return error ? -1 : 0;
    }
    pw_thread_loop_lock(s->loop);
    struct timespec deadline;
    pw_thread_loop_get_time(s->loop,&deadline,2000000000LL);
    while (s->used<len && !s->error)
        if (pw_thread_loop_timed_wait_full(s->loop,&deadline)<0) break;
    int ok=s->used>=len && !s->error;
    if (ok) {
        size_t a=len<CAP-s->pos?len:CAP-s->pos;
        memcpy(dst,s->fifo+s->pos,a);
        memcpy(dst+a,s->fifo,len-a);
        s->pos=(s->pos+len)%CAP;
        s->used-=len;
    }
    pw_thread_loop_unlock(s->loop);
    return ok ? 0 : -1;
}

double blood_pw_level(uint64_t handle) {
    Input *s=(Input *)(uintptr_t)handle;
    if (!s) return 0;
    pw_thread_loop_lock(s->loop);
    double peak=s->error ? -1 : s->peak;
    pw_thread_loop_unlock(s->loop);
    return peak;
}

typedef struct {
    uint8_t *out;
    size_t capacity, used;
    int barrier, done;
} Devices;

static void found(void *ctx,uint32_t id,uint32_t mask,const char *type,uint32_t version,const struct spa_dict *props) {
    Devices *d = ctx;
    if (!props || strcmp(type,PW_TYPE_INTERFACE_Node)) return;
    const char *role=spa_dict_lookup(props,PW_KEY_MEDIA_CLASS);
    if (!role || (strcmp(role,"Audio/Source") && strcmp(role,"Audio/Source/Virtual"))) return;
    const char *uid=spa_dict_lookup(props,PW_KEY_NODE_NAME);
    const char *label=spa_dict_lookup(props,PW_KEY_NODE_DESCRIPTION);
    if (!uid || !*uid) return;
    if (!label || !*label) label=uid;
    size_t a=strlen(uid)+1,b=strlen(label)+1;
    if (a+b>d->capacity-d->used) { d->done=-1; return; }
    memcpy(d->out+d->used,uid,a);
    memcpy(d->out+d->used+a,label,b);
    d->used+=a+b;
}

static void barrier(void *ctx,uint32_t id,int seq) {
    Devices *d=ctx;
    if (!d->done && id==PW_ID_CORE && seq==d->barrier) d->done=1;
}

int32_t blood_pw_list(uint8_t *out,size_t cap) {
    pthread_once(&once,init);
    Devices d={.out=out,.capacity=cap};
    struct pw_main_loop *loop=pw_main_loop_new(NULL);
    if (!loop) return -1;
    struct pw_loop *base=pw_main_loop_get_loop(loop);
    struct pw_context *context=pw_context_new(base,NULL,0);
    struct pw_core *core=context?pw_context_connect(context,NULL,0):NULL;
    struct pw_registry *registry=core?pw_core_get_registry(core,PW_VERSION_REGISTRY,0):NULL;
    if (registry) {
        struct spa_hook nodes={0},events_hook={0};
        static const struct pw_registry_events registry_events={PW_VERSION_REGISTRY_EVENTS,.global=found};
        static const struct pw_core_events core_events={PW_VERSION_CORE_EVENTS,.done=barrier};
        pw_core_add_listener(core,&events_hook,&core_events,&d);
        pw_registry_add_listener(registry,&nodes,&registry_events,&d);
        d.barrier=pw_core_sync(core,PW_ID_CORE,0);
        pw_loop_enter(base);
        for (int i=0;i<64 && !d.done;i++) if (pw_loop_iterate(base,50)<0) break;
        pw_loop_leave(base);
        spa_hook_remove(&nodes);
        spa_hook_remove(&events_hook);
        pw_proxy_destroy((struct pw_proxy *)registry);
    }
    if (core) pw_core_disconnect(core);
    if (context) pw_context_destroy(context);
    pw_main_loop_destroy(loop);
    return d.done==1?(int32_t)d.used:-1;
}
