#import <ScreenCaptureKit/ScreenCaptureKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import "../screen.h"
#include <math.h>

// Stream callbacks own at most one frame. Static desktops may only update once.
API_AVAILABLE(macos(13.0))
@interface BloodScreen : NSObject <SCStreamOutput, SCStreamDelegate> {
@public
    NSCondition *ready;
    CVPixelBufferRef latest;
    BOOL lost;
    SCStream *stream;
    Region area;
    size_t width, height;
    uint32_t sequence;
}
@end

@implementation BloodScreen
- (void)stream:(SCStream *)sender didStopWithError:(NSError *)error {
    [ready lock];
    lost = YES;
    [ready broadcast];
    [ready unlock];
}
- (void)stream:(SCStream *)sender didOutputSampleBuffer:(CMSampleBufferRef)sample ofType:(SCStreamOutputType)type {
    if (type != SCStreamOutputTypeScreen || !CMSampleBufferDataIsReady(sample)) return;
    NSArray *attachments = (__bridge NSArray *)CMSampleBufferGetSampleAttachmentsArray(sample, false);
    NSNumber *status = [attachments.firstObject objectForKey:SCStreamFrameInfoStatus];
    if (!status || status.integerValue != SCFrameStatusComplete) return;
    CVPixelBufferRef image = CMSampleBufferGetImageBuffer(sample);
    if (!image) return;
    [ready lock];
    CVPixelBufferRelease(latest);
    latest = CVPixelBufferRetain(image);
    sequence++;
    [ready signal];
    [ready unlock];
}
- (void)dealloc { CVPixelBufferRelease(latest); }
@end

static BOOL waitFor(dispatch_semaphore_t signal) {
    return dispatch_semaphore_wait(signal, dispatch_time(DISPATCH_TIME_NOW, 10*NSEC_PER_SEC)) == 0;
}

static int start(uint32_t source, const Region *a, uint32_t fps, uint32_t flags,
                 NSSet<NSNumber *> *windows, uint64_t *out) API_AVAILABLE(macos(13.0)) {
    if (!CGPreflightScreenCaptureAccess()) return 2;
    dispatch_semaphore_t listed = dispatch_semaphore_create(0);
    __block SCShareableContent *content = nil;
    [SCShareableContent getShareableContentExcludingDesktopWindows:NO onScreenWindowsOnly:NO
        completionHandler:^(SCShareableContent *value, NSError *error) {
            content = value;
            dispatch_semaphore_signal(listed);
        }];
    if (!waitFor(listed)) return 5;
    SCContentFilter *filter = nil;
    CGRect crop = CGRectZero;
    size_t width = a->width, height = a->height;
    if (a->window) {
        for (SCWindow *w in content.windows) {
            if (w.windowID != source) continue;
            filter = [[SCContentFilter alloc] initWithDesktopIndependentWindow:w];
            if (@available(macOS 14.0, *)) {
                CGFloat scale = filter.pointPixelScale;
                // sourceRect is ignored for desktop-independent windows.
                // Request the whole window and crop its CPU rows after locking.
                CGFloat fw = ceil(filter.contentRect.size.width*scale);
                CGFloat fh = ceil(filter.contentRect.size.height*scale);
                if (!isfinite(fw) || !isfinite(fh) || fw < a->x + a->width || fh < a->y + a->height ||
                    fw > 16384 || fh > 16384 || fw*fh > 16777216) return 4;
                width = (size_t)fw;
                height = (size_t)fh;
            } else return 4;
            break;
        }
    } else {
        for (SCDisplay *d in content.displays) {
            if (d.displayID != source) continue;
            if (a->x+a->width > d.width || a->y+a->height > d.height) return 4;
            NSMutableArray<SCWindow *> *excluded = [NSMutableArray array];
            CGWindowLevel icons = CGWindowLevelForKey(kCGDesktopIconWindowLevelKey);
            for (SCWindow *w in content.windows) {
                NSString *owner = w.owningApplication.bundleIdentifier;
                if ([windows containsObject:@(w.windowID)] ||
                    ((flags & 1) && [owner isEqualToString:@"com.apple.dock"]) ||
                    ((flags & 2) && w.windowLayer == icons && [owner isEqualToString:@"com.apple.finder"])) {
                    [excluded addObject:w];
                }
            }
            filter = [[SCContentFilter alloc] initWithDisplay:d excludingWindows:excluded];
            CGFloat sx = d.frame.size.width/d.width, sy = d.frame.size.height/d.height;
            crop = CGRectMake(a->x*sx, a->y*sy, a->width*sx, a->height*sy);
            break;
        }
    }
    if (!filter) return 1;
    SCStreamConfiguration *cfg = [SCStreamConfiguration new];
    cfg.width = width;
    cfg.height = height;
    if (!a->window) cfg.sourceRect = crop;
    if (@available(macOS 14.0, *)) cfg.ignoreShadowsSingleWindow = YES;
    cfg.showsCursor = a->cursor;
    cfg.capturesAudio = NO;
    cfg.pixelFormat = kCVPixelFormatType_32BGRA;
    cfg.minimumFrameInterval = CMTimeMake(1, fps ? fps : 30);
    cfg.queueDepth = MIN(3, MAX(1, 67108864 / (4*width*height)));
    BloodScreen *s = [BloodScreen new];
    s->ready = [NSCondition new];
    s->area = *a;
    s->width = width;
    s->height = height;
    s->stream = [[SCStream alloc] initWithFilter:filter configuration:cfg delegate:s];
    dispatch_queue_t q = dispatch_queue_create("blood.screen", DISPATCH_QUEUE_SERIAL);
    if (![s->stream addStreamOutput:s type:SCStreamOutputTypeScreen sampleHandlerQueue:q error:NULL]) return 4;
    dispatch_semaphore_t started = dispatch_semaphore_create(0);
    __block BOOL ok = NO;
    [s->stream startCaptureWithCompletionHandler:^(NSError *error) {
        ok = error == nil;
        dispatch_semaphore_signal(started);
    }];
    BOOL done = waitFor(started);
    if (!done || !ok) {
        [s->stream removeStreamOutput:s type:SCStreamOutputTypeScreen error:NULL];
        [s->stream stopCaptureWithCompletionHandler:nil];
        return done ? 1 : 5;
    }
    *out = (uintptr_t)(__bridge_retained void *)s;
    return 0;
}

