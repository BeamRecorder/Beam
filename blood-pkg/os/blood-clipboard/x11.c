#include <xcb/xcb.h>
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

// The selection must stay alive after copy_png returns. Each owner serves
// requests on its own connection until X11 hands ownership to another client.
typedef struct {
    xcb_window_t window;
    xcb_atom_t property;
    uint32_t offset;
    time_t expires;
} Transfer;

typedef struct {
    xcb_connection_t *c;
    xcb_window_t window;
    xcb_atom_t clipboard, targets, png, incr;
    uint32_t size, chunk;
    Transfer transfers[8];
    uint8_t bytes[];
} Owner;

static xcb_atom_t atom(xcb_connection_t *c, const char *name) {
    xcb_intern_atom_reply_t *r=xcb_intern_atom_reply(c,xcb_intern_atom(c,0,strlen(name),name),NULL);
    if (!r) return 0;
    xcb_atom_t a=r->atom;
    free(r);
    return a;
}

static int send_png(Owner *o, xcb_window_t window, xcb_atom_t property) {
    if (o->size <= o->chunk) {
        xcb_change_property(o->c,XCB_PROP_MODE_REPLACE,window,property,o->png,8,o->size,o->bytes);
        return 1;
    }
    time_t now=time(NULL);
    for (size_t i=0;i<8;i++) {
        Transfer *t=&o->transfers[i];
        if (t->window && t->expires > now) continue;
        *t=(Transfer){window,property,0,now+15};
        uint32_t mask=XCB_EVENT_MASK_PROPERTY_CHANGE;
        xcb_change_window_attributes(o->c,window,XCB_CW_EVENT_MASK,&mask);
        xcb_change_property(o->c,XCB_PROP_MODE_REPLACE,window,property,o->incr,32,1,&o->size);
        return 1;
    }
    return 0;
}

static void request(Owner *o, const xcb_selection_request_event_t *r) {
    if (r->selection!=o->clipboard || r->owner!=o->window) return;
    xcb_atom_t prop=r->property ? r->property : r->target;
    xcb_selection_notify_event_t reply={.response_type=XCB_SELECTION_NOTIFY,.time=r->time,
        .requestor=r->requestor,.selection=r->selection,.target=r->target,.property=XCB_NONE};
    if (r->target==o->targets) {
        xcb_atom_t types[]={o->targets,o->png};
        xcb_change_property(o->c,XCB_PROP_MODE_REPLACE,r->requestor,prop,XCB_ATOM_ATOM,32,2,types);
        reply.property=prop;
    } else if (r->target==o->png && send_png(o,r->requestor,prop)) reply.property=prop;
    // SendEvent reads a full 32-byte event, including unused trailing bytes.
    char wire[32]={0};
    memcpy(wire,&reply,sizeof reply);
    xcb_send_event(o->c,0,r->requestor,0,wire);
}

static void advance(Owner *o, const xcb_property_notify_event_t *event) {
    if (event->state!=XCB_PROPERTY_DELETE) return;
    for (size_t i=0;i<8;i++) {
        Transfer *t=&o->transfers[i];
        if (event->window!=t->window || event->atom!=t->property) continue;
        uint32_t n=o->size-t->offset;
        if (n>o->chunk) n=o->chunk;
        xcb_change_property(o->c,XCB_PROP_MODE_REPLACE,t->window,t->property,o->png,8,n,o->bytes+t->offset);
        t->offset+=n;
        t->expires=time(NULL)+15;
        if (!n) t->window=0;
        break;
    }
}

static void *serve(void *arg) {
    Owner *o=arg;
    for (;;) {
        xcb_generic_event_t *e=xcb_wait_for_event(o->c);
        if (!e) break;
        if (e->response_type==XCB_SELECTION_CLEAR) { free(e); break; }
        if (e->response_type==XCB_SELECTION_REQUEST) request(o,(const void *)e);
        if (e->response_type==XCB_PROPERTY_NOTIFY) advance(o,(const void *)e);
        free(e);
        xcb_flush(o->c);
    }
    xcb_disconnect(o->c);
    free(o);
    return NULL;
}

int32_t blood_clipboard_png(const uint8_t *bytes, size_t count) {
    if (!getenv("DISPLAY") || count>268435456) return 0;
    Owner *o=calloc(1,sizeof *o+count);
    if (!o) return 0;
    o->c=xcb_connect(NULL,NULL);
    if (!o->c || xcb_connection_has_error(o->c)) goto failed;
    o->targets=atom(o->c,"TARGETS");
    o->clipboard=atom(o->c,"CLIPBOARD");
    o->png=atom(o->c,"image/png");
    o->incr=atom(o->c,"INCR");
    if (!o->targets || !o->clipboard || !o->png || !o->incr) goto failed;
    o->size=(uint32_t)count;
    o->chunk=xcb_get_setup(o->c)->maximum_request_length*4u;
    if (o->chunk<1024) goto failed;
    o->chunk-=64;
    memcpy(o->bytes,bytes,count);
    o->window=xcb_generate_id(o->c);
    xcb_window_t root=xcb_setup_roots_iterator(xcb_get_setup(o->c)).data->root;
    xcb_create_window(o->c,XCB_COPY_FROM_PARENT,o->window,root,0,0,1,1,0,
                      XCB_WINDOW_CLASS_INPUT_OUTPUT,XCB_COPY_FROM_PARENT,0,NULL);
    xcb_set_selection_owner(o->c,o->window,o->clipboard,XCB_CURRENT_TIME);
    xcb_get_selection_owner_reply_t *r=xcb_get_selection_owner_reply(o->c,
        xcb_get_selection_owner(o->c,o->clipboard),NULL);
    int owned=r && r->owner==o->window;
    free(r);
    if (!owned) goto failed;
    pthread_t thread;
    if (pthread_create(&thread,NULL,serve,o)) goto failed;
    pthread_detach(thread);
    return 1;
failed:
    if (o->c) xcb_disconnect(o->c);
    free(o);
    return 0;
}
