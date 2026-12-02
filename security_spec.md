# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity Integrity**: Every user-owned document (`posts`, `comments`, `follows`, `game_scores`, `ad_campaigns`, `blocked_users`, `reports`) must set its owner/author/reporter UID to `request.auth.uid` on creation and never allow transferring ownership on update.
2. **PII Isolation**: User email, currency preference, payout status, and internal role live strictly inside `/users_private/{userId}` which is readable and writable only by `userId == request.auth.uid` or verified admin (`plutofx12001@gmail.com`). Public profiles at `/public_profiles/{userId}` contain zero PII.
3. **Role Protection**: No user can self-assign `role: "admin"` in `/users_private/{userId}` or `isVerifiedCreator: true` in `/public_profiles/{userId}` during creation or update.
4. **Relational Existence**: Likes, comments, and community memberships verify parent document existence via `exists()` before creation; messages verify `request.auth.uid in get(.../conversations/{convId}).data.participantIds`.
5. **Terminal State Locking**: Once a moderation report reaches `status: "resolved"` or an ad campaign reaches `status: "archived"`, further non-admin updates are blocked.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on update.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: `POST /users_private/user123` with `{"uid":"user123","role":"admin",...}` -> Rejected by `incoming().role == 'member'`.
2. **Verified Creator Spoofing**: `PATCH /public_profiles/user123` adding `"isVerifiedCreator": true` -> Rejected by `affectedKeys().hasOnly(...)` and `incoming().isVerifiedCreator == existing().isVerifiedCreator`.
3. **Ghost Field Shadow Update**: `POST /posts/p1` with extra key `"promoted": true` -> Rejected by `data.keys().hasOnly(...)`.
4. **Author Spoofing**: `POST /posts/p2` by `userA` with `"authorId": "userB"` -> Rejected by `incoming().authorId == request.auth.uid`.
5. **Cross-User PII Read**: `GET /users_private/userB` by `userA` -> Rejected by `isOwner(userId) || isAdmin()`.
6. **Unverified Email Write**: `POST /posts/p3` with `email_verified: false` -> Rejected by `isVerified()`.
7. **ID Poisoning**: `POST /posts/aaaa...200chars` -> Rejected by `isValidId(postId)`.
8. **Timestamp Backdating**: `POST /posts/p4` with `"createdAt": "2020-01-01T00:00:00Z"` -> Rejected by `incoming().createdAt == request.time`.
9. **Orphaned Comment**: `POST /posts/nonexistent/comments/c1` -> Rejected by `exists(/databases/$(database)/documents/posts/$(postId))`.
10. **Non-Participant Conversation Snooping**: `GET /conversations/conv1` by user not in `participantIds` -> Rejected by `request.auth.uid in existing().participantIds`.
11. **Report Resolution Tampering**: `PATCH /reports/r1` by non-admin setting `"status": "resolved"` -> Rejected by `isAdmin()`.
12. **Self-Follow Abuse**: `POST /follows/f1` with `followerId == targetId` -> Rejected by `incoming().targetId != request.auth.uid`.
