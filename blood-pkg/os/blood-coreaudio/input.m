#import <AVFoundation/AVFoundation.h>
#import <ScreenCaptureKit/ScreenCaptureKit.h>
#import <CoreMedia/CoreMedia.h>
#include <math.h>
#import <CoreAudio/CoreAudio.h>
#import <AudioToolbox/AudioToolbox.h>
static BOOL hasInput(AudioDeviceID uid) {
    AudioObjectPropertyAddress addr = {kAudioDevicePropertyStreams,kAudioDevicePropertyScopeInput,kAudioObjectPropertyElementMain};
    UInt32 size = 0;
    return AudioObjectGetPropertyDataSize(uid,&addr,0,NULL,&size)==noErr && size>=sizeof(AudioStreamID);
}

static NSString *deviceString(AudioDeviceID uid, AudioObjectPropertySelector key) {
    AudioObjectPropertyAddress addr = {key,kAudioObjectPropertyScopeGlobal,kAudioObjectPropertyElementMain};
    CFStringRef result = NULL;
    UInt32 size = sizeof result;
    if (AudioObjectGetPropertyData(uid,&addr,0,NULL,&size,&result)!=noErr) return nil;
    return CFBridgingRelease(result);
}

static NSArray<NSNumber *> *inputs(void) {
    AudioObjectPropertyAddress addr = {kAudioHardwarePropertyDevices,kAudioObjectPropertyScopeGlobal,kAudioObjectPropertyElementMain};
    UInt32 size = 0;
    if (AudioObjectGetPropertyDataSize(kAudioObjectSystemObject,&addr,0,NULL,&size)!=noErr || size>65536) return nil;
    NSMutableData *data = [NSMutableData dataWithLength:size];
    if (AudioObjectGetPropertyData(kAudioObjectSystemObject,&addr,0,NULL,&size,data.mutableBytes)!=noErr) return nil;
    const AudioDeviceID *devices = data.bytes;
    NSMutableArray *result = [NSMutableArray array];
    for (size_t i=0;i<size/sizeof *devices;i++) if (hasInput(devices[i])) [result addObject:@(devices[i])];
    return result;
}

int32_t blood_ca_list(uint8_t *out,size_t cap) {
    @autoreleasepool {
        NSArray *devices=inputs();
        if (!devices) return -1;
        size_t used=0;
        for (NSNumber *item in devices) {
            NSString *uid=deviceString(item.unsignedIntValue,kAudioDevicePropertyDeviceUID);
            NSString *label=deviceString(item.unsignedIntValue,kAudioObjectPropertyName);
            if (!uid.length) continue;
            for (NSString *s in @[uid,label.length?label:uid]) {
                const char *p=s.UTF8String;
                if (!p || strlen(p)+1>cap-used) return -1;
                memcpy(out+used,p,strlen(p)+1);
                used+=strlen(p)+1;
            }
        }
        return (int32_t)used;
    }
}



#define CAP 768000
API_AVAILABLE(macos(13.0))
@interface BeamAudioInput : NSObject <SCStreamOutput, SCStreamDelegate> {
@public
    NSCondition *lock;
    AVAudioEngine *engine;
    AVAudioConverter *converter;
    AVAudioFormat *output;
    SCStream *stream;
    BOOL failed, meter, tapped, micMeter;
    size_t pos, used;
    double peak;
    unsigned char fifo[CAP];
}
- (void)accept:(AVAudioPCMBuffer *)block;
- (void)stop;
@end

