import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { put } from '@vercel/blob';
import express, { NextFunction, Request, Response } from 'express';
import {
  BLOG_POSTS,
  DEFAULT_SITE_SETTINGS,
  INITIAL_COUPONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
} from '../data/catalog';
import {
  calculateCorreiosOptions,
  normalizeCep,
  resolveSelectedCorreiosOption,
} from '../lib/correios';
import {
  ContactMessage,
  Coupon,
  NewsletterSubscriber,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  SiteSettings,
} from '../types/store';

interface AdminCredentialRecord {
  email: string;
  salt: string;
  hash: string;
  claimedAt: string;
}

interface StoreState {
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  settings: SiteSettings;
  newsletter: NewsletterSubscriber[];
  contactMessages: ContactMessage[];
  adminCredential: AdminCredentialRecord | null;
}

const STATE_FILE = path.resolve('/tmp', 'belle-fragrances-state.json');
const UPLOAD_DIR = path.resolve('/tmp', 'belle-fragrances-uploads');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const OWNER_GOOGLE_EMAIL = 'nonhu2490@gmail.com';

function createInitialState(): StoreState {
  return {
    products: structuredClone(INITIAL_PRODUCTS),
    orders: structuredClone(INITIAL_ORDERS),
    coupons: structuredClone(INITIAL_COUPONS),
    settings: structuredClone(DEFAULT_SITE_SETTINGS),
    newsletter: [],
    contactMessages: [],
    adminCredential: null,
  };
}

function loadState(): StoreState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreState>;
      const initial = createInitialState();
      return {
        products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : initial.products,
        orders: Array.isArray(parsed.orders) ? parsed.orders : initial.orders,
        coupons: Array.isArray(parsed.coupons) ? parsed.coupons : initial.coupons,
        settings: parsed.settings ? { ...initial.settings, ...parsed.settings } : initial.settings,
        newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
        contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
        adminCredential: parsed.adminCredential ?? null,
      };
    }
  } catch {
    // Fall back to fresh initial state if state file is unavailable or corrupted
  }
  return createInitialState();
}

let state: StoreState = loadState();

function persistState(): void {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only environments; memory state stays active
  }
}

function safeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function signToken(payload: Record<string, unknown>, ttlSeconds = 43200): string {
  const body = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!safeCompareStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function signSandboxConfirmToken(orderId: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`sandbox:${orderId}`).digest('hex');
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({ error: 'Sessão administrativa expirada ou inválida.' });
    return;
  }
  next();
}

function resolveBaseUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function isValidImageUrl(url: string): boolean {
  if (url.startsWith('/src/assets/') || url.startsWith('/assets/') || url.startsWith('/api/uploads/')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  // Public bootstrap endpoint (catalog, public site settings, journal posts)
  app.get('/api/bootstrap', (_req, res) => {
    res.json({
      products: state.products.filter((p) => p.active),
      allProductsCount: state.products.length,
      settings: state.settings,
      blogPosts: BLOG_POSTS,
    });
  });

  // Public coupon validation
  app.post('/api/coupons/validate', (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const subtotal = typeof req.body?.subtotal === 'number' ? req.body.subtotal : 0;

    if (!code) {
      res.status(400).json({ error: 'Informe um código de cupom.' });
      return;
    }

    const coupon = state.coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!coupon) {
      res.status(404).json({ error: 'Cupom não encontrado ou inativo.' });
      return;
    }

    const nowDate = new Date().toISOString().slice(0, 10);
    if (coupon.expiresAt < nowDate) {
      res.status(400).json({ error: 'Este cupom está expirado.' });
      return;
    }
    if (coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ error: 'Limite de usos deste cupom atingido.' });
      return;
    }
    if (subtotal < coupon.minOrderValue) {
      res.status(400).json({
        error: `Pedido mínimo de R$ ${coupon.minOrderValue.toFixed(2).replace('.', ',')} para este cupom.`,
      });
      return;
    }

    const discountAmount =
      coupon.discountType === 'percentage'
        ? Number(((subtotal * coupon.discountValue) / 100).toFixed(2))
        : Math.min(subtotal, coupon.discountValue);

    res.json({
      valid: true,
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      },
      discountAmount,
    });
  });

  // Newsletter signup
  app.post('/api/newsletter', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    const exists = state.newsletter.some((s) => s.email === email);
    if (!exists) {
      state.newsletter.unshift({
        id: `news-${crypto.randomUUID().slice(0, 8)}`,
        email,
        createdAt: new Date().toISOString(),
      });
      persistState();
    }
    res.json({ ok: true });
  });

  // Contact form submission
  app.post('/api/contact', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!name || !email || !subject || !message) {
      res.status(400).json({ error: 'Preencha todos os campos obrigatórios.' });
      return;
    }

    const entry: ContactMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      name: name.slice(0, 120),
      email: email.slice(0, 160),
      phone: phone.slice(0, 40),
      subject: subject.slice(0, 160),
      message: message.slice(0, 2000),
      createdAt: new Date().toISOString(),
    };
    state.contactMessages.unshift(entry);
    persistState();
    res.json({ ok: true, id: entry.id });
  });

  // InfinitePay Checkout Creation
  app.post('/api/checkout/infinitepay', async (req, res) => {
    const body = req.body ?? {};
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
    const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    const customerDocument = typeof body.customerDocument === 'string' ? body.customerDocument.trim() : '';
    const shippingCep = typeof body.shippingCep === 'string' ? body.shippingCep.trim() : '';
    const shippingStreet = typeof body.shippingStreet === 'string' ? body.shippingStreet.trim() : '';
    const shippingNumber = typeof body.shippingNumber === 'string' ? body.shippingNumber.trim() : '';
    const shippingComplement = typeof body.shippingComplement === 'string' ? body.shippingComplement.trim() : '';
    const shippingNeighborhood = typeof body.shippingNeighborhood === 'string' ? body.shippingNeighborhood.trim() : '';
    const shippingCity = typeof body.shippingCity === 'string' ? body.shippingCity.trim() : '';
    const shippingState = typeof body.shippingState === 'string' ? body.shippingState.trim() : '';
    const shippingMethod = typeof body.shippingMethod === 'string' ? body.shippingMethod.trim() : 'Entrega Padrão';
    const paymentMethod: PaymentMethod =
      body.paymentMethod === 'infinitepay_card' ? 'infinitepay_card' : 'infinitepay_pix';
    const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName || !customerEmail || !customerPhone || rawItems.length === 0) {
      res.status(400).json({ error: 'Dados do cliente e itens do carrinho são obrigatórios.' });
      return;
    }

    const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
    const orderNumber = `BF-${1044 + state.orders.length}`;
    const orderNsu = `BELLE-${Date.now()}`;
    const orderItems: OrderItem[] = [];
    let subtotal = 0;
    let itemCount = 0;

    for (const rawItem of rawItems) {
      const productId = typeof rawItem?.productId === 'string' ? rawItem.productId : '';
      const quantity = typeof rawItem?.quantity === 'number' ? Math.floor(rawItem.quantity) : 0;
      const product = state.products.find((p) => p.id === productId && p.active);
      if (!product || quantity <= 0 || quantity > 50) {
        res.status(400).json({ error: 'Item inválido no carrinho.' });
        return;
      }
      if (product.stock < quantity) {
        res.status(400).json({ error: `Estoque insuficiente para ${product.name}.` });
        return;
      }
      const lineTotal = Number((product.price * quantity).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      itemCount += quantity;
      orderItems.push({
        id: `itm-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        productId: product.id,
        productName: product.name,
        volume: product.volume,
        quantity,
        unitPrice: product.price,
        lineTotal,
      });
    }

    let discountAmount = 0;
    let appliedCoupon = '';
    if (couponCode) {
      const coupon = state.coupons.find((c) => c.code.toUpperCase() === couponCode && c.active);
      const nowDate = new Date().toISOString().slice(0, 10);
      if (coupon && coupon.expiresAt >= nowDate && coupon.usedCount < coupon.maxUses && subtotal >= coupon.minOrderValue) {
        discountAmount =
          coupon.discountType === 'percentage'
            ? Number(((subtotal * coupon.discountValue) / 100).toFixed(2))
            : Math.min(subtotal, coupon.discountValue);
        appliedCoupon = coupon.code;
        coupon.usedCount += 1;
      }
    }

    const correiosOptions =
      normalizeCep(shippingCep).length === 8
        ? calculateCorreiosOptions({
            cep: shippingCep,
            itemCount,
            subtotal,
            freeShippingThreshold: state.settings.freeShippingThreshold,
            cityHint: shippingCity,
            stateHint: shippingState,
          })
        : [];
    const selectedShipping = resolveSelectedCorreiosOption(correiosOptions, shippingMethod);

    const resolvedShippingMethod = selectedShipping?.service || shippingMethod;
    const shippingCost = selectedShipping
      ? selectedShipping.price
      : subtotal >= state.settings.freeShippingThreshold
        ? 0
        : state.settings.flatShippingFee;

    const total = Number(Math.max(1, subtotal - discountAmount + shippingCost).toFixed(2));

    const baseUrl = resolveBaseUrl(req);
    const activeHandle = (process.env.INFINITEPAY_HANDLE || state.settings.infinitePayHandle || '').replace(/^[@$]/, '').trim();

    let infinitePayUrl = '';
    let checkoutMode: 'live' | 'sandbox' = 'sandbox';

    if (activeHandle) {
      try {
        const ipItems = orderItems.map((it) => ({
          quantity: it.quantity,
          price: Math.round(it.unitPrice * 100),
          description: `${it.productName} (${it.volume})`,
        }));
        if (shippingCost > 0) {
          ipItems.push({
            quantity: 1,
            price: Math.round(shippingCost * 100),
            description: `Frete ${resolvedShippingMethod}`,
          });
        }

        const ipPayload = {
          handle: activeHandle,
          order_nsu: orderNsu,
          redirect_url: `${baseUrl}/?order=${encodeURIComponent(orderId)}&payment=return`,
          webhook_url: `${baseUrl}/api/infinitepay/webhook`,
          items: ipItems,
          customer: {
            name: customerName,
            email: customerEmail,
            phone_number: customerPhone.replace(/\D/g, ''),
          },
        };

        const ipResponse = await fetch('https://api.infinitepay.io/invoices/public/checkout/links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ipPayload),
        });
        if (ipResponse.ok) {
          const ipData = (await ipResponse.json()) as { url?: string };
          if (ipData?.url && typeof ipData.url === 'string') {
            infinitePayUrl = ipData.url;
            checkoutMode = 'live';
          }
        }
      } catch {
        // Fall back gracefully to sandbox checkout confirmation if network/merchant handle unavailable
      }
    }

    // Reserve stock
    for (const item of orderItems) {
      const prod = state.products.find((p) => p.id === item.productId);
      if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
    }

    const nowIso = new Date().toISOString();
    const order: Order = {
      id: orderId,
      orderNumber,
      channel: 'online',
      customerName: customerName.slice(0, 120),
      customerEmail: customerEmail.slice(0, 160),
      customerPhone: customerPhone.slice(0, 40),
      customerDocument: customerDocument.slice(0, 32),
      shippingCep: shippingCep.slice(0, 20),
      shippingStreet: shippingStreet.slice(0, 200),
      shippingNumber: shippingNumber.slice(0, 30),
      shippingComplement: shippingComplement.slice(0, 120),
      shippingNeighborhood: shippingNeighborhood.slice(0, 120),
      shippingCity: shippingCity.slice(0, 120),
      shippingState: shippingState.slice(0, 40),
      shippingMethod: resolvedShippingMethod,
      shippingCost,
      couponCode: appliedCoupon,
      discountAmount,
      subtotal,
      total,
      paymentMethod,
      paymentStatus: 'pendente',
      orderStatus: 'pendente',
      infinitePayUrl,
      infinitePayNsu: orderNsu,
      checkoutMode,
      items: orderItems,
      itemCount,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.orders.unshift(order);
    persistState();

    res.json({
      order,
      checkoutUrl: infinitePayUrl || null,
      mode: checkoutMode,
      confirmToken: checkoutMode === 'sandbox' ? signSandboxConfirmToken(order.id) : null,
    });
  });

  // InfinitePay Webhook (automated payment confirmation)
  app.post('/api/infinitepay/webhook', (req, res) => {
    const configuredSecret = process.env.INFINITEPAY_WEBHOOK_SECRET;
    if (configuredSecret) {
      const provided =
        (req.headers['x-infinitepay-secret'] as string) ||
        (req.headers['x-webhook-secret'] as string) ||
        '';
      if (!provided || !safeCompareStrings(provided, configuredSecret)) {
        res.status(401).json({ error: 'Assinatura de webhook inválida.' });
        return;
      }
    }

    const nsu = typeof req.body?.order_nsu === 'string' ? req.body.order_nsu : '';
    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
    const order = state.orders.find((o) => (nsu && o.infinitePayNsu === nsu) || (orderId && o.id === orderId));

    if (!order) {
      res.status(404).json({ error: 'Pedido não localizado.' });
      return;
    }

    order.paymentStatus = 'pago';
    if (order.orderStatus === 'pendente') {
      order.orderStatus = 'pago';
    }
    order.updatedAt = new Date().toISOString();
    persistState();

    res.json({ ok: true, orderId: order.id, paymentStatus: order.paymentStatus });
  });

  // Sandbox confirmation endpoint (strictly verified via HMAC confirmToken for sandbox orders)
  app.post('/api/checkout/confirm-sandbox', (req, res) => {
    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
    const confirmToken = typeof req.body?.confirmToken === 'string' ? req.body.confirmToken : '';
    if (!orderId || !confirmToken) {
      res.status(400).json({ error: 'Token de confirmação ausente.' });
      return;
    }

    const expected = signSandboxConfirmToken(orderId);
    if (!safeCompareStrings(confirmToken, expected)) {
      res.status(403).json({ error: 'Token de confirmação inválido.' });
      return;
    }

    const order = state.orders.find((o) => o.id === orderId && o.checkoutMode === 'sandbox');
    if (!order) {
      res.status(404).json({ error: 'Pedido sandbox não encontrado.' });
      return;
    }

    order.paymentStatus = 'pago';
    if (order.orderStatus === 'pendente') {
      order.orderStatus = 'pago';
    }
    order.updatedAt = new Date().toISOString();
    persistState();

    res.json({ ok: true, order });
  });

  // Admin Auth Status (never exposes passwords)
  app.get('/api/admin/auth-status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
    const mode = envConfigured ? 'env' : state.adminCredential ? 'claimed' : 'claim_required';
    res.json({
      mode,
      firebaseGoogleEnabled: true,
    });
  });

  // First-run admin claim (only active when process.env.ADMIN_EMAIL/ADMIN_PASSWORD are unset and no admin claimed yet)
  app.post('/api/admin/claim', (req, res) => {
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      res.status(409).json({ error: 'Credenciais administrativas já configuradas via ambiente.' });
      return;
    }
    if (state.adminCredential) {
      res.status(409).json({ error: 'Administrador inicial já configurado. Utilize o login normal.' });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve ter entre 8 e 128 caracteres.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    state.adminCredential = {
      email,
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };
    persistState();

    const token = signToken({ role: 'admin', email });
    res.json({ token, email });
  });

  // Admin Login (Email & Password verified server-side)
  app.post('/api/admin/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'E-mail e senha são obrigatórios.' });
      return;
    }

    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD;

    if (envEmail && envPassword) {
      if (safeCompareStrings(email, envEmail) && safeCompareStrings(password, envPassword)) {
        const token = signToken({ role: 'admin', email });
        res.json({ token, email });
        return;
      }
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    if (state.adminCredential) {
      const candidate = hashPassword(password, state.adminCredential.salt);
      if (
        safeCompareStrings(email, state.adminCredential.email) &&
        safeCompareStrings(candidate.hash, state.adminCredential.hash)
      ) {
        const token = signToken({ role: 'admin', email });
        res.json({ token, email });
        return;
      }
      res.status(401).json({ error: 'E-mail ou senha inválidos.' });
      return;
    }

    res.status(403).json({
      error: 'Acesso administrativo ainda não configurado. Defina as credenciais iniciais abaixo.',
      claimRequired: true,
    });
  });

  // Admin Login via Firebase Google ID Token (verifies token against Firebase Auth REST API, no IAM required)
  app.post('/api/admin/firebase-login', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    if (!idToken) {
      res.status(400).json({ error: 'Token Firebase ausente.' });
      return;
    }
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      if (!cfg.apiKey) {
        res.status(500).json({ error: 'Configuração Firebase ausente.' });
        return;
      }
      const resp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        },
      );
      if (!resp.ok) {
        res.status(401).json({ error: 'Token Google inválido.' });
        return;
      }
      const data = (await resp.json()) as {
        users?: { email?: string; emailVerified?: boolean; localId?: string }[];
      };
      const user = data.users?.[0];
      if (!user || !user.emailVerified || user.email?.toLowerCase() !== OWNER_GOOGLE_EMAIL) {
        res.status(403).json({ error: 'Esta conta Google não possui permissão administrativa.' });
        return;
      }
      const token = signToken({ role: 'admin', email: user.email, uid: user.localId });
      res.json({ token, email: user.email });
    } catch {
      res.status(500).json({ error: 'Falha ao validar sessão Google.' });
    }
  });

  // Serve local fallback uploaded images safely
  app.get('/api/uploads/:filename', (req, res) => {
    const rawName = req.params.filename || '';
    if (!/^[a-zA-Z0-9._-]+$/.test(rawName)) {
      res.status(400).json({ error: 'Nome de arquivo inválido.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, rawName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Imagem não encontrada.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Protected Admin Routes
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const now = new Date();
    const todayPrefix = now.toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000).toISOString();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000).toISOString();

    const paidOrders = state.orders.filter((o) => o.paymentStatus === 'pago');
    const salesToday = paidOrders
      .filter((o) => o.createdAt.startsWith(todayPrefix))
      .reduce((acc, o) => acc + o.total, 0);
    const salesWeek = paidOrders
      .filter((o) => o.createdAt >= sevenDaysAgo)
      .reduce((acc, o) => acc + o.total, 0);
    const salesMonth = paidOrders
      .filter((o) => o.createdAt >= thirtyDaysAgo)
      .reduce((acc, o) => acc + o.total, 0);
    const averageTicket = paidOrders.length > 0 ? salesMonth / paidOrders.length : 0;

    const productSalesMap = new Map<string, { productId: string; name: string; qty: number; revenue: number }>();
    for (const order of paidOrders) {
      for (const item of order.items) {
        const current = productSalesMap.get(item.productId) || {
          productId: item.productId,
          name: item.productName,
          qty: 0,
          revenue: 0,
        };
        current.qty += item.quantity;
        current.revenue += item.lineTotal;
        productSalesMap.set(item.productId, current);
      }
    }

    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    res.json({
      products: state.products,
      orders: state.orders,
      coupons: state.coupons,
      settings: state.settings,
      newsletter: state.newsletter,
      contactMessages: state.contactMessages,
      metrics: {
        salesToday: Number(salesToday.toFixed(2)),
        salesWeek: Number(salesWeek.toFixed(2)),
        salesMonth: Number(salesMonth.toFixed(2)),
        averageTicket: Number(averageTicket.toFixed(2)),
        totalOrders: state.orders.length,
        paidOrdersCount: paidOrders.length,
        topProducts,
      },
      vercelBlobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      infinitePayConfigured: Boolean(process.env.INFINITEPAY_HANDLE || state.settings.infinitePayHandle),
    });
  });

  // Upload image to Vercel Blob (with safe local fallback when BLOB_READ_WRITE_TOKEN is unset)
  app.post('/api/admin/upload', requireAdmin, async (req, res) => {
    const filename = typeof req.body?.filename === 'string' ? req.body.filename : 'frasco.jpg';
    const contentType = typeof req.body?.contentType === 'string' ? req.body.contentType : '';
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';

    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedTypes.has(contentType) || !dataBase64) {
      res.status(400).json({ error: 'Envie uma imagem JPG, PNG ou WEBP válida.' });
      return;
    }

    const buffer = Buffer.from(dataBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'A imagem deve ter no máximo 4MB.' });
      return;
    }

    const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
    const safeBase = slugify(filename.replace(/\.[^.]+$/, '')) || 'perfume';
    const finalName = `${safeBase}-${Date.now()}.${ext}`;

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        const blob = await put(`belle-fragrances/${finalName}`, buffer, {
          access: 'public',
          contentType,
          token: process.env.BLOB_READ_WRITE_TOKEN,
        });
        res.json({ url: blob.url, provider: 'vercel-blob' });
        return;
      } catch {
        res.status(500).json({ error: 'Erro ao enviar imagem para o Vercel Blob.' });
        return;
      }
    }

    try {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      const targetPath = path.resolve(UPLOAD_DIR, finalName);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Caminho de upload inválido.' });
        return;
      }
      fs.writeFileSync(targetPath, buffer);
      res.json({ url: `/api/uploads/${finalName}`, provider: 'local-preview' });
    } catch {
      res.status(500).json({ error: 'Não foi possível salvar a imagem.' });
    }
  });

  // Product CRUD
  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const b = req.body ?? {};
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    const inspiration = typeof b.inspiration === 'string' ? b.inspiration.trim() : '';
    const line = b.line === 'Masculina' || b.line === 'Unissex' ? b.line : 'Feminina';
    const price = Number(b.price);
    const stock = Math.max(0, Math.floor(Number(b.stock) || 0));
    const imageUrl = typeof b.imageUrl === 'string' && isValidImageUrl(b.imageUrl) ? b.imageUrl : INITIAL_PRODUCTS[0].imageUrl;

    if (!name || !inspiration || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Nome, inspiração e preço válido são obrigatórios.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const id = `${slugify(name)}-${crypto.randomUUID().slice(0, 4)}`;
    const product: Product = {
      id,
      name: name.slice(0, 120),
      slug: slugify(name),
      inspiration: inspiration.slice(0, 120),
      line,
      tags: Array.isArray(b.tags) && b.tags.length > 0 ? b.tags : [line],
      olfactoryFamily: typeof b.olfactoryFamily === 'string' && b.olfactoryFamily.trim() ? b.olfactoryFamily.trim() : 'Floral Sofisticado',
      description: typeof b.description === 'string' && b.description.trim() ? b.description.trim() : 'Perfume artesanal Belle Fragrances.',
      volume: typeof b.volume === 'string' && b.volume.trim() ? b.volume.trim() : '50ml Parfum',
      price: Number(price.toFixed(2)),
      compareAtPrice: b.compareAtPrice ? Number(Number(b.compareAtPrice).toFixed(2)) : undefined,
      stock,
      active: b.active !== false,
      featured: Boolean(b.featured),
      bestseller: Boolean(b.bestseller),
      isNew: b.isNew !== false,
      imageUrl,
      gallery: [imageUrl],
      notesTop: Array.isArray(b.notesTop) && b.notesTop.length > 0 ? b.notesTop.slice(0, 8) : ['Bergamota'],
      notesHeart: Array.isArray(b.notesHeart) && b.notesHeart.length > 0 ? b.notesHeart.slice(0, 8) : ['Jasmim'],
      notesBase: Array.isArray(b.notesBase) && b.notesBase.length > 0 ? b.notesBase.slice(0, 8) : ['Âmbar', 'Baunilha'],
      usageRecommendation: typeof b.usageRecommendation === 'string' ? b.usageRecommendation : 'Ideal para ocasiões especiais.',
      intensity: typeof b.intensity === 'string' ? b.intensity : 'Intensa',
      fixation: typeof b.fixation === 'string' ? b.fixation : '10 a 12 horas',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.products.unshift(product);
    persistState();
    res.json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const product = state.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }

    const b = req.body ?? {};
    if (typeof b.name === 'string' && b.name.trim()) {
      product.name = b.name.trim().slice(0, 120);
      product.slug = slugify(product.name);
    }
    if (typeof b.inspiration === 'string' && b.inspiration.trim()) {
      product.inspiration = b.inspiration.trim().slice(0, 120);
    }
    if (b.line === 'Feminina' || b.line === 'Masculina' || b.line === 'Unissex') {
      product.line = b.line;
      product.tags = Array.isArray(b.tags) && b.tags.length > 0 ? b.tags : [b.line];
    }
    if (typeof b.olfactoryFamily === 'string' && b.olfactoryFamily.trim()) {
      product.olfactoryFamily = b.olfactoryFamily.trim().slice(0, 80);
    }
    if (typeof b.description === 'string' && b.description.trim()) {
      product.description = b.description.trim().slice(0, 1200);
    }
    if (typeof b.volume === 'string' && b.volume.trim()) {
      product.volume = b.volume.trim().slice(0, 30);
    }
    if (b.price !== undefined && Number.isFinite(Number(b.price)) && Number(b.price) > 0) {
      product.price = Number(Number(b.price).toFixed(2));
    }
    if (b.stock !== undefined && Number.isFinite(Number(b.stock))) {
      product.stock = Math.max(0, Math.floor(Number(b.stock)));
    }
    if (typeof b.active === 'boolean') product.active = b.active;
    if (typeof b.featured === 'boolean') product.featured = b.featured;
    if (typeof b.bestseller === 'boolean') product.bestseller = b.bestseller;
    if (typeof b.isNew === 'boolean') product.isNew = b.isNew;
    if (typeof b.imageUrl === 'string' && isValidImageUrl(b.imageUrl)) {
      product.imageUrl = b.imageUrl;
      product.gallery = [b.imageUrl, ...(product.gallery || []).filter((g) => g !== b.imageUrl)].slice(0, 4);
    }
    if (Array.isArray(b.notesTop)) product.notesTop = b.notesTop.slice(0, 8);
    if (Array.isArray(b.notesHeart)) product.notesHeart = b.notesHeart.slice(0, 8);
    if (Array.isArray(b.notesBase)) product.notesBase = b.notesBase.slice(0, 8);
    product.updatedAt = new Date().toISOString();

    persistState();
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const idx = state.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    state.products.splice(idx, 1);
    persistState();
    res.json({ ok: true });
  });

  // Order Status Updates
  app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    const allowedOrderStatuses: OrderStatus[] = ['pendente', 'pago', 'enviado', 'entregue', 'cancelado'];
    const allowedPaymentStatuses: PaymentStatus[] = ['pendente', 'pago', 'cancelado'];

    if (allowedOrderStatuses.includes(req.body?.orderStatus)) {
      order.orderStatus = req.body.orderStatus;
      if (req.body.orderStatus === 'pago' || req.body.orderStatus === 'enviado' || req.body.orderStatus === 'entregue') {
        order.paymentStatus = 'pago';
      }
      if (req.body.orderStatus === 'cancelado') {
        order.paymentStatus = 'cancelado';
      }
    }
    if (allowedPaymentStatuses.includes(req.body?.paymentStatus)) {
      order.paymentStatus = req.body.paymentStatus;
    }
    order.updatedAt = new Date().toISOString();
    persistState();
    res.json({ order });
  });

  // PDV (Point of Sale presencial)
  app.post('/api/admin/pdv', requireAdmin, (req, res) => {
    const b = req.body ?? {};
    const customerName = typeof b.customerName === 'string' && b.customerName.trim() ? b.customerName.trim() : 'Cliente Balcão (PDV)';
    const customerPhone = typeof b.customerPhone === 'string' && b.customerPhone.trim() ? b.customerPhone.trim() : '71981856303';
    const customerEmail = typeof b.customerEmail === 'string' && b.customerEmail.trim() ? b.customerEmail.trim() : 'pdv@bellefragrances.com.br';
    const paymentMethod: PaymentMethod =
      b.paymentMethod === 'pdv_cash' || b.paymentMethod === 'pdv_pix' ? b.paymentMethod : 'pdv_card';
    const discountAmount = Math.max(0, Number(b.discountAmount) || 0);
    const rawItems = Array.isArray(b.items) ? b.items : [];

    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Adicione ao menos um perfume à venda PDV.' });
      return;
    }

    const orderId = `pdv-${crypto.randomUUID().slice(0, 8)}`;
    const orderNumber = `PDV-${1044 + state.orders.length}`;
    const orderItems: OrderItem[] = [];
    let subtotal = 0;
    let itemCount = 0;

    for (const rawItem of rawItems) {
      const product = state.products.find((p) => p.id === rawItem.productId);
      const quantity = Math.floor(Number(rawItem.quantity) || 0);
      if (!product || quantity <= 0) {
        res.status(400).json({ error: 'Produto inválido no PDV.' });
        return;
      }
      if (product.stock < quantity) {
        res.status(400).json({ error: `Estoque insuficiente para ${product.name}.` });
        return;
      }
      const lineTotal = Number((product.price * quantity).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      itemCount += quantity;
      orderItems.push({
        id: `itm-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        productId: product.id,
        productName: product.name,
        volume: product.volume,
        quantity,
        unitPrice: product.price,
        lineTotal,
      });
    }

    for (const item of orderItems) {
      const prod = state.products.find((p) => p.id === item.productId);
      if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
    }

    const safeDiscount = Math.min(subtotal, Number(discountAmount.toFixed(2)));
    const total = Number(Math.max(0, subtotal - safeDiscount).toFixed(2));
    const nowIso = new Date().toISOString();

    const order: Order = {
      id: orderId,
      orderNumber,
      channel: 'pdv',
      customerName: customerName.slice(0, 120),
      customerEmail: customerEmail.slice(0, 160),
      customerPhone: customerPhone.slice(0, 40),
      shippingMethod: 'Retirada Presencial (PDV)',
      shippingCost: 0,
      discountAmount: safeDiscount,
      subtotal,
      total,
      paymentMethod,
      paymentStatus: 'pago',
      orderStatus: 'entregue',
      items: orderItems,
      itemCount,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.orders.unshift(order);
    persistState();
    res.json({ order });
  });

  // Coupon Management
  app.post('/api/admin/coupons', requireAdmin, (req, res) => {
    const b = req.body ?? {};
    const code = typeof b.code === 'string' ? b.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') : '';
    const discountType = b.discountType === 'fixed' ? 'fixed' : 'percentage';
    const discountValue = Number(b.discountValue);
    const minOrderValue = Math.max(0, Number(b.minOrderValue) || 0);
    const maxUses = Math.max(1, Math.floor(Number(b.maxUses) || 100));
    const expiresAt = typeof b.expiresAt === 'string' && b.expiresAt ? b.expiresAt : '2027-12-31';

    if (!code || code.length < 2 || !Number.isFinite(discountValue) || discountValue <= 0) {
      res.status(400).json({ error: 'Código e valor do cupom inválidos.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const coupon: Coupon = {
      id: code,
      code,
      discountType,
      discountValue: Number(discountValue.toFixed(2)),
      minOrderValue: Number(minOrderValue.toFixed(2)),
      maxUses,
      usedCount: 0,
      expiresAt,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const existingIdx = state.coupons.findIndex((c) => c.code === code);
    if (existingIdx >= 0) {
      state.coupons[existingIdx] = { ...state.coupons[existingIdx], ...coupon, usedCount: state.coupons[existingIdx].usedCount };
    } else {
      state.coupons.unshift(coupon);
    }
    persistState();
    res.json({ coupon });
  });

  app.patch('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const coupon = state.coupons.find((c) => c.id === req.params.id);
    if (!coupon) {
      res.status(404).json({ error: 'Cupom não encontrado.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') {
      coupon.active = req.body.active;
      coupon.updatedAt = new Date().toISOString();
      persistState();
    }
    res.json({ coupon });
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const idx = state.coupons.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Cupom não encontrado.' });
      return;
    }
    state.coupons.splice(idx, 1);
    persistState();
    res.json({ ok: true });
  });

  // Site Settings
  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const b = req.body ?? {};
    const next: SiteSettings = {
      ...state.settings,
      brandName: typeof b.brandName === 'string' && b.brandName.trim() ? b.brandName.trim().slice(0, 80) : state.settings.brandName,
      slogan: typeof b.slogan === 'string' && b.slogan.trim() ? b.slogan.trim().slice(0, 180) : state.settings.slogan,
      heroTitle: typeof b.heroTitle === 'string' && b.heroTitle.trim() ? b.heroTitle.trim().slice(0, 180) : state.settings.heroTitle,
      heroSubtitle: typeof b.heroSubtitle === 'string' && b.heroSubtitle.trim() ? b.heroSubtitle.trim().slice(0, 400) : state.settings.heroSubtitle,
      heroCtaText: typeof b.heroCtaText === 'string' && b.heroCtaText.trim() ? b.heroCtaText.trim().slice(0, 60) : state.settings.heroCtaText,
      heroImageUrl: typeof b.heroImageUrl === 'string' && isValidImageUrl(b.heroImageUrl) ? b.heroImageUrl : state.settings.heroImageUrl,
      whatsappNumber: typeof b.whatsappNumber === 'string' && b.whatsappNumber.trim() ? b.whatsappNumber.replace(/\D/g, '').slice(0, 20) : state.settings.whatsappNumber,
      whatsappMessage: typeof b.whatsappMessage === 'string' && b.whatsappMessage.trim() ? b.whatsappMessage.trim().slice(0, 300) : state.settings.whatsappMessage,
      instagramHandle: typeof b.instagramHandle === 'string' && b.instagramHandle.trim() ? b.instagramHandle.trim().slice(0, 60) : state.settings.instagramHandle,
      primaryColor: typeof b.primaryColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(b.primaryColor) ? b.primaryColor : state.settings.primaryColor,
      accentColor: typeof b.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(b.accentColor) ? b.accentColor : state.settings.accentColor,
      freeShippingThreshold: Number.isFinite(Number(b.freeShippingThreshold)) ? Math.max(0, Number(b.freeShippingThreshold)) : state.settings.freeShippingThreshold,
      flatShippingFee: Number.isFinite(Number(b.flatShippingFee)) ? Math.max(0, Number(b.flatShippingFee)) : state.settings.flatShippingFee,
      infinitePayHandle: typeof b.infinitePayHandle === 'string' ? b.infinitePayHandle.trim().slice(0, 80) : state.settings.infinitePayHandle,
      seoTitle: typeof b.seoTitle === 'string' && b.seoTitle.trim() ? b.seoTitle.trim().slice(0, 140) : state.settings.seoTitle,
      seoDescription: typeof b.seoDescription === 'string' && b.seoDescription.trim() ? b.seoDescription.trim().slice(0, 300) : state.settings.seoDescription,
      updatedAt: new Date().toISOString(),
    };
    state.settings = next;
    persistState();
    res.json({ settings: next });
  });

  return app;
}
