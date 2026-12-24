#define COBJMACROS
#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <mfapi.h>
#include <mfidl.h>
#include <mfreadwrite.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define VIDEO MF_SOURCE_READER_FIRST_VIDEO_STREAM

static HRESULT open_reader(const char *path, IMFSourceReader **reader) {
    int length = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, path, -1, NULL, 0);
    if (!length) return E_INVALIDARG;
    WCHAR *name = calloc(length, sizeof *name);
    if (!name) return E_OUTOFMEMORY;
    MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, path, -1, name, length);
    IMFAttributes *attrs = NULL;
    HRESULT hr = MFCreateAttributes(&attrs, 1);
    if (SUCCEEDED(hr)) hr = IMFAttributes_SetUINT32(attrs, &MF_SOURCE_READER_ENABLE_VIDEO_PROCESSING, TRUE);
    if (SUCCEEDED(hr)) hr = MFCreateSourceReaderFromURL(name, attrs, reader);
    free(name);
    if (attrs) IMFAttributes_Release(attrs);
    if (FAILED(hr)) return hr;
    hr = IMFSourceReader_SetStreamSelection(*reader, MF_SOURCE_READER_ALL_STREAMS, FALSE);
    if (SUCCEEDED(hr)) hr = IMFSourceReader_SetStreamSelection(*reader, VIDEO, TRUE);
    IMFMediaType *type = NULL;
    if (SUCCEEDED(hr)) hr = MFCreateMediaType(&type);
    if (SUCCEEDED(hr)) hr = IMFMediaType_SetGUID(type, &MF_MT_MAJOR_TYPE, &MFMediaType_Video);
    if (SUCCEEDED(hr)) hr = IMFMediaType_SetGUID(type, &MF_MT_SUBTYPE, &MFVideoFormat_RGB32);
    if (SUCCEEDED(hr)) hr = IMFSourceReader_SetCurrentMediaType(*reader, VIDEO, NULL, type);
    if (type) IMFMediaType_Release(type);
    return hr;
}

typedef struct {
    UINT32 width, height, rotation, num, den;
    LONG stride;
} Format;

static int dimensions(IMFSourceReader *reader, Format *f) {
    IMFMediaType *type = NULL;
    if (FAILED(IMFSourceReader_GetCurrentMediaType(reader, VIDEO, &type))) return 0;
    UINT64 size = 0, par = 0;
    UINT32 stride = 0;
    IMFMediaType_GetUINT64(type, &MF_MT_FRAME_SIZE, &size);
    IMFMediaType_GetUINT64(type, &MF_MT_PIXEL_ASPECT_RATIO, &par);
    IMFMediaType_GetUINT32(type, &MF_MT_VIDEO_ROTATION, &f->rotation);
    IMFMediaType_GetUINT32(type, &MF_MT_DEFAULT_STRIDE, &stride);
    IMFMediaType_Release(type);
    f->width = size >> 32;
    f->height = (UINT32)size;
    f->num = par >> 32;
    f->den = (UINT32)par;
    if (!f->num || !f->den) f->num = f->den = 1;
    if (!f->width || !f->height || f->width > 16384 || f->height > 16384) return 0;
    f->stride = stride ? (LONG)stride : -(LONG)(f->width*4);
    return llabs((int64_t)f->stride) >= f->width*4;
}

static int render(IMFSample *sample, Format f, uint8_t *out, UINT w, UINT h) {
    IMFMediaBuffer *buffer = NULL;
    if (FAILED(IMFSample_ConvertToContiguousBuffer(sample, &buffer))) return 0;
    BYTE *data = NULL;
    DWORD length = 0;
    HRESULT hr = IMFMediaBuffer_Lock(buffer, &data, NULL, &length);
    if (FAILED(hr)) { IMFMediaBuffer_Release(buffer); return 0; }
    size_t pitch = llabs((int64_t)f.stride);
    int ok = pitch*(f.height-1)+f.width*4 <= length;
    if (ok) {
        double aspect = (double)f.width*f.num/(f.height*(double)f.den);
        int rotated = f.rotation == 90 || f.rotation == 270;
        if (rotated) aspect = 1/aspect;
        UINT rw = w, rh = h;
        if (w > h*aspect) rw = (UINT)(h*aspect + 0.5);
        else rh = (UINT)(w/aspect + 0.5);
        if (!rw || !rh || rw>w || rh>h) ok = 0;
        for (UINT i=0; i<w*h; i++) out[4*i+3] = 255;
        for (UINT y=0; ok && y<rh; y++) for (UINT x=0; x<rw; x++) {
            UINT sx = rotated ? y*f.width/rh : x*f.width/rw;
            UINT sy = rotated ? x*f.height/rw : y*f.height/rh;
            if (f.rotation == 180 || f.rotation == 270) sx = f.width-1-sx;
            if (f.rotation == 90 || f.rotation == 180) sy = f.height-1-sy;
            if (f.stride < 0) sy = f.height-1-sy;
            const BYTE *src = data + pitch*sy + 4*sx;
            BYTE *dst = out + ((y+(h-rh)/2)*w+x+(w-rw)/2)*4;
            dst[0]=src[2]; dst[1]=src[1]; dst[2]=src[0];
        }
    }
    IMFMediaBuffer_Unlock(buffer);
    IMFMediaBuffer_Release(buffer);
    return ok;
}

int32_t blood_video_decode(const char *path, uint32_t w, uint32_t h, uint64_t start,
                           uint64_t step, uint8_t *out, size_t capacity) {
    if (FAILED(CoInitializeEx(NULL, COINIT_MULTITHREADED))) return 1;
    if (FAILED(MFStartup(MF_VERSION, MFSTARTUP_NOSOCKET))) { CoUninitialize(); return 1; }
    IMFSourceReader *r = NULL;
    IMFSample *prev = NULL;
    Format f = {0};
    size_t bytes = (size_t)w*h*4, count = capacity/bytes, written = 0;
    ULONGLONG deadline = GetTickCount64()+30000;
    if (FAILED(open_reader(path, &r)) || !dimensions(r, &f)) goto done;
    if (start) {
        PROPVARIANT position = {0};
        position.vt = VT_I8;
        position.hVal.QuadPart = start*10;
        if (FAILED(IMFSourceReader_SetCurrentPosition(r, &GUID_NULL, &position))) goto done;
    }
    while (written<count && GetTickCount64()<deadline) {
        DWORD flags = 0;
        LONGLONG pts = 0;
        IMFSample *sample = NULL;
        HRESULT hr = IMFSourceReader_ReadSample(r, VIDEO, 0, NULL, &flags, &pts, &sample);
        if (FAILED(hr) || flags & (MF_SOURCE_READERF_ERROR | MF_SOURCE_READERF_CURRENTMEDIATYPECHANGED)) {
            if (sample) IMFSample_Release(sample);
            break;
        }
        BOOL end = (flags & MF_SOURCE_READERF_ENDOFSTREAM) != 0;
        while (written<count && (prev || sample) &&
               (end || (sample && pts > (LONGLONG)((start+written*step)*10)))) {
            if (!render(prev ? prev : sample, f, out+written*bytes, w, h)) {
                if (sample) IMFSample_Release(sample);
                goto done;
            }
            written++;
        }
        if (sample) { if (prev) IMFSample_Release(prev); prev = sample; }
        if (end) break;
    }
done:
    if (prev) IMFSample_Release(prev);
    if (r) IMFSourceReader_Release(r);
    MFShutdown();
    CoUninitialize();
    return written == count ? 0 : 1;
}
