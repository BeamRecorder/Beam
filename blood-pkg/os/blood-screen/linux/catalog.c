#include "../catalog.h"
#include <stdlib.h>
#include <xcb/xcb.h>
#include <xcb/randr.h>
#include <xcb/composite.h>

static xcb_get_property_reply_t *property(xcb_connection_t *c,xcb_window_t w,const char *name) {
    xcb_intern_atom_reply_t *r=xcb_intern_atom_reply(c,xcb_intern_atom(c,1,strlen(name),name),NULL);
    if (!r) return NULL;
    xcb_atom_t atom=r->atom;
    free(r);
    return atom ? xcb_get_property_reply(c,xcb_get_property(c,0,w,atom,XCB_GET_PROPERTY_TYPE_ANY,0,4096),NULL) : NULL;
}

static void window(Catalog *list,xcb_connection_t *c,xcb_window_t root,xcb_window_t w) {
    xcb_get_window_attributes_reply_t *a=xcb_get_window_attributes_reply(c,xcb_get_window_attributes(c,w),NULL);
    int visible=a && a->map_state==XCB_MAP_STATE_VIEWABLE && !a->override_redirect;
    free(a);
    if (!visible) return;
    xcb_get_geometry_reply_t *g=xcb_get_geometry_reply(c,xcb_get_geometry(c,w),NULL);
    xcb_translate_coordinates_reply_t *xy=xcb_translate_coordinates_reply(c,xcb_translate_coordinates(c,w,root,0,0),NULL);
    xcb_get_property_reply_t *title=property(c,w,"_NET_WM_NAME");
    if (g && xy && title && title->format==8 && title->value_len>0) {
        char id[64];
        snprintf(id,sizeof id,"x11:window:%u",w);
        char *label=strndup(xcb_get_property_value(title),title->value_len);
        add_source(list,id,label,xy->dst_x,xy->dst_y,g->width,g->height);
        free(label);
    }
    free(title);
    free(g);
    free(xy);
}

int32_t blood_screen_list(const char *display,uint8_t *out,size_t cap) {
    const char *wayland=getenv("WAYLAND_DISPLAY"),*session=getenv("XDG_SESSION_TYPE");
    if ((wayland && *wayland) || (session && !strcmp(session,"wayland"))) return -1;
    unsigned number=0;
    int end=0;
    if (sscanf(display,"%5u%n",&number,&end)!=1 || display[end] || number>65535) return -1;
    char name[24];
    snprintf(name,sizeof name,":%u.0",number);
    xcb_connection_t *c=xcb_connect(name,NULL);
    if (!c || xcb_connection_has_error(c)) { if (c) xcb_disconnect(c); return -1; }
    xcb_screen_t *screen=xcb_setup_roots_iterator(xcb_get_setup(c)).data;
    xcb_window_t root=screen->root;
    Catalog list={out,cap,0};
    char id[80];
    xcb_randr_get_monitors_reply_t *mon=xcb_randr_get_monitors_reply(c,xcb_randr_get_monitors(c,root,1),NULL);
    if (mon) {
        xcb_randr_monitor_info_iterator_t it=xcb_randr_get_monitors_monitors_iterator(mon);
        for (;it.rem;xcb_randr_monitor_info_next(&it)) {
            xcb_randr_monitor_info_t *m=it.data;
            xcb_get_atom_name_reply_t *atom=xcb_get_atom_name_reply(c,xcb_get_atom_name(c,m->name),NULL);
            char *label=atom ? strndup(xcb_get_atom_name_name(atom),atom->name_len) : NULL;
            snprintf(id,sizeof id,"x11:monitor:%u:%u",root,m->name);
            add_source(&list,id,label,m->x,m->y,m->width,m->height);
            free(label);
            free(atom);
        }
        free(mon);
    }
    if (!list.used) {
        snprintf(id,sizeof id,"x11:monitor:%u:0",root);
        add_source(&list,id,"X11",0,0,screen->width_in_pixels,screen->height_in_pixels);
    }
    xcb_get_property_reply_t *clients=property(c,root,"_NET_CLIENT_LIST_STACKING");
    const xcb_query_extension_reply_t *ext=xcb_get_extension_data(c,&xcb_composite_id);
    if (clients && clients->format==32 && ext && ext->present) {
        xcb_window_t *ids=xcb_get_property_value(clients);
        for (size_t i=0;i<clients->value_len && i<512;i++) window(&list,c,root,ids[i]);
    }
    free(clients);
    xcb_disconnect(c);
    return (int32_t)list.used;
}
