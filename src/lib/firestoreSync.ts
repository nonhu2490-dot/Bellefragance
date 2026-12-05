import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { Coupon, Order, Product, SiteSettings } from '../types/store';

export async function syncCatalogToFirestore(
  products: Product[],
  coupons: Coupon[],
  settings: SiteSettings,
  orders: Order[],
): Promise<number> {
  let syncedCount = 0;

  for (const p of products.slice(0, 30)) {
    const ref = doc(db, 'products', p.id);
    const payload = {
      id: p.id,
      name: p.name.slice(0, 120),
      slug: p.slug.slice(0, 140),
      inspiration: p.inspiration.slice(0, 120),
      line: p.line,
      olfactoryFamily: p.olfactoryFamily.slice(0, 80),
      description: p.description.slice(0, 1200),
      volume: p.volume.slice(0, 30),
      price: p.price,
      ...(p.compareAtPrice !== undefined ? { compareAtPrice: p.compareAtPrice } : {}),
      stock: Math.floor(p.stock),
      active: p.active,
      featured: p.featured,
      bestseller: p.bestseller,
      isNew: p.isNew,
      imageUrl: p.imageUrl.slice(0, 500),
      notesTop: p.notesTop.slice(0, 8),
      notesHeart: p.notesHeart.slice(0, 8),
      notesBase: p.notesBase.slice(0, 8),
      usageRecommendation: (p.usageRecommendation || '').slice(0, 400),
      intensity: (p.intensity || '').slice(0, 60),
      fixation: (p.fixation || '').slice(0, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(ref, payload);
      syncedCount += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${p.id}`);
    }
  }

  for (const c of coupons.slice(0, 20)) {
    const ref = doc(db, 'coupons', c.id);
    try {
      await setDoc(ref, {
        id: c.id,
        code: c.code.slice(0, 40),
        discountType: c.discountType,
        discountValue: c.discountValue,
        minOrderValue: c.minOrderValue,
        maxUses: Math.floor(c.maxUses),
        usedCount: Math.floor(c.usedCount),
        expiresAt: c.expiresAt.slice(0, 40),
        active: c.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedCount += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `coupons/${c.id}`);
    }
  }

  try {
    await setDoc(doc(db, 'site_settings', 'default'), {
      id: 'default',
      brandName: settings.brandName.slice(0, 80),
      slogan: settings.slogan.slice(0, 180),
      heroTitle: settings.heroTitle.slice(0, 180),
      heroSubtitle: settings.heroSubtitle.slice(0, 400),
      heroCtaText: settings.heroCtaText.slice(0, 60),
      whatsappNumber: settings.whatsappNumber.slice(0, 30),
      whatsappMessage: settings.whatsappMessage.slice(0, 300),
      instagramHandle: settings.instagramHandle.slice(0, 60),
      primaryColor: settings.primaryColor.slice(0, 20),
      accentColor: settings.accentColor.slice(0, 20),
      freeShippingThreshold: settings.freeShippingThreshold,
      flatShippingFee: settings.flatShippingFee,
      infinitePayHandle: settings.infinitePayHandle.slice(0, 80),
      seoTitle: settings.seoTitle.slice(0, 140),
      seoDescription: settings.seoDescription.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    syncedCount += 1;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_settings/default');
  }

  for (const o of orders.slice(0, 20)) {
    try {
      await setDoc(doc(db, 'orders', o.id), {
        id: o.id,
        orderNumber: o.orderNumber.slice(0, 32),
        channel: o.channel,
        customerName: o.customerName.slice(0, 120),
        customerEmail: o.customerEmail.slice(0, 160),
        customerPhone: o.customerPhone.slice(0, 40),
        shippingMethod: o.shippingMethod.slice(0, 80),
        shippingCost: o.shippingCost,
        discountAmount: o.discountAmount,
        subtotal: o.subtotal,
        total: o.total,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        orderStatus: o.orderStatus,
        itemCount: Math.max(1, o.itemCount),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      for (const item of o.items.slice(0, 20)) {
        await setDoc(doc(db, 'orders', o.id, 'items', item.id), {
          id: item.id,
          orderId: o.id,
          productId: item.productId,
          productName: item.productName.slice(0, 120),
          volume: item.volume.slice(0, 30),
          quantity: Math.max(1, item.quantity),
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
        });
      }
      syncedCount += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `orders/${o.id}`);
    }
  }

  return syncedCount;
}

export async function fetchPublicFirestoreProducts(): Promise<Product[] | null> {
  try {
    const q = query(collection(db, 'products'), limit(40));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs.map((d) => d.data() as Product);
  } catch {
    return null;
  }
}
