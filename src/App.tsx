import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  BookOpen,
  Command,
  MessageCircle,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { AtelierBottle3D } from './components/AtelierBottle3D';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { CinematicIntro } from './components/CinematicIntro';
import { CommandSearchModal } from './components/CommandSearchModal';
import { FloatingSocialsAndConcierge } from './components/FloatingSocialsAndConcierge';
import { Footer } from './components/Footer';
import { HeroShowcase } from './components/HeroShowcase';
import { Navbar } from './components/Navbar';
import { OlfactoryGalleryStrip } from './components/OlfactoryGalleryStrip';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { SpotlightCard } from './components/ui/LuxuryPrimitives';
import {
  BLOG_POSTS,
  DEFAULT_SITE_SETTINGS,
  IMG_ATELIER_BOTANICAL,
  INITIAL_PRODUCTS,
} from './data/catalog';
import { EMPTY_DELIVERY_DRAFT } from './lib/correios';
import { testFirestoreConnection } from './lib/firebase';
import { buildWhatsAppUrl } from './lib/format';
import { BlogPost, CartItem, DeliveryDraft, Product, SiteSettings } from './types/store';

gsap.registerPlugin(ScrollTrigger);

type LineFilter = 'Todas' | 'Feminina' | 'Masculina' | 'Unissex' | 'Lançamentos' | 'Mais Vendidos';

const CLIENT_TESTIMONIALS = [
  {
    id: 't1',
    quote:
      'Troquei meu frasco importado pelo Good Belle e recebo os mesmos elogios no escritório — com fixação de mais de 12 horas na pele.',
    name: 'Mariana Andrade',
    role: 'Arquiteta · Belo Horizonte, MG',
    product: 'Good Belle (50ml Parfum)',
  },
  {
    id: 't2',
    quote:
      'O Lancelot entrega a baunilha bourbon amadeirada com equilíbrio impecável. Embalagem digna de alta perfumaria de nicho.',
    name: 'Henrique Saldanha',
    role: 'Empresário · Salvador, BA',
    product: 'Lancelot (50ml Parfum)',
  },
  {
    id: 't3',
    quote:
      'Erba One projeta com elegância do início ao fim da noite. Já garanti o terceiro frasco e presenteei minha irmã com o Lilly Belle.',
    name: 'Camila Vasconcelos',
    role: 'Médica · São Paulo, SP',
    product: 'Erba One (50ml Parfum)',
  },
];

