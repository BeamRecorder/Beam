#include "source.h"
#include <xcb/xcb.h>
#include <xcb/composite.h>
#include <xcb/xfixes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    Region area;
    uint32_t sequence;
    xcb_connection_t *conn;
    xcb_window_t root, window;
    Portal *portal;
    Video *stream;
} Screen;

static int checked(xcb_connection_t *c, xcb_void_cookie_t cookie) {
    xcb_generic_error_t *error = xcb_request_check(c, cookie);
    if (!error) return 1;
    free(error);
    return 0;
}

static int xopen(Screen *s, const char *id) {
    unsigned display = 0, window = 0;
    int end = 0;
    if (s->area.window) {
        if (sscanf(id, "%5u:%10u%n", &display, &window, &end) != 2 || !window) return 4;
    } else if (sscanf(id, "%5u%n", &display, &end) != 1) return 4;
    if (id[end] || display > 65535) return 4;
    char name[24];
    snprintf(name, sizeof name, ":%u.0", display);
    xcb_connection_t *c = s->conn = xcb_connect(name, NULL);
    if (!c || xcb_connection_has_error(c)) return 1;
    const xcb_setup_t *setup = xcb_get_setup(c);
    xcb_screen_iterator_t screens = xcb_setup_roots_iterator(setup);
    if (!screens.rem || setup->image_byte_order != XCB_IMAGE_ORDER_LSB_FIRST) return 4;
    xcb_screen_t *root = screens.data;
    s->root = root->root;
    s->window = window ? window : s->root;
    if (root->root_depth != 24 && root->root_depth != 32) return 4;
    int supported = 0;
    for (xcb_format_iterator_t i = xcb_setup_pixmap_formats_iterator(setup); i.rem; xcb_format_next(&i))
        if (i.data->depth == root->root_depth && i.data->bits_per_pixel == 32) supported = 1;
    if (!supported) return 4;
    if (window) {
        if (window == s->root) return 4;
        xcb_composite_query_version_reply_t *v = xcb_composite_query_version_reply(c,
            xcb_composite_query_version(c, 0, 4), NULL);
        if (!v) return 4;
        free(v);
        if (!checked(c, xcb_composite_redirect_window_checked(c, window, XCB_COMPOSITE_REDIRECT_AUTOMATIC))) return 1;
    }
    if (s->area.cursor) {
        xcb_xfixes_query_version_reply_t *v = xcb_xfixes_query_version_reply(c,
            xcb_xfixes_query_version(c, 4, 0), NULL);
        if (!v) return 4;
        free(v);
    }
    return 0;
}

static int cursor(Screen *s, uint8_t *dst) {
    xcb_connection_t *c = s->conn;
    Region a = s->area;
    xcb_translate_coordinates_reply_t *origin = xcb_translate_coordinates_reply(c,
        xcb_translate_coordinates(c, s->window, s->root, a.x, a.y), NULL);
    if (!origin) return 6;
    int ox = origin->dst_x, oy = origin->dst_y;
    free(origin);
    xcb_xfixes_get_cursor_image_reply_t *r = xcb_xfixes_get_cursor_image_reply(c,
        xcb_xfixes_get_cursor_image(c), NULL);
    if (!r) return 6;
    const uint32_t *image = xcb_xfixes_get_cursor_image_cursor_image(r);
    if ((uint64_t)r->width * r->height > r->length) { free(r); return 7; }
    for (int y = 0; y < r->height; y++) {
        int dy = r->y - r->yhot - oy + y;
        if ((unsigned)dy >= a.height) continue;
        for (int x = 0; x < r->width; x++) {
            int dx = r->x - r->xhot - ox + x;
            if ((unsigned)dx >= a.width) continue;
            uint32_t pixel = image[y*r->width+x];
            uint8_t *p = dst + (dy*a.width+dx)*4;
            for (int i = 0; i < 3; i++)
                p[i] = ((pixel >> (i*8)) & 255) + p[i]*(255-(pixel >> 24))/255;
        }
    }
    free(r);
    return 0;
}

