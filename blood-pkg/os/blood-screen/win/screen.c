// WGC free-threaded frame pool, bounded D3D11 staging readback. Owner is an MTA worker.
#define COBJMACROS
#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <initguid.h>
#include <d3d11.h>
#include <roapi.h>
#include <winstring.h>
#include <windows.graphics.capture.interop.h>
#include "../screen.h"
#include <stdlib.h>
#include <string.h>

typedef __x_ABI_CWindows_CGraphics_CCapture_CIGraphicsCaptureItem Item;
typedef __x_ABI_CWindows_CGraphics_CCapture_CIDirect3D11CaptureFramePool Pool;
typedef __x_ABI_CWindows_CGraphics_CCapture_CIDirect3D11CaptureFramePoolStatics2 Factory;
typedef __x_ABI_CWindows_CGraphics_CCapture_CIDirect3D11CaptureFrame Frame;
typedef __x_ABI_CWindows_CGraphics_CCapture_CIGraphicsCaptureSession Session;
typedef __x_ABI_CWindows_CGraphics_CCapture_CIGraphicsCaptureSession2 Session2;
typedef __x_ABI_CWindows_CGraphics_CDirectX_CDirect3D11_CIDirect3DDevice Device;
typedef __x_ABI_CWindows_CGraphics_CDirectX_CDirect3D11_CIDirect3DSurface Surface;
typedef __x_ABI_CWindows_CGraphics_CSizeInt32 Size;
typedef __x_ABI_CWindows_CFoundation_CIClosable Closable;
#define DROP(p) do { if (p) (p)->lpVtbl->Release(p); } while (0)
#define QI(p,iid,out) (p)->lpVtbl->QueryInterface(p, &(iid), (void **)(out))

// windows.graphics.directx.direct3d11.interop.h is absent in some MinGW SDKs.
HRESULT WINAPI CreateDirect3D11DeviceFromDXGIDevice(IDXGIDevice *, IInspectable **);
static const GUID access_iid = {0xa9b3d012,0x3df2,0x4ee3,{0xb8,0xd1,0x86,0x95,0xf4,0x57,0xd3,0xc1}};
typedef struct Access Access;
typedef struct {
    HRESULT (STDMETHODCALLTYPE *QueryInterface)(Access *, REFIID, void **);
    ULONG (STDMETHODCALLTYPE *AddRef)(Access *);
    ULONG (STDMETHODCALLTYPE *Release)(Access *);
    HRESULT (STDMETHODCALLTYPE *GetInterface)(Access *, REFIID, void **);
} AccessVtbl;
struct Access { AccessVtbl *lpVtbl; };

typedef struct {
    Region area;
    Item *item;
    Pool *pool;
    Session *session;
    Device *device;
    ID3D11Device *gpu;
    ID3D11DeviceContext *context;
    ID3D11Texture2D *staging;
    Size size;
    BOOL ready;
    uint32_t sequence;
    HWND window;
} Screen;

static void close_object(void *object) {
    IUnknown *base = object;
    Closable *c = NULL;
    if (base && SUCCEEDED(QI(base, IID___x_ABI_CWindows_CFoundation_CIClosable, &c))) {
        c->lpVtbl->Close(c);
        DROP(c);
    }
}

void blood_screen_close(uint64_t handle) {
    Screen *s = (Screen *)(uintptr_t)handle;
    close_object(s->session);
    close_object(s->pool);
    DROP(s->session); DROP(s->pool); DROP(s->item);
    DROP(s->staging); DROP(s->context); DROP(s->device); DROP(s->gpu);
    free(s);
    RoUninitialize();
}

static HRESULT factory(const WCHAR *name, REFIID iid, void **out) {
    HSTRING key = NULL;
    HRESULT hr = WindowsCreateString(name, (UINT32)wcslen(name), &key);
    if (SUCCEEDED(hr)) hr = RoGetActivationFactory(key, iid, out);
    WindowsDeleteString(key);
    return hr;
}

typedef struct { WCHAR name[32]; HMONITOR monitor; } Display;
static BOOL CALLBACK find_display(HMONITOR monitor, HDC dc, LPRECT rect, LPARAM param) {
    Display *d = (Display *)param;
    MONITORINFOEXW info = {.cbSize = sizeof info};
    if (GetMonitorInfoW(monitor, (MONITORINFO *)&info) && !wcscmp(d->name, info.szDevice)) {
        d->monitor = monitor;
        return FALSE;
    }
    return TRUE;
}

