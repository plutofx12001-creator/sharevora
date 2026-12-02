import { CURRENCY_CODES, createZeroCurrencyMap } from '../data/i18n';
import {
  CurrencyBalanceMap,
  CurrencyCode,
  MonetizationStream,
  OpportunityCategory,
  PayoutMethodItem,
  WalletAccountItem,
  WalletTransactionItem,
} from '../types';

export const HIGH_RISK_THRESHOLD_BY_CURRENCY: Record<CurrencyCode, number> = {
  NGN: 500000,
  USD: 500,
  GBP: 500,
  EUR: 500,
  CAD: 700,
  AUD: 750,
  KES: 65000,
  GHS: 8000,
  ZAR: 9000,
  JPY: 75000,
  INR: 40000,
  AED: 1850,
};

export const OPPORTUNITY_CATEGORY_META: Record<
  OpportunityCategory,
  { label: string; summary: string }
> = {
  creator_campaign: {
    label: 'Paid Creator Campaigns',
    summary: 'Brand-funded video & post deliverables managed via escrow.',
  },
  sponsored_challenge: {
    label: 'Sponsored Challenges',
    summary: 'Themed creative challenges with verified sponsor prize pools.',
  },
  business_promotion: {
    label: 'Business Promotions',
    summary: 'Local & global merchant amplification partnerships.',
  },
  freelance: {
    label: 'Freelance Opportunities',
    summary: 'Verified video editing, audio, design, and community gigs.',
  },
  funded_competition: {
    label: 'Funded Competitions',
    summary: 'Skill tournaments backed by confirmed sponsor escrow.',
  },
  referral: {
    label: 'Referral Programmes',
    summary: 'Approved partner onboarding rewards when active.',
  },
};

export const MONETIZATION_STREAM_META: Record<
  MonetizationStream,
  { label: string; description: string }
> = {
  video_content: {
    label: 'Eligible Video Content',
    description: 'Ad-share & sponsored placements on qualifying vertical videos once ad billing is active.',
  },
  live_gifts: {
    label: 'Livestream Gifts & Tips',
    description: 'Direct supporter gifts settled through verified Paystack, Flutterwave, or Stripe webhooks.',
  },
  brand_sponsorships: {
    label: 'Sponsored Content & Brand Partnerships',
    description: 'Direct creator-brand collaborations with milestone-based escrow tracking.',
  },
  platform_rewards: {
    label: 'Platform-Funded Creator Rewards',
    description: 'Funded seasonal creator programmes announced explicitly by Koraa administration.',
  },
};

export function createTxReference(prefix: 'WD' | 'DEMO' | 'CR' | 'ADJ'): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `KORA-${prefix}-${y}${m}${d}-${rand}`;
}

export function hasSensitiveSecretInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Block 13-19 contiguous or space/hyphen separated card digits
  const digitsOnly = trimmed.replace(/[\s-]/g, '');
  if (/\d{13,19}/.test(digitsOnly)) {
    return 'Never enter full card numbers. Use only masked digits such as ****4821.';
  }

  // Block common secret key prefixes
  if (/(sk_live_|sk_test_|rk_live_|rk_test_|FLWSECK|whsec_)/i.test(trimmed)) {
    return 'Never enter API keys or payment secrets in user fields.';
  }

  // Block explicit PIN, CVV, or banking password labels
  if (/\b(pin|cvv|cvc|passcode|password|otp|secret)\b/i.test(trimmed)) {
    return 'Never enter PINs, CVVs, OTPs, or banking passwords. Store only a masked account reference.';
  }

  return null;
}

export interface SegregatedLedgerTotals {
  demoNetByCurrency: CurrencyBalanceMap;
  demoCountByCurrency: CurrencyBalanceMap;
  pendingWithdrawalsByCurrency: CurrencyBalanceMap;
  approvedAwaitingByCurrency: CurrencyBalanceMap;
  settledCreatorEarningsByCurrency: CurrencyBalanceMap;
  flaggedCount: number;
}

