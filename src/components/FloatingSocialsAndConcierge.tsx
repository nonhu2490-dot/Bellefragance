import { Send, Sparkles, X } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { buildWhatsAppUrl, formatBRL } from '../lib/format';
import { Product, SiteSettings } from '../types/store';

const CONCIERGE_AVATAR = '/src/assets/images/concierge_camila_portrait_1796497841942.jpg';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  productMatch?: Product;
  showSocialLinks?: boolean;
}

interface FloatingSocialsAndConciergeProps {
  settings: SiteSettings;
  products: Product[];
  onSelectProduct: (product: Product) => void;
}

function OfficialWhatsAppIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M16.003 3.2C8.943 3.2 3.2 8.943 3.2 16.002c0 2.257.59 4.46 1.71 6.403L3.1 29.01l6.764-1.775a12.744 12.744 0 0 0 6.139 1.568h.006c7.058 0 12.801-5.744 12.801-12.802 0-3.42-1.331-6.635-3.75-9.054A12.72 12.72 0 0 0 16.003 3.2Zm7.46 18.21c-.315.887-1.842 1.694-2.548 1.797-.652.095-1.477.136-2.385-.153-.55-.175-1.255-.407-2.162-.798-3.806-1.644-6.292-5.479-6.482-5.733-.19-.254-1.547-2.06-1.547-3.93 0-1.87.98-2.79 1.326-3.17.347-.38.758-.475 1.011-.475.253 0 .506.002.727.013.233.012.546-.089.854.651.316.76 1.074 2.63 1.169 2.821.095.19.158.412.032.666-.126.254-.19.412-.38.634-.19.222-.4.496-.57.666-.19.19-.388.396-.167.777.222.38.985 1.625 2.115 2.633 1.452 1.294 2.677 1.696 3.057 1.886.38.19.602.158.823-.095.222-.254.95-1.109 1.204-1.49.253-.38.506-.317.854-.19.348.127 2.214 1.044 2.593 1.234.38.19.633.286.727.444.095.159.095.92-.22 1.807Z" />
    </svg>
  );
}

function OfficialInstagramIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const QUICK_PROMPTS = [
  'Indicação Feminina',
  'Indicação Masculina',
  'Fixação e Volume',
  'Frete e Pix 12x',
];

