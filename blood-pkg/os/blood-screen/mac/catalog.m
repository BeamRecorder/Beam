#include <math.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ScreenCaptureKit/ScreenCaptureKit.h>
#import "../catalog.h"

int32_t blood_screen_preflight(void) {
    if (@available(macOS 10.15,*)) return CGPreflightScreenCaptureAccess() ? 1 : 0;
    return 0;
}

int32_t blood_screen_list(const char *display,uint8_t *out,size_t cap) {
    @autoreleasepool {
        if (@available(macOS 13.0,*)) {
            if (!blood_screen_preflight()) return -1;
            dispatch_semaphore_t done=dispatch_semaphore_create(0);
            __block SCShareableContent *content=nil;
            [SCShareableContent getShareableContentExcludingDesktopWindows:YES onScreenWindowsOnly:YES
                completionHandler:^(SCShareableContent *value,NSError *error) {
                    content=value;
                    dispatch_semaphore_signal(done);
                }];
            if (dispatch_semaphore_wait(done,dispatch_time(DISPATCH_TIME_NOW,10*NSEC_PER_SEC)) || !content) return -1;
            Catalog list={out,cap,0};
            char uid[64];
            for (SCDisplay *d in content.displays) {
                snprintf(uid,sizeof uid,"sck:display:%u",d.displayID);
                add_source(&list,uid,NULL,d.frame.origin.x,d.frame.origin.y,d.width,d.height);
            }
            if (@available(macOS 14.0,*)) {
                for (SCWindow *w in content.windows) {
                    if (!w.onScreen || !w.title.length || w.windowLayer!=0) continue;
                    SCContentFilter *f=[[SCContentFilter alloc] initWithDesktopIndependentWindow:w];
                    snprintf(uid,sizeof uid,"sck:window:%u",w.windowID);
                    add_source(&list,uid,w.title.UTF8String,w.frame.origin.x,w.frame.origin.y,
                        ceil(f.contentRect.size.width*f.pointPixelScale),ceil(f.contentRect.size.height*f.pointPixelScale));
                }
            }
            return (int32_t)list.used;
        }
        return -1;
    }
}