export function computeSegregatedLedgerTotals(
  transactions: WalletTransactionItem[]
): SegregatedLedgerTotals {
  const demoNetByCurrency = createZeroCurrencyMap();
  const demoCountByCurrency = createZeroCurrencyMap();
  const pendingWithdrawalsByCurrency = createZeroCurrencyMap();
  const approvedAwaitingByCurrency = createZeroCurrencyMap();
  const settledCreatorEarningsByCurrency = createZeroCurrencyMap();
  let flaggedCount = 0;

  for (const tx of transactions) {
    const code = CURRENCY_CODES.includes(tx.currency) ? tx.currency : 'USD';
    if (tx.fraudFlag || tx.status === 'flagged_suspicious') {
      flaggedCount += 1;
    }

    if (tx.kind === 'sandbox_deposit') {
      demoNetByCurrency[code] += tx.amount;
      demoCountByCurrency[code] += 1;
    } else if (tx.kind === 'sandbox_tip_sent') {
      demoNetByCurrency[code] = Math.max(0, demoNetByCurrency[code] - tx.amount);
      demoCountByCurrency[code] += 1;
    } else if (tx.kind === 'withdrawal_request' || tx.kind === 'payout_request_draft') {
      if (
        tx.status === 'pending_review' ||
        tx.status === 'awaiting_gateway_integration' ||
        tx.status === 'flagged_suspicious'
      ) {
        pendingWithdrawalsByCurrency[code] += tx.amount;
      } else if (tx.status === 'approved_awaiting_settlement') {
        approvedAwaitingByCurrency[code] += tx.amount;
      }
    } else if (tx.kind === 'creator_earning' && tx.status === 'settled_via_provider') {
      settledCreatorEarningsByCurrency[code] += tx.amount;
    }
  }

  return {
    demoNetByCurrency,
    demoCountByCurrency,
    pendingWithdrawalsByCurrency,
    approvedAwaitingByCurrency,
    settledCreatorEarningsByCurrency,
    flaggedCount,
  };
}

export interface RiskEvaluationResult {
  flagged: boolean;
  reasons: string[];
}

export function evaluateWithdrawalRisk(params: {
  amount: number;
  currency: CurrencyCode;
  recentUserTransactions: WalletTransactionItem[];
  walletAccount: WalletAccountItem | null;
  selectedMethod: PayoutMethodItem | null;
  nowMs?: number;
}): RiskEvaluationResult {
  const reasons: string[] = [];
  const now = params.nowMs ?? Date.now();

  if (params.walletAccount?.frozen) {
    reasons.push('Wallet account is currently frozen by platform administration.');
  }

  const threshold = HIGH_RISK_THRESHOLD_BY_CURRENCY[params.currency];
  if (params.amount >= threshold) {
    reasons.push(
      `High-value request exceeds automated review threshold (${params.currency} ${threshold.toLocaleString()}).`
    );
  }

  const tenMinutesAgoSec = Math.floor((now - 10 * 60 * 1000) / 1000);
  const recentWithdrawals = params.recentUserTransactions.filter((tx) => {
    if (tx.kind !== 'withdrawal_request' && tx.kind !== 'payout_request_draft') return false;
    const sec = (tx.createdAt as { seconds?: number } | undefined)?.seconds;
    if (!sec) return true; // optimistic timestamp created in current session
    return sec >= tenMinutesAgoSec;
  });

  if (recentWithdrawals.length >= 3) {
    reasons.push('Rapid withdrawal velocity burst (3+ requests within 10 minutes).');
  }

  if (params.selectedMethod && params.selectedMethod.currency !== params.currency) {
    reasons.push(
      `Currency mismatch: payout method is configured for ${params.selectedMethod.currency}, request is ${params.currency}.`
    );
  }

  return {
    flagged: reasons.length > 0,
    reasons,
  };
}

export interface LiveFxSnapshot {
  base: 'USD';
  rates: Partial<Record<CurrencyCode, number>>;
  updatedUtc: string;
  source: string;
}

export async function fetchLiveExchangeRates(): Promise<LiveFxSnapshot | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    };
    if (data?.result !== 'success' || !data?.rates) return null;

    const extracted: Partial<Record<CurrencyCode, number>> = {};
    for (const code of CURRENCY_CODES) {
      const val = data.rates[code];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        extracted[code] = val;
      }
    }
    if (!extracted.USD) extracted.USD = 1;
    if (Object.keys(extracted).length < 4) return null;

    return {
      base: 'USD',
      rates: extracted,
      updatedUtc: data.time_last_update_utc || new Date().toUTCString(),
      source: 'ExchangeRate-API (open.er-api.com)',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
