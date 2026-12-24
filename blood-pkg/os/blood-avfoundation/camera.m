// A retained one-frame mailbox. Delegate callbacks never wait for the consumer.
#import <AVFoundation/AVFoundation.h>
#import <CoreVideo/CoreVideo.h>

@interface BloodCamera : NSObject <AVCaptureVideoDataOutputSampleBufferDelegate> {
@public
    NSCondition *ready;
    CMSampleBufferRef latest;
    uint32_t width, height, sequence;
    AVCaptureSession *session;
    AVCaptureVideoDataOutput *output;
    dispatch_queue_t queue;
}
@end

@implementation BloodCamera
- (void)captureOutput:(AVCaptureOutput *)source didOutputSampleBuffer:(CMSampleBufferRef)sample
        fromConnection:(AVCaptureConnection *)connection {
    if (!CMSampleBufferDataIsReady(sample)) return;
    [ready lock];
    if (latest) CFRelease(latest);
    latest = (CMSampleBufferRef)CFRetain(sample);
    sequence++;
    [ready signal];
    [ready unlock];
}
- (void)dealloc {
    if (latest) CFRelease(latest);
}
@end

static NSArray<AVCaptureDevice *> *cameras(void) {
    NSMutableArray *types = [NSMutableArray arrayWithObject:AVCaptureDeviceTypeBuiltInWideAngleCamera];
    if (@available(macOS 14.0, *)) {
        [types addObject:AVCaptureDeviceTypeExternal];
        [types addObject:AVCaptureDeviceTypeContinuityCamera];
    } else {
        [types addObject:AVCaptureDeviceTypeExternalUnknown];
    }
    return [AVCaptureDeviceDiscoverySession discoverySessionWithDeviceTypes:types
        mediaType:AVMediaTypeVideo position:AVCaptureDevicePositionUnspecified].devices;
}

int32_t blood_av_list(char *out, size_t capacity) {
    @autoreleasepool {
        size_t used = 0;
        for (AVCaptureDevice *device in cameras()) {
            for (NSString *s in @[device.uniqueID, device.localizedName]) {
                const char *text = s.UTF8String;
                if (!text) return -1;
                size_t len = strlen(text) + 1;
                if (len > capacity - used) return -1;
                memcpy(out + used, text, len);
                used += len;
            }
        }
        return (int32_t)used;
    }
}

static AVCaptureDeviceFormat *mode(AVCaptureDevice *device, uint32_t w, uint32_t h) {
    for (AVCaptureDeviceFormat *format in device.formats) {
        CMVideoDimensions size = CMVideoFormatDescriptionGetDimensions(format.formatDescription);
        if (size.width != w || size.height != h) continue;
        for (AVFrameRateRange *range in format.videoSupportedFrameRateRanges)
            if (range.minFrameRate <= 30 && range.maxFrameRate >= 30) return format;
    }
    return nil;
}

void blood_av_close(uint64_t handle) {
    @autoreleasepool {
        BloodCamera *c = (__bridge_transfer BloodCamera *)(void *)(uintptr_t)handle;
        [c->output setSampleBufferDelegate:nil queue:NULL];
        [c->session stopRunning];
        dispatch_sync(c->queue, ^{});
    }
}

int32_t blood_av_open(const char *uid, uint32_t w, uint32_t h, uint64_t *result) {
    @autoreleasepool {
        if (!w || !h || w > 8192 || h > 8192) return 4;
        if ([AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo] != AVAuthorizationStatusAuthorized)
            return 2;
        AVCaptureDevice *device = nil;
        for (AVCaptureDevice *candidate in cameras())
            if ([candidate.uniqueID isEqualToString:[NSString stringWithUTF8String:uid]]) { device = candidate; break; }
        if (!device) return 1;
        AVCaptureDeviceFormat *format = mode(device, w, h);
        if (!format) return 4;
        NSError *error = nil;
        AVCaptureDeviceInput *input = [AVCaptureDeviceInput deviceInputWithDevice:device error:&error];
        if (!input) return error.code == AVErrorApplicationIsNotAuthorizedToUseDevice ? 2 : 1;
        BloodCamera *c = [BloodCamera new];
        c->ready = [NSCondition new];
        c->width = w;
        c->height = h;
        c->session = [AVCaptureSession new];
        c->output = [AVCaptureVideoDataOutput new];
        c->output.alwaysDiscardsLateVideoFrames = YES;
        c->output.videoSettings = @{(__bridge NSString *)kCVPixelBufferPixelFormatTypeKey: @(kCVPixelFormatType_32BGRA)};
        if (![c->session canAddInput:input]) return 4;
        [c->session addInput:input];
        if (![c->session canAddOutput:c->output]) return 4;
        [c->session addOutput:c->output];
        // On macOS setting activeFormat hands format selection to the device.
        if (![device lockForConfiguration:&error]) return 3;
        device.activeFormat = format;
        device.activeVideoMinFrameDuration = CMTimeMake(1, 30);
        device.activeVideoMaxFrameDuration = CMTimeMake(1, 30);
        [device unlockForConfiguration];
        c->queue = dispatch_queue_create("blood.camera", DISPATCH_QUEUE_SERIAL);
        [c->output setSampleBufferDelegate:c queue:c->queue];
        [c->session startRunning];
        uint64_t handle = (uintptr_t)(__bridge_retained void *)c;
        if (!c->session.running) { blood_av_close(handle); return 1; }
        *result = handle;
        return 0;
    }
}

int32_t blood_av_read(uint64_t handle, uint8_t *dst, size_t len, uint64_t *meta) {
    @autoreleasepool {
        BloodCamera *c = (__bridge BloodCamera *)(void *)(uintptr_t)handle;
        NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:5];
        [c->ready lock];
        while (!c->latest && [c->ready waitUntilDate:deadline]) {}
        CMSampleBufferRef sample = c->latest;
        c->latest = NULL;
        meta[0] = c->sequence;
        [c->ready unlock];
        if (!sample) return c->session.running ? 5 : 6;
        CMTime pts = CMSampleBufferGetPresentationTimeStamp(sample);
        CMTime ns = CMTimeConvertScale(pts, 1000000000, kCMTimeRoundingMethod_Default);
        meta[1] = CMTIME_IS_NUMERIC(ns) && ns.value >= 0 ? (uint64_t)ns.value : UINT64_MAX;
        CVPixelBufferRef image = CMSampleBufferGetImageBuffer(sample);
        size_t row = c->width * 4;
        int status = 7;
        if (image && CVPixelBufferGetPixelFormatType(image) == kCVPixelFormatType_32BGRA &&
            CVPixelBufferGetWidth(image) == c->width && CVPixelBufferGetHeight(image) == c->height &&
            len >= row * c->height && !CVPixelBufferLockBaseAddress(image, kCVPixelBufferLock_ReadOnly)) {
            const uint8_t *src = CVPixelBufferGetBaseAddress(image);
            size_t stride = CVPixelBufferGetBytesPerRow(image);
            if (src && stride >= row) {
                for (uint32_t i = 0; i < c->height; ++i) memcpy(dst+i*row, src+i*stride, row);
                status = 0;
            }
            CVPixelBufferUnlockBaseAddress(image, kCVPixelBufferLock_ReadOnly);
        }
        CFRelease(sample);
        return status;
    }
}
