#define COBJMACROS
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <initguid.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <functiondiscoverykeys_devpkey.h>
#include <stdint.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>

// The thread that owns the COM apartment opens, polls and releases this stream.
typedef struct {
    IMMDevice *device;
    IAudioClient *client;
    IAudioCaptureClient *capture;
    uint8_t *pending;
    size_t available, offset, capacity;
    int started, loopback, seen, mic_meter;
    uint8_t recent[1024];
    ULONGLONG origin, bytes;
} Input;

void blood_wa_close(uint64_t handle) {
    Input *s = (Input *)(uintptr_t)handle;
    if (!s) return;
    if (s->started) IAudioClient_Stop(s->client);
    if (s->capture) IAudioCaptureClient_Release(s->capture);
    if (s->client) IAudioClient_Release(s->client);
    if (s->device) IMMDevice_Release(s->device);
    free(s->pending);
    free(s);
    CoUninitialize();
}

uint64_t blood_wa_open(uint32_t source,const char *device) {
    if (FAILED(CoInitializeEx(NULL,COINIT_MULTITHREADED))) return 0;
    Input *s = calloc(1,sizeof *s);
    if (!s) { CoUninitialize(); return 0; }
    IMMDeviceEnumerator *list = NULL;
    s->loopback = source == 1 || source == 2;
    s->mic_meter = source == 3;
    if (FAILED(CoCreateInstance(&CLSID_MMDeviceEnumerator,NULL,CLSCTX_ALL,
        &IID_IMMDeviceEnumerator,(void **)&list))) goto fail;
    HRESULT hr=E_INVALIDARG;
    if (device && *device && !s->loopback) {
        WCHAR uid[2048];
        if (MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,device,-1,uid,2048))
            hr=IMMDeviceEnumerator_GetDevice(list,uid,&s->device);
    } else {
        hr=IMMDeviceEnumerator_GetDefaultAudioEndpoint(list,s->loopback?eRender:eCapture,eConsole,&s->device);
    }
    IMMDeviceEnumerator_Release(list);
    if (FAILED(hr)) goto fail;
    if (FAILED(IMMDevice_Activate(s->device,&IID_IAudioClient,CLSCTX_ALL,NULL,(void **)&s->client))) goto fail;
    WAVEFORMATEX fmt = {WAVE_FORMAT_IEEE_FLOAT,2,48000,384000,8,32,0};
    DWORD flags = AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY;
    if (s->loopback) flags |= AUDCLNT_STREAMFLAGS_LOOPBACK;
    if (FAILED(IAudioClient_Initialize(s->client,AUDCLNT_SHAREMODE_SHARED,flags,2000000,0,&fmt,NULL))) goto fail;
    UINT32 frames = 0;
    if (FAILED(IAudioClient_GetBufferSize(s->client,&frames)) || !frames || frames>96000) goto fail;
    s->capacity = frames*8;
    s->pending = malloc(s->capacity);
    if (!s->pending || FAILED(IAudioClient_GetService(s->client,&IID_IAudioCaptureClient,(void **)&s->capture))) goto fail;
    if (FAILED(IAudioClient_Start(s->client))) goto fail;
    s->started = 1;
    return (uintptr_t)s;
fail:
    blood_wa_close((uintptr_t)s);
    return 0;
}

static int packet(Input *s,int monitor) {
    BYTE *data = NULL;
    UINT32 n = 0;
    DWORD flags = 0;
    HRESULT hr = IAudioCaptureClient_GetBuffer(s->capture,&data,&n,&flags,NULL,NULL);
    if (hr == AUDCLNT_S_BUFFER_EMPTY) return 0;
    if (FAILED(hr)) return -1;
    int bad = !n || n>s->capacity/8 ||
        (!monitor && s->seen && (flags & AUDCLNT_BUFFERFLAGS_DATA_DISCONTINUITY));
    if (!bad) {
        s->available = n*8;
        s->offset = 0;
        if (flags & AUDCLNT_BUFFERFLAGS_SILENT) memset(s->pending,0,s->available);
        else if (data) memcpy(s->pending,data,s->available);
        else bad = 1;
        if (!bad && s->mic_meter) {
            size_t take = s->available<1024 ? s->available : 1024;
            memmove(s->recent,s->recent+take,1024-take);
            memcpy(s->recent+1024-take,s->pending+s->available-take,take);
        }
        s->seen = 1;
    }
    if (FAILED(IAudioCaptureClient_ReleaseBuffer(s->capture,n)) || bad) return -1;
    return 1;
}