@implementation BeamAudioInput
- (void)lost {
    [lock lock];
    failed = YES;
    [lock broadcast];
    [lock unlock];
}
- (void)stream:(SCStream *)sender didStopWithError:(NSError *)error { [self lost]; }
- (void)stream:(SCStream *)sender didOutputSampleBuffer:(CMSampleBufferRef)sample ofType:(SCStreamOutputType)type {
    if (type != SCStreamOutputTypeAudio || !CMSampleBufferDataIsReady(sample)) return;
    CMItemCount n = CMSampleBufferGetNumSamples(sample);
    if (n <= 0 || n > 96000) { [self lost]; return; }
    CMAudioFormatDescriptionRef desc = CMSampleBufferGetFormatDescription(sample);
    AVAudioFormat *format = desc ? [[AVAudioFormat alloc] initWithCMAudioFormatDescription:desc] : nil;
    AVAudioPCMBuffer *buffer = format ? [[AVAudioPCMBuffer alloc] initWithPCMFormat:format frameCapacity:(uint32_t)n] : nil;
    if (!buffer) { [self lost]; return; }
    buffer.frameLength = (uint32_t)n;
    if (CMSampleBufferCopyPCMDataIntoAudioBufferList(sample,0,(int32_t)n,buffer.mutableAudioBufferList)) {
        [self lost];
        return;
    }
    [self accept:buffer];
}
- (void)accept:(AVAudioPCMBuffer *)block {
    if (block.format.sampleRate < 8000 || block.frameLength > 96000) { [self lost]; return; }
    if (!converter || ![converter.inputFormat isEqual:block.format]) {
        converter = [[AVAudioConverter alloc] initFromFormat:block.format toFormat:output];
        if (!converter) { [self lost]; return; }
    }
    uint32_t room = (uint32_t)ceil(block.frameLength*48000.0/block.format.sampleRate)+256;
    AVAudioPCMBuffer *pcm = [[AVAudioPCMBuffer alloc] initWithPCMFormat:output frameCapacity:room];
    if (!pcm) { [self lost]; return; }
    __block BOOL sent = NO;
    AVAudioConverterOutputStatus status = [converter convertToBuffer:pcm error:NULL
        withInputFromBlock:^AVAudioBuffer *(AVAudioPacketCount requested, AVAudioConverterInputStatus *state) {
            if (sent) { *state = AVAudioConverterInputStatus_NoDataNow; return nil; }
            sent = YES;
            *state = AVAudioConverterInputStatus_HaveData;
            return block;
        }];
    if (status == AVAudioConverterOutputStatus_Error) { [self lost]; return; }
    if (!pcm.frameLength) return;
    const float *samples = pcm.floatChannelData[0];
    size_t n = pcm.frameLength * 8;
    [lock lock];
    if (meter) {
        if (micMeter) {
            size_t take = MIN(n,1024);
            memmove(fifo,fifo+take,1024-take);
            memcpy(fifo+1024-take,(const uint8_t *)samples+n-take,take);
        }
        peak = 0;
        for (size_t i=0;i<n/4;i++)
            if (isfinite(samples[i])) peak = fmin(1.0,fmax(peak,fabsf(samples[i])));
    } else if (n > CAP-used) {
        failed = YES;
    } else {
        size_t tail = (pos+used)%CAP;
        size_t a = MIN(n,CAP-tail);
        memcpy(fifo+tail,samples,a);
        memcpy(fifo,(const uint8_t *)samples+a,n-a);
        used += n;
    }
    [lock signal];
    [lock unlock];
}
- (void)stop {
    if (tapped) [engine.inputNode removeTapOnBus:0];
    [engine stop];
    [stream removeStreamOutput:self type:SCStreamOutputTypeAudio error:NULL];
    [stream stopCaptureWithCompletionHandler:nil];
    stream = nil;
}
@end

static BOOL waitFor(dispatch_semaphore_t sem) {
    return dispatch_semaphore_wait(sem,dispatch_time(DISPATCH_TIME_NOW,10*NSEC_PER_SEC)) == 0;
}

API_AVAILABLE(macos(13.0))
static BOOL systemInput(BeamAudioInput *s) {
    dispatch_semaphore_t listed = dispatch_semaphore_create(0);
    __block SCDisplay *display = nil;
    [SCShareableContent getShareableContentExcludingDesktopWindows:YES onScreenWindowsOnly:YES
        completionHandler:^(SCShareableContent *content,NSError *error) {
            display = content.displays.firstObject;
            dispatch_semaphore_signal(listed);
        }];
    if (!waitFor(listed) || !display) return NO;
    SCContentFilter *filter = [[SCContentFilter alloc] initWithDisplay:display excludingWindows:@[]];
    SCStreamConfiguration *cfg = [SCStreamConfiguration new];
    cfg.capturesAudio = YES;
    cfg.sampleRate = 48000;
    cfg.channelCount = 2;
    cfg.width = 2;
    cfg.height = 2;
    cfg.minimumFrameInterval = CMTimeMake(1,1);
    s->stream = [[SCStream alloc] initWithFilter:filter configuration:cfg delegate:s];
    dispatch_queue_t q = dispatch_queue_create("blood.audio",DISPATCH_QUEUE_SERIAL);
    if (![s->stream addStreamOutput:s type:SCStreamOutputTypeAudio sampleHandlerQueue:q error:NULL]) return NO;
    dispatch_semaphore_t started = dispatch_semaphore_create(0);
    __block BOOL ok = NO;
    [s->stream startCaptureWithCompletionHandler:^(NSError *err) {
        ok = err == nil;
        dispatch_semaphore_signal(started);
    }];
    return waitFor(started) && ok;
}

