# InteractUp Security Specification

## 1. Data Invariants
1. **Owner Integrity**: Every user-owned document (`users/{userId}`, `users/{userId}/private/*`, `users/{userId}/practiceSessions/*`, `circleRequests`, `eventRegistrations`, `startupIdeas`, `volunteerApplications`, `inquiries`) MUST enforce `uid`/`userId == request.auth.uid` on creation and preserve owner immutability on update.
2. **Privilege Isolation**: Users cannot self-assign `role: "admin"` or `role: "chapter_lead"` when creating their own `users/{userId}` document (`role == "student"` only on self-create), nor can they mutate their `role` field on update without admin privilege.
3. **PII Isolation**: User email addresses are stored exclusively in `users/{userId}/private/{docId}` with read/write restricted strictly to `isOwner(userId)` or `isAdmin()`.
4. **Status Integrity**: Request/application statuses (`circleRequests`, `volunteerApplications`, `inquiries`) must start at `'pending'` or `'new'` on creation; only admins may transition them to `'approved'` or `'reviewed'`.
5. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `issuedAt` timestamps must match `request.time`.

## 2. The "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. **Self-Role Escalation**: `POST /users/{uid}` with `role: "admin"`.
2. **Ghost Field Injection**: `POST /users/{uid}` with extra field `isVerified: true`.
3. **Cross-User Profile Hijack**: `UPDATE /users/{otherUid}` as signed-in non-admin.
4. **PII Snooping**: `GET /users/{otherUid}/private/info` as another user.
5. **Blanket User Scrape**: `LIST /users` without owner/admin authorization.
6. **Spoofed Practice Session**: `POST /users/{uid}/practiceSessions/s1` with `uid: "other_uid"`.
7. **Pre-Approved Circle Request**: `POST /circleRequests/r1` with `status: "approved"`.
8. **Fake Timestamp**: `POST /startupIdeas/i1` with `createdAt: "2020-01-01T00:00:00Z"`.
9. **Unauthorized Certificate Issuance**: `POST /certificates/c1` by a regular student.
10. **Oversized ID Poisoning**: `POST /startupIdeas/{200-char-id}` violating `isValidId()`.
11. **Unverified Admin Email Spoof**: Request with `email == adminEmail` and `email_verified == false`.
12. **Cross-User Request Listing**: `LIST /volunteerApplications` querying documents owned by another `userId`.
