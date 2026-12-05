/**
 * Belle Fragrances — Phase 0 Security Rules Verification Spec
 * Documents automated verification test cases for the Dirty Dozen payloads against firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Product',
    collection: 'products/test-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'test-1', name: 'Ghost', isVerified: true },
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof',
    collection: 'products/test-2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { auth: { email: 'nonhu2490@gmail.com', email_verified: false } },
  },
  {
    id: 3,
    name: 'Path Variable ID Poisoning',
    collection: 'products/invalid$id..slash',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'invalid$id..slash' },
  },
  {
    id: 4,
    name: 'Customer Order Total Tampering',
    collection: 'orders/order-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { total: 0.01 },
  },
  {
    id: 5,
    name: 'Customer Pre-Paid Order Spoofing',
    collection: 'orders/order-2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { paymentStatus: 'pago', orderStatus: 'pago' },
  },
  {
    id: 6,
    name: 'Unscoped Orders Collection Scraping',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { query: 'unscoped_list' },
  },
  {
    id: 7,
    name: 'Orphaned Order Item Write',
    collection: 'orders/missing-order/items/item-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'item-1', orderId: 'missing-order' },
  },
  {
    id: 8,
    name: 'Cross-Tenant Order Item Hijack',
    collection: 'orders/victim-order/items/item-2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'item-2', orderId: 'victim-order', actorUid: 'attacker' },
  },
  {
    id: 9,
    name: 'Unbounded Array Resource Exhaustion',
    collection: 'products/test-9',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { notesTop: Array.from({ length: 50 }, (_, i) => `note-${i}`) },
  },
  {
    id: 10,
    name: 'Self-Assigned Admin Escalation',
    collection: 'admins/attacker-uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker-uid', role: 'admin' },
  },
  {
    id: 11,
    name: 'Unauthorized Coupon Scraping',
    collection: 'coupons',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { actorRole: 'guest' },
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery',
    collection: 'orders/order-12',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
];
