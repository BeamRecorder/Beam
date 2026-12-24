# blood_disk 0.1.0

`available(path)` returns bytes available to the caller on the filesystem of an existing directory, or None when unknown. POSIX uses statvfs and Windows uses GetDiskFreeSpaceExW. The function borrows a UTF-8 path and retains no handles. This is a preflight measurement, not a reservation. The [session host](../../../engine/blood-host/sessions/prepare.blood) checks it at preparation and before each segment.
