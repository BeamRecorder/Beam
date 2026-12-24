#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <stdint.h>
#include <string.h>

int32_t blood_clipboard_png(const uint8_t *bytes, size_t count) {
    UINT format = RegisterClipboardFormatW(L"PNG");
    if (!format) return 0;
    HGLOBAL data = GlobalAlloc(GMEM_MOVEABLE, count);
    void *dst = data ? GlobalLock(data) : NULL;
    if (!dst) { if (data) GlobalFree(data); return 0; }
    memcpy(dst, bytes, count);
    GlobalUnlock(data);
    HWND owner = CreateWindowExW(0,L"STATIC",L"",0,0,0,0,0,HWND_MESSAGE,NULL,NULL,NULL);
    int ok = 0;
    if (owner && OpenClipboard(owner)) {
        ok = EmptyClipboard() && SetClipboardData(format,data) != NULL;
        CloseClipboard();
    }
    if (owner) DestroyWindow(owner);
    if (!ok) GlobalFree(data);
    return ok;
}
