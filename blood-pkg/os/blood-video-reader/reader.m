#import <AVFoundation/AVFoundation.h>
#import <CoreGraphics/CoreGraphics.h>

int32_t blood_video_decode(const char *path, uint32_t w, uint32_t h, uint64_t start,
                           uint64_t step, uint8_t *out, size_t capacity) {
    @autoreleasepool {
        NSURL *url = [NSURL fileURLWithPath:[NSString stringWithUTF8String:path]];
        AVURLAsset *asset = [AVURLAsset URLAssetWithURL:url options:nil];
        AVAssetImageGenerator *generator = [[AVAssetImageGenerator alloc] initWithAsset:asset];
        generator.appliesPreferredTrackTransform = YES;
        generator.maximumSize = CGSizeMake(w, h);
        generator.requestedTimeToleranceAfter = kCMTimeZero;
        generator.requestedTimeToleranceBefore = kCMTimeZero;
        CGColorSpaceRef rgb = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        if (!rgb) return 1;
        size_t bytes = (size_t)w*h*4, count = capacity/bytes;
        double deadline = NSProcessInfo.processInfo.systemUptime + 30;
        int result = 0;
        for (size_t i = 0; i < count; ++i) {
            @autoreleasepool {
                if (NSProcessInfo.processInfo.systemUptime >= deadline) { result = 5; break; }
                CMTime t = CMTimeMake(start+i*step, 1000000);
                if (CMTIME_IS_NUMERIC(asset.duration) && CMTimeCompare(t, asset.duration) >= 0) {
                    if (!i) { result = 4; break; }
                    memcpy(out+i*bytes, out+(i-1)*bytes, bytes);
                    continue;
                }
                CGImageRef image = [generator copyCGImageAtTime:t actualTime:NULL error:NULL];
                if (!image) { result = 1; break; }
                CGContextRef ctx = CGBitmapContextCreate(out+i*bytes,w,h,8,w*4,rgb,
                    kCGBitmapByteOrder32Big | kCGImageAlphaPremultipliedLast);
                if (!ctx) { CGImageRelease(image); result = 1; break; }
                CGContextSetRGBFillColor(ctx,0,0,0,1);
                CGContextFillRect(ctx, CGRectMake(0,0,w,h));
                CGFloat iw = CGImageGetWidth(image), ih = CGImageGetHeight(image);
                CGFloat scale = MIN(w/iw,h/ih);
                CGRect fit = CGRectMake((w-iw*scale)/2,(h-ih*scale)/2,iw*scale,ih*scale);
                CGContextDrawImage(ctx,fit,image);
                CGContextRelease(ctx);
                CGImageRelease(image);
            }
        }
        CGColorSpaceRelease(rgb);
        return result;
    }
}
