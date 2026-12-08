# Security Specification — CodeMentor AI Firestore Rules

## Data Invariants
1. A `users/{userId}` document may only be created, read, or updated by the authenticated user whose `request.auth.uid == userId` and `email_verified == true`.
2. Every `reviews`, `studySessions`, and `practiceAttempts` document must carry `ownerId == request.auth.uid` on creation, and `ownerId` and `createdAt` are immutable across updates.
3. All timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
4. Once a `reviews/{reviewId}` reaches `status == 'resolved'` or a `practiceAttempts/{attemptId}` reaches `passed == true`, its terminal outcome is locked against client downgrade.
5. No blanket `list` queries are permitted; `allow list` strictly requires `resource.data.ownerId == request.auth.uid`.
6. Document IDs are bounded to `^[a-zA-Z0-9_\-]+$` (max 128 chars) and all strings/arrays have explicit size bounds.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/user123`.
2. Unverified email user creating `/reviews/rev1` (`email_verified == false`).
3. Cross-user profile read/write (`/users/otherUid` by `attackerUid`).
4. Identity spoofing on create (`/reviews/rev1` with `ownerId: "victimUid"`).
5. Shadow field injection on create (`/users/uid` with `isAdmin: true`).
6. Ghost field injection on update (`/reviews/rev1` updating `ownerId`).
7. Client-forged timestamp on create (`createdAt` != `request.time`).
8. Terminal state downgrade (`/reviews/rev1` changing `status` from `'resolved'` back to `'in_progress'`).
9. Oversized code snippet (>16,000 chars) or oversized document ID (>128 chars).
10. Unbounded array injection (`mistakeCategories` with >12 elements or non-string first element).
11. Invalid enum injection (`language: "rust"` or `skillLevel: "godmode"`).
12. Cross-tenant list query without `ownerId == request.auth.uid` constraint.
