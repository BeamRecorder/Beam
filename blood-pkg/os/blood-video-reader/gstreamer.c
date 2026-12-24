#include <gst/app/gstappsink.h>
#include <gst/video/video.h>
#include <stdint.h>
#include <string.h>

// Never interpolate a path into the pipeline, and never attach an audio or display sink.
static GstElement *pipeline(const char *path, uint32_t width, uint32_t height) {
    char spec[512];
    g_snprintf(spec, sizeof spec,
        "filesrc name=input ! decodebin caps=video/x-raw ! video/x-raw ! "
        "videoflip video-direction=auto ! videoconvert ! videoscale add-borders=true ! "
        "video/x-raw,format=RGBA,width=%u,height=%u,pixel-aspect-ratio=1/1 ! "
        "appsink name=output max-buffers=2 sync=false enable-last-sample=false", width, height);
    GError *error = NULL;
    GstElement *p = gst_parse_launch(spec, &error);
    if (error || !p) {
        g_clear_error(&error);
        if (p) gst_object_unref(p);
        return NULL;
    }
    GstElement *src = gst_bin_get_by_name(GST_BIN(p), "input");
    g_object_set(src, "location", path, NULL);
    gst_object_unref(src);
    return p;
}

static int copy_sample(GstSample *sample, uint8_t *dst, uint32_t w, uint32_t h) {
    GstVideoInfo info;
    GstVideoFrame frame;
    if (!gst_video_info_from_caps(&info, gst_sample_get_caps(sample)) ||
        GST_VIDEO_INFO_WIDTH(&info) != w || GST_VIDEO_INFO_HEIGHT(&info) != h ||
        GST_VIDEO_INFO_FORMAT(&info) != GST_VIDEO_FORMAT_RGBA ||
        !gst_video_frame_map(&frame, &info, gst_sample_get_buffer(sample), GST_MAP_READ)) return 0;
    int stride = GST_VIDEO_FRAME_PLANE_STRIDE(&frame, 0);
    uint8_t *src = GST_VIDEO_FRAME_PLANE_DATA(&frame, 0);
    if (stride >= (int)w*4) {
        for (uint32_t y=0; y<h; y++) memcpy(dst+y*w*4, src+(size_t)y*stride, w*4);
    }
    gst_video_frame_unmap(&frame);
    return stride >= (int)w*4;
}

int32_t blood_video_decode(const char *path, uint32_t w, uint32_t h, uint64_t start,
                           uint64_t step, uint8_t *out, size_t capacity) {
    if (!gst_init_check(NULL, NULL, NULL)) return 1;
    GstElement *p = pipeline(path, w, h);
    if (!p) return 1;
    GstAppSink *sink = GST_APP_SINK(gst_bin_get_by_name(GST_BIN(p), "output"));
    size_t bytes = (size_t)w*h*4, count = capacity/bytes, written = 0;
    gint64 deadline = g_get_monotonic_time() + 30*G_TIME_SPAN_SECOND;
    if (gst_element_set_state(p, GST_STATE_PAUSED) == GST_STATE_CHANGE_FAILURE ||
        gst_element_get_state(p, NULL, NULL, 10*GST_SECOND) != GST_STATE_CHANGE_SUCCESS) goto done;
    if (start && !gst_element_seek_simple(p, GST_FORMAT_TIME, GST_SEEK_FLAG_FLUSH | GST_SEEK_FLAG_ACCURATE,
                                          start*GST_USECOND)) goto done;
    if (gst_element_set_state(p, GST_STATE_PLAYING) == GST_STATE_CHANGE_FAILURE) goto done;
    GstSample *previous = NULL;
    while (written < count && g_get_monotonic_time() < deadline) {
        GstSample *sample = gst_app_sink_try_pull_sample(sink, 5*GST_SECOND);
        GstClockTime pts = GST_CLOCK_TIME_NONE;
        if (!sample) {
            GstBus *bus = gst_element_get_bus(p);
            GstMessage *err = gst_bus_pop_filtered(bus, GST_MESSAGE_ERROR);
            gst_object_unref(bus);
            if (err) { gst_message_unref(err); break; }
            if (!previous || !gst_app_sink_is_eos(sink)) break;
        } else {
            GstBuffer *buf = gst_sample_get_buffer(sample);
            pts = gst_segment_to_stream_time(gst_sample_get_segment(sample),
                GST_FORMAT_TIME, GST_BUFFER_PTS(buf));
            if (!GST_CLOCK_TIME_IS_VALID(pts)) { gst_sample_unref(sample); break; }
        }
        // Hold the most recent image across VFR gaps and after the final PTS.
        int ok = 1;
        while (written < count && (start + written*step)*GST_USECOND < pts) {
            ok = copy_sample(previous ? previous : sample, out+written*bytes, w, h);
            if (!ok) break;
            ++written;
        }
        if (previous) gst_sample_unref(previous);
        previous = sample;
        if (!ok || !sample) break;
    }
    if (previous) gst_sample_unref(previous);
done:
    gst_element_set_state(p, GST_STATE_NULL);
    gst_object_unref(sink);
    gst_object_unref(p);
    return written == count ? 0 : 1;
}
