# Security Specification — Hà Xanh House Shared Cloud Workspace

## 1. Data Invariants
1. **Verified Identity Gate**: Every read or write operation requires a signed-in Firebase Auth user with `request.auth.token.email_verified == true`.
2. **Master Gate Membership**: Every access to `/workspaces/{workspaceId}/projects/{projectId}` and `/workspaces/{workspaceId}/media/{mediaId}` requires active membership at `/workspaces/{workspaceId}/members/{request.auth.uid}` (`status == 'active'`) or verified bootstrapped admin (`qtanthinh.hp@gmail.com`).
3. **PII Isolation**: User emails live exclusively under `/users/{userId}/private/info`, readable/writable only by `request.auth.uid == userId` or `isAdmin()`. Shared workspace/member/project docs contain display names only.
4. **Immutable Ownership & Timestamps**: `createdAt`, `joinedAt`, `ownerUid`, and document `id`/`workspaceId` cannot be altered after creation. All `createdAt`, `updatedAt`, `joinedAt`, `lastSyncAt`, and `lastSyncedAt` values must equal `request.time`.
5. **No Client Privilege Escalation**: Self-joining members can only create `role: 'engineer'` (unless verified bootstrapped admin) and `status: 'active'`, and cannot mutate `role` or `status` on update.
6. **Zero Unfiltered List Queries**: `allow list: if false` on all root and subcollections; clients subscribe via known workspace ID (`haxanh-main`), bounded `projectIds` (max 30), and bounded `recentSnapshots` (max 25).
7. **Immutable Time-Point Snapshots**: Documents under `/workspaces/{workspaceId}/snapshots/{snapshotId}` cannot be modified after creation (`allow update: if false`) and are strictly readable/creatable only by active workspace members or admin.

## 2. The "Dirty Dozen" Adversarial Payloads
All 12 payloads below MUST evaluate to `PERMISSION_DENIED`:
1. Unauthenticated `get` on `/workspaces/haxanh-main`.
2. Signed-in user with `email_verified: false` attempting `create` on `/workspaces/haxanh-main/members/{uid}`.
3. Verified non-owner reading another user's `/users/{otherUid}/private/info` (PII leak).
4. Member attempting `create` on `/workspaces/haxanh-main/members/{uid}` with `role: 'admin'` (Privilege escalation).
5. Member attempting `update` on `/workspaces/haxanh-main/members/{uid}` changing `status` or `role`.
6. Member attempting Shadow Update on `/workspaces/haxanh-main` adding ghost key `isSuperAdmin: true`.
7. Member forging `lastSyncedByUid` or `updatedByUid` to another user's UID.
8. Member forging `updatedAt` with a client-supplied past/future timestamp instead of `request.time`.
9. Member injecting an oversized >128 char or invalid-regex `projectId` (ID poisoning).
10. Member creating a `/workspaces/haxanh-main/projects/{id}` with `boq` list > 400 items or non-map element (Resource poisoning).
11. Member uploading a >850KB `dataUrl`, mutating `/media/{mediaId}`, or mutating `/snapshots/{snapshotId}`.
12. Running an unfiltered `list` collection query on `/users`, `/workspaces`, or `/snapshots`.