int32_t blood_screen_filtered(const char *uid, const Region *a, uint32_t fps, uint32_t flags,
                              const char *ids, uint64_t *out) {
    @autoreleasepool {
        char *end;
        if (a->window && !strncmp(uid,"sck:window:",11)) uid += 11;
        if (!a->window && !strncmp(uid,"sck:display:",12)) uid += 12;
        unsigned long value = strtoul(uid, &end, 10);
        if (!value || value > UINT32_MAX || *end) return 4;
        NSMutableSet<NSNumber *> *windows = [NSMutableSet set];
        while (*ids) {
            unsigned long window = strtoul(ids, &end, 10);
            if (!window || window > UINT32_MAX || *end != ',') return 4;
            [windows addObject:@((uint32_t)window)];
            ids = end + 1;
        }
        if (@available(macOS 13.0, *)) return start((uint32_t)value, a, fps, flags, windows, out);
        return 4;
    }
}

int32_t blood_screen_open(const char *uid, const Region *a, uint64_t *out) {
    return blood_screen_filtered(uid, a, 30, 0, "", out);
}

int32_t blood_screen_read(uint64_t handle, uint8_t *dst, size_t capacity, uint32_t *sequence) {
    @autoreleasepool {
        if (@available(macOS 13.0, *)) {
            BloodScreen *s = (__bridge BloodScreen *)(void *)(uintptr_t)handle;
            NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:10];
            [s->ready lock];
            while (!s->latest && !s->lost && [s->ready waitUntilDate:deadline]) {}
            BOOL lost = s->lost;
            *sequence = s->sequence;
            CVPixelBufferRef frame = lost ? NULL : CVPixelBufferRetain(s->latest);
            [s->ready unlock];
            if (!frame) return lost ? 6 : 5;
            size_t row = s->area.width * 4;
            int result = 7;
            if (CVPixelBufferGetPixelFormatType(frame) == kCVPixelFormatType_32BGRA &&
                CVPixelBufferGetWidth(frame) == s->width && CVPixelBufferGetHeight(frame) == s->height &&
                capacity >= row*s->area.height && !CVPixelBufferLockBaseAddress(frame, kCVPixelBufferLock_ReadOnly)) {
                size_t stride = CVPixelBufferGetBytesPerRow(frame);
                const uint8_t *src = CVPixelBufferGetBaseAddress(frame);
                if (src && stride >= s->width * 4) {
                    if (s->area.window) src += s->area.y*stride + s->area.x*4;
                    for (size_t y = 0; y < s->area.height; ++y) memcpy(dst+y*row, src+y*stride, row);
                    result = 0;
                }
                CVPixelBufferUnlockBaseAddress(frame, kCVPixelBufferLock_ReadOnly);
            }
            CVPixelBufferRelease(frame);
            return result;
        }
        return 4;
    }
}

void blood_screen_close(uint64_t handle) {
    @autoreleasepool {
        if (@available(macOS 13.0, *)) {
            BloodScreen *s = (__bridge_transfer BloodScreen *)(void *)(uintptr_t)handle;
            dispatch_semaphore_t stopped = dispatch_semaphore_create(0);
            [s->stream stopCaptureWithCompletionHandler:^(NSError *error) { dispatch_semaphore_signal(stopped); }];
            waitFor(stopped);
            [s->stream removeStreamOutput:s type:SCStreamOutputTypeScreen error:NULL];
        }
    }
}
