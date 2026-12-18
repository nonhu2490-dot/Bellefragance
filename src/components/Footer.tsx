import { ArrowRight, Check, Instagram, Lock, MessageCircle } from 'lucide-react';
import React, { useState } from 'react';
import { BRAND_LOGO_URL } from '../data/catalog';
import { buildWhatsAppUrl } from '../lib/format';
import { SiteSettings } from '../types/store';

interface FooterProps {
  settings: SiteSettings;
  onNavigate: (section: 'colecao' | 'sobre' | 'contato' | 'diario') => void;
  onOpenAdmin: () => void;
}

export function Footer({ settings, onNavigate, onOpenAdmin }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('loading');
    try {
      const resp = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatus('error');
        setFeedback(data.error || 'Não foi possível cadastrar seu e-mail.');
        return;
      }
      setStatus('success');
      setFeedback('Bem-vinda às novidades da Jack Cosméticos.');
      setEmail('');
    } catch {
      setStatus('error');
      setFeedback('Erro de conexão ao cadastrar.');
    }
  };

  return (
    <footer className="bg-[#F2ECE1] dark:bg-[#1A1815] border-t border-[#E5DEC9] dark:border-[#2F2A24] text-[#161412] dark:text-[#F6F1E7]">
      <div className="max-w-[1280px] mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-12 gap-12">
        {/* Brand Column */}
        <div className="md:col-span-4 space-y-4">
          <div className="inline-flex items-center gap-3">
            <img
              src={BRAND_LOGO_URL}
              alt={settings.brandName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 object-contain rounded-lg shrink-0"
            />
            <div className="flex flex-col leading-none">
              <span className="font-serif-display text-2xl font-semibold tracking-tight text-[#161412] dark:text-[#F6F1E7]">
                {settings.brandName}
              </span>
              <span className="text-[10px] uppercase tracking-[0.24em] text-[#5C5346] dark:text-[#B6AA99] mt-1">
                Serra Talhada · Pernambuco
              </span>
            </div>
          </div>
          <p className="text-sm text-[#5C5346] dark:text-[#B6AA99] leading-relaxed max-w-sm">
            {settings.slogan} Entregas e retiradas em Serra Talhada - PE e envio pelos Correios para todo o Brasil.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <a
              href={`https://instagram.com/${settings.instagramHandle.replace(/^@/, '')}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#161412] dark:text-[#F6F1E7] hover:text-[#0E3B2C] dark:hover:text-[#D1A654]"
            >
              <Instagram className="w-4 h-4" />
              <span>Instagram Oficial</span>
            </a>
            <a
              href={buildWhatsAppUrl(settings.whatsappNumber, settings.whatsappMessage)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#161412] dark:text-[#F6F1E7] hover:text-[#0E3B2C] dark:hover:text-[#D1A654]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Oficial</span>
            </a>
          </div>
        </div>

        {/* Institutional Links */}
        <div className="md:col-span-2 space-y-3">
          <h4 className="text-xs font-semibold tracking-wider uppercase text-[#5C5346] dark:text-[#B6AA99]">
            Loja Online
          </h4>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('colecao')}
                className="hover:underline underline-offset-4 cursor-pointer"
              >
                Catálogo Completo
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('sobre')}
                className="hover:underline underline-offset-4 cursor-pointer"
              >
                Sobre Nós
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('diario')}
                className="hover:underline underline-offset-4 cursor-pointer"
              >
                Dicas de Beleza
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('contato')}
                className="hover:underline underline-offset-4 cursor-pointer"
              >
                Contato & Pedidos
              </button>
            </li>
          </ul>
        </div>

        {/* Guarantees */}
        <div className="md:col-span-2 space-y-3">
          <h4 className="text-xs font-semibold tracking-wider uppercase text-[#5C5346] dark:text-[#B6AA99]">
            Atendimento
          </h4>
          <ul className="space-y-2.5 text-sm text-[#5C5346] dark:text-[#B6AA99]">
            <li>Natura · Eudora · O Boticário</li>
            <li>Entrega / Retirada Serra Talhada</li>
            <li>Correios PAC & SEDEX</li>
            <li>Pix ou Cartão até 12x</li>
          </ul>
        </div>

        {/* Newsletter */}
        <div className="md:col-span-4 space-y-3">
          <h4 className="text-xs font-semibold tracking-wider uppercase text-[#5C5346] dark:text-[#B6AA99]">
            Promoções & Lançamentos
          </h4>
          <p className="text-sm text-[#5C5346] dark:text-[#B6AA99]">
            Receba novidades Natura, Eudora, O Boticário e ofertas especiais de presente.
          </p>
          <form onSubmit={handleNewsletter} className="flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full text-sm bg-white dark:bg-[#11100E] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
            />
            <button
              type="submit"
              disabled={status === 'loading'}
              aria-label="Inscrever na newsletter"
              className="px-4 py-2.5 rounded-full bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] transition-colors shrink-0 cursor-pointer"
            >
              {status === 'success' ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
          {feedback && (
            <p className={`text-xs ${status === 'error' ? 'text-red-700' : 'text-[#0E3B2C] dark:text-[#D1A654]'}`}>
              {feedback}
            </p>
          )}
        </div>
      </div>

      {/* Bottom Legal Bar with Discreet Admin Link */}
      <div className="border-t border-[#E5DEC9] dark:border-[#2F2A24]">
        <div className="max-w-[1280px] mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5C5346] dark:text-[#B6AA99]">
          <p>
            © {new Date().getFullYear()} {settings.brandName}. Serra Talhada - PE.
          </p>
          <div className="flex items-center gap-6">
            <span>Frete grátis acima de R$ {settings.freeShippingThreshold.toFixed(0)}</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-1.5 text-[#5C5346] dark:text-[#B6AA99] hover:text-[#161412] dark:hover:text-[#F6F1E7] transition-colors cursor-pointer"
            >
              <Lock className="w-3 h-3" />
              <span>Área Administrativa</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
