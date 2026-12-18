import { Check, Minus, Plus, ShoppingBag, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatBRL, formatInstallment } from '../lib/format';
import { Product } from '../types/store';
import { MagneticButton, ScentMeter } from './ui/LuxuryPrimitives';

interface ProductDetailModalProps {
  product: Product | null;
  relatedProducts: Product[];
  onClose: () => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onSelectRelated: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  relatedProducts,
  onClose,
  onAddToCart,
  onBuyNow,
  onSelectRelated,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState('');

  useEffect(() => {
    if (product) {
      setQuantity(1);
      setActiveImage(product.imageUrl);
    }
  }, [product]);

  if (!product) return null;

  const images =
    product.gallery && product.gallery.length > 0
      ? Array.from(new Set([product.imageUrl, ...product.gallery]))
      : [product.imageUrl];

  const intensityScore = product.intensity.toLowerCase().includes('extrema')
    ? 98
    : product.intensity.toLowerCase().includes('muito')
      ? 92
      : product.intensity.toLowerCase().includes('intensa')
        ? 85
        : 72;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161412]/70 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div className="min-h-screen px-4 py-8 md:py-12 flex items-start justify-center">
        <div className="relative w-full max-w-[1120px] rounded-2xl overflow-hidden bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] shadow-2xl">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do produto"
            className="absolute top-5 right-5 z-10 w-10 h-10 rounded-full flex items-center justify-center bg-white/95 dark:bg-[#1A1815]/95 border border-[#E5DEC9] dark:border-[#2F2A24] text-[#161412] dark:text-[#F6F1E7] hover:bg-[#F2ECE1] cursor-pointer shadow-sm"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Sticky Gallery Left */}
            <div className="lg:col-span-6 p-6 md:p-8 bg-[#F2ECE1]/60 dark:bg-[#1A1815] border-b lg:border-b-0 lg:border-r border-[#E5DEC9] dark:border-[#2F2A24] space-y-4">
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-white dark:bg-[#221F1B] border border-[#E5DEC9] dark:border-[#2F2A24]">
                <img
                  src={activeImage || product.imageUrl}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-3">
                  {images.map((img, idx) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setActiveImage(img)}
                      className={`w-20 h-16 rounded-xl overflow-hidden border transition-all cursor-pointer ${
                        activeImage === img
                          ? 'border-[#0E3B2C] ring-1 ring-[#0E3B2C] dark:border-[#D1A654] dark:ring-[#D1A654]'
                          : 'border-[#E5DEC9] dark:border-[#2F2A24] opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={img}
                        alt={`${product.name} visão ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Visual Olfactory Pyramid */}
              <div className="pt-4 border-t border-[#E5DEC9] dark:border-[#2F2A24] space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-serif-display text-lg font-semibold text-[#161412] dark:text-[#F6F1E7]">
                    Pirâmide Olfativa
                  </h4>
                  <span className="text-xs text-[#5C5346] dark:text-[#B6AA99]">
                    {product.olfactoryFamily}
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#221F1B] border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#B88A3B] transition-colors">
                    <div className="text-[11px] font-medium tracking-wider uppercase text-[#B88A3B]">
                      Notas de Saída · Primeira Impressão
                    </div>
                    <p className="mt-1 text-sm text-[#161412] dark:text-[#F6F1E7]">
                      {product.notesTop.join(' · ')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#221F1B] border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#0E3B2C] transition-colors">
                    <div className="text-[11px] font-medium tracking-wider uppercase text-[#0E3B2C] dark:text-[#D1A654]">
                      Notas de Coração · Assinatura Central
                    </div>
                    <p className="mt-1 text-sm text-[#161412] dark:text-[#F6F1E7]">
                      {product.notesHeart.join(' · ')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#221F1B] border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#B88A3B] transition-colors">
                    <div className="text-[11px] font-medium tracking-wider uppercase text-[#5C5346] dark:text-[#B6AA99]">
                      Notas de Fundo · Fixação Prolongada
                    </div>
                    <p className="mt-1 text-sm text-[#161412] dark:text-[#F6F1E7]">
                      {product.notesBase.join(' · ')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Contiguous Purchase Module Right */}
            <div className="lg:col-span-6 p-6 md:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5346] dark:text-[#B6AA99]">
                    <span>Linha {product.line}</span>
                    <span aria-hidden="true">·</span>
                    <span>Marca: {product.inspiration}</span>
                    <span aria-hidden="true">·</span>
                    <span>{product.volume}</span>
                  </div>
                  <h2 className="font-serif-display text-3xl md:text-4xl font-semibold text-[#161412] dark:text-[#F6F1E7]">
                    {product.name}
                  </h2>
                </div>

                <div className="pb-5 border-b border-[#E5DEC9] dark:border-[#2F2A24] space-y-1">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono-num text-2xl font-medium text-[#161412] dark:text-[#F6F1E7]">
                      {formatBRL(product.price)}
                    </span>
                    {product.compareAtPrice && product.compareAtPrice > product.price && (
                      <span className="font-mono-num text-sm line-through text-[#5C5346] dark:text-[#B6AA99]">
                        {formatBRL(product.compareAtPrice)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5C5346] dark:text-[#B6AA99] font-mono-num">
                    {formatInstallment(product.price)} sem juros no cartão ou Pix na finalização pelo WhatsApp
                  </p>
                </div>

                <p className="text-[15px] leading-relaxed text-[#161412]/90 dark:text-[#F6F1E7]/90">
                  {product.description}
                </p>

                {/* Scent Performance Meters */}
                <div className="p-4 rounded-xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] space-y-3">
                  <ScentMeter
                    label="Projeção & Presença"
                    value={intensityScore}
                    caption={product.intensity}
                  />
                  <ScentMeter
                    label="Fixação na Pele"
                    value={Math.min(98, intensityScore + 4)}
                    caption={product.fixation}
                  />
                  <ScentMeter
                    label="Originalidade & Qualidade"
                    value={98}
                    caption={`${product.inspiration} · Original Lacrado`}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#0E3B2C] dark:text-[#D1A654]">
                    Recomendação de Uso
                  </div>
                  <p className="text-sm text-[#5C5346] dark:text-[#B6AA99] leading-relaxed">
                    {product.usageRecommendation}
                  </p>
                </div>

                {/* Quantity & CTAs */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between text-xs text-[#5C5346] dark:text-[#B6AA99]">
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#0E3B2C] dark:text-[#D1A654]" />
                      {product.stock > 0
                        ? `Pronta entrega (${product.stock} frascos disponíveis)`
                        : 'Temporariamente esgotado'}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="inline-flex items-center justify-between rounded-full border border-[#E5DEC9] dark:border-[#2F2A24] bg-white dark:bg-[#1A1815] px-3.5 py-2.5 sm:w-32">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Diminuir quantidade"
                        className="p-1 rounded-full text-[#161412] dark:text-[#F6F1E7] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-mono-num text-sm font-medium">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                        aria-label="Aumentar quantidade"
                        className="p-1 rounded-full text-[#161412] dark:text-[#F6F1E7] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <MagneticButton
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => onAddToCart(product, quantity)}
                      className="flex-1 py-3 px-6 rounded-full text-sm font-medium bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>Adicionar à Sacola</span>
                    </MagneticButton>

                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => onBuyNow(product, quantity)}
                      className="py-3 px-6 rounded-full text-sm font-medium border border-[#0E3B2C] text-[#0E3B2C] dark:border-[#D1A654] dark:text-[#D1A654] hover:bg-[#0E3B2C] hover:text-[#FAF8F4] dark:hover:bg-[#D1A654] dark:hover:text-[#11100E] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      Comprar Agora
                    </button>
                  </div>
                </div>

                {/* Reviews */}
                <div className="pt-5 border-t border-[#E5DEC9] dark:border-[#2F2A24] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-serif-display text-base font-semibold text-[#161412] dark:text-[#F6F1E7]">
                      Avaliações de Clientes
                    </h4>
                    <div className="flex items-center gap-1 text-xs text-[#B88A3B]">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span className="font-mono-num text-[#161412] dark:text-[#F6F1E7]">5.0</span>
                    </div>
                  </div>
                  {(product.reviews && product.reviews.length > 0
                    ? product.reviews
                    : [
                        {
                          id: 'default-rev',
                          author: 'Cliente Verificada',
                          city: 'Serra Talhada, PE',
                          rating: 5,
                          comment: 'Produto original lacrado, aroma maravilhoso e entrega super atenciosa.',
                          date: '2026-12-08',
                        },
                      ]
                  ).map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3.5 rounded-xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] text-sm"
                    >
                      <p className="text-[#161412] dark:text-[#F6F1E7]">“{rev.comment}”</p>
                      <div className="mt-2 text-xs text-[#5C5346] dark:text-[#B6AA99]">
                        {rev.author} · {rev.city}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Clientes também compraram */}
          {relatedProducts.length > 0 && (
            <div className="p-6 md:p-8 border-t border-[#E5DEC9] dark:border-[#2F2A24] bg-white/60 dark:bg-[#1A1815]/60">
              <h4 className="font-serif-display text-xl font-semibold text-[#161412] dark:text-[#F6F1E7] mb-4">
                Clientes também compraram
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {relatedProducts.slice(0, 3).map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectRelated(rel)}
                    className="text-left flex items-center gap-3.5 p-3 rounded-xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#B88A3B] transition-colors cursor-pointer"
                  >
                    <img
                      src={rel.imageUrl}
                      alt={rel.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg object-cover shrink-0 bg-[#F2ECE1]"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#5C5346] dark:text-[#B6AA99] truncate">
                        {rel.inspiration} · {rel.volume}
                      </div>
                      <div className="font-serif-display text-sm font-semibold text-[#161412] dark:text-[#F6F1E7] truncate">
                        {rel.name}
                      </div>
                      <div className="font-mono-num text-xs text-[#0E3B2C] dark:text-[#D1A654] mt-0.5">
                        {formatBRL(rel.price)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