int32_t blood_wa_read(uint64_t handle,uint8_t *out,size_t len) {
    Input *s = (Input *)(uintptr_t)handle;
    if (!s || !out || !len || len%8 || len>768000) return -1;
    if (s->mic_meter) {
        if (len!=sizeof s->recent) return -1;
        for (int i=0;i<128;i++) {
            int result=packet(s,1);
            if (result<0) return -1;
            if (!result) break;
            s->available=0;
        }
        memcpy(out,s->recent,len);
        return 0;
    }
    if (!s->origin) s->origin=GetTickCount64();
    s->bytes+=len;
    ULONGLONG due=s->origin+(s->bytes+383)/384;
    while (len) {
        if (!s->available) {
            int result=packet(s,0);
            if (result<0) return -1;
            if (!result) {
                ULONGLONG now=GetTickCount64();
                if (now>=due && s->loopback) {
                    DWORD state=0;
                    if (FAILED(IMMDevice_GetState(s->device,&state)) || state!=DEVICE_STATE_ACTIVE) return -1;
                    memset(out,0,len);
                    return 0;
                }
                if (now>due+2000) return -1;
                Sleep(1);
                continue;
            }
        }
        size_t n=len<s->available?len:s->available;
        memcpy(out,s->pending+s->offset,n);
        s->offset+=n;
        s->available-=n;
        out+=n;
        len-=n;
    }
    return 0;
}

double blood_wa_level(uint64_t handle) {
    Input *s=(Input *)(uintptr_t)handle;
    if (!s) return 0;
    double peak=0;
    for (int i=0;i<128;i++) {
        int result=packet(s,1);
        if (result<0) return -1;
        if (!result) break;
        for (size_t j=0;j<s->available;j+=4) {
            float sample;
            memcpy(&sample,s->pending+j,4);
            if (isfinite(sample) && fabsf(sample)>peak) peak=fabsf(sample);
        }
        s->available=0;
    }
    return peak>1?1:peak;
}

int32_t blood_wa_list(uint8_t *out,size_t cap) {
    if (FAILED(CoInitializeEx(NULL,COINIT_MULTITHREADED))) return -1;
    IMMDeviceEnumerator *list=NULL;
    IMMDeviceCollection *devices=NULL;
    UINT count=0;
    int32_t used=0;
    if (FAILED(CoCreateInstance(&CLSID_MMDeviceEnumerator,NULL,CLSCTX_ALL,&IID_IMMDeviceEnumerator,(void **)&list)) ||
        FAILED(IMMDeviceEnumerator_EnumAudioEndpoints(list,eCapture,DEVICE_STATE_ACTIVE,&devices)) ||
        FAILED(IMMDeviceCollection_GetCount(devices,&count))) { used=-1; goto done; }
    for (UINT i=0;i<count && used>=0;i++) {
        IMMDevice *device=NULL;
        LPWSTR uid=NULL;
        IPropertyStore *store=NULL;
        PROPVARIANT value={0};
        if (FAILED(IMMDeviceCollection_Item(devices,i,&device))) continue;
        if (SUCCEEDED(IMMDevice_GetId(device,&uid))) {
            LPCWSTR label=uid;
            if (SUCCEEDED(IMMDevice_OpenPropertyStore(device,STGM_READ,&store)) &&
                SUCCEEDED(IPropertyStore_GetValue(store,&PKEY_Device_FriendlyName,&value)) &&
                value.vt==VT_LPWSTR && value.pwszVal && *value.pwszVal) label=value.pwszVal;
            for (int j=0;j<2;j++) {
                if ((size_t)used>=cap) { used=-1; break; }
                int n=WideCharToMultiByte(CP_UTF8,0,j?label:uid,-1,(char *)out+used,(int)(cap-used),NULL,NULL);
                if (!n) { used=-1; break; }
                used+=n;
            }
        }
        PropVariantClear(&value);
        if (store) IPropertyStore_Release(store);
        CoTaskMemFree(uid);
        IMMDevice_Release(device);
    }
done:
    if (devices) IMMDeviceCollection_Release(devices);
    if (list) IMMDeviceEnumerator_Release(list);
    CoUninitialize();
    return used;
}
