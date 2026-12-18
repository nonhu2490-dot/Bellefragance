import {
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  MessageCircle,
  Package,
  QrCode,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateCorreiosOptions,
  formatCep,
  formatPhoneBR,
  lookupAddressByCep,
  lookupCepRegionLocal,
  normalizeCep,
  resolveSelectedCorreiosOption,
} from '../lib/correios';
import {
  buildOrderWhatsAppSummary,
  buildWhatsAppOrderUrl,
  formatBRL,
  formatInstallment,
} from '../lib/format';
import { CartItem, DeliveryDraft, Order, PaymentMethod, SiteSettings } from '../types/store';

function dispatchWhatsAppAnchor(url: string) {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

interface CheckoutViewProps {
  items: CartItem[];
  settings: SiteSettings;
  deliveryDraft: DeliveryDraft;
  onUpdateDeliveryDraft: React.Dispatch<React.SetStateAction<DeliveryDraft>>;
  onBack: () => void;
  onOrderCompleted: (order: Order) => void;
}

export function CheckoutView({
  items,
  settings,
  deliveryDraft,
  onUpdateDeliveryDraft,
  onBack,
  onOrderCompleted,
}: CheckoutViewProps) {
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerDocument, setCustomerDocument] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');

  const [cepNotice, setCepNotice] = useState('');
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const lastFetchedCepRef = useRef('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
  } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [submittedOrder, setSubmittedOrder] = useState<{
    order: Order;
    waUrl: string;
    waSummary: string;
  } | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const cleanCep = normalizeCep(deliveryDraft.shippingCep);

  const correiosOptions = useMemo(() => {
    if (cleanCep.length !== 8 || items.length === 0) return [];
    return calculateCorreiosOptions({
      cep: cleanCep,
      itemCount,
      subtotal,
      freeShippingThreshold: settings.freeShippingThreshold,
      cityHint: deliveryDraft.shippingCity,
      stateHint: deliveryDraft.shippingState,
    });
  }, [
    cleanCep,
    items.length,
    itemCount,
    subtotal,
    settings.freeShippingThreshold,
    deliveryDraft.shippingCity,
    deliveryDraft.shippingState,
  ]);

  const selectedShippingOption = useMemo(
    () => resolveSelectedCorreiosOption(correiosOptions, deliveryDraft.shippingMethod),
    [correiosOptions, deliveryDraft.shippingMethod],
  );

  const shippingCost = selectedShippingOption
    ? selectedShippingOption.price
    : subtotal >= settings.freeShippingThreshold
      ? 0
      : settings.flatShippingFee;
  const activeShippingMethod = selectedShippingOption?.service || deliveryDraft.shippingMethod || 'Correios PAC';

  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const total = Math.max(1, subtotal - discountAmount + shippingCost);

  // Automatic zero-API + ViaCEP lookup whenever CEP reaches 8 digits
  useEffect(() => {
    if (cleanCep.length !== 8) {
      lastFetchedCepRef.current = '';
      setCepNotice(cleanCep.length > 0 ? 'Informe os 8 dígitos do CEP para cotação automática Correios.' : '');
      return;
    }

    const local = lookupCepRegionLocal(cleanCep);
    if (!local) {
      setCepNotice('CEP não reconhecido na base dos Correios. Confira os dígitos.');
      return;
    }

    if (lastFetchedCepRef.current === cleanCep) return;
    lastFetchedCepRef.current = cleanCep;

    onUpdateDeliveryDraft((prev) => {
      const nextMethod =
        resolveSelectedCorreiosOption(
          calculateCorreiosOptions({
            cep: cleanCep,
            itemCount: Math.max(1, itemCount),
            subtotal,
            freeShippingThreshold: settings.freeShippingThreshold,
            cityHint: prev.shippingCity || local.defaultCity,
            stateHint: prev.shippingState || local.state,
          }),
          prev.shippingMethod,
        )?.service || prev.shippingMethod;

      return {
        ...prev,
        shippingCity: prev.shippingCity || local.defaultCity,
        shippingState: prev.shippingState || local.state,
        shippingMethod: nextMethod,
      };
    });

    let active = true;
    setLookingUpCep(true);
    setCepNotice(`Frete Correios calculado para ${local.defaultCity}/${local.state}.`);

    lookupAddressByCep(cleanCep).then((res) => {
      if (!active || !res) return;
      setLookingUpCep(false);
      onUpdateDeliveryDraft((prev) => {
        if (normalizeCep(prev.shippingCep) !== cleanCep) return prev;
        return {
          ...prev,
          shippingStreet: res.street || prev.shippingStreet,
          shippingNeighborhood: res.neighborhood || prev.shippingNeighborhood,
          shippingCity: res.city || prev.shippingCity,
          shippingState: res.state || prev.shippingState,
        };
      });
      setCepNotice(
        res.source === 'viacep'
          ? `Endereço e frete Correios prontos para ${res.city}/${res.state}.`
          : `Frete Correios automático para ${res.city}/${res.state}.`,
      );
    });

    return () => {
      active = false;
    };
  }, [
    cleanCep,
    itemCount,
    subtotal,
    settings.freeShippingThreshold,
    onUpdateDeliveryDraft,
  ]);

  const updateField = <K extends keyof DeliveryDraft>(key: K, value: DeliveryDraft[K]) => {
    setError('');
    onUpdateDeliveryDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleApplyCoupon = async () => {
    setCouponFeedback('');
    if (!couponInput.trim()) return;
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAppliedCoupon(null);
        setCouponFeedback(data.error || 'Cupom inválido.');
        return;
      }
      setAppliedCoupon({
        code: data.coupon.code,
        discountAmount: data.discountAmount,
      });
      setCouponFeedback(`Cupom ${data.coupon.code} aplicado (-${formatBRL(data.discountAmount)}).`);
    } catch {
      setCouponFeedback('Erro ao validar cupom.');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const nameTrimmed = deliveryDraft.customerName.trim();
    const emailTrimmed = customerEmail.trim();
    const phoneDigits = deliveryDraft.customerPhone.replace(/\D/g, '');
    const streetTrimmed = deliveryDraft.shippingStreet.trim();
    const numberTrimmed = deliveryDraft.shippingNumber.trim();
    const neighborhoodTrimmed = deliveryDraft.shippingNeighborhood.trim();
    const cityTrimmed = deliveryDraft.shippingCity.trim();
    const stateTrimmed = deliveryDraft.shippingState.trim().toUpperCase();

    if (nameTrimmed.length < 3 || nameTrimmed.split(/\s+/).length < 2) {
      setError('Informe seu nome completo (nome e sobrenome) antes de finalizar.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setError('Informe um endereço de e-mail válido.');
      return;
    }
    if (phoneDigits.length < 10) {
      setError('Informe um número de WhatsApp válido com DDD.');
      return;
    }
    if (cleanCep.length !== 8 || !lookupCepRegionLocal(cleanCep)) {
      setError('Informe um CEP válido com 8 dígitos para calcular o envio pelos Correios.');
      return;
    }
    if (streetTrimmed.length < 2 || !numberTrimmed || neighborhoodTrimmed.length < 2 || cityTrimmed.length < 2 || stateTrimmed.length !== 2) {
      setError('Preencha o endereço completo de entrega (rua, número, bairro, cidade e UF).');
      return;
    }

    setSubmitting(true);
    const orderId = `ord-${Date.now().toString(36)}`;
    const orderNumber = `JC-${Math.floor(1000 + Math.random() * 9000)}`;
    const orderItems = items.map((i, idx) => ({
      id: `itm-${orderId}-${idx}`,
      orderId,
      productId: i.product.id,
      productName: i.product.name,
      volume: i.product.volume,
      quantity: i.quantity,
      unitPrice: i.product.price,
      lineTotal: Number((i.product.price * i.quantity).toFixed(2)),
    }));

    const nowIso = new Date().toISOString();
    const localOrder: Order = {
      id: orderId,
      orderNumber,
      channel: 'online',
      customerName: nameTrimmed,
      customerEmail: emailTrimmed,
      customerPhone: deliveryDraft.customerPhone.trim(),
      customerDocument: customerDocument.trim(),
      shippingCep: deliveryDraft.shippingCep.trim(),
      shippingStreet: streetTrimmed,
      shippingNumber: numberTrimmed,
      shippingComplement: deliveryDraft.shippingComplement.trim(),
      shippingNeighborhood: neighborhoodTrimmed,
      shippingCity: cityTrimmed,
      shippingState: stateTrimmed,
      shippingMethod: activeShippingMethod,
      shippingCost,
      couponCode: appliedCoupon?.code || undefined,
      discountAmount,
      subtotal,
      total,
      paymentMethod,
      paymentStatus: 'pendente',
      orderStatus: 'pendente',
      createdAt: nowIso,
      updatedAt: nowIso,
      itemCount,
      items: orderItems,
    };

    const waSummary = buildOrderWhatsAppSummary(localOrder, settings.brandName);
    const waUrl = buildWhatsAppOrderUrl(settings.whatsappNumber, waSummary);

    // Synchronously dispatch full order summary via wa.me to the store WhatsApp
    dispatchWhatsAppAnchor(waUrl);

    setSubmittedOrder({
      order: localOrder,
      waUrl,
      waSummary,
    });
    onOrderCompleted(localOrder);
    setSubmitting(false);

    // Optional silent background registration (never blocks wa.me or shows connection error)
    void fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: nameTrimmed,
        customerEmail: emailTrimmed,
        customerPhone: deliveryDraft.customerPhone.trim(),
        customerDocument,
        shippingCep: deliveryDraft.shippingCep,
        shippingStreet: streetTrimmed,
        shippingNumber: numberTrimmed,
        shippingComplement: deliveryDraft.shippingComplement.trim(),
        shippingNeighborhood: neighborhoodTrimmed,
        shippingCity: cityTrimmed,
        shippingState: stateTrimmed,
        shippingMethod: activeShippingMethod,
        paymentMethod,
        couponCode: appliedCoupon?.code || '',
        items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
      }),
    }).catch(() => {});
  };

  const handleCopySummary = async (summary: string) => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Clipboard API unavailable
    }
  };

  // Order Registered & WhatsApp Summary Screen
  if (submittedOrder) {
    return (
      <section className="max-w-[760px] mx-auto px-6 py-16">
        <div className="rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-8 md:p-12 space-y-6">
          <div className="flex items-center gap-3 text-[#0E3B2C] dark:text-[#D1A654]">
            <CheckCircle2 className="w-7 h-7" />
            <span className="text-xs font-semibold uppercase tracking-widest">
              Pedido Registrado
            </span>
          </div>

          <h1 className="font-serif-display text-3xl md:text-4xl font-semibold text-[#161412] dark:text-[#F6F1E7]">
            Obrigado, {submittedOrder.order.customerName.split(' ')[0]}.
          </h1>

          <p className="text-sm text-[#5C5346] dark:text-[#B6AA99] leading-relaxed">
            Seu pedido <span className="font-mono-num font-medium text-[#161412] dark:text-[#F6F1E7]">#{submittedOrder.order.orderNumber}</span> foi registrado na Jack Cosméticos (Serra Talhada - PE) e encaminhado para atendimento via WhatsApp.
          </p>

          <div className="p-4 sm:p-5 rounded-xl bg-[#25D366]/10 border border-[#25D366]/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#161412] dark:text-[#F6F1E7]">
                <MessageCircle className="w-4 h-4 text-[#25D366]" />
                <span>Resumo do Pedido para o WhatsApp da Loja</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopySummary(submittedOrder.waSummary)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border border-[#E5DEC9] dark:border-[#2F2A24] bg-white dark:bg-[#11100E] hover:border-[#0E3B2C] cursor-pointer"
              >
                {copiedSummary ? <Check className="w-3.5 h-3.5 text-[#0E3B2C]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSummary ? 'Copiado!' : 'Copiar Resumo'}</span>
              </button>
            </div>
            <pre className="text-xs whitespace-pre-wrap font-sans text-[#161412]/85 dark:text-[#F6F1E7]/85 bg-white/80 dark:bg-[#11100E]/70 p-3.5 rounded-lg border border-[#E5DEC9]/70 dark:border-[#2F2A24] max-h-60 overflow-y-auto">
              {submittedOrder.waSummary}
            </pre>
            <a
              href={submittedOrder.waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-full text-sm font-medium bg-[#25D366] text-white hover:brightness-95 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Enviar Pedido no WhatsApp (wa.me)</span>
            </a>
          </div>

          <div className="border-y border-[#E5DEC9] dark:border-[#2F2A24] py-5 space-y-3">
            {submittedOrder.order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm">
                <span>
                  {item.quantity}x {item.productName} ({item.volume})
                </span>
                <span className="font-mono-num">{formatBRL(item.lineTotal)}</span>
              </div>
            ))}
            <div className="pt-3 border-t border-[#E5DEC9]/70 dark:border-[#2F2A24] flex items-center justify-between font-medium">
              <span>Total do Pedido</span>
              <span className="font-mono-num text-lg text-[#0E3B2C] dark:text-[#D1A654]">
                {formatBRL(submittedOrder.order.total)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="px-7 py-3 rounded-full text-sm font-medium bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] transition-colors cursor-pointer"
          >
            Voltar à Loja
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1160px] mx-auto px-6 py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E5DEC9] dark:border-[#2F2A24] text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] hover:text-[#161412] dark:hover:text-[#F6F1E7] mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar para a coleção</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <form onSubmit={handleSubmitOrder} className="lg:col-span-7 space-y-8">
          <div className="rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 md:p-8 space-y-5">
            <h2 className="font-serif-display text-2xl font-semibold text-[#161412] dark:text-[#F6F1E7]">
              1. Seus Dados
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={deliveryDraft.customerName}
                  onChange={(e) => updateField('customerName', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  E-mail *
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="(87) 99999-9999"
                  value={deliveryDraft.customerPhone}
                  onChange={(e) => updateField('customerPhone', formatPhoneBR(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono-num bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  CPF (para nota fiscal)
                </label>
                <input
                  type="text"
                  placeholder="000.000.000-00"
                  value={customerDocument}
                  onChange={(e) => setCustomerDocument(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono-num bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 md:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif-display text-2xl font-semibold text-[#161412] dark:text-[#F6F1E7]">
                2. Entrega & Correios
              </h2>
              {cepNotice && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#0E3B2C] dark:text-[#D1A654]">
                  <Truck className="w-3.5 h-3.5" />
                  <span>{lookingUpCep ? 'Calculando frete...' : cepNotice}</span>
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  CEP *
                </label>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={9}
                  placeholder="00000-000"
                  value={deliveryDraft.shippingCep}
                  onChange={(e) => updateField('shippingCep', formatCep(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono-num bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  Endereço *
                </label>
                <input
                  type="text"
                  required
                  value={deliveryDraft.shippingStreet}
                  onChange={(e) => updateField('shippingStreet', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  Número *
                </label>
                <input
                  type="text"
                  required
                  value={deliveryDraft.shippingNumber}
                  onChange={(e) => updateField('shippingNumber', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  Complemento
                </label>
                <input
                  type="text"
                  value={deliveryDraft.shippingComplement}
                  onChange={(e) => updateField('shippingComplement', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  Bairro *
                </label>
                <input
                  type="text"
                  required
                  value={deliveryDraft.shippingNeighborhood}
                  onChange={(e) => updateField('shippingNeighborhood', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  Cidade *
                </label>
                <input
                  type="text"
                  required
                  value={deliveryDraft.shippingCity}
                  onChange={(e) => updateField('shippingCity', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1.5">
                  UF *
                </label>
                <input
                  type="text"
                  required
                  maxLength={2}
                  placeholder="PE"
                  value={deliveryDraft.shippingState}
                  onChange={(e) => updateField('shippingState', e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm uppercase bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                />
              </div>
            </div>

            <div className="pt-2">
              <label className="text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] mb-2 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#0E3B2C] dark:text-[#D1A654]" />
                <span>Modalidade de Envio Correios</span>
              </label>

              {correiosOptions.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-[#E5DEC9] dark:border-[#2F2A24] text-xs text-[#5C5346] dark:text-[#B6AA99]">
                  Preencha o CEP acima com 8 dígitos para visualizar automaticamente os prazos e valores de Correios PAC e SEDEX.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {correiosOptions.map((opt) => {
                    const isSelected = activeShippingMethod === opt.service;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => updateField('shippingMethod', opt.service)}
                        className={`p-3.5 rounded-xl text-left border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-[#0E3B2C] bg-[#0E3B2C]/6 dark:border-[#D1A654] dark:bg-[#D1A654]/10'
                            : 'border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#B88A3B]'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'border-[#0E3B2C] bg-[#0E3B2C] text-white dark:border-[#D1A654] dark:bg-[#D1A654] dark:text-[#11100E]'
                                : 'border-[#C8BFA8] dark:border-[#4A433A]'
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#161412] dark:text-[#F6F1E7] truncate">
                              {opt.service}
                            </div>
                            <div className="text-xs text-[#5C5346] dark:text-[#B6AA99]">
                              {opt.deliveryText}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-semibold text-[#0E3B2C] dark:text-[#D1A654] font-mono-num">
                            {opt.price === 0 ? 'Grátis' : formatBRL(opt.price)}
                          </div>
                          {opt.freeApplied && opt.originalPrice > 0 && (
                            <div className="text-[10px] line-through text-[#5C5346] dark:text-[#B6AA99] font-mono-num">
                              {formatBRL(opt.originalPrice)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 md:p-8 space-y-5">
            <h2 className="font-serif-display text-2xl font-semibold text-[#161412] dark:text-[#F6F1E7]">
              3. Forma de Pagamento
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('pix')}
                className={`p-4 rounded-xl text-left border flex items-start gap-3 cursor-pointer ${
                  paymentMethod === 'pix'
                    ? 'border-[#0E3B2C] bg-[#0E3B2C]/5 dark:border-[#D1A654]'
                    : 'border-[#E5DEC9] dark:border-[#2F2A24]'
                }`}
              >
                <QrCode className="w-5 h-5 text-[#0E3B2C] dark:text-[#D1A654] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-medium">Pix</div>
                  <div className="text-xs text-[#5C5346] dark:text-[#B6AA99]">
                    Aprovação instantânea via WhatsApp
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`p-4 rounded-xl text-left border flex items-start gap-3 cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'border-[#0E3B2C] bg-[#0E3B2C]/5 dark:border-[#D1A654]'
                    : 'border-[#E5DEC9] dark:border-[#2F2A24]'
                }`}
              >
                <CreditCard className="w-5 h-5 text-[#0E3B2C] dark:text-[#D1A654] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-medium">Cartão até 12x</div>
                  <div className="text-xs text-[#5C5346] dark:text-[#B6AA99] font-mono-num">
                    {formatInstallment(total)}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`p-4 rounded-xl text-left border flex items-start gap-3 cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'border-[#0E3B2C] bg-[#0E3B2C]/5 dark:border-[#D1A654]'
                    : 'border-[#E5DEC9] dark:border-[#2F2A24]'
                }`}
              >
                <Banknote className="w-5 h-5 text-[#0E3B2C] dark:text-[#D1A654] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-medium">Dinheiro</div>
                  <div className="text-xs text-[#5C5346] dark:text-[#B6AA99]">
                    Na entrega ou retirada local
                  </div>
                </div>
              </button>
            </div>

            {error && <p className="text-sm text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={submitting || items.length === 0}
              className="w-full py-4 px-6 rounded-full text-sm font-medium bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-sm"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{submitting ? 'Finalizando e Preparando WhatsApp...' : `Finalizar Pagamento (${formatBRL(total)})`}</span>
            </button>

            <p className="text-[11px] text-center text-[#5C5346] dark:text-[#B6AA99]">
              Ao clicar em Finalizar Pagamento, o resumo completo do seu pedido será enviado via WhatsApp (<span className="font-mono-num">wa.me</span>) para a loja.
            </p>
          </div>
        </form>

        {/* Order Summary Right */}
        <aside className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-6 md:p-8 space-y-6 lg:sticky lg:top-24">
          <h3 className="font-serif-display text-xl font-semibold text-[#161412] dark:text-[#F6F1E7]">
            Resumo do Pedido
          </h3>

          <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
            {items.map(({ product, quantity }) => (
              <div key={product.id} className="flex items-center gap-3.5">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-lg object-cover bg-[#F2ECE1] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-[#161412] dark:text-[#F6F1E7] truncate">
                    {product.name}
                  </div>
                  <div className="text-xs text-[#5C5346] dark:text-[#B6AA99] font-mono-num">
                    {quantity}x {formatBRL(product.price)}
                  </div>
                </div>
                <span className="font-mono-num text-sm font-medium">
                  {formatBRL(product.price * quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Coupon Box */}
          <div className="pt-4 border-t border-[#E5DEC9] dark:border-[#2F2A24] space-y-2">
            <label className="text-xs font-medium text-[#5C5346] dark:text-[#B6AA99] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              <span>Cupom de Desconto</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Ex: JACK10"
                className="flex-1 px-4 py-2 rounded-full text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] font-mono-num uppercase focus:outline-none focus:border-[#0E3B2C]"
              />
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-5 py-2 rounded-full text-xs font-medium border border-[#0E3B2C] text-[#0E3B2C] dark:border-[#D1A654] dark:text-[#D1A654] hover:bg-[#0E3B2C] hover:text-[#FAF8F4] transition-colors cursor-pointer"
              >
                Aplicar
              </button>
            </div>
            {couponFeedback && (
              <p className={`text-xs ${appliedCoupon ? 'text-[#0E3B2C] dark:text-[#D1A654]' : 'text-red-700'}`}>
                {couponFeedback}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-[#E5DEC9] dark:border-[#2F2A24] space-y-2 text-sm">
            <div className="flex justify-between text-[#5C5346] dark:text-[#B6AA99]">
              <span>Subtotal</span>
              <span className="font-mono-num">{formatBRL(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#0E3B2C] dark:text-[#D1A654]">
                <span>Desconto ({appliedCoupon?.code})</span>
                <span className="font-mono-num">-{formatBRL(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5C5346] dark:text-[#B6AA99]">
              <span>Frete ({activeShippingMethod})</span>
              <span className="font-mono-num">
                {shippingCost === 0 ? 'Grátis' : formatBRL(shippingCost)}
              </span>
            </div>
            <div className="pt-3 border-t border-[#E5DEC9] dark:border-[#2F2A24] flex justify-between text-base font-semibold text-[#161412] dark:text-[#F6F1E7]">
              <span>Total</span>
              <span className="font-mono-num text-lg">{formatBRL(total)}</span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
