# Security Specification — MyStore Firestore Rules

## 1. Data Invariants

1. A `UserProfile` (`/users/{userId}`) can only be read, created, or updated by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or an administrator. Self-assigned `role: "admin"` is forbidden on user creation.
2. A `WishlistItem` (`/users/{userId}/wishlist/{productId}`) cannot exist without its parent `/users/{userId}` document, must match `isValidId(userId)` and `isValidId(productId)`, and must keep `ownerId == request.auth.uid` immutable.
3. A `CartSession` (`/carts/{cartId}`) is scoped to `ownerId == request.auth.uid`, caps `items` at 50 entries, validates `status` transitions (locking terminal `"completed"` carts for non-admins), and never exposes PII to other users.
4. A `StoreTheme` (`/stores/{storeSlug}`) allows single-document public `get` for active stores while blocking arbitrary collection `list` scraping by non-admins and restricting all writes to verified administrators.
5. All timestamps (`createdAt`, `updatedAt`) MUST equal `request.time`; `createdAt` and `ownerId`/`uid` are immutable after creation.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)

1. **Privilege Escalation on Signup**: `POST /users/{uid}` with `role: "admin"` by non-admin.
2. **Shadow Field Injection**: `POST /users/{uid}` with extra field `isVerified: true`.
3. **Cross-User PII Read**: Authenticated user A reading `/users/{userB}`.
4. **Cross-User Wishlist Write**: Authenticated user A writing `/users/{userB}/wishlist/prod_1` with `ownerId: userA`.
5. **Orphaned Wishlist Item**: Writing `/users/{uid}/wishlist/prod_1` before `/users/{uid}` exists.
6. **ID Poisoning Attack**: Writing `/users/{uid}/wishlist/${"x".repeat(1500)}` (> 128 chars or invalid chars).
7. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `create` on `/users/{uid}` or `/carts/{cartId}`.
8. **Spoofed Timestamp**: Writing `createdAt` or `updatedAt` with a client timestamp instead of `request.time`.
9. **Immutable Owner Mutation**: Updating `/carts/{cartId}` with `affectedKeys` modifying `ownerId` or `createdAt`.
10. **Terminal State Bypass**: Non-admin updating `/carts/{cartId}` after `status == "completed"`.
11. **Unbounded Array / Denial of Wallet**: Writing `items` with 51+ entries or invalid non-map elements into `/carts/{cartId}`.
12. **Blanket Query Scraping**: Non-admin executing unfiltered `list` across `/users`, `/carts`, or `/stores`.
