#include "source.h"
#include <gio/gio.h>
#include <unistd.h>

#define DEST "org.freedesktop.portal.Desktop"
#define PATH "/org/freedesktop/portal/desktop"
#define CAST "org.freedesktop.portal.ScreenCast"
#define REQUEST "org.freedesktop.portal.Request"
#define SESSION "org.freedesktop.portal.Session"

struct Portal {
    GMainContext *context;
    GDBusConnection *bus;
    char *session;
    guint closed_id;
    gboolean closed;
};

typedef struct {
    const char *path;
    GVariant *result;
    guint status;
} Reply;

static void receive(GDBusConnection *bus, const char *sender, const char *path, const char *iface,
                    const char *name, GVariant *params, gpointer data) {
    Reply *r = data;
    if (r->result || g_strcmp0(r->path, path) || !g_variant_is_of_type(params, G_VARIANT_TYPE("(ua{sv})"))) return;
    g_variant_get(params, "(u@a{sv})", &r->status, &r->result);
}

static void closed(GDBusConnection *bus, const char *sender, const char *path, const char *iface,
                   const char *name, GVariant *params, gpointer data) {
    ((Portal *)data)->closed = TRUE;
}

int portal_live(Portal *p) {
    while (g_main_context_iteration(p->context, FALSE)) {}
    return !p->closed && !g_dbus_connection_is_closed(p->bus);
}

static void end_request(Portal *p, const char *path, const char *iface) {
    GVariant *reply = g_dbus_connection_call_sync(p->bus, DEST, path, iface, "Close",
        NULL, NULL, G_DBUS_CALL_FLAGS_NONE, 2000, NULL, NULL);
    if (reply) g_variant_unref(reply);
}

static GVariant *request(Portal *p, const char *method, GVariant *options, int *status) {
    Reply r = {0};
    guint sub = g_dbus_connection_signal_subscribe(p->bus, DEST, REQUEST, "Response", NULL,
        NULL, G_DBUS_SIGNAL_FLAGS_NONE, receive, &r, NULL);
    GVariant *reply = g_dbus_connection_call_sync(p->bus, DEST, PATH, CAST, method,
        options, G_VARIANT_TYPE("(o)"), G_DBUS_CALL_FLAGS_NONE, 10000, NULL, NULL);
    if (reply) {
        g_variant_get(reply, "(&o)", &r.path);
        gint64 until = g_get_monotonic_time() + 120 * G_TIME_SPAN_SECOND;
        while (portal_live(p) && !r.result && g_get_monotonic_time() < until) g_usleep(10000);
        if (!r.result) {
            end_request(p, r.path, REQUEST);
            *status = p->closed ? 6 : 5;
        } else if (r.status) {
            *status = r.status == 1 ? 8 : 2;
            g_clear_pointer(&r.result, g_variant_unref);
        }
        g_variant_unref(reply);
    }
    g_dbus_connection_signal_unsubscribe(p->bus, sub);
    return r.result;
}

void portal_stop(Portal *p) {
    if (p->bus) {
        if (p->closed_id) g_dbus_connection_signal_unsubscribe(p->bus, p->closed_id);
        if (p->session && !p->closed) end_request(p, p->session, SESSION);
        g_dbus_connection_close_sync(p->bus, NULL, NULL);
        g_object_unref(p->bus);
    }
    g_free(p->session);
    g_main_context_unref(p->context);
    g_free(p);
}

