import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Info,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  CURRENCIES,
  CURRENCY_CODES,
  createZeroCurrencyMap,
  formatMoney,
  getTranslations,
} from '../data/i18n';
import {
  HIGH_RISK_THRESHOLD_BY_CURRENCY,
  LiveFxSnapshot,
  OPPORTUNITY_CATEGORY_META,
  computeSegregatedLedgerTotals,
  evaluateWithdrawalRisk,
  fetchLiveExchangeRates,
  hasSensitiveSecretInput,
} from '../lib/wallet';
import {
  CurrencyCode,
  EarningOpportunityItem,
  LanguageCode,
  OpportunityApplicationItem,
  OpportunityCategory,
  PayoutMethodItem,
  PayoutProviderKind,
  PostItem,
  PrivateUser,
  WalletAccountItem,
  WalletTransactionItem,
} from '../types';

type WalletSubTab = 'overview' | 'opportunities' | 'withdraw' | 'history';

interface WalletAndCreatorProps {
  currency: CurrencyCode;
  language: LanguageCode;
  privateUser: PrivateUser | null;
  currentUserId: string | null;
  followersCount: number;
  userPosts: PostItem[];
  walletAccount: WalletAccountItem | null;
  payoutMethods: PayoutMethodItem[];
  transactions: WalletTransactionItem[];
  opportunities: EarningOpportunityItem[];
  opportunityApplications: OpportunityApplicationItem[];
  onChangeCurrency: (currency: CurrencyCode) => Promise<void>;
  onSelectProvider: (provider: PrivateUser['payoutProvider']) => Promise<void>;
  onAddPayoutMethod: (input: {
    provider: PayoutProviderKind;
    currency: CurrencyCode;
    country: string;
    label: string;
    accountHolderName: string;
    bankOrNetwork: string;
    maskedDestination: string;
    isDefault: boolean;
  }) => Promise<void>;
  onSetDefaultPayoutMethod: (methodId: string) => Promise<void>;
  onDeletePayoutMethod: (methodId: string) => Promise<void>;
  onSubmitWithdrawal: (input: {
    currency: CurrencyCode;
    amount: number;
    payoutMethodId?: string;
    provider: 'none' | PayoutProviderKind;
    destinationLabel: string;
    note: string;
  }) => Promise<{ reference: string; flagged: boolean; reasons: string[] } | void>;
  onCreateDemoTransaction: (input: {
    kind: 'sandbox_deposit' | 'sandbox_tip_sent';
    currency: CurrencyCode;
    amount: number;
    note: string;
  }) => Promise<void>;
  onApplyOpportunity: (input: {
    opportunity: EarningOpportunityItem;
    pitch: string;
  }) => Promise<void>;
  onOpenCreatorStudio: () => void;
  onRequireSignIn: () => void;
}

const TX_STATUS_LABELS: Record<WalletTransactionItem['status'], string> = {
  sandbox_test: 'Demo Sandbox (Non-Cash)',
  awaiting_gateway_integration: 'Awaiting Gateway Integration',
  pending_review: 'Pending Admin Review',
  approved_awaiting_settlement: 'Approved · Awaiting Settlement',
  flagged_suspicious: 'Flagged for Fraud Check',
  rejected: 'Rejected',
  settled_via_provider: 'Settled via Provider',
};

