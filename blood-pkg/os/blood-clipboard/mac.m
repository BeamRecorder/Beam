#import <AppKit/AppKit.h>

int32_t blood_clipboard_png(const uint8_t *bytes, size_t count) {
    @autoreleasepool {
        NSData *data = [NSData dataWithBytes:bytes length:count];
        NSPasteboard *board = [NSPasteboard generalPasteboard];
        [board clearContents];
        return [board setData:data forType:NSPasteboardTypePNG] ? 1 : 0;
    }
}