static int xread(Screen *s, uint8_t *dst) {
    xcb_connection_t *c = s->conn;
    Region a = s->area;
    xcb_drawable_t target = s->window;
    if (a.window) {
        target = xcb_generate_id(c);
        if (!checked(c, xcb_composite_name_window_pixmap_checked(c, s->window, target))) return 6;
    }
    xcb_get_geometry_reply_t *g = xcb_get_geometry_reply(c, xcb_get_geometry(c, target), NULL);
    int valid = g && (g->depth == 24 || g->depth == 32) &&
        a.x + a.width <= g->width && a.y + a.height <= g->height;
    free(g);
    xcb_get_image_reply_t *reply = valid ? xcb_get_image_reply(c,
        xcb_get_image(c, XCB_IMAGE_FORMAT_Z_PIXMAP, target, a.x, a.y, a.width, a.height, UINT32_MAX), NULL) : NULL;
    if (a.window) xcb_free_pixmap(c, target);
    if (!reply) return valid ? 6 : 4;
    size_t bytes = a.width * a.height * 4;
    if (xcb_get_image_data_length(reply) != (int)bytes) { free(reply); return 7; }
    memcpy(dst, xcb_get_image_data(reply), bytes);
    free(reply);
    for (size_t i = 3; i < bytes; i += 4) dst[i] = 255;
    return a.cursor ? cursor(s, dst) : 0;
}

void blood_screen_close(uint64_t handle) {
    Screen *s = (Screen *)(uintptr_t)handle;
    if (s->conn) xcb_disconnect(s->conn);
    if (s->stream) video_close(s->stream);
    if (s->portal) portal_stop(s->portal);
    free(s);
}

int32_t blood_screen_open(const char *id, const Region *area, uint64_t *out) {
    Screen *s = calloc(1, sizeof *s);
    if (!s) return 1;
    s->area = *area;
    int status = 1;
    if (!strcmp(id, "portal")) {
        int fd = -1;
        uint32_t node = 0;
        s->portal = portal_start(area, &fd, &node, &status);
        if (s->portal) {
            s->stream = video_open(fd, node, area);
            status = s->stream ? 0 : 1;
        }
    } else {
        const char *wayland = getenv("WAYLAND_DISPLAY"), *session = getenv("XDG_SESSION_TYPE");
        status = (wayland && *wayland) || (session && !strcmp(session, "wayland")) ? 4 : xopen(s, id);
    }
    if (status) { blood_screen_close((uintptr_t)s); return status; }
    *out = (uintptr_t)s;
    return 0;
}

int32_t blood_screen_read(uint64_t handle, uint8_t *dst, size_t capacity, uint32_t *sequence) {
    Screen *s = (Screen *)(uintptr_t)handle;
    if (capacity < (size_t)s->area.width * s->area.height * 4) return 7;
    if (!s->portal) {
        int status = xread(s, dst);
        if (!status) *sequence = ++s->sequence;
        return status;
    }
    if (!portal_live(s->portal)) return 6;
    return video_read(s->stream, dst, sequence);
}

typedef struct { uint64_t handle; uint32_t width,height; } Selection;
int32_t blood_screen_select(uint32_t window,uint32_t cursor,Selection *result) {
    Region area={.window=window,.cursor=cursor};
    int status=blood_screen_open("portal",&area,&result->handle);
    if (status) return status;
    Screen *s=(Screen *)(uintptr_t)result->handle;
    status=video_size(s->stream,&result->width,&result->height);
    if (status) { blood_screen_close(result->handle); result->handle=0; }
    return status;
}
int32_t blood_screen_crop(uint64_t handle,const Region *area,uint8_t *out,size_t cap,uint32_t *sequence) {
    Screen *s=(Screen *)(uintptr_t)handle;
    if (!s || !s->portal || !portal_live(s->portal)) return 6;
    return video_crop(s->stream,area,out,cap,sequence);
}

// Query relative to the captured drawable, including when a window moves.
int32_t blood_screen_pointer(uint64_t handle, int32_t *position) {
    Screen *s = (Screen *)(uintptr_t)handle;
    if (!s || !s->conn || !position) return 4;
    xcb_query_pointer_reply_t *r = xcb_query_pointer_reply(s->conn,
        xcb_query_pointer(s->conn, s->window), NULL);
    if (!r) return 6;
    int x = r->win_x - (int)s->area.x;
    int y = r->win_y - (int)s->area.y;
    int inside = r->same_screen && (unsigned)x < s->area.width && (unsigned)y < s->area.height;
    position[0] = inside ? x : -1;
    position[1] = inside ? y : -1;
    free(r);
    return 0;
}
