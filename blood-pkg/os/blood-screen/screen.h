#pragma once
#include <stdint.h>
#include <stddef.h>

typedef struct {
    uint32_t x, y, width, height, cursor, window;
} Region;

// One owner calls open, read and close serially. A handle never leaves its Blood layer.
int32_t blood_screen_open(const char *id, const Region *area, uint64_t *out);
int32_t blood_screen_read(uint64_t handle, uint8_t *dst, size_t capacity, uint32_t *sequence);
void blood_screen_close(uint64_t handle);