API_AVAILABLE(macos(13.0))
static BOOL microphone(BeamAudioInput *s,const char *device) {
    if ([AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio] != AVAuthorizationStatusAuthorized) return NO;
    s->engine = [AVAudioEngine new];
    AVAudioInputNode *node = s->engine.inputNode;
    if (device && *device) {
        NSString *uid = [NSString stringWithUTF8String:device];
        AudioDeviceID selected = kAudioObjectUnknown;
        for (NSNumber *entry in inputs()) {
            if ([deviceString(entry.unsignedIntValue,kAudioDevicePropertyDeviceUID) isEqualToString:uid]) {
                selected = entry.unsignedIntValue;
                break;
            }
        }
        if (selected == kAudioObjectUnknown || !node.audioUnit ||
            AudioUnitSetProperty(node.audioUnit,kAudioOutputUnitProperty_CurrentDevice,kAudioUnitScope_Global,
                0,&selected,sizeof selected)!=noErr) return NO;
    }
    AVAudioFormat *fmt = [node outputFormatForBus:0];
    if (!fmt.channelCount || fmt.sampleRate <= 0) return NO;
    __weak BeamAudioInput *weak = s;
    [node installTapOnBus:0 bufferSize:1024 format:fmt block:^(AVAudioPCMBuffer *buffer, AVAudioTime *time) {
        @autoreleasepool { [weak accept:buffer]; }
    }];
    s->tapped = YES;
    return [s->engine startAndReturnError:NULL];
}

uint64_t blood_ca_open(uint32_t source,const char *device) {
    @autoreleasepool {
        if (@available(macOS 13.0,*)) {
            BeamAudioInput *s = [BeamAudioInput new];
            s->meter = source >= 2;
            s->micMeter = source == 3;
            s->lock = [NSCondition new];
            s->output = [[AVAudioFormat alloc] initWithCommonFormat:AVAudioPCMFormatFloat32
                sampleRate:48000 channels:2 interleaved:YES];
            if ((source == 1 || source == 2) ? systemInput(s) : microphone(s,device)) return (uintptr_t)(__bridge_retained void *)s;
            [s stop];
        }
        return 0;
    }
}

int32_t blood_ca_read(uint64_t handle,uint8_t *out,size_t len) {
    @autoreleasepool {
        if (@available(macOS 13.0,*)) {
            BeamAudioInput *s = (__bridge BeamAudioInput *)(void *)(uintptr_t)handle;
            if (!s || !out || !len || len%8 || len>CAP) return -1;
            if (s->meter) {
                if (!s->micMeter || len!=1024) return -1;
                [s->lock lock];
                BOOL failed = s->failed;
                if (!failed) memcpy(out,s->fifo,len);
                [s->lock unlock];
                return failed ? -1 : 0;
            }
            NSDate *end = [NSDate dateWithTimeIntervalSinceNow:2];
            [s->lock lock];
            while (s->used<len && !s->failed) if (![s->lock waitUntilDate:end]) break;
            BOOL ok = !s->failed && s->used>=len;
            if (ok) {
                size_t a=MIN(len,CAP-s->pos);
                memcpy(out,s->fifo+s->pos,a);
                memcpy(out+a,s->fifo,len-a);
                s->pos=(s->pos+len)%CAP;
                s->used-=len;
            }
            [s->lock unlock];
            return ok?0:-1;
        }
        return -1;
    }
}

double blood_ca_level(uint64_t handle) {
    if (@available(macOS 13.0,*)) {
        BeamAudioInput *s = (__bridge BeamAudioInput *)(void *)(uintptr_t)handle;
        if (!s) return 0;
        [s->lock lock];
        double result = s->failed ? -1 : s->peak;
        [s->lock unlock];
        return result;
    }
    return -1;
}

void blood_ca_close(uint64_t handle) {
    @autoreleasepool {
        if (@available(macOS 13.0,*)) {
            BeamAudioInput *s = (__bridge_transfer BeamAudioInput *)(void *)(uintptr_t)handle;
            [s stop];
        }
    }
}
