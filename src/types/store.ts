export type FragranceLine = 'Feminina' | 'Masculina' | 'Unissex';

export type PaymentMethod =
  | 'infinitepay_pix'
  | 'infinitepay_card'
  | 'pdv_cash'
  | 'pdv_pix'
  | 'pdv_card';

export type PaymentStatus = 'pendente' | 'pago' | 'cancelado';
export type OrderStatus = 'pendente' | 'pago' | 'enviado' | 'entregue' | 'cancelado';

export interface Product {
  id: string;
  name: string;
  slug: string;
  inspiration: string;
  line: FragranceLine;
  tags: FragranceLine[];
  olfactoryFamily: string;
  description: string;
  volume: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  active: boolean;
  featured: boolean;
  bestseller: boolean;
  isNew: boolean;
  imageUrl: string;
  gallery?: string[];
  notesTop: string[];
  notesHeart: string[];
  notesBase: string[];
  usageRecommendation: string;
  intensity: string;
  fixation: string;
  reviews?: {
    id: string;
    author: string;
    city: string;
    rating: number;
    comment: string;
    date: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  volume: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string;
  channel: 'online' | 'pdv';
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerDocument?: string;
  shippingCep?: string;
  shippingStreet?: string;
  shippingNumber?: string;
  shippingComplement?: string;
  shippingNeighborhood?: string;
  shippingCity?: string;
  shippingState?: string;
  shippingMethod: string;
  shippingCost: number;
  couponCode?: string;
  discountAmount: number;
  subtotal: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  infinitePayUrl?: string;
  infinitePayNsu?: string;
  checkoutMode?: 'live' | 'sandbox';
  items: OrderItem[];
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderValue: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  id: string;
  brandName: string;
  slogan: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaText: string;
  heroImageUrl: string;
  whatsappNumber: string;
  whatsappMessage: string;
  instagramHandle: string;
  primaryColor: string;
  accentColor: string;
  freeShippingThreshold: number;
  flatShippingFee: number;
  infinitePayHandle: string;
  seoTitle: string;
  seoDescription: string;
  updatedAt: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  readTime: string;
  publishedAt: string;
  imageUrl: string;
  excerpt: string;
  content: string[];
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface DeliveryDraft {
  customerName: string;
  customerPhone: string;
  shippingCep: string;
  shippingStreet: string;
  shippingNumber: string;
  shippingComplement: string;
  shippingNeighborhood: string;
  shippingCity: string;
  shippingState: string;
  shippingMethod: string;
}

export interface CorreiosOption {
  code: 'LOCAL' | 'PAC' | 'SEDEX';
  service: string;
  carrier: string;
  price: number;
  originalPrice: number;
  freeApplied: boolean;
  minDays: number;
  maxDays: number;
  deliveryText: string;
  regionLabel: string;
}

