// Media Foundation ABI for one video-only, asynchronous Source Reader.
#define COBJMACROS
#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <mfapi.h>
#include <mfidl.h>
#include <mfreadwrite.h>
#include <mferror.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    IMFSourceReaderCallback iface;
    LONG refs;
    HANDLE ready;
    IMFSample *sample;
    HRESULT status;
    DWORD flags;
    LONGLONG pts;
} Callback;

typedef struct {
    IMFMediaSource *source;
    IMFSourceReader *reader;
    Callback *callback;
    UINT32 bytes, sequence, stopped, pixel;
} Camera;

static HRESULT STDMETHODCALLTYPE query(IMFSourceReaderCallback *self, REFIID iid, void **out) {
    if (!out) return E_POINTER;
    *out = NULL;
    if (!IsEqualIID(iid, &IID_IUnknown) && !IsEqualIID(iid, &IID_IMFSourceReaderCallback))
        return E_NOINTERFACE;
    *out = self;
    IMFSourceReaderCallback_AddRef(self);
    return S_OK;
}

static ULONG STDMETHODCALLTYPE retain(IMFSourceReaderCallback *self) {
    return InterlockedIncrement(&((Callback *)self)->refs);
}

static ULONG STDMETHODCALLTYPE drop(IMFSourceReaderCallback *self) {
    Callback *cb = (Callback *)self;
    LONG refs = InterlockedDecrement(&cb->refs);
    if (!refs) {
        if (cb->sample) IMFSample_Release(cb->sample);
        CloseHandle(cb->ready);
        free(cb);
    }
    return refs;
}

// Only one request is outstanding. The callback never waits for the encoder.
static HRESULT STDMETHODCALLTYPE receive(IMFSourceReaderCallback *self, HRESULT hr, DWORD stream,
        DWORD flags, LONGLONG pts, IMFSample *sample) {
    (void)stream;
    Callback *cb = (Callback *)self;
    if (sample) IMFSample_AddRef(sample);
    cb->sample = sample;
    cb->status = hr;
    cb->flags = flags;
    cb->pts = pts;
    SetEvent(cb->ready);
    return S_OK;
}
static HRESULT STDMETHODCALLTYPE flushed(IMFSourceReaderCallback *self, DWORD stream) {
    (void)self; (void)stream; return S_OK;
}
static HRESULT STDMETHODCALLTYPE event(IMFSourceReaderCallback *self, DWORD stream, IMFMediaEvent *ev) {
    (void)self; (void)stream; (void)ev; return S_OK;
}
static IMFSourceReaderCallbackVtbl callbacks = { query, retain, drop, receive, flushed, event };

static int startup(void) {
    if (FAILED(CoInitializeEx(NULL, COINIT_MULTITHREADED))) return 1;
    if (SUCCEEDED(MFStartup(MF_VERSION, MFSTARTUP_NOSOCKET))) return 0;
    CoUninitialize();
    return 1;
}

static HRESULT devices(IMFActivate ***list, UINT32 *count) {
    IMFAttributes *attrs = NULL;
    HRESULT hr = MFCreateAttributes(&attrs, 1);
    if (SUCCEEDED(hr)) {
        hr = IMFAttributes_SetGUID(attrs, &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE,
                                    &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID);
        if (SUCCEEDED(hr)) hr = MFEnumDeviceSources(attrs, list, count);
        IMFAttributes_Release(attrs);
    }
    return hr;
}

static void clear_devices(IMFActivate **list, UINT32 count) {
    for (UINT32 i = 0; i < count; ++i) IMFActivate_Release(list[i]);
    CoTaskMemFree(list);
}

static int describe(IMFActivate *a, REFGUID key, char *out, int length) {
    WCHAR *s = NULL;
    UINT32 n = 0;
    if (FAILED(IMFActivate_GetAllocatedString(a, key, &s, &n))) return 0;
    int bytes = WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, s, -1, out, length, NULL, NULL);
    CoTaskMemFree(s);
    return bytes;
}

