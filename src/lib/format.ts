export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}

export function formatInstallment(value: number, installments = 12): string {
  const part = value / installments;
  return `${installments}x de ${formatBRL(part)}`;
}

export const OFFICIAL_WHATSAPP_PHONE = '5587996413781';
export const OFFICIAL_WHATSAPP_LINK = `https://wa.me/${OFFICIAL_WHATSAPP_PHONE}`;

function extractWhatsAppDigits(phoneOrUrl: string): string | null {
  const trimmed = (phoneOrUrl || '').trim();
  if (!trimmed) return OFFICIAL_WHATSAPP_PHONE;

  // Extract phone from wa.me/<digits> or api.whatsapp.com/send?phone=<digits>
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.toLowerCase();
      if (host.includes('wa.me')) {
        const pathDigits = parsed.pathname.replace(/\D/g, '');
        if (pathDigits.length >= 10) {
          return pathDigits.startsWith('55') ? pathDigits : `55${pathDigits}`;
        }
      }
      if (host.includes('whatsapp.com')) {
        const phoneParam = (parsed.searchParams.get('phone') || '').replace(/\D/g, '');
        if (phoneParam.length >= 10) {
          return phoneParam.startsWith('55') ? phoneParam : `55${phoneParam}`;
        }
      }
      // Legacy shortlink resolves to the official store WhatsApp
      if (host.includes('bit.ly') && trimmed.toLowerCase().includes('jaqueline')) {
        return OFFICIAL_WHATSAPP_PHONE;
      }
      return null;
    } catch {
      return OFFICIAL_WHATSAPP_PHONE;
    }
  }

  if (trimmed.toLowerCase().includes('bit.ly/') && trimmed.toLowerCase().includes('jaqueline')) {
    return OFFICIAL_WHATSAPP_PHONE;
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.startsWith('55') ? digits : `55${digits}`;
  }
  return OFFICIAL_WHATSAPP_PHONE;
}

export function buildWhatsAppUrl(phoneOrUrl: string, message: string): string {
  const digits = extractWhatsAppDigits(phoneOrUrl);
  if (digits) {
    return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  }
  const trimmed = (phoneOrUrl || '').trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : OFFICIAL_WHATSAPP_LINK;
}

export function buildWhatsAppOrderUrl(phoneOrUrl: string, summaryMessage: string): string {
  const digits = extractWhatsAppDigits(phoneOrUrl) || OFFICIAL_WHATSAPP_PHONE;
  return `https://wa.me/${digits}?text=${encodeURIComponent(summaryMessage)}`;
}

export interface WhatsAppOrderSummaryInput {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerDocument?: string;
  shippingStreet?: string;
  shippingNumber?: string;
  shippingComplement?: string;
  shippingNeighborhood?: string;
  shippingCity?: string;
  shippingState?: string;
  shippingCep?: string;
  shippingMethod: string;
  shippingCost: number;
  couponCode?: string;
  discountAmount: number;
  subtotal: number;
  total: number;
  paymentMethod: string;
  paymentStatus?: string;
  items: { productName: string; volume: string; quantity: number; lineTotal: number }[];
}

export function buildOrderWhatsAppSummary(
  order: WhatsAppOrderSummaryInput,
  brandName = 'Jack Cosméticos',
): string {
  const paymentLabel =
    order.paymentMethod === 'pix'
      ? 'Pix'
      : order.paymentMethod === 'card'
        ? `Cartão de Crédito (${formatInstallment(order.total)})`
        : order.paymentMethod === 'cash'
          ? 'Dinheiro na Entrega / Retirada'
          : order.paymentMethod;

  const addressLine1 = [order.shippingStreet, order.shippingNumber]
    .filter(Boolean)
    .join(', ');
  const fullAddressLine1 = order.shippingComplement
    ? `${addressLine1} (${order.shippingComplement})`
    : addressLine1;

  const lines: string[] = [
    `*NOVO PEDIDO — ${brandName.toUpperCase()}*`,
    `Pedido: *#${order.orderNumber}*`,
    '',
    '*Dados do Cliente*',
    `Nome: ${order.customerName}`,
    `WhatsApp: ${order.customerPhone}`,
  ];

  if (order.customerEmail?.trim()) {
    lines.push(`E-mail: ${order.customerEmail.trim()}`);
  }

  if (order.customerDocument) {
    lines.push(`CPF: ${order.customerDocument}`);
  }

  lines.push(
    '',
    '*Endereço de Entrega*',
    fullAddressLine1 || 'Endereço não informado',
    `Bairro: ${order.shippingNeighborhood || '-'}`,
    `Cidade/UF: ${order.shippingCity || '-'} / ${order.shippingState || '-'}`,
    `CEP: ${order.shippingCep || '-'}`,
    '',
    '*Itens do Pedido*',
    ...order.items.map(
      (item) =>
        `• ${item.quantity}x ${item.productName} (${item.volume}) — ${formatBRL(item.lineTotal)}`,
    ),
    '',
    '*Resumo Financeiro*',
    `Subtotal: ${formatBRL(order.subtotal)}`,
  );

  if (order.discountAmount > 0) {
    lines.push(
      `Desconto${order.couponCode ? ` (${order.couponCode})` : ''}: -${formatBRL(order.discountAmount)}`,
    );
  }

  lines.push(
    `Frete (${order.shippingMethod}): ${order.shippingCost === 0 ? 'Grátis' : formatBRL(order.shippingCost)}`,
    `*Total: ${formatBRL(order.total)}*`,
    '',
    '*Pagamento*',
    `Forma: ${paymentLabel}`,
  );

  if (order.paymentStatus === 'pago') {
    lines.push('Status: Pagamento Confirmado');
  }

  return lines.join('\n');
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}
