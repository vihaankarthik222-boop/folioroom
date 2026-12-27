# FolioRoom Security Specification

## 1. Data Invariants

1. Every `DealRoom` document at `/dealRooms/{roomId}` belongs to a single verified Firebase Auth user (`ownerId == request.auth.uid`, `request.auth.token.email_verified == true`), its document ID matches `data.id`, and `data.folderId` is a valid Drive folder ID (allowing multiple users to independently index the same shared Drive folder without colliding).
2. Every `IndexedFile` document at `/dealRooms/{roomId}/files/{fileId}` must reference an existing parent `DealRoom` whose `ownerId == request.auth.uid`, and `data.roomId == roomId`, `data.ownerId == request.auth.uid`.
3. Every `SyncRun` document at `/dealRooms/{roomId}/syncRuns/{runId}` is an immutable audit log bound to an existing parent `DealRoom` owned by `request.auth.uid`. No client updates are permitted.
4. No personally identifiable information (email, phone, physical address) is stored in any Firestore document.
5. `ownerId`, `createdAt`, `folderId`, `roomId`, and `id` are immutable after creation; `createdAt` and `updatedAt`/`syncedAt` must equal `request.time`.
6. Every document ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
7. Every string and numeric field is bounded to prevent oversized writes.
8. Every `list` rule evaluates `resource.data.ownerId == request.auth.uid` (no blanket `isSignedIn()` reads).

## 2. Adversarial Payloads ("Dirty Dozen")

1. **Unauthenticated read on dealRooms**: `GET /dealRooms/abc123` with `auth = null` -> `PERMISSION_DENIED`.
2. **Cross-user room hijack**: User B attempts `GET /dealRooms/userARoom` where `ownerId == userA` -> `PERMISSION_DENIED`.
3. **Owner spoofing on create**: User B creates `/dealRooms/r1` with `ownerId: userA` -> `PERMISSION_DENIED`.
4. **Shadow field injection on create**: User A creates `/dealRooms/r1` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Unverified email write**: User A with `email_verified: false` attempts `CREATE /dealRooms/r1` -> `PERMISSION_DENIED`.
6. **Oversized ID poisoning**: User A attempts `CREATE /dealRooms/` with a 1,500-character ID -> `PERMISSION_DENIED`.
7. **Timestamp forgery**: User A creates `/dealRooms/r1` with client-supplied `createdAt: "2020-01-01"` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable field tampering on update**: User A updates `/dealRooms/r1` changing `folderId` or `ownerId` -> `PERMISSION_DENIED`.
9. **Value poisoning on whitelisted update key**: User A updates `/dealRooms/r1` setting `clientName: 12345` or 500-char string -> `PERMISSION_DENIED`.
10. **Orphaned file write**: User A creates `/dealRooms/nonexistent/files/f1` without a parent `DealRoom` -> `PERMISSION_DENIED`.
11. **Mutating immutable audit log**: User A attempts `UPDATE /dealRooms/r1/syncRuns/run1` -> `PERMISSION_DENIED`.
12. **Blanket list query scraping**: User B executes unscoped `LIST /dealRooms` without `where('ownerId', '==', userB)` -> `PERMISSION_DENIED`.
