import { Check, MapPin, Minus, Package, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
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
import { formatBRL } from '../lib/format';
import { CartItem, DeliveryDraft } from '../types/store';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  freeShippingThreshold: number;
  deliveryDraft: DeliveryDraft;
  onUpdateDeliveryDraft: React.Dispatch<React.SetStateAction<DeliveryDraft>>;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  freeShippingThreshold,
  deliveryDraft,
  onUpdateDeliveryDraft,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckout,
}: CartDrawerProps) {
  const [cepNotice, setCepNotice] = useState('');
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [validationError, setValidationError] = useState('');
  const lastFetchedCepRef = useRef('');
  const formRef = useRef<HTMLDivElement>(null);

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotal);
  const progress =
    freeShippingThreshold > 0 ? Math.min(100, (subtotal / freeShippingThreshold) * 100) : 100;

  const cleanCep = normalizeCep(deliveryDraft.shippingCep);

  const correiosOptions = useMemo(() => {
    if (cleanCep.length !== 8 || items.length === 0) return [];
    return calculateCorreiosOptions({
      cep: cleanCep,
      itemCount,
      subtotal,
      freeShippingThreshold,
      cityHint: deliveryDraft.shippingCity,
      stateHint: deliveryDraft.shippingState,
    });
  }, [
    cleanCep,
    items.length,
    itemCount,
    subtotal,
    freeShippingThreshold,
    deliveryDraft.shippingCity,
    deliveryDraft.shippingState,
  ]);

  const selectedShippingOption = useMemo(
    () => resolveSelectedCorreiosOption(correiosOptions, deliveryDraft.shippingMethod),
    [correiosOptions, deliveryDraft.shippingMethod],
  );

  // Automatic zero-API + ViaCEP address enrichment when 8-digit CEP is entered
  useEffect(() => {
    if (!isOpen) return;
    if (cleanCep.length !== 8) {
      lastFetchedCepRef.current = '';
      setCepNotice(cleanCep.length > 0 ? 'Digite os 8 dígitos do CEP para calcular o frete Correios.' : '');
      return;
    }

    const local = lookupCepRegionLocal(cleanCep);
    if (!local) {
      setCepNotice('CEP não reconhecido na base dos Correios. Verifique os números.');
      return;
    }

    if (lastFetchedCepRef.current === cleanCep) return;
    lastFetchedCepRef.current = cleanCep;

    // Immediately populate city/state & valid shipping method from local Correios table (zero API)
    onUpdateDeliveryDraft((prev) => {
      const nextMethod =
        resolveSelectedCorreiosOption(
          calculateCorreiosOptions({
            cep: cleanCep,
            itemCount: Math.max(1, itemCount),
            subtotal,
            freeShippingThreshold,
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
        // Guard against user typing a different CEP while lookup was running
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
          : `Frete Correios automático para ${res.city}/${res.state}. Complete rua e número.`,
      );
    });

    return () => {
      active = false;
    };
  }, [cleanCep, isOpen, itemCount, subtotal, freeShippingThreshold, onUpdateDeliveryDraft]);

  if (!isOpen) return null;

  const updateField = <K extends keyof DeliveryDraft>(key: K, value: DeliveryDraft[K]) => {
    setValidationError('');
    onUpdateDeliveryDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleProceedToCheckout = () => {
    const missing: string[] = [];
    if (!deliveryDraft.customerName.trim() || deliveryDraft.customerName.trim().length < 3) {
      missing.push('nome completo');
    }
    if (deliveryDraft.customerPhone.replace(/\D/g, '').length < 10) {
      missing.push('telefone / WhatsApp');
    }
    if (cleanCep.length !== 8 || !lookupCepRegionLocal(cleanCep)) {
      missing.push('CEP válido (8 dígitos)');
    }
    if (!deliveryDraft.shippingStreet.trim()) {
      missing.push('endereço (rua/avenida)');
    }
    if (!deliveryDraft.shippingNumber.trim()) {
      missing.push('número');
    }
    if (!deliveryDraft.shippingNeighborhood.trim()) {
      missing.push('bairro');
    }
    if (!deliveryDraft.shippingCity.trim() || !deliveryDraft.shippingState.trim()) {
      missing.push('cidade e UF');
    }

    if (missing.length > 0) {
      setValidationError(`Preencha para prosseguir: ${missing.join(', ')}.`);
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (selectedShippingOption && deliveryDraft.shippingMethod !== selectedShippingOption.service) {
      onUpdateDeliveryDraft((prev) => ({
        ...prev,
        shippingMethod: selectedShippingOption.service,
      }));
    }

    setValidationError('');
    onCheckout();
  };

  const shippingCost = selectedShippingOption ? selectedShippingOption.price : null;
  const totalEstimate = subtotal + (shippingCost ?? 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#161412]/60 backdrop-blur-sm">
      <div
        className="w-full max-w-[100vw] sm:max-w-lg bg-[#FAF8F4] dark:bg-[#11100E] h-full flex flex-col border-l border-[#E5DEC9] dark:border-[#2F2A24] shadow-2xl overflow-x-clip"
        role="dialog"
        aria-modal="true"
        aria-label="Sacola de Compras e Frete"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E5DEC9] dark:border-[#2F2A24] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShoppingBag className="w-4 h-4 text-[#0E3B2C] dark:text-[#D1A654] shrink-0" />
            <h2 className="font-serif-display text-xl font-semibold text-[#161412] dark:text-[#F6F1E7] truncate">
              Sua Sacola ({itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className="p-2 rounded-full text-[#5C5346] hover:text-[#161412] hover:bg-[#F2ECE1] dark:text-[#B6AA99] dark:hover:text-[#F6F1E7] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        <div className="px-5 sm:px-6 py-3 bg-[#F2ECE1]/70 dark:bg-[#1A1815] border-b border-[#E5DEC9] dark:border-[#2F2A24] shrink-0">
          <p className="text-xs text-[#161412] dark:text-[#F6F1E7]">
            {remainingForFreeShipping <= 0
              ? 'Você desbloqueou Frete Grátis via Correios PAC para todo o Brasil.'
              : `Faltam ${formatBRL(remainingForFreeShipping)} para Frete Grátis no Correios PAC.`}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#E5DEC9] dark:bg-[#2F2A24] overflow-hidden">
            <div
              className="h-full bg-[#0E3B2C] dark:bg-[#D1A654] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Scrollable Content: Items + Customer & Correios Delivery Form */}
        <div className="flex-1 overflow-y-auto overflow-x-clip px-5 sm:px-6 py-5 space-y-6">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <ShoppingBag className="w-8 h-8 text-[#B88A3B] opacity-70" />
              <p className="font-serif-display text-lg text-[#161412] dark:text-[#F6F1E7]">
                Sua sacola está vazia
              </p>
              <p className="text-sm text-[#5C5346] dark:text-[#B6AA99] max-w-xs">
                Explore nossa curadoria de fragrâncias artesanais inspiradas nos grandes clássicos internacionais.
              </p>
            </div>
          ) : (
            <>
              {/* Cart Items */}
              <div className="space-y-4">
                {items.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex gap-3.5 pb-4 border-b border-[#E5DEC9] dark:border-[#2F2A24]"
                  >
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover bg-[#F2ECE1] shrink-0"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-serif-display text-base font-semibold text-[#161412] dark:text-[#F6F1E7] truncate">
                            {product.name}
                          </h3>
                          <p className="text-xs text-[#5C5346] dark:text-[#B6AA99] truncate">
                            {product.volume} · Insp. {product.inspiration}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemove(product.id)}
                          aria-label={`Remover ${product.name}`}
                          className="text-[#5C5346] hover:text-red-700 dark:text-[#B6AA99] p-1 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2.5 gap-2">
                        <div className="inline-flex items-center rounded-full border border-[#E5DEC9] dark:border-[#2F2A24] bg-white dark:bg-[#1A1815] px-1">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, -1)}
                            aria-label="Diminuir"
                            className="px-2 py-1 rounded-full text-[#161412] dark:text-[#F6F1E7] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono-num text-xs px-2">{quantity}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, 1)}
                            aria-label="Aumentar"
                            className="px-2 py-1 rounded-full text-[#161412] dark:text-[#F6F1E7] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <span className="font-mono-num text-sm font-medium text-[#161412] dark:text-[#F6F1E7]">
                          {formatBRL(product.price * quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Customer Identification, Complete Address & Automatic Correios Calculator */}
              <div
                ref={formRef}
                className="rounded-2xl bg-white dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#E5DEC9]/70 dark:border-[#2F2A24] pb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-[#B88A3B] shrink-0" />
                    <h3 className="font-serif-display text-lg font-semibold text-[#161412] dark:text-[#F6F1E7] truncate">
                      Dados & Frete Correios
                    </h3>
                  </div>
                  <span className="text-[11px] uppercase tracking-[0.14em] text-[#0E3B2C] dark:text-[#D1A654] font-medium shrink-0">
                    Automático
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2 min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      value={deliveryDraft.customerName}
                      onChange={(e) => updateField('customerName', e.target.value)}
                      placeholder="Ex: Ana Beatriz Souza"
                      className="w-full min-w-0 px-3.5 py-2 rounded-xl text-sm bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Telefone / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      value={deliveryDraft.customerPhone}
                      onChange={(e) => updateField('customerPhone', formatPhoneBR(e.target.value))}
                      placeholder="(71) 99999-9999"
                      className="w-full min-w-0 px-3.5 py-2 rounded-xl text-sm font-mono-num bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      CEP (Calcula na hora) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={9}
                      value={deliveryDraft.shippingCep}
                      onChange={(e) => updateField('shippingCep', formatCep(e.target.value))}
                      placeholder="00000-000"
                      className="w-full min-w-0 px-3.5 py-2 rounded-xl text-sm font-mono-num bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>
                </div>

                {cepNotice && (
                  <p className="text-[11px] text-[#0E3B2C] dark:text-[#D1A654] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span>{lookingUpCep ? 'Localizando endereço e tabela Correios...' : cepNotice}</span>
                  </p>
                )}

                {/* Complete Address */}
                <div className="grid grid-cols-6 gap-2.5">
                  <div className="col-span-6 sm:col-span-4 min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Endereço (Rua / Avenida) *
                    </label>
                    <input
                      type="text"
                      value={deliveryDraft.shippingStreet}
                      onChange={(e) => updateField('shippingStreet', e.target.value)}
                      placeholder="Rua / Avenida"
                      className="w-full min-w-0 px-3 py-2 rounded-xl text-xs bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2 min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Número *
                    </label>
                    <input
                      type="text"
                      value={deliveryDraft.shippingNumber}
                      onChange={(e) => updateField('shippingNumber', e.target.value)}
                      placeholder="Nº"
                      className="w-full min-w-0 px-3 py-2 rounded-xl text-xs bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-3 min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Complemento
                    </label>
                    <input
                      type="text"
                      value={deliveryDraft.shippingComplement}
                      onChange={(e) => updateField('shippingComplement', e.target.value)}
                      placeholder="Apto / Bloco"
                      className="w-full min-w-0 px-3 py-2 rounded-xl text-xs bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Bairro *
                    </label>
                    <input
                      type="text"
                      value={deliveryDraft.shippingNeighborhood}
                      onChange={(e) => updateField('shippingNeighborhood', e.target.value)}
                      placeholder="Bairro"
                      className="w-full min-w-0 px-3 py-2 rounded-xl text-xs bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>
                  <div className="col-span-4 min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      Cidade *
                    </label>
                    <input
                      type="text"
                      value={deliveryDraft.shippingCity}
                      onChange={(e) => updateField('shippingCity', e.target.value)}
                      placeholder="Cidade"
                      className="w-full min-w-0 px-3 py-2 rounded-xl text-xs bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>
                  <div className="col-span-2 min-w-0">
                    <label className="block text-[11px] font-medium text-[#5C5346] dark:text-[#B6AA99] mb-1">
                      UF *
                    </label>
                    <input
                      type="text"
                      maxLength={2}
                      value={deliveryDraft.shippingState}
                      onChange={(e) => updateField('shippingState', e.target.value.toUpperCase())}
                      placeholder="BA"
                      className="w-full min-w-0 px-3 py-2 rounded-xl text-xs uppercase bg-[#FAF8F4] dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
                    />
                  </div>
                </div>

                {/* Live Correios Shipping Selector */}
                {correiosOptions.length > 0 && (
                  <div className="pt-2 border-t border-[#E5DEC9]/70 dark:border-[#2F2A24] space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-[#5C5346] dark:text-[#B6AA99]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#161412] dark:text-[#F6F1E7]">
                        <Package className="w-3.5 h-3.5 text-[#0E3B2C] dark:text-[#D1A654]" />
                        Opções Correios ({correiosOptions[0].regionLabel})
                      </span>
                      <span>Envio Salvador · BA</span>
                    </div>

                    <div className="space-y-2">
                      {correiosOptions.map((opt) => {
                        const isSelected = selectedShippingOption?.service === opt.service;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => updateField('shippingMethod', opt.service)}
                            className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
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
                                <div className="text-xs font-semibold text-[#161412] dark:text-[#F6F1E7] truncate">
                                  {opt.service}
                                </div>
                                <div className="text-[11px] text-[#5C5346] dark:text-[#B6AA99] truncate">
                                  {opt.deliveryText}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono-num text-xs font-semibold text-[#0E3B2C] dark:text-[#D1A654]">
                                {opt.price === 0 ? 'Grátis' : formatBRL(opt.price)}
                              </div>
                              {opt.freeApplied && opt.originalPrice > 0 && (
                                <div className="font-mono-num text-[10px] line-through text-[#5C5346] dark:text-[#B6AA99]">
                                  {formatBRL(opt.originalPrice)}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {validationError && (
                  <p className="text-xs text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3.5 py-2.5">
                    {validationError}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="p-5 sm:p-6 border-t border-[#E5DEC9] dark:border-[#2F2A24] bg-white dark:bg-[#1A1815] space-y-3 shrink-0">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-[#5C5346] dark:text-[#B6AA99]">
                <span>Subtotal</span>
                <span className="font-mono-num">{formatBRL(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[#5C5346] dark:text-[#B6AA99]">
                <span>
                  {selectedShippingOption ? `Frete (${selectedShippingOption.service})` : 'Frete Correios'}
                </span>
                <span className="font-mono-num">
                  {selectedShippingOption
                    ? selectedShippingOption.price === 0
                      ? 'Grátis'
                      : formatBRL(selectedShippingOption.price)
                    : 'Informe o CEP'}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E5DEC9]/70 dark:border-[#2F2A24] flex items-center justify-between">
                <span className="font-medium text-[#161412] dark:text-[#F6F1E7]">Total Estimado</span>
                <span className="font-mono-num text-lg font-semibold text-[#0E3B2C] dark:text-[#D1A654]">
                  {formatBRL(totalEstimate)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleProceedToCheckout}
              className="w-full py-3.5 px-6 rounded-full text-sm font-medium bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] transition-colors cursor-pointer shadow-sm"
            >
              Continuar para Pagamento
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
