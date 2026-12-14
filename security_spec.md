# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` (account profile, conversations, and messages) belongs solely to `userId` and is accessible only when `request.auth != null && request.auth.uid == userId && (request.auth.token.email_verified == true || request.auth.token.firebase.sign_in_provider == 'password')`.
2. **PII Isolation & Username Immutability**: User email, profile, username (`^(|[a-z0-9]{5,30})$`), and preferences live exclusively in `/users/{userId}` and can never be read or listed by any other user. `username` is immutable after creation.
3. **Referential & Path Consistency**:
   - `users/{userId}` document field `uid` must equal `userId` and `request.auth.uid`.
   - `conversations/{conversationId}` must have `id == conversationId` and `ownerId == userId == request.auth.uid`.
   - `messages/{messageId}` must have `id == messageId`, `ownerId == userId == request.auth.uid`, `conversationId == conversationId`, and its parent `/users/{userId}/conversations/{conversationId}` must exist (or be atomically created in the same batch via `existsAfter`).
4. **Immutable Ownership & Temporal Integrity**:
   - `uid`, `ownerId`, `id`, `conversationId`, and `createdAt` are immutable after creation.
   - `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
5. **Bounded Payloads & Strict Keys**:
   - Every write enforces exact required & allowed keys (`keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).
   - All strings, arrays (`attachmentNames` <= 4, `sources` <= 10), and document IDs (`^[a-zA-Z0-9_-]+$`, <= 128 chars) are strictly size-bounded.
6. **Locked Conversation Protection**:
   - Once a conversation has `isLocked == true`, messages cannot be created, updated, or deleted inside it until the owner unlocks the conversation (`isLocked: false`).

## 2. Adversarial "Dirty Dozen" Attack Payloads
1. **Cross-user read/list**: User B tries to `get` or `list` `/users/userA/conversations` -> `PERMISSION_DENIED`.
2. **Unverified email write**: User with `email_verified == false` tries to create `/users/{uid}` -> `PERMISSION_DENIED`.
3. **UID spoofing**: User A tries to write `ownerId: "userB"` inside `/users/userA/conversations/c1` -> `PERMISSION_DENIED`.
4. **Shadow/ghost field injection**: User A adds `{ isAdmin: true }` or `{ role: "superadmin" }` on create or update -> `PERMISSION_DENIED`.
5. **Client timestamp forgery**: User A sends `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` (`request.time`) -> `PERMISSION_DENIED`.
6. **ID poisoning**: User A attempts to create a conversation with doc ID `"../../admin/secret"` or 500-char string -> `PERMISSION_DENIED`.
7. **Orphaned message write**: User A writes a message under a non-existent `conversationId` -> `PERMISSION_DENIED`.
8. **Locked conversation mutation**: User A tries to add/edit/delete a message while parent conversation has `isLocked == true` -> `PERMISSION_DENIED`.
9. **Oversized content DoW**: User A sends a 100KB `content` string or 20 `attachmentNames` -> `PERMISSION_DENIED`.
10. **Immutable field tampering**: User A tries to alter `createdAt` or `ownerId` during an update -> `PERMISSION_DENIED`.
11. **Invalid enum value**: User A writes `role: "system"` or `theme: "neon"` -> `PERMISSION_DENIED`.
12. **Blanket collection enumeration**: User tries to list `/users` root collection -> `PERMISSION_DENIED`.
