#include <stdint.h>
#include <stdlib.h>
#include <xcb/xcb.h>
#include <xcb/xkb.h>

// Separate connection per registration. Disconnect also rolls back a partial
// set of passive grabs when a lock variant belongs to another application.
typedef struct {
    xcb_connection_t *c;
    xcb_window_t root;
    xcb_keycode_t code;
    int held;
} Registration;

void beam_xkeys_close(uint64_t handle) {
    Registration *r = (Registration *)(uintptr_t)handle;
    if (!r) return;
    if (r->c) xcb_disconnect(r->c);
    free(r);
}

uint64_t beam_xkeys_open(void) {
    if (!getenv("DISPLAY")) return 0;
    Registration *r = calloc(1,sizeof *r);
    if (!r) return 0;
    int screen = 0;
    r->c = xcb_connect(NULL,&screen);
    if (!r->c || xcb_connection_has_error(r->c)) goto failed;
    xcb_screen_iterator_t it = xcb_setup_roots_iterator(xcb_get_setup(r->c));
    while (it.rem && screen-- > 0) xcb_screen_next(&it);
    if (!it.rem) goto failed;
    r->root = it.data->root;
    xcb_xkb_use_extension_reply_t *ext = xcb_xkb_use_extension_reply(r->c,
        xcb_xkb_use_extension(r->c,1,0),NULL);
    int ok = ext && ext->supported;
    free(ext);
    if (!ok) goto failed;
    uint32_t bit = XCB_XKB_PER_CLIENT_FLAG_DETECTABLE_AUTO_REPEAT;
    xcb_xkb_per_client_flags_reply_t *flags = xcb_xkb_per_client_flags_reply(r->c,
        xcb_xkb_per_client_flags(r->c,XCB_XKB_ID_USE_CORE_KBD,bit,bit,0,0,0),NULL);
    ok = flags && (flags->value & bit);
    free(flags);
    if (ok) return (uintptr_t)r;
failed:
    beam_xkeys_close((uintptr_t)r);
    return 0;
}

static uint16_t modifier(xcb_get_modifier_mapping_reply_t *map, int code) {
    const xcb_keycode_t *keys = xcb_get_modifier_mapping_keycodes(map);
    int n = map->keycodes_per_modifier;
    for (int i=0;i<8*n;i++) if (keys[i]==code) return (uint16_t)(1u<<(i/n));
    return 0;
}

int32_t beam_xkeys_bind(uint64_t handle,uint32_t symbol,uint32_t mods) {
    Registration *r = (Registration *)(uintptr_t)handle;
    if (!r || r->code || !symbol || !mods || mods>15) return 0;
    const xcb_setup_t *setup = xcb_get_setup(r->c);
    int first = setup->min_keycode, last = setup->max_keycode;
    xcb_get_keyboard_mapping_reply_t *map = xcb_get_keyboard_mapping_reply(r->c,
        xcb_get_keyboard_mapping(r->c,first,last-first+1),NULL);
    xcb_get_modifier_mapping_reply_t *keys = xcb_get_modifier_mapping_reply(r->c,
        xcb_get_modifier_mapping(r->c),NULL);
    if (!map || !keys || !map->keysyms_per_keycode) { free(map); free(keys); return 0; }
    const xcb_keysym_t *syms = xcb_get_keyboard_mapping_keysyms(map);
    uint16_t locks = XCB_MOD_MASK_LOCK, alt = 0, super = 0;
    for (int code=first;code<=last;code++) {
        uint32_t s = syms[(code-first)*map->keysyms_per_keycode];
        if (!r->code && s==symbol) r->code=code;
        if (s==0xff7f || s==0xff14) locks |= modifier(keys,code);
        if (s==0xffe9 || s==0xffea) alt |= modifier(keys,code);
        if (s==0xffeb || s==0xffec) super |= modifier(keys,code);
    }
    free(map);
    free(keys);
    if (!r->code || ((mods&4) && !alt) || ((mods&8) && !super)) return 0;
    uint16_t mask = ((mods&1)?XCB_MOD_MASK_SHIFT:0) | ((mods&2)?XCB_MOD_MASK_CONTROL:0) |
                    ((mods&4)?alt:0) | ((mods&8)?super:0);
    if (!mask || (mask & locks)) return 0;
    for (unsigned variant=0;variant<256;variant++) {
        if (variant & ~locks) continue;
        xcb_generic_error_t *err = xcb_request_check(r->c,xcb_grab_key_checked(
            r->c,0,r->root,mask|variant,r->code,XCB_GRAB_MODE_ASYNC,XCB_GRAB_MODE_ASYNC));
        if (err) { free(err); return 0; }
    }
    return !xcb_connection_has_error(r->c);
}

int32_t beam_xkeys_poll(uint64_t handle) {
    Registration *r = (Registration *)(uintptr_t)handle;
    if (!r) return 0;
    xcb_generic_event_t *ev;
    while ((ev=xcb_poll_for_event(r->c))) {
        int pressed = 0;
        if (ev->response_type==XCB_KEY_PRESS || ev->response_type==XCB_KEY_RELEASE) {
            xcb_key_press_event_t *key=(xcb_key_press_event_t *)ev;
            if (key->detail==r->code) {
                pressed = !r->held && ev->response_type==XCB_KEY_PRESS;
                r->held = ev->response_type==XCB_KEY_PRESS;
            }
        }
        free(ev);
        if (pressed) return 1;
    }
    return xcb_connection_has_error(r->c) ? -1 : 0;
}

// Blood UI delivers the shifted character in Ctrl/Super chords. Keep a
// snapshot of printable level-2 symbols so e.g. Shift+2 also matches '@'
// on layouts where both are on the same key. No grabs or event selection.
int32_t beam_xkeys_shifted(uint8_t *out, size_t cap) {
    if (!out || cap < 128 || !getenv("DISPLAY")) return 0;
    xcb_connection_t *c = xcb_connect(NULL,NULL);
    if (!c) return 0;
    int32_t ok = 0;
    if (xcb_connection_has_error(c)) goto done;
    const xcb_setup_t *setup = xcb_get_setup(c);
    int first = setup->min_keycode, last = setup->max_keycode;
    xcb_get_keyboard_mapping_reply_t *map = xcb_get_keyboard_mapping_reply(
        c,xcb_get_keyboard_mapping(c,first,last-first+1),NULL);
    if (map && map->keysyms_per_keycode >= 2) {
        const xcb_keysym_t *syms = xcb_get_keyboard_mapping_keysyms(map);
        for (int code=first; code<=last; code++) {
            const xcb_keysym_t *row = syms+(code-first)*map->keysyms_per_keycode;
            uint32_t base = row[0], shifted = row[1];
            if ((base==',' || base=='.' || (base>='0' && base<='9')) &&
                shifted>=33 && shifted<=126 && shifted!=base) out[base]=(uint8_t)shifted;
        }
        ok = 1;
    }
    free(map);
done:
    xcb_disconnect(c);
    return ok;
}