int32_t blood_mf_list(char *out, size_t capacity) {
    if (startup()) return -1;
    IMFActivate **list = NULL;
    UINT32 count = 0;
    char *id = malloc(4096), *name = malloc(1024);
    int used = id && name ? 0 : -1;
    if (FAILED(devices(&list, &count))) used = -1;
    for (UINT32 i = 0; used >= 0 && i < count; ++i) {
        int n = describe(list[i], &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_SYMBOLIC_LINK, id, 4096);
        int m = describe(list[i], &MF_DEVSOURCE_ATTRIBUTE_FRIENDLY_NAME, name, 1024);
        if (!n || !m) continue;
        if ((size_t)(used+n+m) > capacity) { used = -1; break; }
        memcpy(out+used, id, n); used += n;
        memcpy(out+used, name, m); used += m;
    }
    clear_devices(list, count);
    MFShutdown(); CoUninitialize();
    free(id); free(name);
    return used;
}

void blood_mf_close(uint64_t handle) {
    Camera *c = (Camera *)(uintptr_t)handle;
    if (c->reader) IMFSourceReader_Release(c->reader);
    if (c->source) {
        IMFMediaSource_Shutdown(c->source);
        IMFMediaSource_Release(c->source);
    }
    if (c->callback) drop(&c->callback->iface);
    free(c);
    MFShutdown(); CoUninitialize();
}

static HRESULT configure(Camera *c, UINT32 w, UINT32 h) {
    Callback *cb = calloc(1, sizeof *cb);
    if (!cb) return E_OUTOFMEMORY;
    c->callback = cb;
    cb->iface.lpVtbl = &callbacks;
    cb->refs = 1;
    cb->ready = CreateEventW(NULL, FALSE, FALSE, NULL);
    if (!cb->ready) return E_FAIL;
    IMFAttributes *attrs = NULL;
    HRESULT hr = MFCreateAttributes(&attrs, 1);
    if (FAILED(hr)) return hr;
    hr = IMFAttributes_SetUnknown(attrs, &MF_SOURCE_READER_ASYNC_CALLBACK, (IUnknown *)&cb->iface);
    if (SUCCEEDED(hr)) hr = MFCreateSourceReaderFromMediaSource(c->source, attrs, &c->reader);
    IMFAttributes_Release(attrs);
    if (FAILED(hr)) return hr;
    for (DWORD i = 0; i < 4096; ++i) {
        IMFMediaType *type = NULL;
        hr = IMFSourceReader_GetNativeMediaType(c->reader, MF_SOURCE_READER_FIRST_VIDEO_STREAM, i, &type);
        if (FAILED(hr)) break;
        UINT64 size = 0, rate = 0;
        GUID subtype;
        int match = SUCCEEDED(IMFMediaType_GetUINT64(type, &MF_MT_FRAME_SIZE, &size)) &&
            size == (((UINT64)w << 32) | h) &&
            SUCCEEDED(IMFMediaType_GetUINT64(type, &MF_MT_FRAME_RATE, &rate)) &&
            (UINT32)rate != 0 && (rate >> 32) == (UINT64)(UINT32)rate * 30 &&
            SUCCEEDED(IMFMediaType_GetGUID(type, &MF_MT_SUBTYPE, &subtype));
        unsigned pixel = 0;
        if (match) {
            if (IsEqualGUID(&subtype, &MFVideoFormat_NV12)) pixel = 1;
            else if (IsEqualGUID(&subtype, &MFVideoFormat_YUY2)) pixel = 2;
            else if (IsEqualGUID(&subtype, &MFVideoFormat_MJPG)) pixel = 3;
        }
        match = pixel != 0;
        if (match) hr = IMFSourceReader_SetCurrentMediaType(c->reader, MF_SOURCE_READER_FIRST_VIDEO_STREAM, NULL, type);
        IMFMediaType_Release(type);
        if (match && SUCCEEDED(hr)) {
            c->pixel = pixel;
            c->bytes = pixel == 1 ? w*h*3/2 : pixel == 2 ? w*h*2 : 16777216;
            return S_OK;
        }
    }
    return MF_E_INVALIDMEDIATYPE;
}