export default function App() {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>(BLOG_POSTS);

  const [viewMode, setViewMode] = useState<'store' | 'checkout' | 'admin'>('store');
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !window.location.search.includes('payment=return');
  });
  const [darkMode, setDarkMode] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);
  const [lineFilter, setLineFilter] = useState<LineFilter>('Todas');
  const [familyFilter, setFamilyFilter] = useState('Todas');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartNotice, setCartNotice] = useState('');
  const [deliveryDraft, setDeliveryDraft] = useState<DeliveryDraft>(EMPTY_DELIVERY_DRAFT);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactSubject, setContactSubject] = useState('Consultoria Olfativa');
  const [contactMsg, setContactMsg] = useState('');
  const [contactStatus, setContactStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const fetchBootstrap = useCallback(async () => {
    try {
      const resp = await fetch('/api/bootstrap');
      if (!resp.ok) return;
      const data = await resp.json();
      if (Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
      }
      if (data.settings) setSettings(data.settings);
      if (Array.isArray(data.blogPosts) && data.blogPosts.length > 0) {
        setBlogPosts(data.blogPosts);
      }
    } catch {
      // Keep initial catalog fallback seamlessly
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.title = settings.seoTitle || 'Belle Fragrances — Alta Perfumaria Artesanal';
  }, [settings.seoTitle]);

  // Global Cmd+K / Ctrl+K shortcut for Command Search Modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // GSAP Editorial Choreography & ScrollTrigger Parallax (runs smoothly right after intro reveals store)
  useEffect(() => {
    if (viewMode !== 'store' || showIntro) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.from('.gsap-hero-stagger', {
        y: 22,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.to('.gsap-atelier-parallax', {
        yPercent: -8,
        ease: 'none',
        scrollTrigger: {
          trigger: '#sobre',
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6,
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, [viewMode, showIntro]);

  const olfactoryFamilies = useMemo(() => {
    const set = new Set(products.map((p) => p.olfactoryFamily));
    return ['Todas', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.active) return false;
      if (lineFilter === 'Feminina' && !p.tags.includes('Feminina') && p.line !== 'Feminina') {
        return false;
      }
      if (lineFilter === 'Masculina' && !p.tags.includes('Masculina') && p.line !== 'Masculina') {
        return false;
      }
      if (lineFilter === 'Unissex' && !p.tags.includes('Unissex') && p.line !== 'Unissex') {
        return false;
      }
      if (lineFilter === 'Lançamentos' && !p.isNew) return false;
      if (lineFilter === 'Mais Vendidos' && !p.bestseller) return false;
      if (familyFilter !== 'Todas' && p.olfactoryFamily !== familyFilter) return false;

      if (q) {
        const haystack = [
          p.name,
          p.inspiration,
          p.olfactoryFamily,
          p.description,
          ...p.notesTop,
          ...p.notesHeart,
          ...p.notesBase,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, searchQuery, lineFilter, familyFilter, sortBy]);

  const relatedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    return products
      .filter((p) => p.id !== selectedProduct.id && p.line === selectedProduct.line && p.active)
      .slice(0, 3);
  }, [products, selectedProduct]);

  const addToCart = (product: Product, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + qty) }
            : item,
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, qty) }];
    });
    setCartNotice(`${product.name} adicionado à sacola.`);
    setTimeout(() => setCartNotice(''), 2500);
    setCartOpen(true);
  };

  const handleBuyNow = (product: Product, qty = 1) => {
    addToCart(product, qty);
    setSelectedProduct(null);
    setCartOpen(false);
    setViewMode('checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.min(item.product.stock, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleNavigate = (
    section: 'home' | 'colecao' | 'feminina' | 'masculina' | 'sobre' | 'contato' | 'diario',
  ) => {
    setViewMode('store');
    if (section === 'feminina') {
      setLineFilter('Feminina');
      setTimeout(() => document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' }), 60);
      return;
    }
    if (section === 'masculina') {
      setLineFilter('Masculina');
      setTimeout(() => document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' }), 60);
      return;
    }
    if (section === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus('sending');
    try {
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          phone: contactPhone,
          subject: contactSubject,
          message: contactMsg,
        }),
      });
      if (!resp.ok) {
        setContactStatus('error');
        return;
      }
      setContactStatus('sent');
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactMsg('');
    } catch {
      setContactStatus('error');
    }
  };

  if (viewMode === 'admin') {
    return (
      <AdminPanel
        onExit={() => {
          setViewMode('store');
          fetchBootstrap();
        }}
        onDataUpdated={fetchBootstrap}
      />
    );
  }

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div
      ref={rootRef}
      className="min-h-screen w-full max-w-full overflow-x-clip bg-[#FAF8F4] dark:bg-[#11100E] text-[#161412] dark:text-[#F6F1E7] transition-colors duration-200"
    >
      <Navbar
        brandName={settings.brandName}
        cartCount={cartCount}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
      />

      {cartNotice && (
        <div className="fixed top-20 right-6 z-40 px-4 py-2.5 bg-[#0E3B2C] text-[#FAF8F4] text-xs font-medium shadow-lg">
          {cartNotice}
        </div>
      )}

      {viewMode === 'checkout' ? (
        <CheckoutView
          items={cart}
          settings={settings}
          deliveryDraft={deliveryDraft}
          onUpdateDeliveryDraft={setDeliveryDraft}
          onBack={() => setViewMode('store')}
          onOrderCompleted={() => {
            setCart([]);
            setDeliveryDraft(EMPTY_DELIVERY_DRAFT);
            fetchBootstrap();
          }}
        />
      ) : (
        <main>
          {/* 1. CINEMATIC ROTATING PRODUCT-BACKDROP HERO */}
          <HeroShowcase
            products={products}
            settings={settings}
            onExploreCollection={() => handleNavigate('colecao')}
            onOpenCommandSearch={() => setCommandOpen(true)}
            onSelectProduct={(p) => setSelectedProduct(p)}
          />

          {/* 2. INTERACTIVE THREE.JS 360° COUTURE ATELIER */}
          <AtelierBottle3D
            onExploreFragrance={(name) => {
              const target = products.find(
                (p) => p.name.toLowerCase() === name.toLowerCase(),
              );
              if (target) setSelectedProduct(target);
            }}
          />

          {/* 3. SKIPER-STYLE EXPANDING OLFACTORY FAMILIES + SMART COLLECTION GRID */}
          <OlfactoryGalleryStrip
            onSelectChapter={(filterKey) => {
              setLineFilter(filterKey);
              document.getElementById('colecao')?.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          <section id="colecao" className="max-w-[1280px] mx-auto px-6 py-14 md:py-20 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E5DEC9] dark:border-[#2F2A24] pb-8">
              <div className="space-y-2 max-w-xl">
                <span className="text-[11px] uppercase tracking-[0.24em] text-[#B88A3B] font-medium">
                  La Collection · Curadoria Olfativa
                </span>
                <h2 className="font-serif-display text-3xl md:text-[42px] font-medium text-[#161412] dark:text-[#F6F1E7] leading-tight">
                  Coleção{' '}
                  <span className="font-editorial-italic text-[#0E3B2C] dark:text-[#D1A654]">
                    Belle Fragrances
                  </span>
                </h2>
                <p className="text-sm text-[#5C5346] dark:text-[#B6AA99] leading-relaxed">
                  Pesquise pela assinatura Belle ou pelo ícone internacional de inspiração — como “Good Girl”, “Lily”, “Althair” ou “Yara”.
                </p>
              </div>

              {/* Search + Command Palette Trigger + Theme Switch */}
              <div className="flex items-center gap-2 sm:gap-2.5 w-full lg:w-auto min-w-0">
                <div className="relative flex-1 min-w-0 lg:w-72">
                  <Search className="w-4 h-4 text-[#5C5346] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filtrar coleção ou inspiração..."
                    className="w-full min-w-0 pl-11 pr-4 py-2.5 rounded-full text-sm bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  title="Busca Rápida (⌘K)"
                  className="px-3.5 sm:px-4 py-2.5 rounded-full bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] hover:text-[#161412] hover:border-[#B88A3B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Command className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline font-mono-num">⌘K</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDarkMode((prev) => !prev)}
                  aria-label={darkMode ? 'Ativar tema claro' : 'Ativar tema escuro'}
                  title={darkMode ? 'Tema Claro' : 'Tema Escuro'}
                  className="p-2.5 rounded-full bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] text-[#161412] dark:text-[#F6F1E7] hover:border-[#B88A3B] transition-colors shrink-0 cursor-pointer"
                >
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Filter Toolbar (wraps cleanly with zero horizontal bar) */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {(
                  [
                    'Todas',
                    'Feminina',
                    'Masculina',
                    'Unissex',
                    'Lançamentos',
                    'Mais Vendidos',
                  ] as LineFilter[]
                ).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setLineFilter(tab)}
                    className={`px-4 sm:px-5 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      lineFilter === tab
                        ? 'bg-[#0E3B2C] text-[#FAF8F4] dark:bg-[#D1A654] dark:text-[#11100E] shadow-xs'
                        : 'bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] text-[#5C5346] dark:text-[#B6AA99] hover:text-[#161412] hover:border-[#B88A3B]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <select
                  aria-label="Filtrar por família olfativa"
                  value={familyFilter}
                  onChange={(e) => setFamilyFilter(e.target.value)}
                  className="w-full sm:w-auto max-w-full min-w-0 px-4 py-2 rounded-full text-xs bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none cursor-pointer"
                >
                  {olfactoryFamilies.map((fam) => (
                    <option key={fam} value={fam}>
                      {fam === 'Todas' ? 'Todas as Famílias' : fam}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Ordenar perfumes"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
                  className="w-full sm:w-auto max-w-full min-w-0 px-4 py-2 rounded-full text-xs bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none cursor-pointer"
                >
                  <option value="featured">Destaques do Ateliê</option>
                  <option value="price-asc">Menor Preço</option>
                  <option value="price-desc">Maior Preço</option>
                </select>
              </div>
            </div>

            {/* Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className="py-16 text-center rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-8 space-y-3">
                <p className="font-serif-display text-2xl">Nenhuma fragrância encontrada</p>
                <p className="text-sm text-[#5C5346] dark:text-[#B6AA99]">
                  Tente buscar outro clássico internacional ou limpar os filtros ativos.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setLineFilter('Todas');
                    setFamilyFilter('Todas');
                  }}
                  className="px-6 py-2.5 rounded-full text-xs font-medium bg-[#0E3B2C] text-[#FAF8F4] cursor-pointer"
                >
                  Ver Toda a Coleção
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={(p) => setSelectedProduct(p)}
                    onAddToCart={(p) => addToCart(p, 1)}
                  />
                ))}
              </div>
            )}

            {/* Attributable Client Proof (Adjacent to Collection) */}
            <div className="pt-10 border-t border-[#E5DEC9] dark:border-[#2F2A24] grid grid-cols-1 md:grid-cols-3 gap-6">
              {CLIENT_TESTIMONIALS.map((item) => (
                <SpotlightCard
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 flex flex-col justify-between gap-4"
                >
                  <p className="text-sm text-[#161412]/90 dark:text-[#F6F1E7]/90 leading-relaxed">
                    “{item.quote}”
                  </p>
                  <div className="pt-3 border-t border-[#E5DEC9]/70 dark:border-[#2F2A24] text-xs">
                    <div className="font-semibold text-[#161412] dark:text-[#F6F1E7]">
                      {item.name}
                    </div>
                    <div className="text-[#5C5346] dark:text-[#B6AA99] mt-0.5">
                      {item.role} · {item.product}
                    </div>
                  </div>
                </SpotlightCard>
              ))}
            </div>
          </section>

          {/* 4. SOBRE A BELLE & DIÁRIO OLFATIVO */}
          <section
            id="sobre"
            className="border-y border-[#E5DEC9] dark:border-[#2F2A24] bg-white dark:bg-[#1A1815] overflow-x-clip"
          >
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
              <div className="lg:col-span-6 min-w-0 rounded-2xl overflow-hidden border border-[#E5DEC9] dark:border-[#2F2A24] min-h-[300px] sm:min-h-[340px]">
                <img
                  src={IMG_ATELIER_BOTANICAL}
                  alt="Bancada artesanal do ateliê Belle Fragrances com bergamota, jasmim e baunilha"
                  referrerPolicy="no-referrer"
                  className="gsap-atelier-parallax w-full h-[112%] object-cover"
                />
              </div>

              <div className="lg:col-span-6 min-w-0 flex flex-col justify-center space-y-6">
                <span className="text-[11px] uppercase tracking-[0.24em] text-[#B88A3B] font-medium">
                  Savon & Parfums · L’Esprit Belle
                </span>
                <h2 className="font-serif-display text-3xl md:text-[42px] font-medium text-[#161412] dark:text-[#F6F1E7] leading-tight [text-wrap:balance]">
                  Perfumaria artesanal feita com{' '}
                  <span className="font-editorial-italic text-[#0E3B2C] dark:text-[#D1A654]">
                    amor em cada detalhe.
                  </span>
                </h2>
                <p className="text-[15px] text-[#5C5346] dark:text-[#B6AA99] leading-relaxed">
                  Nascida com o propósito de tornar a alta perfumaria internacional acessível sem abrir mão da excelência, a Belle Fragrances elabora cada frasco de 50ml em concentração Parfum, unindo matérias-primas selecionadas e tempo rigoroso de maceração.
                </p>
                <p className="text-[15px] text-[#5C5346] dark:text-[#B6AA99] leading-relaxed">
                  De Salvador para todo o Brasil, traduzimos grandes clássicos da perfumaria mundial em criações envolventes, elegantes e de fixação memorável.
                </p>

                <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-4 border-t border-[#E5DEC9] dark:border-[#2F2A24]">
                  <div>
                    <div className="font-mono-num text-xl sm:text-2xl font-medium text-[#0E3B2C] dark:text-[#D1A654]">
                      50ml
                    </div>
                    <div className="text-xs text-[#5C5346] dark:text-[#B6AA99] mt-0.5">
                      Concentração Parfum
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-xl sm:text-2xl font-medium text-[#0E3B2C] dark:text-[#D1A654]">
                      10–14h
                    </div>
                    <div className="text-xs text-[#5C5346] dark:text-[#B6AA99] mt-0.5">
                      Fixação média na pele
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-xl sm:text-2xl font-medium text-[#0E3B2C] dark:text-[#D1A654]">
                      98%
                    </div>
                    <div className="text-xs text-[#5C5346] dark:text-[#B6AA99] mt-0.5">
                      Satisfação em 60 dias
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Diário Olfativo */}
            <div id="diario" className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-20 space-y-6">
              <div className="flex items-center justify-between border-t border-[#E5DEC9] dark:border-[#2F2A24] pt-12">
                <div>
                  <span className="text-[11px] uppercase tracking-[0.24em] text-[#B88A3B]">
                    Le Journal
                  </span>
                  <h3 className="font-serif-display text-3xl font-medium mt-1">
                    Diário Olfativo
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {blogPosts.map((post) => (
                  <article
                    key={post.id}
                    onClick={() => setSelectedPost(post)}
                    className="group cursor-pointer min-w-0 rounded-2xl bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 flex flex-col sm:flex-row gap-5 hover:border-[#B88A3B] transition-colors"
                  >
                    <img
                      src={post.imageUrl}
                      alt={post.title}
                      referrerPolicy="no-referrer"
                      className="w-full sm:w-36 h-36 rounded-xl object-cover shrink-0 bg-[#F2ECE1]"
                    />
                    <div className="flex flex-col justify-between gap-3 min-w-0">
                      <div className="space-y-1.5">
                        <div className="text-xs text-[#5C5346] dark:text-[#B6AA99]">
                          {post.category} · {post.readTime}
                        </div>
                        <h4 className="font-serif-display text-xl font-semibold group-hover:text-[#0E3B2C] dark:group-hover:text-[#D1A654] transition-colors">
                          {post.title}
                        </h4>
                        <p className="text-xs text-[#5C5346] dark:text-[#B6AA99] line-clamp-2">
                          {post.excerpt}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E3B2C] dark:text-[#D1A654]">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Ler Artigo</span>
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* 5. CONTATO & CONSULTORIA */}
          <section id="contato" className="max-w-[1280px] mx-auto px-6 py-16 md:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
              <div className="lg:col-span-5 space-y-5">
                <span className="text-[11px] uppercase tracking-[0.24em] text-[#B88A3B] font-medium">
                  Consultoria Privée
                </span>
                <h2 className="font-serif-display text-3xl md:text-4xl font-medium [text-wrap:balance]">
                  Fale com uma{' '}
                  <span className="font-editorial-italic text-[#0E3B2C] dark:text-[#D1A654]">
                    Consultora Olfativa
                  </span>
                </h2>
                <p className="text-sm text-[#5C5346] dark:text-[#B6AA99] leading-relaxed">
                  Dúvidas sobre qual perfume combina mais com o seu estilo, pedidos corporativos ou revenda? Envie sua mensagem ou chame diretamente no WhatsApp oficial.
                </p>

                <div className="pt-2 space-y-3 text-sm">
                  <a
                    href={buildWhatsAppUrl(settings.whatsappNumber, settings.whatsappMessage)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#0E3B2C] text-[#FAF8F4] text-xs font-medium hover:bg-[#0B2E22] transition-colors shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Atendimento WhatsApp (71 98185-6303)</span>
                  </a>
                </div>
              </div>

              <form
                onSubmit={handleContactSubmit}
                className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 md:p-8 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Seu Nome *
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      E-mail *
                    </label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Assunto *
                    </label>
                    <input
                      type="text"
                      required
                      value={contactSubject}
                      onChange={(e) => setContactSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                    Mensagem *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24]"
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <button
                    type="submit"
                    disabled={contactStatus === 'sending'}
                    className="px-7 py-3 rounded-full text-xs font-medium bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] transition-colors cursor-pointer shadow-sm"
                  >
                    {contactStatus === 'sending' ? 'Enviando...' : 'Enviar Mensagem'}
                  </button>
                  {contactStatus === 'sent' && (
                    <span className="text-xs text-[#0E3B2C] dark:text-[#D1A654] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Mensagem recebida com sucesso.
                    </span>
                  )}
                  {contactStatus === 'error' && (
                    <span className="text-xs text-red-700">Erro ao enviar mensagem.</span>
                  )}
                </div>
              </form>
            </div>
          </section>
        </main>
      )}

      <Footer
        settings={settings}
        onNavigate={handleNavigate}
        onOpenAdmin={() => {
          setViewMode('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Origin UI / shadcn Command Search Modal (Cmd+K) */}
      <CommandSearchModal
        isOpen={commandOpen}
        products={products}
        onClose={() => setCommandOpen(false)}
        onSelectProduct={(p) => setSelectedProduct(p)}
      />

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        relatedProducts={relatedProducts}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
        onBuyNow={handleBuyNow}
        onSelectRelated={(p) => setSelectedProduct(p)}
      />

      {/* Blog Reader Modal */}
      {selectedPost && (
        <div className="fixed inset-0 z-50 bg-[#161412]/70 backdrop-blur-sm overflow-y-auto p-4 flex items-center justify-center">
          <article className="relative w-full max-w-2xl rounded-2xl bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 md:p-10 space-y-5 my-8">
            <button
              type="button"
              onClick={() => setSelectedPost(null)}
              aria-label="Fechar artigo"
              className="absolute top-5 right-5 p-2 rounded-full border border-[#E5DEC9] dark:border-[#2F2A24] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="text-xs text-[#B88A3B]">
              {selectedPost.category} · {selectedPost.publishedAt} · {selectedPost.readTime}
            </div>
            <h3 className="font-serif-display text-2xl md:text-3xl font-semibold">
              {selectedPost.title}
            </h3>
            <img
              src={selectedPost.imageUrl}
              alt={selectedPost.title}
              referrerPolicy="no-referrer"
              className="w-full h-60 rounded-xl object-cover"
            />
            <div className="space-y-4 text-sm leading-relaxed text-[#161412]/90 dark:text-[#F6F1E7]/90">
              {selectedPost.content.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </article>
        </div>
      )}

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        freeShippingThreshold={settings.freeShippingThreshold}
        deliveryDraft={deliveryDraft}
        onUpdateDeliveryDraft={setDeliveryDraft}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onCheckout={() => {
          setCartOpen(false);
          setViewMode('checkout');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Left Virtual Concierge & Right Official Instagram + WhatsApp Floating Dock */}
      {viewMode === 'store' && !showIntro && (
        <FloatingSocialsAndConcierge
          settings={settings}
          products={products}
          onSelectProduct={(p) => setSelectedProduct(p)}
        />
      )}

      {/* Monumental WebGL + GSAP Typographic Intro */}
      {viewMode === 'store' && showIntro && (
        <CinematicIntro onComplete={() => setShowIntro(false)} />
      )}
    </div>
  );
}
