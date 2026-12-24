#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <xcb/xcb.h>

static xcb_atom_t atom(xcb_connection_t *c, const char *name) {
    xcb_intern_atom_reply_t *r = xcb_intern_atom_reply(c, xcb_intern_atom(c, 0, strlen(name), name), NULL);
    xcb_atom_t value = r ? r->atom : XCB_NONE;
    free(r);
    return value;
}

static int matches(xcb_connection_t *c, xcb_window_t w, xcb_atom_t key, xcb_atom_t type,
                   const void *value, size_t size) {
    xcb_get_property_reply_t *p = xcb_get_property_reply(c,
        xcb_get_property(c, 0, w, key, type, 0, (size + 3) / 4), NULL);
    int ok = p && p->type == type && !p->bytes_after &&
             (size_t)xcb_get_property_value_length(p) == size &&
             !memcmp(xcb_get_property_value(p), value, size);
    free(p);
    return ok;
}

// Blood UI exposes an opaque host handle rather than the XID. Match only a
// unique, not-yet-mapped panel of this process. Never use the active window.
static xcb_window_t hidden_panel(const char *title, xcb_connection_t **connection) {
    if (!title || !*title || strlen(title) > 256 || !getenv("DISPLAY")) return 0;
    int screen = 0;
    xcb_connection_t *c = xcb_connect(NULL, &screen);
    if (!c || xcb_connection_has_error(c)) {
        if (c) xcb_disconnect(c);
        return 0;
    }
    xcb_screen_iterator_t it = xcb_setup_roots_iterator(xcb_get_setup(c));
    while (it.rem && screen-- > 0) xcb_screen_next(&it);
    xcb_query_tree_reply_t *tree = it.rem ? xcb_query_tree_reply(c, xcb_query_tree(c, it.data->root), NULL) : NULL;
    xcb_atom_t owner = atom(c, "_NET_WM_PID");
    uint32_t pid = (uint32_t)getpid();
    xcb_window_t found = XCB_NONE;
    if (tree && owner) {
        xcb_window_t *windows = xcb_query_tree_children(tree);
        for (int i = tree->children_len - 1; i >= 0; --i) {
            xcb_window_t w = windows[i];
            if (!matches(c, w, owner, XCB_ATOM_CARDINAL, &pid, sizeof(pid)) ||
                !matches(c, w, XCB_ATOM_WM_NAME, XCB_ATOM_STRING, title, strlen(title))) continue;
            xcb_get_window_attributes_reply_t *a = xcb_get_window_attributes_reply(c, xcb_get_window_attributes(c, w), NULL);
            int hidden = a && a->map_state == XCB_MAP_STATE_UNMAPPED;
            free(a);
            if (!hidden) continue;
            if (found) { found = XCB_NONE; break; }
            found = w;
        }
    }
    free(tree);
    if (!found) { xcb_disconnect(c); return XCB_NONE; }
    *connection = c;
    return found;
}

int32_t blood_x11_panel_undecorate(const char *title) {
    xcb_connection_t *c = NULL;
    xcb_window_t found = hidden_panel(title, &c);
    if (!found) return 0;
    xcb_atom_t motif = atom(c, "_MOTIF_WM_HINTS");
    int ok = 0;
    if (motif) {
        const uint32_t hints[5] = { 1u << 1, 0, 0, 0, 0 };
        xcb_generic_error_t *error = xcb_request_check(c, xcb_change_property_checked(
            c, XCB_PROP_MODE_REPLACE, found, motif, motif, 32, 5, hints));
        ok = !error && !xcb_connection_has_error(c);
        free(error);
    }
    xcb_disconnect(c);
    return ok;
}

// Observe only crossings of this process's own panel. A dedicated connection
// leaves the UI toolkit's event mask and event queue untouched.
typedef struct {
    xcb_connection_t *connection;
    int inside;
} PanelWatch;

uint64_t blood_x11_panel_watch(const char *title) {
    xcb_connection_t *c = NULL;
    xcb_window_t window = hidden_panel(title, &c);
    if (!window) return 0;
    uint32_t mask = XCB_EVENT_MASK_ENTER_WINDOW | XCB_EVENT_MASK_LEAVE_WINDOW;
    xcb_generic_error_t *error = xcb_request_check(c,
        xcb_change_window_attributes_checked(c, window, XCB_CW_EVENT_MASK, &mask));
    if (error || xcb_connection_has_error(c)) {
        free(error);
        xcb_disconnect(c);
        return 0;
    }
    PanelWatch *watch = calloc(1, sizeof(*watch));
    if (!watch) { xcb_disconnect(c); return 0; }
    watch->connection = c;
    return (uintptr_t)watch;
}

int32_t blood_x11_panel_hover(uint64_t handle) {
    PanelWatch *watch = (PanelWatch *)(uintptr_t)handle;
    if (!watch) return -1;
    xcb_generic_event_t *event;
    while ((event = xcb_poll_for_event(watch->connection))) {
        if (event->response_type == XCB_ENTER_NOTIFY) watch->inside = 1;
        if (event->response_type == XCB_LEAVE_NOTIFY) watch->inside = 0;
        free(event);
    }
    return xcb_connection_has_error(watch->connection) ? -1 : watch->inside;
}

void blood_x11_panel_unwatch(uint64_t handle) {
    PanelWatch *watch = (PanelWatch *)(uintptr_t)handle;
    if (!watch) return;
    xcb_disconnect(watch->connection);
    free(watch);
}
