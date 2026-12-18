import {
  ArrowLeft,
  BarChart3,
  Check,
  CloudUpload,
  LogOut,
  Package,
  Plus,
  Receipt,
  Settings,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { auth, googleProvider } from '../lib/firebase';
import { syncCatalogToFirestore } from '../lib/firestoreSync';
import { fileToBase64, formatBRL } from '../lib/format';
import {
  ContactMessage,
  Coupon,
  FragranceLine,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  SiteSettings,
} from '../types/store';

interface AdminPanelProps {
  onExit: () => void;
  onDataUpdated: () => void;
}

type AdminTab = 'dashboard' | 'pdv' | 'produtos' | 'pedidos' | 'cupons' | 'config';

interface OverviewResponse {
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  settings: SiteSettings;
  newsletter: NewsletterSubscriber[];
  contactMessages: ContactMessage[];
  metrics: {
    salesToday: number;
    salesWeek: number;
    salesMonth: number;
    averageTicket: number;
    totalOrders: number;
    paidOrdersCount: number;
    topProducts: { productId: string; name: string; qty: number; revenue: number }[];
  };
  vercelBlobConfigured: boolean;
}

async function safeReadJson<T>(resp: Response): Promise<T | null> {
  const text = await resp.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function AdminPanel({ onExit, onDataUpdated }: AdminPanelProps) {
  // Token held strictly in React memory (never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmailDisplay, setAdminEmailDisplay] = useState('');
  const [authMode, setAuthMode] = useState<'loading' | 'env' | 'claimed' | 'claim_required'>('loading');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [overviewError, setOverviewError] = useState('');
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [toast, setToast] = useState('');

  // PDV state
  const [pdvSearch, setPdvSearch] = useState('');
  const [pdvCart, setPdvCart] = useState<{ product: Product; quantity: number }[]>([]);
  const [pdvCustomer, setPdvCustomer] = useState('');
  const [pdvPhone, setPdvPhone] = useState('');
  const [pdvDiscount, setPdvDiscount] = useState('0');
  const [pdvPayment, setPdvPayment] = useState<PaymentMethod>('pdv_pix');

  // Product modal state
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Coupon form state
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [newCouponVal, setNewCouponVal] = useState('10');
  const [newCouponMin, setNewCouponMin] = useState('100');
  const [newCouponMaxUses, setNewCouponMaxUses] = useState('200');
  const [newCouponExp, setNewCouponExp] = useState('2027-12-31');

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings | null>(null);
  const [firebaseSyncing, setFirebaseSyncing] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth-status')
      .then(async (r) => {
        const d = await safeReadJson<{ mode?: 'env' | 'claimed' | 'claim_required' }>(r);
        if (!active) return;
        setAuthMode(d?.mode || 'env');
      })
      .catch(() => {
        if (active) setAuthMode('env');
      });
    return () => {
      active = false;
    };
  }, []);

  const loadOverview = useCallback(async (token: string) => {
    setLoadingOverview(true);
    setOverviewError('');
    try {
      const resp = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401) {
        setAdminToken(null);
        setAuthError('Sessão administrativa expirada. Faça login novamente.');
        return;
      }
      const data = await safeReadJson<OverviewResponse & { error?: string }>(resp);
      if (!resp.ok || !data || !data.metrics || !Array.isArray(data.products)) {
        setOverviewError(
          data?.error || `Erro ao carregar o painel (HTTP ${resp.status}). Tente novamente.`,
        );
        return;
      }
      setOverview(data);
      setSettingsDraft(data.settings);
    } catch {
      setOverviewError('Não foi possível conectar com a API do painel administrativo.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
  }, [adminToken, loadOverview]);

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    const endpoint = authMode === 'claim_required' ? '/api/admin/claim' : '/api/admin/login';
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const data = await safeReadJson<{
        token?: string;
        email?: string;
        error?: string;
        claimRequired?: boolean;
      }>(resp);

      if (!resp.ok || !data?.token) {
        if (data?.claimRequired) {
          setAuthMode('claim_required');
          setAuthError(
            'Primeiro acesso detectado: clique em "Definir Credenciais e Entrar" para ativar este login administrativo.',
          );
          return;
        }
        setAuthError(
          data?.error ||
            `Falha ao autenticar (HTTP ${resp.status}). Verifique suas credenciais.`,
        );
        return;
      }
      setAdminToken(data.token);
      setAdminEmailDisplay(data.email || loginEmail.trim());
      setLoginPassword('');
    } catch {
      setAuthError('Erro de conexão com o servidor. Recarregue a página e tente novamente.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken();
      const resp = await fetch('/api/admin/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await safeReadJson<{ token?: string; email?: string; error?: string }>(resp);
      if (!resp.ok || !data?.token) {
        setAuthError(data?.error || 'Conta Google não autorizada.');
        return;
      }
      setAdminToken(data.token);
      setAdminEmailDisplay(data.email || cred.user.email || '');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login Google cancelado.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    setAdminToken(null);
    setOverview(null);
    setOverviewError('');
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
  };

  const handleUploadImage = async (file: File, target: 'product' | 'hero') => {
    if (!adminToken) return;
    setUploadingImg(true);
    try {
      const dataBase64 = await fileToBase64(file);
      const resp = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          dataBase64,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error || 'Falha no upload.');
        return;
      }
      if (target === 'product' && editingProduct) {
        setEditingProduct({ ...editingProduct, imageUrl: data.url });
      } else if (target === 'hero' && settingsDraft) {
        setSettingsDraft({ ...settingsDraft, heroImageUrl: data.url });
      }
      showToast(
        data.provider === 'vercel-blob'
          ? 'Imagem enviada para Vercel Blob com sucesso.'
          : 'Imagem salva no armazenamento local de preview.',
      );
    } catch {
      showToast('Erro ao processar upload da imagem.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingProduct) return;
    const isEdit = Boolean(editingProduct.id);
    const url = isEdit ? `/api/admin/products/${editingProduct.id}` : '/api/admin/products';
    const method = isEdit ? 'PUT' : 'POST';

    const resp = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(editingProduct),
    });
    if (resp.ok) {
      setEditingProduct(null);
      await loadOverview(adminToken);
      onDataUpdated();
      showToast(isEdit ? 'Fragrância atualizada.' : 'Nova fragrância adicionada ao catálogo.');
    } else {
      const data = await resp.json();
      showToast(data.error || 'Erro ao salvar produto.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!adminToken) return;
    const resp = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (resp.ok) {
      await loadOverview(adminToken);
      onDataUpdated();
      showToast('Produto removido.');
    }
  };

  const handleToggleProductActive = async (product: Product) => {
    if (!adminToken) return;
    await fetch(`/api/admin/products/${product.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ active: !product.active }),
    });
    await loadOverview(adminToken);
    onDataUpdated();
  };

  const handleOrderStatusChange = async (orderId: string, orderStatus: OrderStatus) => {
    if (!adminToken) return;
    await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ orderStatus }),
    });
    await loadOverview(adminToken);
    showToast(`Status do pedido atualizado para ${orderStatus}.`);
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const resp = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        code: newCouponCode,
        discountType: newCouponType,
        discountValue: Number(newCouponVal),
        minOrderValue: Number(newCouponMin),
        maxUses: Number(newCouponMaxUses),
        expiresAt: newCouponExp,
      }),
    });
    if (resp.ok) {
      setNewCouponCode('');
      await loadOverview(adminToken);
      showToast('Cupom criado com sucesso.');
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!adminToken) return;
    await fetch(`/api/admin/coupons/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    await loadOverview(adminToken);
  };

  const handlePdvComplete = async () => {
    if (!adminToken || pdvCart.length === 0) return;
    const resp = await fetch('/api/admin/pdv', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        customerName: pdvCustomer || 'Cliente Balcão (PDV)',
        customerPhone: pdvPhone || '87999999999',
        discountAmount: Number(pdvDiscount) || 0,
        paymentMethod: pdvPayment,
        items: pdvCart.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
      }),
    });
    const data = await resp.json();
    if (resp.ok) {
      setPdvCart([]);
      setPdvCustomer('');
      setPdvPhone('');
      setPdvDiscount('0');
      await loadOverview(adminToken);
      onDataUpdated();
      showToast(`Venda PDV ${data.order.orderNumber} registrada (${formatBRL(data.order.total)}).`);
    } else {
      showToast(data.error || 'Erro ao registrar venda.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !settingsDraft) return;
    const resp = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(settingsDraft),
    });
    if (resp.ok) {
      await loadOverview(adminToken);
      onDataUpdated();
      showToast('Configurações da loja atualizadas.');
    }
  };

  const handleFirebaseSync = async () => {
    if (!overview) return;
    if (!auth.currentUser) {
      showToast('Entre também com a Conta Google Proprietária para gravar diretamente no Firestore.');
      return;
    }
    setFirebaseSyncing(true);
    try {
      const count = await syncCatalogToFirestore(
        overview.products,
        overview.coupons,
        overview.settings,
        overview.orders,
      );
      showToast(`${count} registros sincronizados com o Cloud Firestore.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro na sincronização Firestore.');
    } finally {
      setFirebaseSyncing(false);
    }
  };

  const pdvFilteredProducts = useMemo(() => {
    if (!overview) return [];
    const q = pdvSearch.trim().toLowerCase();
    return overview.products.filter(
      (p) =>
        p.active &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.inspiration.toLowerCase().includes(q)),
    );
  }, [overview, pdvSearch]);

  const pdvSubtotal = pdvCart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  const pdvTotal = Math.max(0, pdvSubtotal - (Number(pdvDiscount) || 0));

  // Unauthenticated Admin Login Screen
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#11100E] text-[#161412] dark:text-[#F6F1E7] flex flex-col justify-center items-center p-6">
        <div className="w-full max-w-md bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-baseline gap-2">
                <span className="font-serif-display italic text-2xl font-semibold text-[#B88A3B]">
                  JC
                </span>
                <span className="font-serif-display text-lg font-semibold text-[#161412] dark:text-[#F6F1E7]">
                  Jack Cosméticos
                </span>
              </div>
              <h1 className="font-serif-display text-2xl font-semibold">
                {authMode === 'claim_required'
                  ? 'Configurar Acesso Inicial'
                  : 'Área Administrativa'}
              </h1>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="text-xs text-[#5C5346] hover:text-[#161412] dark:text-[#B6AA99] flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Loja</span>
            </button>
          </div>

          {authMode === 'claim_required' && (
            <div className="p-3.5 bg-[#F2ECE1]/70 dark:bg-[#221F1B] border border-[#E5DEC9] dark:border-[#2F2A24] text-xs text-[#5C5346] dark:text-[#B6AA99] leading-relaxed">
              As variáveis <span className="font-mono-num">ADMIN_EMAIL</span> e{' '}
              <span className="font-mono-num">ADMIN_PASSWORD</span> ainda não foram definidas no ambiente. Defina agora as credenciais iniciais do administrador para liberar o painel.
            </div>
          )}

          <form onSubmit={handlePasswordAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                E-mail Administrativo
              </label>
              <input
                type="email"
                required
                placeholder="admin@x.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                Senha
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
              />
            </div>

            {authError && <p className="text-xs text-red-700">{authError}</p>}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 px-5 text-sm font-medium bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] transition-colors cursor-pointer"
            >
              {authBusy
                ? 'Validando...'
                : authMode === 'claim_required'
                  ? 'Definir Credenciais e Entrar'
                  : 'Entrar no Painel'}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E5DEC9] dark:border-[#2F2A24]" />
            <span className="shrink mx-3 text-xs text-[#5C5346] dark:text-[#B6AA99]">ou</span>
            <div className="flex-grow border-t border-[#E5DEC9] dark:border-[#2F2A24]" />
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 text-xs font-medium border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#0E3B2C] transition-colors cursor-pointer"
          >
            Entrar com Google (Firebase Auth Proprietário)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#11100E] text-[#161412] dark:text-[#F6F1E7] flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 shrink-0 bg-white dark:bg-[#1A1815] border-b md:border-b-0 md:border-r border-[#E5DEC9] dark:border-[#2F2A24] flex flex-col justify-between">
        <div>
          <div className="p-6 border-b border-[#E5DEC9] dark:border-[#2F2A24] space-y-2">
            <div className="inline-flex items-baseline gap-2">
              <span className="font-serif-display italic text-2xl font-semibold text-[#B88A3B]">
                JC
              </span>
              <span className="font-serif-display text-base font-semibold leading-tight text-[#161412] dark:text-[#F6F1E7]">
                Jack Cosméticos
              </span>
            </div>
            <div className="text-xs text-[#5C5346] dark:text-[#B6AA99] truncate">
              {adminEmailDisplay}
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {(
              [
                ['dashboard', 'Dashboard', BarChart3],
                ['pdv', 'PDV Presencial', ShoppingCart],
                ['produtos', 'Produtos & Estoque', Package],
                ['pedidos', 'Pedidos', Receipt],
                ['cupons', 'Cupons', Tag],
                ['config', 'Configurações & Vercel', Settings],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === key
                    ? 'bg-[#0E3B2C] text-[#FAF8F4]'
                    : 'text-[#5C5346] dark:text-[#B6AA99] hover:bg-[#F2ECE1] dark:hover:bg-[#221F1B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#E5DEC9] dark:border-[#2F2A24] space-y-2">
          <button
            type="button"
            onClick={onExit}
            className="w-full py-2 px-3 text-xs font-medium border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#0E3B2C] flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ver Loja Online</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 text-xs font-medium text-[#5C5346] hover:text-red-700 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5DEC9] dark:border-[#2F2A24]">
          <div className="text-sm text-[#5C5346] dark:text-[#B6AA99]">
            Painel Administrativo /{' '}
            <span className="font-medium text-[#161412] dark:text-[#F6F1E7] capitalize">
              {activeTab}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={firebaseSyncing}
              onClick={handleFirebaseSync}
              className="px-3.5 py-2 text-xs font-medium border border-[#E5DEC9] dark:border-[#2F2A24] bg-white dark:bg-[#1A1815] hover:border-[#0E3B2C] flex items-center gap-2 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5 text-[#B88A3B]" />
              <span>{firebaseSyncing ? 'Sincronizando...' : 'Sincronizar Firestore'}</span>
            </button>
          </div>
        </div>

        {toast && (
          <div className="p-3.5 bg-[#0E3B2C] text-[#FAF8F4] text-xs font-medium flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {loadingOverview && !overview ? (
          <div className="py-16 text-center text-sm text-[#5C5346]">
            Carregando indicadores da Jack Cosméticos...
          </div>
        ) : overviewError && !overview ? (
          <div className="max-w-lg mx-auto my-12 bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-8 text-center space-y-4">
            <p className="text-sm text-red-700 dark:text-red-400">{overviewError}</p>
            <button
              type="button"
              onClick={() => adminToken && loadOverview(adminToken)}
              className="px-5 py-2.5 rounded-full text-xs font-medium bg-[#0E3B2C] text-[#FAF8F4] cursor-pointer"
            >
              Tentar Novamente
            </button>
          </div>
        ) : overview ? (
          <>
            {/* TAB 1: DASHBOARD */}
            {activeTab === 'dashboard' && (
              <div className="space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    ['Vendas Hoje', formatBRL(overview.metrics.salesToday)],
                    ['Vendas Semana', formatBRL(overview.metrics.salesWeek)],
                    ['Vendas Mês', formatBRL(overview.metrics.salesMonth)],
                    ['Ticket Médio', formatBRL(overview.metrics.averageTicket)],
                  ].map(([label, val]) => (
                    <div
                      key={label}
                      className="bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-5"
                    >
                      <div className="text-xs text-[#5C5346] dark:text-[#B6AA99]">{label}</div>
                      <div className="mt-2 font-mono-num text-2xl font-medium text-[#161412] dark:text-[#F6F1E7]">
                        {val}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Top Products Bar Chart */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif-display text-lg font-semibold">
                        Produtos Mais Vendidos (Receita)
                      </h3>
                      <span className="text-xs text-[#5C5346] font-mono-num">
                        {overview.metrics.paidOrdersCount} pedidos pagos
                      </span>
                    </div>
                    <div className="space-y-3 pt-2">
                      {overview.metrics.topProducts.length === 0 ? (
                        <p className="text-sm text-[#5C5346]">Sem vendas pagas registradas.</p>
                      ) : (
                        overview.metrics.topProducts.map((tp) => {
                          const maxRev = Math.max(
                            1,
                            ...overview.metrics.topProducts.map((x) => x.revenue),
                          );
                          const pct = Math.round((tp.revenue / maxRev) * 100);
                          return (
                            <div key={tp.productId} className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="font-medium">
                                  {tp.name} ({tp.qty} un.)
                                </span>
                                <span className="font-mono-num">{formatBRL(tp.revenue)}</span>
                              </div>
                              <div className="h-2 bg-[#F2ECE1] dark:bg-[#221F1B]">
                                <div
                                  className="h-full bg-[#0E3B2C] dark:bg-[#D1A654]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-5 bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 space-y-4">
                    <h3 className="font-serif-display text-lg font-semibold">
                      Canais & Cadastros
                    </h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between py-2 border-b border-[#E5DEC9] dark:border-[#2F2A24]">
                        <span className="text-[#5C5346] dark:text-[#B6AA99]">Produtos Ativos</span>
                        <span className="font-mono-num">
                          {overview.products.filter((p) => p.active).length} / {overview.products.length}
                        </span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-[#E5DEC9] dark:border-[#2F2A24]">
                        <span className="text-[#5C5346] dark:text-[#B6AA99]">Inscritos Newsletter</span>
                        <span className="font-mono-num">{overview.newsletter.length}</span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-[#E5DEC9] dark:border-[#2F2A24]">
                        <span className="text-[#5C5346] dark:text-[#B6AA99]">Mensagens de Contato</span>
                        <span className="font-mono-num">{overview.contactMessages.length}</span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="text-[#5C5346] dark:text-[#B6AA99]">Checkout WhatsApp</span>
                        <span className="text-xs font-medium">
                          Ativo (wa.me Direto)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PDV PRESENCIAL */}
            {activeTab === 'pdv' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-serif-display text-xl font-semibold">
                      PDV — Catálogo Rápido
                    </h3>
                    <input
                      type="text"
                      value={pdvSearch}
                      onChange={(e) => setPdvSearch(e.target.value)}
                      placeholder="Buscar perfume ou inspiração..."
                      className="px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] w-64"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
                    {pdvFilteredProducts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        disabled={p.stock <= 0}
                        onClick={() => {
                          setPdvCart((prev) => {
                            const found = prev.find((i) => i.product.id === p.id);
                            if (found) {
                              return prev.map((i) =>
                                i.product.id === p.id ? { ...i, quantity: i.quantity + 1 } : i,
                              );
                            }
                            return [...prev, { product: p, quantity: 1 }];
                          });
                        }}
                        className="text-left p-3.5 border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#0E3B2C] flex items-center justify-between gap-3 cursor-pointer disabled:opacity-40"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-sm truncate">{p.name}</div>
                          <div className="text-xs text-[#5C5346] dark:text-[#B6AA99] truncate">
                            {p.inspiration} · Estoque: {p.stock}
                          </div>
                        </div>
                        <span className="font-mono-num text-sm font-medium shrink-0">
                          {formatBRL(p.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 space-y-5">
                  <h3 className="font-serif-display text-xl font-semibold">Caixa Presencial</h3>

                  <div className="space-y-3">
                    <input
                      type="text"
                      placeholder="Nome do cliente (opcional)"
                      value={pdvCustomer}
                      onChange={(e) => setPdvCustomer(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                    />
                    <input
                      type="tel"
                      placeholder="WhatsApp (opcional)"
                      value={pdvPhone}
                      onChange={(e) => setPdvPhone(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                    />
                  </div>

                  <div className="border-y border-[#E5DEC9] dark:border-[#2F2A24] py-4 space-y-2.5 max-h-56 overflow-y-auto">
                    {pdvCart.length === 0 ? (
                      <p className="text-xs text-[#5C5346]">Selecione perfumes ao lado para iniciar a venda.</p>
                    ) : (
                      pdvCart.map((item) => (
                        <div key={item.product.id} className="flex items-center justify-between text-sm gap-2">
                          <span className="truncate">
                            {item.quantity}x {item.product.name}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-num">
                              {formatBRL(item.product.price * item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPdvCart((prev) =>
                                  prev.filter((i) => i.product.id !== item.product.id),
                                )
                              }
                              className="text-red-700 text-xs cursor-pointer"
                            >
                              Remover
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#5C5346] mb-1">Desconto (R$)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={pdvDiscount}
                        onChange={(e) => setPdvDiscount(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#5C5346] mb-1">Pagamento</label>
                      <select
                        value={pdvPayment}
                        onChange={(e) => setPdvPayment(e.target.value as PaymentMethod)}
                        className="w-full px-3 py-2 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                      >
                        <option value="pdv_pix">Pix</option>
                        <option value="pdv_card">Cartão de Crédito / Débito</option>
                        <option value="pdv_cash">Dinheiro</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-base font-semibold">
                    <span>Total PDV</span>
                    <span className="font-mono-num text-xl text-[#0E3B2C] dark:text-[#D1A654]">
                      {formatBRL(pdvTotal)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={pdvCart.length === 0}
                    onClick={handlePdvComplete}
                    className="w-full py-3 bg-[#0E3B2C] text-[#FAF8F4] text-sm font-medium hover:bg-[#0B2E22] disabled:opacity-40 cursor-pointer"
                  >
                    Concluir Venda Presencial
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: PRODUTOS */}
            {activeTab === 'produtos' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif-display text-xl font-semibold">
                    Gestão de Produtos ({overview.products.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct({
                        name: '',
                        inspiration: '',
                        line: 'Feminina',
                        olfactoryFamily: 'Floral Sofisticado',
                        description: '',
                        volume: '50ml Parfum',
                        price: 139.9,
                        stock: 20,
                        active: true,
                        featured: false,
                        bestseller: false,
                        isNew: true,
                        imageUrl: overview.products[0]?.imageUrl || '',
                        notesTop: ['Bergamota'],
                        notesHeart: ['Jasmim'],
                        notesBase: ['Baunilha', 'Âmbar'],
                      })
                    }
                    className="px-4 py-2 text-xs font-medium bg-[#0E3B2C] text-[#FAF8F4] flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Novo Perfume</span>
                  </button>
                </div>

                <div className="bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E5DEC9] dark:border-[#2F2A24] text-xs uppercase text-[#5C5346]">
                      <tr>
                        <th className="py-3 px-4">Produto</th>
                        <th className="py-3 px-4">Marca</th>
                        <th className="py-3 px-4">Linha</th>
                        <th className="py-3 px-4 text-right">Preço</th>
                        <th className="py-3 px-4 text-right">Estoque</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DEC9]/60 dark:divide-[#2F2A24]">
                      {overview.products.map((p) => (
                        <tr key={p.id} className="hover:bg-[#FAF8F4] dark:hover:bg-[#221F1B]">
                          <td className="py-2.5 px-4 font-medium flex items-center gap-3">
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 object-cover bg-[#F2ECE1] shrink-0"
                            />
                            <span>{p.name}</span>
                          </td>
                          <td className="py-2.5 px-4 text-[#5C5346] dark:text-[#B6AA99]">
                            {p.inspiration}
                          </td>
                          <td className="py-2.5 px-4">{p.line}</td>
                          <td className="py-2.5 px-4 text-right font-mono-num">
                            {formatBRL(p.price)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono-num">{p.stock}</td>
                          <td className="py-2.5 px-4">
                            <button
                              type="button"
                              onClick={() => handleToggleProductActive(p)}
                              className="text-xs underline underline-offset-4 cursor-pointer"
                            >
                              {p.active ? 'Ativo' : 'Inativo'}
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setEditingProduct(p)}
                              className="text-xs font-medium text-[#0E3B2C] dark:text-[#D1A654] hover:underline cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              className="text-xs text-red-700 hover:underline cursor-pointer"
                            >
                              Excluir
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Create / Edit Product Modal */}
                {editingProduct && (
                  <div className="fixed inset-0 z-50 bg-[#161412]/70 flex items-center justify-center p-4 overflow-y-auto">
                    <form
                      onSubmit={handleSaveProduct}
                      className="w-full max-w-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 md:p-8 space-y-4 my-8"
                    >
                      <h4 className="font-serif-display text-xl font-semibold">
                        {editingProduct.id ? `Editar ${editingProduct.name}` : 'Novo Perfume'}
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs mb-1">Nome *</label>
                          <input
                            type="text"
                            required
                            value={editingProduct.name || ''}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, name: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Marca (Natura / Eudora / O Boticário) *</label>
                          <input
                            type="text"
                            required
                            value={editingProduct.inspiration || ''}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, inspiration: e.target.value })
                            }
                            className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Linha</label>
                          <select
                            value={editingProduct.line || 'Feminina'}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                line: e.target.value as FragranceLine,
                              })
                            }
                            className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                          >
                            <option value="Feminina">Feminina</option>
                            <option value="Masculina">Masculina</option>
                            <option value="Unissex">Unissex</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Família Olfativa</label>
                          <input
                            type="text"
                            value={editingProduct.olfactoryFamily || ''}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                olfactoryFamily: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Preço (R$)</label>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={editingProduct.price || 139.9}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                price: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 text-sm font-mono-num border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs mb-1">Estoque</label>
                          <input
                            type="number"
                            required
                            value={editingProduct.stock ?? 0}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                stock: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 text-sm font-mono-num border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs mb-1">Descrição Olfativa</label>
                        <textarea
                          rows={2}
                          value={editingProduct.description || ''}
                          onChange={(e) =>
                            setEditingProduct({ ...editingProduct, description: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs mb-1">
                          Imagem do Produto (Upload via Vercel Blob)
                        </label>
                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            type="text"
                            value={editingProduct.imageUrl || ''}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                            }
                            className="flex-1 px-3 py-2 text-xs border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                          />
                          <label className="px-3.5 py-2 text-xs font-medium border border-[#0E3B2C] text-[#0E3B2C] dark:border-[#D1A654] dark:text-[#D1A654] cursor-pointer inline-flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingImg ? 'Enviando...' : 'Upload Foto'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadImage(file, 'product');
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="flex justify-end gap-3 pt-3">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(null)}
                          className="px-4 py-2 text-xs border border-[#E5DEC9] dark:border-[#2F2A24] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2 text-xs font-medium bg-[#0E3B2C] text-[#FAF8F4] cursor-pointer"
                        >
                          Salvar Produto
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: PEDIDOS */}
            {activeTab === 'pedidos' && (
              <div className="bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E5DEC9] dark:border-[#2F2A24] text-xs uppercase text-[#5C5346]">
                    <tr>
                      <th className="py-3 px-4">Pedido</th>
                      <th className="py-3 px-4">Canal</th>
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">Itens</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4">Pagamento</th>
                      <th className="py-3 px-4">Status Pedido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DEC9]/60 dark:divide-[#2F2A24]">
                    {overview.orders.map((order) => (
                      <tr key={order.id}>
                        <td className="py-3 px-4 font-mono-num font-medium">
                          #{order.orderNumber}
                        </td>
                        <td className="py-3 px-4 uppercase text-xs">{order.channel}</td>
                        <td className="py-3 px-4">
                          <div>{order.customerName}</div>
                          <div className="text-xs text-[#5C5346]">{order.customerPhone}</div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {order.items.map((it) => `${it.quantity}x ${it.productName}`).join(', ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num">
                          {formatBRL(order.total)}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize">{order.paymentStatus}</td>
                        <td className="py-3 px-4">
                          <select
                            value={order.orderStatus}
                            onChange={(e) =>
                              handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            className="px-2.5 py-1 text-xs bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                          >
                            <option value="pendente">pendente</option>
                            <option value="pago">pago</option>
                            <option value="enviado">enviado</option>
                            <option value="entregue">entregue</option>
                            <option value="cancelado">cancelado</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 5: CUPONS */}
            {activeTab === 'cupons' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleCreateCoupon}
                  className="lg:col-span-4 bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 space-y-4"
                >
                  <h3 className="font-serif-display text-lg font-semibold">Gerar Novo Cupom</h3>
                  <div>
                    <label className="block text-xs mb-1">Código *</label>
                    <input
                      type="text"
                      required
                      placeholder="VIP15"
                      value={newCouponCode}
                      onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 text-sm font-mono-num uppercase border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs mb-1">Tipo</label>
                      <select
                        value={newCouponType}
                        onChange={(e) =>
                          setNewCouponType(e.target.value as 'percentage' | 'fixed')
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                      >
                        <option value="percentage">Porcentagem (%)</option>
                        <option value="fixed">Valor Fixo (R$)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs mb-1">Valor</label>
                      <input
                        type="number"
                        required
                        value={newCouponVal}
                        onChange={(e) => setNewCouponVal(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-num border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs mb-1">Pedido Mín. (R$)</label>
                      <input
                        type="number"
                        value={newCouponMin}
                        onChange={(e) => setNewCouponMin(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-num border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs mb-1">Limite Usos</label>
                      <input
                        type="number"
                        value={newCouponMaxUses}
                        onChange={(e) => setNewCouponMaxUses(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono-num border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs mb-1">Validade</label>
                    <input
                      type="date"
                      value={newCouponExp}
                      onChange={(e) => setNewCouponExp(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#0E3B2C] text-[#FAF8F4] text-xs font-medium cursor-pointer"
                  >
                    Criar Cupom
                  </button>
                </form>

                <div className="lg:col-span-8 bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E5DEC9] dark:border-[#2F2A24] text-xs uppercase text-[#5C5346]">
                      <tr>
                        <th className="py-3 px-4">Código</th>
                        <th className="py-3 px-4">Desconto</th>
                        <th className="py-3 px-4">Usos</th>
                        <th className="py-3 px-4">Validade</th>
                        <th className="py-3 px-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DEC9]/60 dark:divide-[#2F2A24]">
                      {overview.coupons.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 px-4 font-mono-num font-medium">{c.code}</td>
                          <td className="py-3 px-4 font-mono-num">
                            {c.discountType === 'percentage'
                              ? `${c.discountValue}%`
                              : formatBRL(c.discountValue)}
                          </td>
                          <td className="py-3 px-4 font-mono-num">
                            {c.usedCount} / {c.maxUses}
                          </td>
                          <td className="py-3 px-4 font-mono-num">{c.expiresAt}</td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteCoupon(c.id)}
                              className="text-red-700 hover:underline text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remover</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 6: CONFIGURAÇÕES & VERCEL */}
            {activeTab === 'config' && settingsDraft && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 md:p-8 space-y-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-serif-display text-xl font-semibold">
                    Configurações da Marca, Pagamento & Deploy Vercel
                  </h3>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-medium bg-[#0E3B2C] text-[#FAF8F4] cursor-pointer"
                  >
                    Salvar Alterações
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs mb-1">Nome da Marca</label>
                    <input
                      type="text"
                      value={settingsDraft.brandName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, brandName: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">Slogan</label>
                    <input
                      type="text"
                      value={settingsDraft.slogan}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, slogan: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs mb-1">Título Hero Principal</label>
                    <input
                      type="text"
                      value={settingsDraft.heroTitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, heroTitle: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs mb-1">Subtítulo Hero</label>
                    <textarea
                      rows={2}
                      value={settingsDraft.heroSubtitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, heroSubtitle: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">WhatsApp Oficial (Número com DDD ou Link wa.me)</label>
                    <input
                      type="text"
                      value={settingsDraft.whatsappNumber}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm font-mono-num border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">Instagram Handle</label>
                    <input
                      type="text"
                      value={settingsDraft.instagramHandle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, instagramHandle: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs mb-1">Mensagem Automática WhatsApp</label>
                    <input
                      type="text"
                      value={settingsDraft.whatsappMessage}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, whatsappMessage: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:col-span-2">
                    <div>
                      <label className="block text-xs mb-1">Frete Grátis a partir de (R$)</label>
                      <input
                        type="number"
                        value={settingsDraft.freeShippingThreshold}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            freeShippingThreshold: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 text-sm font-mono-num border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs mb-1">Frete Padrão (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={settingsDraft.flatShippingFee}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            flatShippingFee: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 text-sm font-mono-num border border-[#E5DEC9] dark:border-[#2F2A24] bg-[#FAF8F4] dark:bg-[#11100E]"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] text-xs space-y-1.5">
                  <div className="font-semibold text-[#161412] dark:text-[#F6F1E7]">
                    Checklist de Deploy Vercel (.env.example pronto)
                  </div>
                  <p className="text-[#5C5346] dark:text-[#B6AA99]">
                    Variáveis de ambiente suportadas automaticamente na Vercel:{' '}
                    <span className="font-mono-num">
                      ADMIN_EMAIL, ADMIN_PASSWORD, BLOB_READ_WRITE_TOKEN, APP_URL
                    </span>
                    . Vercel Blob:{' '}
                    {overview.vercelBlobConfigured ? 'Conectado' : 'Fallback local ativo'}.
                  </p>
                </div>
              </form>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
}