static int choose(Portal *p, const Region *a, uint32_t *node, int *status) {
    GVariant *all = g_dbus_connection_call_sync(p->bus, DEST, PATH, "org.freedesktop.DBus.Properties",
        "GetAll", g_variant_new("(s)", CAST), G_VARIANT_TYPE("(a{sv})"), G_DBUS_CALL_FLAGS_NONE, 10000, NULL, NULL);
    if (!all) return 0;
    GVariant *props = g_variant_get_child_value(all, 0);
    guint version = 0, sources = 0, modes = 0;
    g_variant_lookup(props, "version", "u", &version);
    g_variant_lookup(props, "AvailableSourceTypes", "u", &sources);
    g_variant_lookup(props, "AvailableCursorModes", "u", &modes);
    g_variant_unref(props);
    g_variant_unref(all);
    if (version < 2 || !(sources & (a->window ? 2 : 1)) || !(modes & (a->cursor ? 2 : 1))) {
        *status = 4;
        return 0;
    }
    GVariantBuilder opts;
    g_variant_builder_init(&opts, G_VARIANT_TYPE_VARDICT);
    char token[64];
    g_snprintf(token, sizeof token, "blood_%u_%u", g_random_int(), g_random_int());
    g_variant_builder_add(&opts, "{sv}", "session_handle_token", g_variant_new_string(token));
    GVariant *r = request(p, "CreateSession", g_variant_new("(a{sv})", &opts), status);
    if (!r) return 0;
    g_variant_lookup(r, "session_handle", "s", &p->session);
    g_variant_unref(r);
    if (!p->session || !g_variant_is_object_path(p->session)) { g_clear_pointer(&p->session, g_free); return 0; }
    p->closed_id = g_dbus_connection_signal_subscribe(p->bus, DEST, SESSION, "Closed",
        p->session, NULL, G_DBUS_SIGNAL_FLAGS_NONE, closed, p, NULL);
    guint type = a->window ? 2 : 1;
    g_variant_builder_init(&opts, G_VARIANT_TYPE_VARDICT);
    g_variant_builder_add(&opts, "{sv}", "types", g_variant_new_uint32(type));
    g_variant_builder_add(&opts, "{sv}", "multiple", g_variant_new_boolean(FALSE));
    g_variant_builder_add(&opts, "{sv}", "cursor_mode", g_variant_new_uint32(a->cursor ? 2 : 1));
    r = request(p, "SelectSources", g_variant_new("(oa{sv})", p->session, &opts), status);
    if (!r) return 0;
    g_variant_unref(r);
    r = request(p, "Start", g_variant_new("(osa{sv})", p->session, "", NULL), status);
    if (!r) return 0;
    GVariant *streams = g_variant_lookup_value(r, "streams", G_VARIANT_TYPE("a(ua{sv})"));
    g_variant_unref(r);
    if (!streams) return 0;
    int valid = g_variant_n_children(streams) == 1;
    if (valid) {
        GVariant *props;
        g_variant_get_child(streams, 0, "(u@a{sv})", node, &props);
        guint actual;
        if (g_variant_lookup(props, "source_type", "u", &actual) && actual != type) valid = 0;
        if (!*node || *node == UINT32_MAX) valid = 0;
        g_variant_unref(props);
    }
    g_variant_unref(streams);
    return valid;
}

Portal *portal_start(const Region *region, int *fd, uint32_t *node, int *status) {
    Portal *p = g_new0(Portal, 1);
    p->context = g_main_context_new();
    g_main_context_push_thread_default(p->context);
    char *address = g_dbus_address_get_for_bus_sync(G_BUS_TYPE_SESSION, NULL, NULL);
    if (address) p->bus = g_dbus_connection_new_for_address_sync(address,
        G_DBUS_CONNECTION_FLAGS_AUTHENTICATION_CLIENT | G_DBUS_CONNECTION_FLAGS_MESSAGE_BUS_CONNECTION,
        NULL, NULL, NULL);
    g_free(address);
    if (p->bus && choose(p, region, node, status)) {
        GUnixFDList *fds = NULL;
        GVariant *r = g_dbus_connection_call_with_unix_fd_list_sync(p->bus, DEST, PATH, CAST,
            "OpenPipeWireRemote", g_variant_new("(oa{sv})", p->session, NULL), G_VARIANT_TYPE("(h)"),
            G_DBUS_CALL_FLAGS_NONE, 10000, NULL, &fds, NULL, NULL);
        if (r) {
            gint index;
            g_variant_get(r, "(h)", &index);
            if (fds && index >= 0 && index < g_unix_fd_list_get_length(fds))
                *fd = g_unix_fd_list_get(fds, index, NULL);
            g_variant_unref(r);
        }
        g_clear_object(&fds);
    }
    g_main_context_pop_thread_default(p->context);
    if (*fd < 0) { portal_stop(p); return NULL; }
    return p;
}
