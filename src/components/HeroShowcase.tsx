import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BRAND_LOGO_URL } from '../data/catalog';
import { Product, SiteSettings } from '../types/store';
import { MagneticButton } from './ui/LuxuryPrimitives';

interface HeroShowcaseProps {
  products: Product[];
  settings: SiteSettings;
  onExploreCollection: () => void;
  onOpenCommandSearch: () => void;
  onSelectProduct: (product: Product) => void;
}

export function HeroShowcase({
  products,
  settings,
  onExploreCollection,
  onOpenCommandSearch,
  onSelectProduct,
}: HeroShowcaseProps) {
  // Build rotating slides directly from active registered products
  const slides = useMemo(() => {
    const active = products.filter((p) => p.active && p.imageUrl);
    if (active.length === 0) return [];
    // Prioritize featured/bestsellers first, then rest of catalog so all registered products cycle
    const featuredFirst = [
      ...active.filter((p) => p.featured),
      ...active.filter((p) => !p.featured),
    ];
    return featuredFirst;
  }, [products]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    if (activeIndex >= slides.length && slides.length > 0) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  const goToSlide = (nextIdx: number) => {
    if (slides.length <= 1) return;
    const normalized = (nextIdx + slides.length) % slides.length;
    if (normalized === activeIndex) return;
    setPrevIndex(activeIndex);
    setActiveIndex(normalized);
  };

  useEffect(() => {
    if (slides.length <= 1 || isPaused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setPrevIndex((currPrev) => {
        void currPrev;
        return activeIndex;
      });
      setActiveIndex((curr) => (curr + 1) % slides.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [slides.length, isPaused, reducedMotion, activeIndex]);

  const currentProduct = slides[activeIndex] ?? null;

  // Compact rail of 5 visible product thumbs centered/starting near current index
  const railIndices = useMemo(() => {
    if (slides.length === 0) return [];
    const count = Math.min(5, slides.length);
    const indices: number[] = [];
    for (let i = 0; i < count; i++) {
      indices.push((activeIndex + i) % slides.length);
    }
    return indices;
  }, [slides.length, activeIndex]);

  return (
    <section
      className="relative border-b border-[#E5DEC9] dark:border-[#2F2A24] bg-[#141210] text-[#FAF8F4] overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Full-bleed cross-fading registered product backdrop layers */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#141210]">
        {slides.length > 0 ? (
          slides.map((item, idx) => {
            const isActive = idx === activeIndex;
            const isPrevious = idx === prevIndex;
            // Render active, previous, and next slide images cleanly for butter-smooth crossfade
            const isNext = idx === (activeIndex + 1) % slides.length;
            if (!isActive && !isPrevious && !isNext) return null;

            return (
              <div
                key={item.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-[1300ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isActive ? 'opacity-100 z-[2]' : isPrevious ? 'opacity-0 z-[1]' : 'opacity-0 z-0'
                }`}
              >
                <img
                  src={item.imageUrl}
                  alt={`${item.name} — ${item.inspiration}`}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover object-center transition-transform duration-[6000ms] ease-out ${
                    isActive && !reducedMotion ? 'scale-100' : 'scale-[1.09]'
                  }`}
                />
              </div>
            );
          })
        ) : (
          <img
            src={settings.heroImageUrl}
            alt="Belle Fragrances — Coleção Signature"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}

        {/* Measured directional & radial high-contrast luxury scrims (>= 4.5:1 legibility) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[3] bg-gradient-to-r from-[#11100E]/92 via-[#11100E]/68 to-[#11100E]/28 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[3] bg-gradient-to-t from-[#11100E]/88 via-transparent to-[#11100E]/45 pointer-events-none"
        />
      </div>

      {/* Foreground Editorial Content Grid */}
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 py-12 md:py-20 lg:py-24 min-h-[540px] lg:min-h-[640px] flex flex-col justify-between gap-10 md:gap-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 min-w-0 space-y-6 md:space-y-7">
            <div className="gsap-hero-stagger flex items-center gap-4">
              <img
                src={BRAND_LOGO_URL}
                alt={settings.brandName}
                referrerPolicy="no-referrer"
                className="h-16 sm:h-20 w-auto max-w-[180px] object-contain bg-transparent shrink-0 drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)]"
              />
              <div className="text-[11px] tracking-[0.22em] sm:tracking-[0.26em] uppercase text-[#E3BC73] font-medium">
                Maison Belle · Haute Parfumerie Artesanal
              </div>
            </div>

            <h1 className="gsap-hero-stagger font-serif-display text-4xl sm:text-5xl lg:text-[64px] font-medium leading-[1.02] tracking-tight text-[#FAF8F4] [text-wrap:balance] break-words">
              {settings.heroTitle.includes(',') ? (
                <>
                  <span>{settings.heroTitle.split(',')[0]},</span>{' '}
                  <span className="font-editorial-italic font-normal text-[#E3BC73]">
                    {settings.heroTitle.split(',').slice(1).join(',').trim()}
                  </span>
                </>
              ) : (
                settings.heroTitle
              )}
            </h1>

            <p className="gsap-hero-stagger text-[15px] md:text-base text-[#E5DEC9]/90 leading-relaxed max-w-xl">
              {settings.heroSubtitle}
            </p>

            <div className="gsap-hero-stagger flex flex-wrap items-center gap-3.5 pt-1">
              <MagneticButton
                type="button"
                onClick={onExploreCollection}
                className="px-7 sm:px-8 py-3.5 rounded-full text-sm font-medium tracking-wide bg-[#0E3B2C] text-[#FAF8F4] border border-[#B88A3B]/60 hover:bg-[#134D3A] transition-colors cursor-pointer shadow-lg"
              >
                <span>{settings.heroCtaText}</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>

              <button
                type="button"
                onClick={onOpenCommandSearch}
                className="px-6 sm:px-7 py-3.5 rounded-full text-sm font-medium border border-[#E5DEC9]/40 bg-[#11100E]/55 text-[#FAF8F4] hover:border-[#E3BC73] hover:bg-[#11100E]/80 transition-colors inline-flex items-center gap-2.5 cursor-pointer"
              >
                <Search className="w-4 h-4 text-[#E3BC73]" />
                <span>Buscar por Inspiração</span>
              </button>
            </div>

            <p className="gsap-hero-stagger font-editorial-italic text-base text-[#E5DEC9]/85 tracking-wide">
              “{settings.slogan}”
            </p>
          </div>

          {/* Right Spotlight Product Card Floating cleanly on bottom-right */}
          {currentProduct && (
            <div className="gsap-hero-stagger lg:col-span-5 min-w-0 flex lg:justify-end">
              <div className="w-full max-w-sm rounded-2xl bg-[#161412]/84 border border-[#E5DEC9]/25 p-5 sm:p-6 space-y-4 transition-all duration-500 shadow-2xl">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-[#E3BC73]">
                  <span>Em Cena no Ateliê</span>
                  <span className="font-mono-num text-[#E5DEC9]/80">
                    {String(activeIndex + 1).padStart(2, '0')} /{' '}
                    {String(slides.length).padStart(2, '0')}
                  </span>
                </div>

                <div
                  key={currentProduct.id}
                  className="space-y-1.5 transition-opacity duration-500"
                >
                  <div className="text-xs text-[#E5DEC9]/75">
                    {currentProduct.line} · Inspiração: {currentProduct.inspiration}
                  </div>
                  <h2 className="font-serif-display text-2xl sm:text-3xl font-medium text-[#FAF8F4]">
                    {currentProduct.name}
                  </h2>
                  <p className="text-xs text-[#E5DEC9]/80 line-clamp-2 leading-relaxed">
                    {currentProduct.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E5DEC9]/15 flex items-center justify-between gap-3">
                  <div className="text-xs font-mono-num text-[#E3BC73]">
                    {currentProduct.volume} · R${' '}
                    {currentProduct.price.toFixed(2).replace('.', ',')}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(currentProduct)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FAF8F4]/10 hover:bg-[#E3BC73] text-xs font-medium text-[#FAF8F4] hover:text-[#161412] transition-colors cursor-pointer shrink-0"
                  >
                    <span>Descobrir Notas</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Carousel Rail & Transition Controls */}
        {slides.length > 1 && (
          <div className="pt-6 border-t border-[#FAF8F4]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
            {/* Registered product quick-jump thumbnails (wrap cleanly without horizontal bar) */}
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {railIndices.map((idx) => {
                const item = slides[idx];
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    className={`group flex items-center gap-2 pr-3.5 pl-1.5 py-1.5 rounded-full border transition-all duration-300 max-w-full cursor-pointer ${
                      isSelected
                        ? 'border-[#E3BC73] bg-[#FAF8F4]/14 text-[#FAF8F4]'
                        : 'border-[#FAF8F4]/15 bg-[#11100E]/50 text-[#E5DEC9]/75 hover:border-[#FAF8F4]/40 hover:text-[#FAF8F4]'
                    }`}
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover shrink-0 bg-[#221F1B]"
                    />
                    <div className="text-left min-w-0">
                      <div className="text-[11px] font-medium leading-tight truncate">
                        {item.name}
                      </div>
                      <div className="text-[10px] text-[#E3BC73]/90 leading-tight truncate">
                        {item.inspiration}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Arrow + Play/Pause Controls */}
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Retomar transição' : 'Pausar transição'}
                className="p-2.5 rounded-full border border-[#FAF8F4]/25 bg-[#11100E]/60 text-[#FAF8F4] hover:border-[#E3BC73] transition-colors cursor-pointer"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => goToSlide(activeIndex - 1)}
                aria-label="Perfume anterior"
                className="p-2.5 rounded-full border border-[#FAF8F4]/25 bg-[#11100E]/60 text-[#FAF8F4] hover:border-[#E3BC73] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => goToSlide(activeIndex + 1)}
                aria-label="Próximo perfume"
                className="p-2.5 rounded-full border border-[#FAF8F4]/25 bg-[#11100E]/60 text-[#FAF8F4] hover:border-[#E3BC73] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4-column craft strip below hero split */}
      <div className="relative z-10 border-t border-[#E5DEC9]/20 bg-[#FAF8F4] dark:bg-[#1A1815] text-[#161412] dark:text-[#F6F1E7]">
        <div className="max-w-[1280px] mx-auto px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
          <div>
            <div className="font-medium">Parfum 50ml Artesanal</div>
            <div className="text-[#5C5346] dark:text-[#B6AA99] mt-0.5">
              28% de concentração de essência pura
            </div>
          </div>
          <div>
            <div className="font-medium">Busca por Inspiração</div>
            <div className="text-[#5C5346] dark:text-[#B6AA99] mt-0.5">
              Encontre sua releitura pelo clássico original
            </div>
          </div>
          <div>
            <div className="font-medium">InfinitePay · Pix & 12x</div>
            <div className="text-[#5C5346] dark:text-[#B6AA99] mt-0.5">
              Pix taxa zero ou parcelamento em até 12x
            </div>
          </div>
          <div>
            <div className="font-medium">Frete Grátis Brasil</div>
            <div className="text-[#5C5346] dark:text-[#B6AA99] mt-0.5 font-mono-num">
              Acima de R$ {settings.freeShippingThreshold.toFixed(0)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
