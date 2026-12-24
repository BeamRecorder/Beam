#include <stdint.h>
#ifdef _WIN32
#include <windows.h>
uint64_t blood_disk_available(const char *path) {
    WCHAR local[32768];
    ULARGE_INTEGER available;
    if (!MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,path,-1,local,32768)) return UINT64_MAX;
    return GetDiskFreeSpaceExW(local,&available,NULL,NULL) ? available.QuadPart : UINT64_MAX;
}
#else
#include <sys/statvfs.h>
uint64_t blood_disk_available(const char *path) {
    struct statvfs fs;
    if (statvfs(path,&fs) || !fs.f_frsize || fs.f_bavail>UINT64_MAX/fs.f_frsize) return UINT64_MAX;
    return (uint64_t)fs.f_bavail * fs.f_frsize;
}
#endif
