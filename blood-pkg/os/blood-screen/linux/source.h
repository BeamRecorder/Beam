#pragma once
#include "../screen.h"
typedef struct Portal Portal;
typedef struct Video Video;
Portal *portal_start(const Region *region, int *fd, uint32_t *node, int *status);
int portal_live(Portal *portal);
void portal_stop(Portal *portal);
Video *video_open(int fd, uint32_t node, const Region *region);
int video_read(Video *stream, uint8_t *dst, uint32_t *sequence);
void video_close(Video *stream);
int video_size(Video *stream, uint32_t *width, uint32_t *height);
int video_crop(Video *stream, const Region *area, uint8_t *dst, size_t capacity, uint32_t *sequence);
