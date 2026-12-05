# Belle Fragrances — Security Specification (Phase 0)

## 1. Data Invariants
1. **Catalog Integrity**: Only verified admins (`isAdmin()`) can create, edit, or delete `/products/{productId}` or `/site_settings/{settingId}`. All strings and arrays are strictly size-bounded.
2. **Order & Subcollection Ownership**: An `/orders/{orderId}` document contains PII (`customerEmail`, `customerPhone`, `shipping*`) and must never be readable or listable by unauthenticated users or other customers. Line items live in `/orders/{orderId}/items/{itemId}` and derive access from parent `/orders/{orderId}` via `get()`.
3. **Immutable Audit Timestamps**: `createdAt` is immutable on update and must equal `request.time` on creation; `updatedAt` must equal `request.time` on every write.
4. **Anti-Elevation**: Non-admin users cannot create orders with pre-set `paymentStatus: 'pago'` or `orderStatus: 'enviado'`, nor update order totals, payment statuses, or ownership fields.
5. **PII Isolation**: `/newsletter` and `/contact_messages` contain emails/phones and are readable only by `isAdmin()`. `/coupons` cannot be listed publicly to prevent coupon scraping.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on Product**: Create/update product with extra `isOfficialApproved: true` ghost key -> Blocked by `keys().hasOnly(...)`.
2. **Unverified Admin Email Spoof**: Write to `/products` with `email == 'nonhu2490@gmail.com'` and `email_verified == false` -> Blocked by `request.auth.token.email_verified == true`.
3. **ID Poisoning**: Create document at `/products/abc$../123` or 300-char ID -> Blocked by `isValidId()`.
4. **Price Manipulation on Order Update**: Customer updates their own order to set `total: 0.01` -> Blocked by `affectedKeys().hasOnly(['orderStatus', 'updatedAt'])`.
5. **Self-Mark Order as Paid**: Customer creates order with `paymentStatus: 'pago'` -> Blocked by `incoming().paymentStatus == 'pendente'`.
6. **PII Scraping on Orders List**: Authenticated customer executes `list` on `/orders` without `where('userId', '==', uid)` -> Blocked by `resource.data.userId == request.auth.uid`.
7. **Orphaned Order Item Creation**: Create `/orders/nonexistent/items/item1` -> Blocked by `exists(/databases/$(database)/documents/orders/$(orderId))`.
8. **Cross-Tenant Order Item Hijack**: Customer A tries to create item under Customer B's order -> Blocked by parent `get()` `userId == request.auth.uid`.
9. **Array Exhaustion Attack**: Product write with 200 items in `notesTop` -> Blocked by `data.notesTop.size() <= 8`.
10. **Self-Assigned Admin Privilege**: Normal user tries to write `/admins/{theirUid}` with `role: 'admin'` -> Blocked by `isAdmin()`.
11. **Coupon Scraping List Query**: Unauthenticated or customer user executes `list` on `/coupons` -> Blocked by `allow list: if isAdmin();`.
12. **Client Timestamp Forgery**: Create order with backdated `createdAt` -> Blocked by `incoming().createdAt == request.time`.
