import { CorreiosOption, DeliveryDraft } from '../types/store';

export const EMPTY_DELIVERY_DRAFT: DeliveryDraft = {
  customerName: '',
  customerPhone: '',
  shippingCep: '',
  shippingStreet: '',
  shippingNumber: '',
  shippingComplement: '',
  shippingNeighborhood: '',
  shippingCity: '',
  shippingState: '',
  shippingMethod: 'Correios PAC',
};

export function normalizeCep(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 8);
}

export function formatCep(raw: string): string {
  const digits = normalizeCep(raw);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function formatPhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export type CorreiosZone =
  | 'serra_talhada_local'
  | 'pe_interior_recife'
  | 'ne_proximo'
  | 'ne_distante'
  | 'sudeste'
  | 'centro_oeste'
  | 'sul'
  | 'norte';

export interface CepRegionInfo {
  valid: boolean;
  state: string;
  defaultCity: string;
  zone: CorreiosZone;
  isCapitalArea: boolean;
  isLocalSerraTalhada: boolean;
}

export function lookupCepRegionLocal(rawCep: string): CepRegionInfo | null {
  const clean = normalizeCep(rawCep);
  if (clean.length !== 8) return null;

  const prefix5 = Number(clean.slice(0, 5));
  if (!Number.isFinite(prefix5) || prefix5 < 1000) return null;

  // Official Correios 5-digit CEP allocation ranges across all 27 Brazilian states
  // Origin matrix: Serra Talhada - PE (56900-000 to 56919-999)
  if (prefix5 >= 1000 && prefix5 <= 9999) {
    return { valid: true, state: 'SP', defaultCity: 'São Paulo', zone: 'sudeste', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 10000 && prefix5 <= 19999) {
    return { valid: true, state: 'SP', defaultCity: 'Interior de São Paulo', zone: 'sudeste', isCapitalArea: false, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 20000 && prefix5 <= 23999) {
    return { valid: true, state: 'RJ', defaultCity: 'Rio de Janeiro', zone: 'sudeste', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 24000 && prefix5 <= 28999) {
    return { valid: true, state: 'RJ', defaultCity: 'Rio de Janeiro (Interior)', zone: 'sudeste', isCapitalArea: false, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 29000 && prefix5 <= 29999) {
    return {
      valid: true,
      state: 'ES',
      defaultCity: prefix5 <= 29199 ? 'Vitória' : 'Espírito Santo',
      zone: 'sudeste',
      isCapitalArea: prefix5 <= 29199,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 30000 && prefix5 <= 34999) {
    return { valid: true, state: 'MG', defaultCity: 'Belo Horizonte', zone: 'sudeste', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 35000 && prefix5 <= 39999) {
    return { valid: true, state: 'MG', defaultCity: 'Minas Gerais', zone: 'sudeste', isCapitalArea: false, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 40000 && prefix5 <= 42999) {
    return { valid: true, state: 'BA', defaultCity: 'Salvador', zone: 'ne_proximo', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 43000 && prefix5 <= 48999) {
    return { valid: true, state: 'BA', defaultCity: 'Bahia', zone: 'ne_proximo', isCapitalArea: false, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 49000 && prefix5 <= 49999) {
    return {
      valid: true,
      state: 'SE',
      defaultCity: prefix5 <= 49099 ? 'Aracaju' : 'Sergipe',
      zone: 'ne_proximo',
      isCapitalArea: prefix5 <= 49099,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 50000 && prefix5 <= 54999) {
    return { valid: true, state: 'PE', defaultCity: 'Recife', zone: 'pe_interior_recife', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 56900 && prefix5 <= 56919) {
    return { valid: true, state: 'PE', defaultCity: 'Serra Talhada', zone: 'serra_talhada_local', isCapitalArea: false, isLocalSerraTalhada: true };
  }
  if (prefix5 >= 55000 && prefix5 <= 56999) {
    return { valid: true, state: 'PE', defaultCity: 'Pernambuco', zone: 'pe_interior_recife', isCapitalArea: false, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 57000 && prefix5 <= 57999) {
    return {
      valid: true,
      state: 'AL',
      defaultCity: prefix5 <= 57099 ? 'Maceió' : 'Alagoas',
      zone: 'ne_proximo',
      isCapitalArea: prefix5 <= 57099,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 58000 && prefix5 <= 58999) {
    return {
      valid: true,
      state: 'PB',
      defaultCity: prefix5 <= 58099 ? 'João Pessoa' : 'Paraíba',
      zone: 'ne_proximo',
      isCapitalArea: prefix5 <= 58099,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 59000 && prefix5 <= 59999) {
    return {
      valid: true,
      state: 'RN',
      defaultCity: prefix5 <= 59199 ? 'Natal' : 'Rio Grande do Norte',
      zone: 'ne_proximo',
      isCapitalArea: prefix5 <= 59199,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 60000 && prefix5 <= 61999) {
    return { valid: true, state: 'CE', defaultCity: 'Fortaleza', zone: 'ne_proximo', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 62000 && prefix5 <= 63999) {
    return { valid: true, state: 'CE', defaultCity: 'Ceará', zone: 'ne_proximo', isCapitalArea: false, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 64000 && prefix5 <= 64999) {
    return {
      valid: true,
      state: 'PI',
      defaultCity: prefix5 <= 64099 ? 'Teresina' : 'Piauí',
      zone: 'ne_distante',
      isCapitalArea: prefix5 <= 64099,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 65000 && prefix5 <= 65999) {
    return {
      valid: true,
      state: 'MA',
      defaultCity: prefix5 <= 65199 ? 'São Luís' : 'Maranhão',
      zone: 'ne_distante',
      isCapitalArea: prefix5 <= 65199,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 66000 && prefix5 <= 68899) {
    return {
      valid: true,
      state: 'PA',
      defaultCity: prefix5 <= 67999 ? 'Belém' : 'Pará',
      zone: 'norte',
      isCapitalArea: prefix5 <= 67999,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 68900 && prefix5 <= 68999) {
    return {
      valid: true,
      state: 'AP',
      defaultCity: prefix5 <= 68919 ? 'Macapá' : 'Amapá',
      zone: 'norte',
      isCapitalArea: prefix5 <= 68919,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 69300 && prefix5 <= 69399) {
    return {
      valid: true,
      state: 'RR',
      defaultCity: prefix5 <= 69339 ? 'Boa Vista' : 'Roraima',
      zone: 'norte',
      isCapitalArea: prefix5 <= 69339,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 69900 && prefix5 <= 69999) {
    return {
      valid: true,
      state: 'AC',
      defaultCity: prefix5 <= 69924 ? 'Rio Branco' : 'Acre',
      zone: 'norte',
      isCapitalArea: prefix5 <= 69924,
      isLocalSerraTalhada: false,
    };
  }
  if ((prefix5 >= 69000 && prefix5 <= 69299) || (prefix5 >= 69400 && prefix5 <= 69899)) {
    return {
      valid: true,
      state: 'AM',
      defaultCity: prefix5 <= 69099 ? 'Manaus' : 'Amazonas',
      zone: 'norte',
      isCapitalArea: prefix5 <= 69099,
      isLocalSerraTalhada: false,
    };
  }
  if ((prefix5 >= 70000 && prefix5 <= 72799) || (prefix5 >= 73000 && prefix5 <= 73699)) {
    return { valid: true, state: 'DF', defaultCity: 'Brasília', zone: 'centro_oeste', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if ((prefix5 >= 72800 && prefix5 <= 72999) || (prefix5 >= 73700 && prefix5 <= 76799)) {
    const isGoiania = prefix5 >= 74000 && prefix5 <= 74999;
    return {
      valid: true,
      state: 'GO',
      defaultCity: isGoiania ? 'Goiânia' : 'Goiás',
      zone: 'centro_oeste',
      isCapitalArea: isGoiania,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 76800 && prefix5 <= 76999) {
    return {
      valid: true,
      state: 'RO',
      defaultCity: prefix5 <= 76839 ? 'Porto Velho' : 'Rondônia',
      zone: 'norte',
      isCapitalArea: prefix5 <= 76839,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 77000 && prefix5 <= 77999) {
    return {
      valid: true,
      state: 'TO',
      defaultCity: prefix5 <= 77299 ? 'Palmas' : 'Tocantins',
      zone: 'centro_oeste',
      isCapitalArea: prefix5 <= 77299,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 78000 && prefix5 <= 78899) {
    return {
      valid: true,
      state: 'MT',
      defaultCity: prefix5 <= 78109 ? 'Cuiabá' : 'Mato Grosso',
      zone: 'centro_oeste',
      isCapitalArea: prefix5 <= 78109,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 79000 && prefix5 <= 79999) {
    return {
      valid: true,
      state: 'MS',
      defaultCity: prefix5 <= 79129 ? 'Campo Grande' : 'Mato Grosso do Sul',
      zone: 'centro_oeste',
      isCapitalArea: prefix5 <= 79129,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 80000 && prefix5 <= 83999) {
    return { valid: true, state: 'PR', defaultCity: 'Curitiba', zone: 'sul', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 84000 && prefix5 <= 87999) {
    return { valid: true, state: 'PR', defaultCity: 'Paraná', zone: 'sul', isCapitalArea: false, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 88000 && prefix5 <= 89999) {
    return {
      valid: true,
      state: 'SC',
      defaultCity: prefix5 <= 88199 ? 'Florianópolis' : 'Santa Catarina',
      zone: 'sul',
      isCapitalArea: prefix5 <= 88199,
      isLocalSerraTalhada: false,
    };
  }
  if (prefix5 >= 90000 && prefix5 <= 94999) {
    return { valid: true, state: 'RS', defaultCity: 'Porto Alegre', zone: 'sul', isCapitalArea: true, isLocalSerraTalhada: false };
  }
  if (prefix5 >= 95000 && prefix5 <= 99999) {
    return { valid: true, state: 'RS', defaultCity: 'Rio Grande do Sul', zone: 'sul', isCapitalArea: false, isLocalSerraTalhada: false };
  }

  return null;
}

interface ZoneRates {
  pacBase: number;
  pacDays: [number, number];
  sedexBase: number;
  sedexDays: [number, number];
}

// Tariff table radiating from Serra Talhada - PE (56900-000)
const ZONE_TABLE: Record<CorreiosZone, { capital: ZoneRates; interior: ZoneRates }> = {
  serra_talhada_local: {
    capital: { pacBase: 14.9, pacDays: [2, 3], sedexBase: 21.9, sedexDays: [1, 2] },
    interior: { pacBase: 14.9, pacDays: [2, 3], sedexBase: 21.9, sedexDays: [1, 2] },
  },
  pe_interior_recife: {
    capital: { pacBase: 19.9, pacDays: [3, 5], sedexBase: 29.9, sedexDays: [1, 3] },
    interior: { pacBase: 20.9, pacDays: [3, 6], sedexBase: 31.9, sedexDays: [2, 3] },
  },
  ne_proximo: {
    capital: { pacBase: 24.9, pacDays: [4, 7], sedexBase: 41.9, sedexDays: [2, 4] },
    interior: { pacBase: 26.9, pacDays: [5, 8], sedexBase: 44.9, sedexDays: [2, 4] },
  },
  ne_distante: {
    capital: { pacBase: 27.9, pacDays: [5, 8], sedexBase: 46.9, sedexDays: [2, 4] },
    interior: { pacBase: 29.9, pacDays: [6, 9], sedexBase: 51.9, sedexDays: [3, 5] },
  },
  sudeste: {
    capital: { pacBase: 29.9, pacDays: [6, 9], sedexBase: 52.9, sedexDays: [2, 4] },
    interior: { pacBase: 32.9, pacDays: [7, 10], sedexBase: 57.9, sedexDays: [3, 5] },
  },
  centro_oeste: {
    capital: { pacBase: 32.9, pacDays: [6, 10], sedexBase: 56.9, sedexDays: [3, 5] },
    interior: { pacBase: 35.9, pacDays: [7, 11], sedexBase: 62.9, sedexDays: [3, 6] },
  },
  sul: {
    capital: { pacBase: 34.9, pacDays: [7, 11], sedexBase: 59.9, sedexDays: [3, 5] },
    interior: { pacBase: 37.9, pacDays: [8, 12], sedexBase: 66.9, sedexDays: [4, 6] },
  },
  norte: {
    capital: { pacBase: 41.9, pacDays: [9, 13], sedexBase: 72.9, sedexDays: [4, 6] },
    interior: { pacBase: 47.9, pacDays: [11, 15], sedexBase: 82.9, sedexDays: [5, 7] },
  },
};

export interface CorreiosCalcParams {
  cep: string;
  itemCount: number;
  subtotal: number;
  freeShippingThreshold: number;
  cityHint?: string;
  stateHint?: string;
}

export function calculateCorreiosOptions({
  cep,
  itemCount,
  subtotal,
  freeShippingThreshold,
  cityHint,
  stateHint,
}: CorreiosCalcParams): CorreiosOption[] {
  const region = lookupCepRegionLocal(cep);
  if (!region) return [];

  const totalWeightKg = Math.max(0.35, Math.max(1, itemCount) * 0.34);
  const extraKgSteps = Math.max(0, Math.ceil(totalWeightKg) - 1);
  const pacWeightExtra = extraKgSteps * 3.4;
  const sedexWeightExtra = extraKgSteps * 5.8;

  const rates = region.isCapitalArea
    ? ZONE_TABLE[region.zone].capital
    : ZONE_TABLE[region.zone].interior;

  const regionCity = (cityHint || '').trim() || region.defaultCity;
  const regionState = (stateHint || '').trim().toUpperCase() || region.state;
  const regionLabel = `${regionCity} / ${regionState}`;

  const qualifiesFree = freeShippingThreshold > 0 && subtotal >= freeShippingThreshold;

  const pacOriginal = Number((rates.pacBase + pacWeightExtra).toFixed(2));
  const sedexOriginal = Number((rates.sedexBase + sedexWeightExtra).toFixed(2));

  const options: CorreiosOption[] = [];

  if (region.isLocalSerraTalhada) {
    const localOriginal = Number((8.0 + extraKgSteps * 1.5).toFixed(2));
    options.push({
      code: 'PICKUP',
      service: 'Retirada em Serra Talhada - PE',
      carrier: 'Jack Cosméticos',
      price: 0,
      originalPrice: 0,
      freeApplied: true,
      minDays: 0,
      maxDays: 1,
      deliveryText: 'Pronto hoje · Retirada combinada',
      regionLabel,
    });
    options.push({
      code: 'LOCAL',
      service: 'Entrega Local Serra Talhada - PE',
      carrier: 'Jack Cosméticos',
      price: qualifiesFree ? 0 : localOriginal,
      originalPrice: localOriginal,
      freeApplied: qualifiesFree,
      minDays: 0,
      maxDays: 1,
      deliveryText: 'Mesmo dia ou 1 dia útil',
      regionLabel,
    });
  }

  options.push({
    code: 'PAC',
    service: 'Correios PAC',
    carrier: 'Correios',
    price: qualifiesFree ? 0 : pacOriginal,
    originalPrice: pacOriginal,
    freeApplied: qualifiesFree,
    minDays: rates.pacDays[0],
    maxDays: rates.pacDays[1],
    deliveryText: `${rates.pacDays[0]} a ${rates.pacDays[1]} dias úteis`,
    regionLabel,
  });

  options.push({
    code: 'SEDEX',
    service: 'Correios SEDEX',
    carrier: 'Correios',
    price: sedexOriginal,
    originalPrice: sedexOriginal,
    freeApplied: false,
    minDays: rates.sedexDays[0],
    maxDays: rates.sedexDays[1],
    deliveryText: `${rates.sedexDays[0]} a ${rates.sedexDays[1]} dias úteis`,
    regionLabel,
  });

  return options;
}

export function resolveSelectedCorreiosOption(
  options: CorreiosOption[],
  preferredMethod?: string,
): CorreiosOption | null {
  if (options.length === 0) return null;
  if (preferredMethod) {
    const normalized = preferredMethod.trim().toLowerCase();
    const matched = options.find((opt) => opt.service.toLowerCase() === normalized);
    if (matched) return matched;
    if (normalized.includes('retirada')) {
      return options.find((o) => o.code === 'PICKUP') ?? options[0];
    }
    if (normalized.includes('serra talhada') || normalized.includes('local')) {
      return options.find((o) => o.code === 'LOCAL') ?? options[0];
    }
    if (normalized.includes('sedex')) {
      return options.find((o) => o.code === 'SEDEX') ?? options[0];
    }
    if (normalized.includes('pac')) {
      return options.find((o) => o.code === 'PAC') ?? options[0];
    }
  }
  return (
    options.find((o) => o.code === 'LOCAL') ??
    options.find((o) => o.code === 'PICKUP') ??
    options.find((o) => o.code === 'PAC') ??
    options[0]
  );
}

export interface CepLookupResult {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  source: 'viacep' | 'correios-local';
}

/**
 * Resolves city/state instantaneously via local Correios CEP prefix table (zero API),
 * and opportunistically enriches street/neighborhood via ViaCEP when available.
 */
export async function lookupAddressByCep(rawCep: string): Promise<CepLookupResult | null> {
  const clean = normalizeCep(rawCep);
  if (clean.length !== 8) return null;

  const local = lookupCepRegionLocal(clean);
  if (!local) return null;

  if (typeof fetch !== 'undefined') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    try {
      const resp = await fetch(`https://viacep.com.br/ws/${clean}/json/`, {
        signal: controller.signal,
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          erro?: boolean;
          logradouro?: string;
          bairro?: string;
          localidade?: string;
          uf?: string;
        };
        if (!data.erro && data.localidade && data.uf) {
          return {
            cep: formatCep(clean),
            street: (data.logradouro || '').trim(),
            neighborhood: (data.bairro || '').trim(),
            city: data.localidade.trim(),
            state: data.uf.trim().toUpperCase(),
            source: 'viacep',
          };
        }
      }
    } catch {
      // Offline or blocked network: fall through gracefully to local zero-API table
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    cep: formatCep(clean),
    street: '',
    neighborhood: '',
    city: local.defaultCity,
    state: local.state,
    source: 'correios-local',
  };
}