export function FloatingSocialsAndConcierge({
  settings,
  products,
  onSelectProduct,
}: FloatingSocialsAndConciergeProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Olá! Sou a Camila, consultora olfativa da Belle Fragrances. Posso indicar uma fragrância pela sua inspiração favorita ou encaminhar você para nosso WhatsApp e Instagram.',
      showSocialLinks: true,
    },
  ]);

  const listRef = useRef<HTMLDivElement>(null);

  const instagramUrl = useMemo(
    () => `https://instagram.com/${settings.instagramHandle.replace(/^@/, '')}`,
    [settings.instagramHandle],
  );
  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(settings.whatsappNumber, settings.whatsappMessage),
    [settings.whatsappNumber, settings.whatsappMessage],
  );

  const scrollBottom = () => {
    setTimeout(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    }, 30);
  };

  const buildReply = (rawText: string): ChatMessage => {
    const q = rawText.trim().toLowerCase();

    // 1. Try direct match against catalog products or international inspirations
    const matched = products.find(
      (p) =>
        p.active &&
        (p.name.toLowerCase().includes(q) ||
          p.inspiration.toLowerCase().includes(q) ||
          q.includes(p.name.toLowerCase()) ||
          q.includes(p.inspiration.toLowerCase())),
    );
    if (matched) {
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `Temos o ${matched.name} (50ml Parfum, ${formatBRL(matched.price)}), inspirado em ${matched.inspiration}. ${matched.description} Quer ver a pirâmide completa ou tirar dúvidas no WhatsApp?`,
        productMatch: matched,
        showSocialLinks: true,
      };
    }

    if (q.includes('feminin') || q.includes('doce') || q.includes('floral') || q.includes('mulher')) {
      const suggestion =
        products.find((p) => p.name === 'Good Belle') ||
        products.find((p) => p.line === 'Feminina' && p.active);
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: 'Na Linha Feminina, nossas assinaturas mais amadas são Good Belle (Good Girl), Lilly Belle (Lily), Liberté (Libre) e YOLLI (Yara). Para consultoria personalizada, chame nossa equipe no WhatsApp!',
        productMatch: suggestion,
        showSocialLinks: true,
      };
    }

    if (q.includes('masculin') || q.includes('homem') || q.includes('amadeir')) {
      const suggestion =
        products.find((p) => p.name === 'Lancelot') ||
        products.find((p) => p.line === 'Masculina' && p.active);
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: 'Na Linha Masculina, destaque absoluto para Lancelot (Althair), Asaad (Asad), My Name (Myslf) e Silver Man (Silver Scent). Todos em concentração Parfum de alta projeção!',
        productMatch: suggestion,
        showSocialLinks: true,
      };
    }

    if (q.includes('fix') || q.includes('dura') || q.includes('ml') || q.includes('concentra') || q.includes('volume')) {
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: 'Todos os frascos têm 50ml em concentração Parfum artesanal (28% de essência), garantindo fixação média de 10 a 14 horas na pele. Acompanhe os bastidores no nosso Instagram!',
        showSocialLinks: true,
      };
    }

    if (q.includes('frete') || q.includes('entreg') || q.includes('pix') || q.includes('pag') || q.includes('parcel')) {
      return {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `Oferecemos Frete Grátis para todo o Brasil acima de R$ ${settings.freeShippingThreshold.toFixed(0)} e pagamento seguro via InfinitePay (Pix taxa zero ou até 12x no cartão).`,
        showSocialLinks: true,
      };
    }

    return {
      id: `a-${Date.now()}`,
      sender: 'assistant',
      text: 'Adoraria ajudar com essa escolha! Para atendimento imediato e recomendações sob medida, fale comigo diretamente no WhatsApp (71 98185-6303) ou visite nosso Instagram @fragrancesbelle.',
      showSocialLinks: true,
    };
  };

  const sendMessage = (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean) return;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: clean,
    };
    const reply = buildReply(clean);
    setMessages((prev) => [...prev, userMsg, reply]);
    setInput('');
    scrollBottom();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <>
      {/* LEFT SIDE: Humanized Virtual Assistant (Discreet, non-blocking) */}
      <div className="fixed bottom-4 left-4 sm:bottom-5 sm:left-5 z-40 flex flex-col items-start gap-3">
        {open && (
          <div
            role="dialog"
            aria-label="Atendimento Virtual Camila Moraes — Belle Fragrances"
            className="w-[335px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#FAF8F4] dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-[#0E3B2C] text-[#FAF8F4] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={CONCIERGE_AVATAR}
                  alt="Camila Moraes — Consultora Olfativa Belle Fragrances"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-[#E3BC73] shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-serif-display text-base font-semibold leading-tight truncate">
                    Camila Moraes
                  </div>
                  <div className="text-[11px] text-[#E3BC73] truncate">
                    Consultora Olfativa · Belle
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimizar assistente virtual"
                className="p-1.5 rounded-full text-[#FAF8F4]/80 hover:text-[#FAF8F4] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={listRef}
              className="p-4 max-h-[260px] overflow-y-auto space-y-3 text-xs leading-relaxed"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  } gap-2`}
                >
                  <div
                    className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl break-words ${
                      msg.sender === 'user'
                        ? 'bg-[#0E3B2C] text-[#FAF8F4] rounded-br-sm'
                        : 'bg-white dark:bg-[#221F1B] border border-[#E5DEC9] dark:border-[#2F2A24] text-[#161412] dark:text-[#F6F1E7] rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {msg.productMatch && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProduct(msg.productMatch!);
                        setOpen(false);
                      }}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F2ECE1] dark:bg-[#221F1B] border border-[#B88A3B]/50 text-[11px] font-medium text-[#0E3B2C] dark:text-[#E3BC73] hover:bg-[#B88A3B] hover:text-[#FAF8F4] transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Ver {msg.productMatch.name}</span>
                    </button>
                  )}

                  {msg.showSocialLinks && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#25D366] text-white text-[11px] font-medium hover:brightness-95 transition"
                      >
                        <OfficialWhatsAppIcon className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                      <a
                        href={instagramUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white text-[11px] font-medium hover:brightness-95 transition"
                      >
                        <OfficialInstagramIcon className="w-3.5 h-3.5" />
                        <span>Instagram</span>
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Quick Suggestion Chips (wrapped cleanly, zero horizontal scroll) */}
            <div className="px-3.5 pb-2.5 flex flex-wrap items-center gap-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="px-2.5 py-1 rounded-full bg-white dark:bg-[#221F1B] border border-[#E5DEC9] dark:border-[#2F2A24] text-[11px] text-[#5C5346] dark:text-[#B6AA99] hover:border-[#B88A3B] hover:text-[#161412] dark:hover:text-[#F6F1E7] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Input */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-[#E5DEC9] dark:border-[#2F2A24] bg-white dark:bg-[#11100E] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Digite sua dúvida ou inspiração..."
                className="flex-1 min-w-0 px-3.5 py-2 rounded-full text-xs bg-[#FAF8F4] dark:bg-[#1A1815] border border-[#E5DEC9] dark:border-[#2F2A24] focus:outline-none focus:border-[#0E3B2C]"
              />
              <button
                type="submit"
                aria-label="Enviar pergunta para Camila"
                className="p-2 rounded-full bg-[#0E3B2C] text-[#FAF8F4] hover:bg-[#0B2E22] transition-colors shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* Trigger Button */}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Abrir assistente virtual Camila Moraes"
          className="group flex items-center gap-2.5 p-1.5 sm:pr-4 rounded-full bg-white/95 dark:bg-[#1A1815]/95 border border-[#E5DEC9] dark:border-[#2F2A24] hover:border-[#B88A3B] shadow-lg transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
        >
          <img
            src={CONCIERGE_AVATAR}
            alt="Camila Moraes — Consultora Belle Fragrances"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover border border-[#B88A3B]"
          />
          <div className="hidden sm:block text-left pr-1">
            <div className="text-xs font-semibold text-[#161412] dark:text-[#F6F1E7] leading-tight">
              Camila Moraes
            </div>
            <div className="text-[10px] text-[#B88A3B] leading-tight">
              Consultora Online
            </div>
          </div>
        </button>
      </div>

      {/* RIGHT SIDE: Official Instagram & WhatsApp Floating Buttons */}
      <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-center gap-2.5">
        <a
          href={instagramUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`Instagram oficial ${settings.instagramHandle}`}
          title={`Instagram ${settings.instagramHandle}`}
          className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
        >
          <OfficialInstagramIcon className="w-5 h-5" />
        </a>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp oficial Belle Fragrances"
          title="Falar no WhatsApp (71 98185-6303)"
          className="w-12 h-12 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
        >
          <OfficialWhatsAppIcon className="w-6 h-6" />
        </a>
      </div>
    </>
  );
}
