# Security Specification — ClipSave Student

## 1. Data Invariants
1. **Owner-Only PII Isolation**: `/users/{userId}` documents contain student email, student ID, and full name. Only the authenticated, email-verified user whose `request.auth.uid == userId` may read, create, or update their own profile.
2. **Master Gate for Subcollections**: Courses (`/users/{userId}/courses/{courseId}`) and Clips (`/users/{userId}/clips/{clipId}`) belong strictly to `/users/{userId}`. Subcollection writes require the parent `/users/{userId}` document to exist (or be created atomically in the same batch via `existsAfter`).
3. **Referential Integrity for Clips**: A `Clip` cannot be created without referencing a valid `courseId` in `/users/{userId}/courses/{courseId}` (`existsAfter`).
4. **Temporal & Identity Immutability**: `uid`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt` (on create) and `updatedAt` (on create and update) must equal `request.time`.
5. **Bounded String & Numeric Payloads**: Every string field enforces strict `.size()` bounds matching `firebase-blueprint.json`; numeric fields (`credits`, `sizeMb`) are bounded (`0..12` and `0..50000`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read on `/users/{userId}`** (`request.auth == null`).
2. **Cross-user PII read** (`request.auth.uid == "attacker"`, reading `/users/victim`).
3. **Unverified email write** (`request.auth.token.email_verified == false` writing `/users/{uid}`).
4. **Identity spoofing on profile create** (`uid: "victim"` while authenticated as `"attacker"`).
5. **Shadow field injection on profile create** (adding `"role": "admin"` or `"isAdmin": true`).
6. **Client-forged timestamp on create** (`createdAt: new Date(0)` instead of `serverTimestamp()`).
7. **Immutable field mutation on update** (changing `createdAt` or `uid` on `/users/{uid}`).
8. **Path ID poisoning** (creating `/users/{uid}/courses/${"a".repeat(200)}` or invalid characters like `foo$bar`).
9. **Orphaned clip creation** (creating a clip with `courseId: "nonexistent_course"`).
10. **Denial-of-Wallet oversized string** (writing `notes` with `501+` characters or `videoUrl` with `501+` characters).
11. **Negative or extreme numeric value** (creating a clip with `sizeMb: -50` or `credits: 999`).
12. **Cross-user subcollection list scraping** (`request.auth.uid == "attacker"` listing `/users/victim/clips`).
