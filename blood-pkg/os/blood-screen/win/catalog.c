#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include "../catalog.h"

static BOOL CALLBACK add_monitor(HMONITOR handle,HDC dc,LPRECT bounds,LPARAM ctx) {
    MONITORINFOEXW info={.cbSize=sizeof info};
    char id[160]="wgc:monitor:";
    if (GetMonitorInfoW(handle,(MONITORINFO *)&info) &&
        WideCharToMultiByte(CP_UTF8,0,info.szDevice,-1,id+12,sizeof id-12,NULL,NULL)) {
        RECT r=info.rcMonitor;
        add_source((Catalog *)ctx,id,id+12,r.left,r.top,r.right-r.left,r.bottom-r.top);
    }
    return TRUE;
}

static BOOL CALLBACK add_window(HWND handle,LPARAM ctx) {
    if (!IsWindowVisible(handle) || IsIconic(handle) || handle==GetShellWindow()) return TRUE;
    WCHAR title[1024];
    char id[64],label[4096];
    RECT r;
    if (GetWindowRect(handle,&r) && r.right>r.left && r.bottom>r.top &&
        GetWindowTextW(handle,title,1024) && WideCharToMultiByte(CP_UTF8,0,title,-1,label,sizeof label,NULL,NULL)) {
        snprintf(id,sizeof id,"wgc:window:%llx",(unsigned long long)(uintptr_t)handle);
        add_source((Catalog *)ctx,id,label,r.left,r.top,r.right-r.left,r.bottom-r.top);
    }
    return TRUE;
}

int32_t blood_screen_list(const char *display,uint8_t *out,size_t cap) {
    Catalog list={out,cap,0};
    DPI_AWARENESS_CONTEXT old=SetThreadDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    EnumDisplayMonitors(NULL,NULL,add_monitor,(LPARAM)&list);
    EnumWindows(add_window,(LPARAM)&list);
    if (old) SetThreadDpiAwarenessContext(old);
    return (int32_t)list.used;
}