static HRESULT select_item(Screen *s, const char *id) {
    IGraphicsCaptureItemInterop *interop = NULL;
    HRESULT hr = factory(L"Windows.Graphics.Capture.GraphicsCaptureItem", &IID_IGraphicsCaptureItemInterop,
                         (void **)&interop);
    if (FAILED(hr)) return hr;
    const IID *iid = &IID___x_ABI_CWindows_CGraphics_CCapture_CIGraphicsCaptureItem;
    hr = E_INVALIDARG;
    if (s->area.window) {
        char *end = NULL;
        int hex = !strncmp(id, "wgc:window:", 11);
        const char *p = hex ? id+11 : !strncmp(id,"window:",7) ? id+7 : id;
        HWND hwnd = (HWND)(uintptr_t)strtoull(p, &end, hex ? 16 : 10);
        if (hwnd && !*end && IsWindow(hwnd) && IsWindowVisible(hwnd)) {
            s->window = hwnd;
            hr = interop->lpVtbl->CreateForWindow(interop, hwnd, iid, (void **)&s->item);
        }
    } else {
        Display d = {0};
        if (!strncmp(id, "wgc:monitor:", 12)) id += 12;
        if (MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, id, -1, d.name, 32)) {
            EnumDisplayMonitors(NULL, NULL, find_display, (LPARAM)&d);
            if (d.monitor) hr = interop->lpVtbl->CreateForMonitor(interop, d.monitor, iid, (void **)&s->item);
        }
    }
    DROP(interop);
    return hr;
}

// WGC allocates full source frames even when the output is a cropped area.
// Caller validates the dimensions with fits before creating or resizing a pool.
static int pool_capacity(Size size) {
    const UINT64 pixels = (UINT64)size.Width * (UINT64)size.Height;
    const UINT64 frames = (64ULL * 1024 * 1024) / (4 * pixels);
    return frames < 1 ? 1 : frames > 3 ? 3 : (int)frames;
}

static int fits(Screen *s, Size size) {
    return size.Width > 0 && size.Height > 0 && s->area.x+s->area.width <= (UINT)size.Width &&
        s->area.y+s->area.height <= (UINT)size.Height;
}

static HRESULT prepare(Screen *s) {
    HRESULT hr = s->item->lpVtbl->get_Size(s->item, &s->size);
    if (FAILED(hr) || !fits(s, s->size)) return E_INVALIDARG;
    hr = D3D11CreateDevice(NULL, D3D_DRIVER_TYPE_HARDWARE, NULL, D3D11_CREATE_DEVICE_BGRA_SUPPORT,
        NULL, 0, D3D11_SDK_VERSION, &s->gpu, NULL, &s->context);
    if (FAILED(hr)) return hr;
    IDXGIDevice *dxgi = NULL;
    hr = QI(s->gpu, IID_IDXGIDevice, &dxgi);
    if (FAILED(hr)) return hr;
    hr = CreateDirect3D11DeviceFromDXGIDevice(dxgi, (IInspectable **)&s->device);
    DROP(dxgi);
    if (FAILED(hr)) return hr;
    D3D11_TEXTURE2D_DESC desc = {.Width=s->area.width, .Height=s->area.height,
        .MipLevels=1, .ArraySize=1, .Format=DXGI_FORMAT_B8G8R8A8_UNORM, .SampleDesc={1,0},
        .Usage=D3D11_USAGE_STAGING, .CPUAccessFlags=D3D11_CPU_ACCESS_READ};
    hr = s->gpu->lpVtbl->CreateTexture2D(s->gpu, &desc, NULL, &s->staging);
    if (FAILED(hr)) return hr;
    Factory *f = NULL;
    hr = factory(L"Windows.Graphics.Capture.Direct3D11CaptureFramePool",
        &IID___x_ABI_CWindows_CGraphics_CCapture_CIDirect3D11CaptureFramePoolStatics2, (void **)&f);
    if (FAILED(hr)) return hr;
    hr = f->lpVtbl->CreateFreeThreaded(f, s->device, 87, pool_capacity(s->size), s->size, &s->pool);
    DROP(f);
    if (FAILED(hr)) return hr;
    hr = s->pool->lpVtbl->CreateCaptureSession(s->pool, s->item, &s->session);
    if (FAILED(hr)) return hr;
    Session2 *v2 = NULL;
    hr = QI(s->session, IID___x_ABI_CWindows_CGraphics_CCapture_CIGraphicsCaptureSession2, &v2);
    if (SUCCEEDED(hr)) {
        hr = v2->lpVtbl->put_IsCursorCaptureEnabled(v2, s->area.cursor != 0);
        DROP(v2);
        if (FAILED(hr)) return hr;
    } else if (!s->area.cursor) return E_INVALIDARG;
    return s->session->lpVtbl->StartCapture(s->session);
}