int32_t blood_mf_open(const char *id, uint32_t w, uint32_t h, uint64_t *result) {
    if (!w || !h || (w|h)&1 || w > 8192 || h > 8192) return 4;
    if (startup()) return 1;
    Camera *c = calloc(1, sizeof *c);
    if (!c) { MFShutdown(); CoUninitialize(); return 1; }
    IMFActivate **list = NULL;
    UINT32 count = 0;
    HRESULT hr = devices(&list, &count);
    if (SUCCEEDED(hr)) {
        char *link = malloc(4096);
        hr = link ? MF_E_NOT_FOUND : E_OUTOFMEMORY;
        for (UINT32 i = 0; link && i < count; ++i) {
            if (!describe(list[i], &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_SYMBOLIC_LINK, link, 4096)
                || strcmp(link,id)) continue;
            hr = IMFActivate_ActivateObject(list[i], &IID_IMFMediaSource, (void **)&c->source);
            break;
        }
        free(link);
    }
    clear_devices(list, count);
    if (SUCCEEDED(hr)) hr = configure(c, w, h);
    if (FAILED(hr)) {
        blood_mf_close((uintptr_t)c);
        return hr == E_ACCESSDENIED ? 2 : hr == MF_E_INVALIDMEDIATYPE ? 4 : 1;
    }
    result[0] = (uintptr_t)c;
    result[1] = c->pixel;
    result[2] = c->bytes;
    return 0;
}

int32_t blood_mf_read(uint64_t handle, uint8_t *dst, size_t size, uint64_t *meta) {
    Camera *c = (Camera *)(uintptr_t)handle;
    Callback *cb = c->callback;
    if (c->stopped) return 6;
    if (size < c->bytes) return 7;
    HRESULT hr = IMFSourceReader_ReadSample(c->reader, MF_SOURCE_READER_FIRST_VIDEO_STREAM, 0,
                                            NULL, NULL, NULL, NULL);
    if (FAILED(hr)) return hr == E_ACCESSDENIED ? 2 : 6;
    if (WaitForSingleObject(cb->ready, 5000) != WAIT_OBJECT_0) { c->stopped = 1; return 5; }
    IMFSample *sample = cb->sample;
    cb->sample = NULL;
    if (!sample || FAILED(cb->status) || (cb->flags & (MF_SOURCE_READERF_ERROR |
            MF_SOURCE_READERF_ENDOFSTREAM | MF_SOURCE_READERF_CURRENTMEDIATYPECHANGED))) {
        if (sample) IMFSample_Release(sample);
        return 6;
    }
    IMFMediaBuffer *buffer = NULL;
    hr = IMFSample_ConvertToContiguousBuffer(sample, &buffer);
    IMFSample_Release(sample);
    if (FAILED(hr)) return 7;
    BYTE *data = NULL;
    DWORD len = 0;
    hr = IMFMediaBuffer_Lock(buffer, &data, NULL, &len);
    if (SUCCEEDED(hr)) {
        if (len && len <= c->bytes && (c->pixel == 3 || len == c->bytes)) memcpy(dst, data, len);
        else hr = E_INVALIDARG;
        IMFMediaBuffer_Unlock(buffer);
    }
    IMFMediaBuffer_Release(buffer);
    if (FAILED(hr)) return 7;
    meta[2] = len;
    meta[0] = c->sequence++;
    meta[1] = cb->pts < 0 || (UINT64)cb->pts > UINT64_MAX/100 ? UINT64_MAX : (UINT64)cb->pts * 100;
    return 0;
}