export const WalletAndCreator: React.FC<WalletAndCreatorProps> = ({
  currency,
  language,
  privateUser,
  currentUserId,
  followersCount,
  userPosts,
  walletAccount,
  payoutMethods,
  transactions,
  opportunities,
  opportunityApplications,
  onChangeCurrency,
  onSelectProvider,
  onAddPayoutMethod,
  onSetDefaultPayoutMethod,
  onDeletePayoutMethod,
  onSubmitWithdrawal,
  onCreateDemoTransaction,
  onApplyOpportunity,
  onOpenCreatorStudio,
  onRequireSignIn,
}) => {
  const t = getTranslations(language);
  const [subTab, setSubTab] = useState<WalletSubTab>('overview');
  const [integrationNotice, setIntegrationNotice] = useState<string | null>(null);

  // Live FX Converter State (strictly null until fetched from a real external FX source)
  const [liveFx, setLiveFx] = useState<LiveFxSnapshot | null>(null);
  const [fxLoading, setFxLoading] = useState(false);
  const [fxError, setFxError] = useState<string | null>(null);
  const [convertAmount, setConvertAmount] = useState<string>('50000');
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>('NGN');
  const [toCurrency, setToCurrency] = useState<CurrencyCode>('USD');

  // Demo Sandbox Entry State
  const [demoKind, setDemoKind] = useState<'sandbox_deposit' | 'sandbox_tip_sent'>(
    'sandbox_deposit'
  );
  const [demoAmount, setDemoAmount] = useState<string>('5000');
  const [demoNote, setDemoNote] = useState<string>('');
  const [demoSubmitting, setDemoSubmitting] = useState(false);

  // Payout Method Form State
  const [methodProvider, setMethodProvider] = useState<PayoutProviderKind>('paystack');
  const [methodCurrency, setMethodCurrency] = useState<CurrencyCode>(currency);
  const [methodCountry, setMethodCountry] = useState<string>('Nigeria');
  const [methodLabel, setMethodLabel] = useState<string>('');
  const [methodHolder, setMethodHolder] = useState<string>('');
  const [methodBank, setMethodBank] = useState<string>('');
  const [methodMasked, setMethodMasked] = useState<string>('');
  const [methodDefault, setMethodDefault] = useState<boolean>(true);
  const [methodError, setMethodError] = useState<string | null>(null);
  const [methodSubmitting, setMethodSubmitting] = useState(false);

  // Withdrawal Form State
  const [withdrawCurrency, setWithdrawCurrency] = useState<CurrencyCode>(currency);
  const [withdrawAmount, setWithdrawAmount] = useState<string>('10000');
  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [withdrawManualDest, setWithdrawManualDest] = useState<string>('');
  const [withdrawNote, setWithdrawNote] = useState<string>('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawFeedback, setWithdrawFeedback] = useState<string | null>(null);
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);

  // History Search & Filters
  const [txFilter, setTxFilter] = useState<'all' | 'withdrawals' | 'flagged' | 'earnings' | 'demo'>(
    'all'
  );
  const [txSearch, setTxSearch] = useState<string>('');

  // Opportunities State
  const [oppCategory, setOppCategory] = useState<'all' | OpportunityCategory>('all');
  const [applyingOppId, setApplyingOppId] = useState<string | null>(null);
  const [oppPitch, setOppPitch] = useState<string>('');
  const [oppSubmitting, setOppSubmitting] = useState(false);

  useEffect(() => {
    setWithdrawCurrency(currency);
    setMethodCurrency(currency);
  }, [currency]);

  useEffect(() => {
    if (!selectedMethodId && payoutMethods.length > 0) {
      const def = payoutMethods.find((m) => m.isDefault) || payoutMethods[0];
      setSelectedMethodId(def.id);
    }
  }, [payoutMethods, selectedMethodId]);

  const loadLiveFx = async () => {
    setFxLoading(true);
    setFxError(null);
    const snap = await fetchLiveExchangeRates();
    if (!snap) {
      setLiveFx(null);
      setFxError(
        'Live exchange-rate source is unavailable or offline. Conversion is disabled rather than showing estimated rates.'
      );
    } else {
      setLiveFx(snap);
    }
    setFxLoading(false);
  };

  useEffect(() => {
    if (subTab === 'history' && !liveFx && !fxLoading && !fxError) {
      void loadLiveFx();
    }
  }, [subTab]);

  const totals = useMemo(() => computeSegregatedLedgerTotals(transactions), [transactions]);

  const availableByCurrency = walletAccount?.availableByCurrency || createZeroCurrencyMap();
  const pendingByCurrency = walletAccount?.pendingByCurrency || createZeroCurrencyMap();
  const earningsByCurrency = walletAccount?.earningsByCurrency || createZeroCurrencyMap();

  const activeAvailable = availableByCurrency[currency] || 0;
  const activePending =
    (pendingByCurrency[currency] || 0) + (totals.pendingWithdrawalsByCurrency[currency] || 0);
  const activeVerifiedEarnings = earningsByCurrency[currency] || 0;
  const activeDemoBalance = totals.demoNetByCurrency[currency] || 0;

  const selectedProvider = privateUser?.payoutProvider || 'none';
  const totalEngagement = useMemo(
    () => userPosts.reduce((sum, p) => sum + p.likesCount + p.commentsCount + p.sharesCount, 0),
    [userPosts]
  );

  const selectedPayoutMethod = useMemo(
    () => payoutMethods.find((m) => m.id === selectedMethodId) || null,
    [payoutMethods, selectedMethodId]
  );

  const withdrawRiskPreview = useMemo(() => {
    const amt = Number(withdrawAmount) || 0;
    if (amt <= 0) return { flagged: false, reasons: [] as string[] };
    return evaluateWithdrawalRisk({
      amount: amt,
      currency: withdrawCurrency,
      recentUserTransactions: transactions,
      walletAccount,
      selectedMethod: selectedPayoutMethod,
    });
  }, [withdrawAmount, withdrawCurrency, transactions, walletAccount, selectedPayoutMethod]);

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (txFilter === 'withdrawals') {
        if (tx.kind !== 'withdrawal_request' && tx.kind !== 'payout_request_draft') return false;
      } else if (txFilter === 'flagged') {
        if (!tx.fraudFlag && tx.status !== 'flagged_suspicious') return false;
      } else if (txFilter === 'earnings') {
        if (tx.kind !== 'creator_earning' && tx.kind !== 'admin_adjustment') return false;
      } else if (txFilter === 'demo') {
        if (tx.kind !== 'sandbox_deposit' && tx.kind !== 'sandbox_tip_sent') return false;
      }
      if (!q) return true;
      return (
        (tx.reference || tx.id).toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        (tx.destinationLabel || '').toLowerCase().includes(q) ||
        tx.currency.toLowerCase().includes(q)
      );
    });
  }, [transactions, txFilter, txSearch]);

  const filteredOpportunities = useMemo(() => {
    return opportunities.filter(
      (opp) => oppCategory === 'all' || opp.category === oppCategory
    );
  }, [opportunities, oppCategory]);

  const appByOppId = useMemo(() => {
    const map: Record<string, OpportunityApplicationItem> = {};
    opportunityApplications.forEach((a) => {
      map[a.opportunityId] = a;
    });
    return map;
  }, [opportunityApplications]);

  const convertedFxValue = useMemo(() => {
    if (!liveFx) return null;
    const fromRate = liveFx.rates[fromCurrency];
    const toRate = liveFx.rates[toCurrency];
    if (!fromRate || !toRate) return null;
    const amt = Math.max(0, Number(convertAmount) || 0);
    return (amt / fromRate) * toRate;
  }, [liveFx, fromCurrency, toCurrency, convertAmount]);

  const handleSavePayoutMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    setMethodError(null);
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const secretWarning =
      hasSensitiveSecretInput(methodMasked) ||
      hasSensitiveSecretInput(methodLabel) ||
      hasSensitiveSecretInput(methodBank);
    if (secretWarning) {
      setMethodError(secretWarning);
      return;
    }
    if (!methodLabel.trim() || !methodHolder.trim() || !methodBank.trim() || !methodMasked.trim()) {
      setMethodError('Please complete all payout method fields using only masked account references.');
      return;
    }
    setMethodSubmitting(true);
    try {
      await onAddPayoutMethod({
        provider: methodProvider,
        currency: methodCurrency,
        country: methodCountry.trim() || 'Nigeria',
        label: methodLabel.trim(),
        accountHolderName: methodHolder.trim(),
        bankOrNetwork: methodBank.trim(),
        maskedDestination: methodMasked.trim(),
        isDefault: methodDefault || payoutMethods.length === 0,
      });
      setMethodLabel('');
      setMethodHolder('');
      setMethodBank('');
      setMethodMasked('');
    } finally {
      setMethodSubmitting(false);
    }
  };

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    setWithdrawFeedback(null);
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (walletAccount?.frozen) {
      setWithdrawError(
        `Withdrawals are disabled while your wallet is frozen: ${walletAccount.freezeReason || 'Under admin security review'}`
      );
      return;
    }
    const amt = Number(withdrawAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setWithdrawError('Enter a valid withdrawal amount greater than 0.');
      return;
    }

    const destText = selectedPayoutMethod
      ? `${selectedPayoutMethod.bankOrNetwork} · ${selectedPayoutMethod.maskedDestination}`
      : withdrawManualDest.trim();

    if (!destText) {
      setWithdrawError('Select a saved payout method or provide a masked payout destination.');
      return;
    }

    const secretWarning = hasSensitiveSecretInput(destText) || hasSensitiveSecretInput(withdrawNote);
    if (secretWarning) {
      setWithdrawError(secretWarning);
      return;
    }

    setWithdrawSubmitting(true);
    try {
      const result = await onSubmitWithdrawal({
        currency: withdrawCurrency,
        amount: amt,
        payoutMethodId: selectedPayoutMethod?.id,
        provider: selectedPayoutMethod?.provider || (selectedProvider === 'none' ? 'bank_transfer' : selectedProvider),
        destinationLabel: destText,
        note:
          withdrawNote.trim() ||
          `Withdrawal request (${withdrawCurrency}) to ${destText}`,
      });
      setWithdrawNote('');
      setWithdrawManualDest('');
      if (result) {
        setWithdrawFeedback(
          result.flagged
            ? `Request ${result.reference} recorded and flagged for fraud review (${result.reasons.join(' ')}). No real funds moved.`
            : `Request ${result.reference} submitted for ${formatMoney(amt, withdrawCurrency)}. Status: Pending Admin Review (no real gateway settlement until Paystack/Flutterwave/Stripe Connect is live).`
        );
      }
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  const handleLogDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const amt = Number(demoAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    setDemoSubmitting(true);
    try {
      await onCreateDemoTransaction({
        kind: demoKind,
        currency,
        amount: amt,
        note:
          demoNote.trim() ||
          (demoKind === 'sandbox_deposit'
            ? `Demo sandbox deposit (${currency} non-cash)`
            : `Demo creator tip (${currency} non-cash)`),
      });
      setDemoNote('');
    } finally {
      setDemoSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const header = 'Reference,ID,Category,Currency,Amount,Provider,Destination,Status,FraudFlag,Note\n';
    const rows = filteredTransactions
      .map((tx) =>
        [
          tx.reference || tx.id,
          tx.id,
          tx.kind,
          tx.currency,
          tx.amount,
          tx.provider,
          `"${(tx.destinationLabel || '').replace(/"/g, '""')}"`,
          tx.status,
          tx.fraudFlag ? 'YES' : 'NO',
          `"${tx.note.replace(/"/g, '""')}"`,
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `koraa_wallet_ledger_${currency}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const providers: {
    id: PrivateUser['payoutProvider'];
    name: string;
    regions: string;
    note: string;
  }[] = [
    {
      id: 'paystack',
      name: 'Paystack',
      regions: 'Nigeria, Ghana, Kenya, South Africa',
      note: 'NGN bank transfers, USSD, and local creator payouts (merchant keys & webhooks required).',
    },
    {
      id: 'flutterwave',
      name: 'Flutterwave',
      regions: 'Pan-African & Global Cards',
      note: 'Multi-currency African mobile money & bank settlement (merchant KYC required).',
    },
    {
      id: 'stripe',
      name: 'Stripe Connect',
      regions: 'USA, UK, EU & 45+ Countries',
      note: 'Global USD/GBP/EUR creator payouts & billing (Connect onboarding & webhooks required).',
    },
    {
      id: 'wise',
      name: 'Wise Business API',
      regions: 'International Cross-Border',
      note: 'Multi-currency cross-border settlement for diaspora creators (API profile required).',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Global Wallet Header + Navigation */}
      <section className="koraa-surface rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Segregated Multi-Currency Accounts · {CURRENCIES[currency].rail}
            </div>
            <h1 className="font-display text-2xl md:text-[26px] font-bold text-zinc-950 dark:text-zinc-50">
              {t.walletTitle}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              {t.externalNotice} Currencies are strictly separated and never mixed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCreatorStudio}
              className="min-h-[42px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5"
            >
              <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Creator Studio</span>
            </button>

            <select
              id="wallet-currency"
              aria-label="Preferred Display Currency"
              value={currency}
              onChange={(e) => void onChangeCurrency(e.target.value as CurrencyCode)}
              className="min-h-[42px] rounded-xl koraa-inset px-3 text-xs font-semibold text-zinc-950 dark:text-zinc-100"
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCIES[code].symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Account Freeze Alert */}
        {walletAccount?.frozen && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex items-start gap-2.5 text-xs text-rose-900 dark:text-rose-200">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <div>
              <span className="font-bold">Wallet Account Frozen:</span>{' '}
              {walletAccount.freezeReason || 'Withdrawals are paused pending administrator security review.'}
            </div>
          </div>
        )}

        {/* Sub-navigation Tabs (Thumb-friendly for Android) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 border-t border-zinc-200/70 dark:border-white/[0.06]">
          {(
            [
              { id: 'overview', label: 'Overview & Balances', icon: Wallet },
              { id: 'opportunities', label: `Opportunities (${opportunities.length})`, icon: Briefcase },
              { id: 'withdraw', label: 'Withdraw & Payouts', icon: ArrowUpRight },
              { id: 'history', label: 'History & Live FX', icon: ArrowLeftRight },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`min-h-[42px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'koraa-inset text-zinc-700 dark:text-zinc-300 hover:border-emerald-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* SUB-TAB 1: OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {/* Active Currency 4-Card Summary */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl bg-gradient-to-br from-emerald-800 via-emerald-900 to-zinc-950 text-white p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-emerald-200">
                <span>Available ({currency})</span>
                <Wallet className="w-4 h-4" />
              </div>
              <div className="text-2xl font-bold font-mono-tabular">
                {formatMoney(activeAvailable, currency, language)}
              </div>
              <p className="text-[11px] text-emerald-100/80">
                Verified settled {currency} balance only (requires provider webhooks or verified admin credit).
              </p>
            </div>

            <div className="koraa-surface rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>Pending ({currency})</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50">
                {formatMoney(activePending, currency, language)}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Pending {currency} reviews &amp; payout requests awaiting settlement.
              </p>
            </div>

            <div className="koraa-surface rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>Verified Earnings ({currency})</span>
                <BadgeCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50">
                {formatMoney(activeVerifiedEarnings, currency, language)}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {followersCount} followers · {totalEngagement} engagements (no fake view payouts).
              </p>
            </div>

            <div className="koraa-surface rounded-2xl p-4 space-y-1.5 border border-amber-200/70 dark:border-amber-900/50">
              <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 font-medium">
                <span>Demo Sandbox ({currency})</span>
                <TrendingUp className="w-4 h-4" />
              </div>
              <div className="text-2xl font-bold font-mono-tabular text-amber-700 dark:text-amber-400">
                {formatMoney(activeDemoBalance, currency, language)}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Non-cash demo test balance strictly in {currency} ({totals.demoCountByCurrency[currency]} entries).
              </p>
            </div>
          </section>

          {/* Segregated Multi-Currency Accounts Breakdown */}
          <section className="koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                  All Currency Ledgers (Strictly Separated)
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Each currency maintains its own isolated balance and demo sandbox ledger. No blended fake totals.
                </p>
              </div>
              {totals.flaggedCount > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
                  <ShieldAlert className="w-4 h-4" />
                  <span>{totals.flaggedCount} flagged item(s) under review</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {CURRENCY_CODES.map((code) => {
                const isSelected = code === currency;
                const avail = availableByCurrency[code] || 0;
                const pend =
                  (pendingByCurrency[code] || 0) + (totals.pendingWithdrawalsByCurrency[code] || 0);
                const earn = earningsByCurrency[code] || 0;
                const demo = totals.demoNetByCurrency[code] || 0;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => void onChangeCurrency(code)}
                    className={`text-start rounded-xl p-3.5 border transition-colors space-y-2 ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/25'
                        : 'border-zinc-200 dark:border-white/[0.08] koraa-inset hover:border-emerald-500/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-950 dark:text-zinc-100">
                        {code} · {CURRENCIES[code].name}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="space-y-1 text-[11px] font-mono-tabular">
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Available</span>
                        <span className="font-bold text-zinc-950 dark:text-zinc-100">
                          {formatMoney(avail, code, language)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Pending</span>
                        <span className="text-zinc-700 dark:text-zinc-300">
                          {formatMoney(pend, code, language)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Earnings</span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {formatMoney(earn, code, language)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-zinc-200/60 dark:border-white/[0.06]">
                        <span className="text-amber-700 dark:text-amber-400">Demo Only</span>
                        <span className="text-amber-700 dark:text-amber-400 font-semibold">
                          {formatMoney(demo, code, language)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Security & Honest Integration Summary */}
          {integrationNotice && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{integrationNotice}</span>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: EARNING OPPORTUNITIES */}
      {subTab === 'opportunities' && (
        <section className="koraa-surface rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <span>Verified Earning Opportunities</span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Only genuine administrator-published campaigns, sponsored challenges, business promotions, freelance gigs, funded competitions, and referral programmes appear here.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setOppCategory('all')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
                oppCategory === 'all'
                  ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                  : 'koraa-inset text-zinc-700 dark:text-zinc-300'
              }`}
            >
              All Categories
            </button>
            {(Object.keys(OPPORTUNITY_CATEGORY_META) as OpportunityCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setOppCategory(cat)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  oppCategory === cat
                    ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                    : 'koraa-inset text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {OPPORTUNITY_CATEGORY_META[cat].label}
              </button>
            ))}
          </div>

          {filteredOpportunities.length === 0 ? (
            <div className="koraa-inset rounded-2xl p-6 text-center space-y-2">
              <Briefcase className="w-8 h-8 mx-auto text-zinc-400" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                No Active Funded Opportunities Listed
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                Koraa never fabricates fake sponsors, fake freelance listings, or unbacked cash prizes. When platform administrators or verified sponsors fund a programme in Firestore, it appears here with clear escrow and payment terms.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredOpportunities.map((opp) => {
                const existingApp = appByOppId[opp.id];
                const isApplying = applyingOppId === opp.id;
                return (
                  <div
                    key={opp.id}
                    className="koraa-inset rounded-2xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {OPPORTUNITY_CATEGORY_META[opp.category].label}
                          </span>
                          <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
                            {opp.title}
                          </h3>
                          <p className="text-xs text-zinc-500">Sponsor: {opp.sponsorName}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                            {opp.rewardAmount > 0
                              ? formatMoney(opp.rewardAmount, opp.currency)
                              : 'Milestone / TBD'}
                          </div>
                          <div className="text-[10px] font-medium text-amber-700 dark:text-amber-400">
                            {opp.fundingStatus.replace(/_/g, ' ')}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                        {opp.description}
                      </p>

                      <div className="text-[11px] space-y-1 text-zinc-600 dark:text-zinc-400 pt-1 border-t border-zinc-200/70 dark:border-white/[0.06]">
                        <div>
                          <span className="font-semibold">Requirements:</span> {opp.requirements}
                        </div>
                        <div>
                          <span className="font-semibold">Eligibility:</span> {opp.eligibility}
                        </div>
                        <div>
                          <span className="font-semibold">Payment Status:</span>{' '}
                          {opp.paymentStatus.replace(/_/g, ' ')}
                        </div>
                      </div>
                    </div>

                    {existingApp ? (
                      <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        Application Status: {existingApp.status.replace(/_/g, ' ')}
                      </div>
                    ) : isApplying ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!oppPitch.trim()) return;
                          setOppSubmitting(true);
                          try {
                            await onApplyOpportunity({
                              opportunity: opp,
                              pitch: oppPitch.trim(),
                            });
                            setOppPitch('');
                            setApplyingOppId(null);
                          } finally {
                            setOppSubmitting(false);
                          }
                        }}
                        className="space-y-2 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06]"
                      >
                        <textarea
                          rows={2}
                          required
                          maxLength={300}
                          value={oppPitch}
                          onChange={(e) => setOppPitch(e.target.value)}
                          placeholder="Share your relevant portfolio link or campaign pitch..."
                          className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 py-2 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={oppSubmitting}
                            className="flex-1 min-h-[38px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                          >
                            {oppSubmitting ? 'Submitting...' : 'Submit Application'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setApplyingOppId(null);
                              setOppPitch('');
                            }}
                            className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        disabled={opp.fundingStatus === 'closed'}
                        onClick={() => {
                          if (!currentUserId) {
                            onRequireSignIn();
                            return;
                          }
                          setApplyingOppId(opp.id);
                        }}
                        className="min-h-[42px] w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold"
                      >
                        {opp.fundingStatus === 'closed'
                          ? 'Closed'
                          : 'Apply for Opportunity'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 3: WITHDRAW & PAYOUT METHODS */}
      {subTab === 'withdraw' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Submit Withdrawal Request */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                  <ArrowUpRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Request Withdrawal</span>
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Every withdrawal gets a unique <code className="font-mono">KORA-WD-...</code> reference and runs automated fraud checks before admin/gateway processing.
                </p>
              </div>

              <form onSubmit={handleRequestWithdrawal} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">Currency</span>
                    <select
                      aria-label="Withdrawal Currency"
                      value={withdrawCurrency}
                      onChange={(e) => setWithdrawCurrency(e.target.value as CurrencyCode)}
                      className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-semibold"
                    >
                      {CURRENCY_CODES.map((c) => (
                        <option key={c} value={c}>
                          {c} (Avail: {formatMoney(availableByCurrency[c] || 0, c)})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Amount ({withdrawCurrency})
                    </span>
                    <input
                      type="number"
                      min={1}
                      step="any"
                      required
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-mono-tabular"
                    />
                  </label>
                </div>

                {payoutMethods.length > 0 ? (
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Saved Payout Method
                    </span>
                    <select
                      aria-label="Saved Payout Method"
                      value={selectedMethodId}
                      onChange={(e) => setSelectedMethodId(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-medium"
                    >
                      {payoutMethods.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label} ({m.currency} · {m.bankOrNetwork} · {m.maskedDestination})
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Masked Destination Reference (e.g. GTBank · ****4821 or @wise-tag)
                    </span>
                    <input
                      type="text"
                      maxLength={120}
                      value={withdrawManualDest}
                      onChange={(e) => setWithdrawManualDest(e.target.value)}
                      placeholder="Bank / Mobile Money / Wise tag (no PINs or passwords)"
                      className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs"
                    />
                  </label>
                )}

                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Optional Note
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={withdrawNote}
                    onChange={(e) => setWithdrawNote(e.target.value)}
                    placeholder="Creator payout note or invoice tag"
                    className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs"
                  />
                </label>

                {/* Live Fraud Risk Preview */}
                {withdrawRiskPreview.flagged && (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <div className="space-y-0.5">
                      <div className="font-bold">Automated Fraud Check Notice:</div>
                      <div>{withdrawRiskPreview.reasons.join(' ')}</div>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Auto-flag review threshold for {withdrawCurrency}:{' '}
                  <strong className="font-mono-tabular">
                    {formatMoney(HIGH_RISK_THRESHOLD_BY_CURRENCY[withdrawCurrency], withdrawCurrency)}
                  </strong>
                  . Requests above this amount or 3+ rapid requests in 10 minutes route directly to admin review.
                </p>

                {withdrawError && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
                    {withdrawError}
                  </div>
                )}

                {withdrawFeedback && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                    {withdrawFeedback}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={withdrawSubmitting || Boolean(walletAccount?.frozen)}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                >
                  {walletAccount?.frozen
                    ? 'Account Frozen'
                    : withdrawSubmitting
                    ? 'Submitting Withdrawal...'
                    : `Submit Withdrawal Request (${withdrawCurrency})`}
                </button>
              </form>
            </section>

            {/* Manage Saved Payout Methods */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Saved Payout Methods ({payoutMethods.length})</span>
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Add Nigerian (Paystack, Flutterwave, NIP Bank) or International (Stripe Connect, Wise, SEPA, Mobile Money) masked references. Never enter PINs, CVVs, full card numbers, or passwords.
                </p>
              </div>

              {payoutMethods.length > 0 && (
                <div className="space-y-2">
                  {payoutMethods.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                        m.isDefault
                          ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/25'
                          : 'border-zinc-200 dark:border-white/[0.08] koraa-inset'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-zinc-950 dark:text-zinc-100 truncate">
                          {m.label} · {m.currency}
                        </div>
                        <div className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                          {m.bankOrNetwork} · {m.maskedDestination} · {m.accountHolderName}
                        </div>
                        <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 uppercase mt-0.5">
                          {m.provider} · {m.verificationStatus.replace(/_/g, ' ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!m.isDefault && (
                          <button
                            type="button"
                            onClick={() => void onSetDefaultPayoutMethod(m.id)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/10 text-[11px] font-semibold"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeletePayoutMethod(m.id)}
                          aria-label={`Remove ${m.label}`}
                          className="min-h-[34px] w-9 rounded-lg border border-zinc-200 dark:border-white/10 inline-flex items-center justify-center text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSavePayoutMethod} className="space-y-2.5 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06]">
                <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  Add New Payout Destination
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <select
                    aria-label="Payout Provider"
                    value={methodProvider}
                    onChange={(e) => setMethodProvider(e.target.value as PayoutProviderKind)}
                    className="min-h-[42px] rounded-xl koraa-inset px-2.5 text-xs font-medium"
                  >
                    <option value="paystack">Paystack (NG/Africa)</option>
                    <option value="flutterwave">Flutterwave (Africa)</option>
                    <option value="stripe">Stripe Connect</option>
                    <option value="wise">Wise Cross-Border</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="mobile_money">Mobile Money</option>
                  </select>

                  <select
                    aria-label="Payout Currency"
                    value={methodCurrency}
                    onChange={(e) => setMethodCurrency(e.target.value as CurrencyCode)}
                    className="min-h-[42px] rounded-xl koraa-inset px-2.5 text-xs font-semibold"
                  >
                    {CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    maxLength={64}
                    required
                    value={methodCountry}
                    onChange={(e) => setMethodCountry(e.target.value)}
                    placeholder="Country"
                    className="col-span-2 sm:col-span-1 min-h-[42px] rounded-xl koraa-inset px-3 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    required
                    value={methodLabel}
                    onChange={(e) => setMethodLabel(e.target.value)}
                    placeholder="Nickname (e.g. Primary NGN Bank)"
                    className="min-h-[42px] rounded-xl koraa-inset px-3 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    required
                    value={methodHolder}
                    onChange={(e) => setMethodHolder(e.target.value)}
                    placeholder="Account Holder Full Name"
                    className="min-h-[42px] rounded-xl koraa-inset px-3 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    required
                    value={methodBank}
                    onChange={(e) => setMethodBank(e.target.value)}
                    placeholder="Bank or Network (e.g. GTBank / Monzo / Wise)"
                    className="min-h-[42px] rounded-xl koraa-inset px-3 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={40}
                    required
                    value={methodMasked}
                    onChange={(e) => setMethodMasked(e.target.value)}
                    placeholder="Masked ID only (e.g. ****4821)"
                    className="min-h-[42px] rounded-xl koraa-inset px-3 text-xs"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <input
                    type="checkbox"
                    checked={methodDefault}
                    onChange={(e) => setMethodDefault(e.target.checked)}
                    className="rounded"
                  />
                  <span>Set as default payout destination</span>
                </label>

                {methodError && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-800 dark:text-rose-200">
                    {methodError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={methodSubmitting}
                  className="w-full min-h-[44px] rounded-xl border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs font-semibold"
                >
                  {methodSubmitting ? 'Saving Method...' : 'Save Masked Payout Method'}
                </button>
              </form>
            </section>
          </div>

          {/* Payout Rail Preferences */}
          <section className="koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Payment Gateway &amp; Rail Readiness</span>
              </h2>
              <button
                type="button"
                onClick={() =>
                  setIntegrationNotice(
                    'Live transfers require Paystack, Flutterwave, Stripe Connect, or Wise Business backend API keys and signed webhooks.'
                  )
                }
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline text-left"
              >
                Gateway Webhook Requirements
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {providers.map((p) => {
                const isSelected = selectedProvider === p.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/25'
                        : 'border-zinc-200 dark:border-white/[0.08] koraa-inset'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
                        {p.name}
                      </div>
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {p.regions}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">{p.note}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!currentUserId) {
                          onRequireSignIn();
                          return;
                        }
                        void onSelectProvider(p.id);
                      }}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                        isSelected
                          ? 'bg-emerald-700 text-white'
                          : 'border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] text-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Saved Preference</span>
                        </>
                      ) : (
                        <>
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Select Preference</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 4: HISTORY & LIVE FX */}
      {subTab === 'history' && (
        <div className="space-y-5">
          {/* Live Exchange-Rate Converter (Only when live-connected) */}
          <section className="koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Live Exchange-Rate Reference</span>
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Displayed strictly when connected to a verified live exchange-rate feed—never static hardcoded guesses.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadLiveFx()}
                disabled={fxLoading}
                className="min-h-[38px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 self-start hover:bg-zinc-100 dark:hover:bg-white/[0.05]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${fxLoading ? 'animate-spin' : ''}`} />
                <span>{fxLoading ? 'Refreshing...' : 'Refresh Live Rates'}</span>
              </button>
            </div>

            {liveFx ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      value={convertAmount}
                      onChange={(e) => setConvertAmount(e.target.value)}
                      aria-label="Amount to convert"
                      className="flex-1 min-h-[44px] rounded-xl koraa-inset px-3 text-sm font-mono-tabular"
                    />
                    <select
                      aria-label="From currency"
                      value={fromCurrency}
                      onChange={(e) => setFromCurrency(e.target.value as CurrencyCode)}
                      className="min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-semibold"
                    >
                      {CURRENCY_CODES.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2 items-center">
                    <div className="flex-1 min-h-[44px] rounded-xl koraa-inset px-3 flex items-center text-base font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
                      {convertedFxValue !== null
                        ? formatMoney(convertedFxValue, toCurrency)
                        : 'Pair unavailable'}
                    </div>
                    <select
                      aria-label="To currency"
                      value={toCurrency}
                      onChange={(e) => setToCurrency(e.target.value as CurrencyCode)}
                      className="min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-semibold"
                    >
                      {CURRENCY_CODES.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Source: {liveFx.source} · Updated: {liveFx.updatedUtc}
                </p>
              </div>
            ) : (
              <div className="koraa-inset rounded-xl p-4 text-xs text-zinc-600 dark:text-zinc-400">
                {fxLoading
                  ? 'Connecting to live exchange-rate feed...'
                  : fxError || 'Click "Refresh Live Rates" to fetch live currency conversion quotes.'}
              </div>
            )}
          </section>

          {/* Transaction History & Demo Sandbox Logger */}
          <section className="koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                  Transaction History &amp; Audit References
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Permanent audit trail distinguishing <span className="font-semibold">Demo Sandbox (Non-Cash)</span> entries from traceable withdrawal requests and verified earnings.
                </p>
              </div>
              {filteredTransactions.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[40px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5 self-start hover:bg-zinc-100 dark:hover:bg-white/[0.05]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>

            {/* Demo Sandbox Entry Form */}
            <form
              onSubmit={handleLogDemo}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3.5 rounded-xl koraa-inset"
            >
              <select
                aria-label="Demo Entry Type"
                value={demoKind}
                onChange={(e) =>
                  setDemoKind(e.target.value as 'sandbox_deposit' | 'sandbox_tip_sent')
                }
                className="sm:col-span-3 min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-2.5 text-xs font-medium"
              >
                <option value="sandbox_deposit">Demo Sandbox Deposit (Non-Cash)</option>
                <option value="sandbox_tip_sent">Demo Creator Tip (Non-Cash)</option>
              </select>
              <input
                type="number"
                min={1}
                step="any"
                required
                value={demoAmount}
                onChange={(e) => setDemoAmount(e.target.value)}
                placeholder={`Amount (${currency})`}
                className="sm:col-span-2 min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 text-xs font-mono-tabular"
              />
              <input
                type="text"
                maxLength={180}
                value={demoNote}
                onChange={(e) => setDemoNote(e.target.value)}
                placeholder="Demo reference note (optional)"
                className="sm:col-span-4 min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 text-xs"
              />
              <button
                type="submit"
                disabled={demoSubmitting}
                className="sm:col-span-3 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{demoSubmitting ? 'Saving...' : 'Log Demo Entry'}</span>
              </button>
            </form>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'withdrawals', label: 'Withdrawals' },
                    { id: 'flagged', label: `Flagged (${totals.flaggedCount})` },
                    { id: 'earnings', label: 'Earnings' },
                    { id: 'demo', label: 'Demo Sandbox' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTxFilter(f.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                      txFilter === f.id
                        ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                        : 'border border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative sm:w-64">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder="Search reference or note..."
                  className="w-full min-h-[38px] rounded-xl koraa-inset pl-8 pr-3 text-xs"
                />
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-4">
                {currentUserId
                  ? 'No matching wallet records found.'
                  : 'Sign in with Google or Email to record and view persistent wallet ledger entries.'}
              </p>
            ) : (
              <>
                {/* Mobile Card List (Android friendly) */}
                <div className="space-y-2.5 md:hidden">
                  {filteredTransactions.map((tx) => (
                    <div key={tx.id} className="koraa-inset rounded-xl p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                          {tx.reference || tx.id}
                        </span>
                        <span className="font-mono-tabular font-bold text-zinc-950 dark:text-zinc-50">
                          {formatMoney(tx.amount, tx.currency)}
                        </span>
                      </div>
                      <div className="text-zinc-700 dark:text-zinc-300">{tx.note}</div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                        <span
                          className={`font-semibold ${
                            tx.status === 'flagged_suspicious' || tx.status === 'rejected'
                              ? 'text-rose-700 dark:text-rose-400'
                              : tx.status === 'settled_via_provider'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {TX_STATUS_LABELS[tx.status]}
                        </span>
                        <span className="uppercase text-zinc-500">{tx.provider}</span>
                      </div>
                      {tx.fraudReason && (
                        <div className="text-[11px] text-rose-700 dark:text-rose-400">
                          Risk Note: {tx.fraudReason}
                        </div>
                      )}
                      {tx.reviewNote && (
                        <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                          Admin Note: {tx.reviewNote}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-start border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-white/10 text-zinc-500">
                        <th className="py-2.5 pe-3 font-semibold">Reference</th>
                        <th className="py-2.5 pe-3 font-semibold">Category &amp; Details</th>
                        <th className="py-2.5 pe-3 font-semibold">Destination / Rail</th>
                        <th className="py-2.5 pe-3 font-semibold">Status &amp; Risk</th>
                        <th className="py-2.5 text-end font-semibold">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
                      {filteredTransactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-3 pe-3 font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                            {tx.reference || tx.id}
                          </td>
                          <td className="py-3 pe-3">
                            <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                              {tx.kind.replace(/_/g, ' ')}
                            </div>
                            <div className="text-zinc-600 dark:text-zinc-400 max-w-[260px] truncate">
                              {tx.note}
                            </div>
                            {tx.reviewNote && (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                Review: {tx.reviewNote}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pe-3 text-zinc-600 dark:text-zinc-400">
                            <div className="uppercase font-semibold text-[11px]">{tx.provider}</div>
                            {tx.destinationLabel && (
                              <div className="text-[11px] truncate max-w-[160px]">
                                {tx.destinationLabel}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pe-3">
                            <div
                              className={`font-semibold whitespace-nowrap ${
                                tx.status === 'flagged_suspicious' || tx.status === 'rejected'
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : tx.status === 'settled_via_provider'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {TX_STATUS_LABELS[tx.status]}
                            </div>
                            {tx.fraudReason && (
                              <div className="text-[11px] text-rose-700 dark:text-rose-400 max-w-[200px]">
                                {tx.fraudReason}
                              </div>
                            )}
                          </td>
                          <td className="py-3 text-end font-mono-tabular font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                            {formatMoney(tx.amount, tx.currency, language)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
