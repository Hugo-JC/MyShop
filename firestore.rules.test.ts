/**
 * Phase 0 Rules Verification Spec for MyStore Firestore Rules.
 * Documents the 12 adversarial ("Dirty Dozen") assertions enforced by firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  {
    id: 1,
    name: "Privilege escalation on user creation (role: admin)",
    path: "/users/user_a",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Shadow field injection (extra unknown key)",
    path: "/users/user_a",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Cross-user PII read",
    path: "/users/user_b",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Cross-user wishlist write",
    path: "/users/user_b/wishlist/prod_tshirt",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Orphaned wishlist item without parent user profile",
    path: "/users/user_orphan/wishlist/prod_tshirt",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "ID poisoning attack (>128 chars / invalid characters)",
    path: "/users/user_a/wishlist/invalid..id!",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Unverified email write",
    path: "/carts/cart_1",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Spoofed client timestamp on createdAt/updatedAt",
    path: "/users/user_a/wishlist/prod_tshirt",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Immutable ownerId/createdAt mutation on update",
    path: "/carts/cart_1",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "Terminal cart state bypass after status == completed",
    path: "/carts/cart_completed",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Unbounded cart items array (> 50 items)",
    path: "/carts/cart_1",
    expected: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Blanket list query scraping on /users, /carts, or /stores",
    path: "/users",
    expected: "PERMISSION_DENIED",
  },
] as const