int32_t blood_screen_open(const char *id, const Region *area, uint64_t *out) {
    if (FAILED(RoInitialize(RO_INIT_MULTITHREADED))) return 1;
    Screen *s = calloc(1, sizeof *s);
    if (!s) { RoUninitialize(); return 1; }
    s->area = *area;
    HRESULT hr = select_item(s, id);
    if (SUCCEEDED(hr)) hr = prepare(s);
    if (FAILED(hr)) {
        blood_screen_close((uintptr_t)s);
        return hr == E_ACCESSDENIED ? 2 : hr == E_INVALIDARG ? 4 : 1;
    }
    *out = (uintptr_t)s;
    return 0;
}

static int stage(Screen *s, Frame *frame) {
    Surface *surface = NULL;
    HRESULT hr = frame->lpVtbl->get_Surface(frame, &surface);
    if (FAILED(hr)) return 6;
    Access *access = NULL;
    hr = QI(surface, access_iid, &access);
    DROP(surface);
    if (FAILED(hr)) return 4;
    ID3D11Texture2D *src = NULL;
    hr = access->lpVtbl->GetInterface(access, &IID_ID3D11Texture2D, (void **)&src);
    DROP(access);
    if (FAILED(hr)) return 6;
    Region a = s->area;
    D3D11_BOX box = {a.x,a.y,0,a.x+a.width,a.y+a.height,1};
    s->context->lpVtbl->CopySubresourceRegion(s->context, (ID3D11Resource *)s->staging, 0,
        0,0,0,(ID3D11Resource *)src,0,&box);
    DROP(src);
    s->sequence++;
    s->ready = TRUE;
    return 0;
}

int32_t blood_screen_read(uint64_t handle, uint8_t *dst, size_t capacity, uint32_t *sequence) {
    Screen *s = (Screen *)(uintptr_t)handle;
    UINT row = s->area.width * 4;
    if (capacity < row*s->area.height) return 7;
    ULONGLONG deadline = GetTickCount64()+10000;
    for (;;) {
        if (s->window && !IsWindow(s->window)) return 6;
        Frame *frame = NULL;
        HRESULT hr = s->pool->lpVtbl->TryGetNextFrame(s->pool, &frame);
        if (FAILED(hr)) return 6;
        if (!frame) {
            if (s->ready) break;
            if (GetTickCount64() >= deadline) return 5;
            Sleep(2);
            continue;
        }
        Size size = {0};
        hr = frame->lpVtbl->get_ContentSize(frame, &size);
        int resize = size.Width != s->size.Width || size.Height != s->size.Height;
        int result = FAILED(hr) || !fits(s,size) ? 4 : resize ? 0 : stage(s, frame);
        close_object(frame);
        DROP(frame);
        if (result) return result;
        if (!resize) break;
        if (GetTickCount64() >= deadline) return 5;
        s->ready = FALSE;
        s->size = size;
        if (FAILED(s->pool->lpVtbl->Recreate(s->pool, s->device, 87, pool_capacity(size), size))) return 6;
    }
    D3D11_MAPPED_SUBRESOURCE map;
    if (FAILED(s->context->lpVtbl->Map(s->context, (ID3D11Resource *)s->staging, 0, D3D11_MAP_READ, 0, &map))) return 6;
    if (map.RowPitch >= row)
        for (UINT y=0; y<s->area.height; ++y) memcpy(dst+y*row, (uint8_t *)map.pData+y*map.RowPitch, row);
    s->context->lpVtbl->Unmap(s->context, (ID3D11Resource *)s->staging, 0);
    *sequence = s->sequence;
    return map.RowPitch >= row ? 0 : 7;
}
