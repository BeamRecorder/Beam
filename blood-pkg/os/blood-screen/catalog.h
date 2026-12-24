#pragma once
#include <stdint.h>
#include <stdio.h>
#include <string.h>

typedef struct {
    uint8_t *dst;
    size_t capacity, used;
} Catalog;

// Six little-endian 32-bit words followed by the UTF-8 identifier and label.
static void add_source(Catalog *c, const char *id, const char *label, int32_t x, int32_t y,
                       uint32_t w, uint32_t h) {
    if (!w || !h || !id || !*id) return;
    if (!label || !*label) label=id;
    size_t a=strlen(id), b=strlen(label);
    if (a>1024 || b>16384 || 24+a+b>c->capacity-c->used) return;
    uint32_t fields[]={(uint32_t)x,(uint32_t)y,w,h,(uint32_t)a,(uint32_t)b};
    memcpy(c->dst+c->used,fields,sizeof fields);
    memcpy(c->dst+c->used+24,id,a);
    memcpy(c->dst+c->used+24+a,label,b);
    c->used+=24+a+b;
}
