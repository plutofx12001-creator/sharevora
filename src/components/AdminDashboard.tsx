import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  CreditCard,
  Handshake,
  Lock,
  Megaphone,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import { CURRENCY_CODES, formatMoney } from '../data/i18n';
import { OPPORTUNITY_CATEGORY_META } from '../lib/wallet';
import {
  AdCampaignItem,
  BrandPartnershipItem,
  BusinessAccountItem,
  BusinessVerificationStatus,
  CommunityItem,
  CurrencyCode,
  EarningOpportunityItem,
  MarketplaceOrderItem,
  MonetizationApplicationItem,
  OpportunityApplicationItem,
  OpportunityCategory,
  PartnershipApplicationItem,
  PostItem,
  PublicProfile,
  ReportItem,
  WalletAccountItem,
  WalletTransactionItem,
} from '../types';

interface AdminDashboardProps {
  isOwnerAdmin: boolean;
  profiles: PublicProfile[];
  posts: PostItem[];
  communities: CommunityItem[];
  reports: ReportItem[];
  adCampaigns: AdCampaignItem[];
  adminTransactions: WalletTransactionItem[];
  adminWalletAccounts: WalletAccountItem[];
  adminMonetizationApps: MonetizationApplicationItem[];
  opportunities: EarningOpportunityItem[];
  adminOpportunityApps: OpportunityApplicationItem[];
  onUpdateReportStatus: (reportId: string, status: 'reviewed' | 'resolved') => Promise<void>;
  onAdminReviewTransaction: (input: {
    txId: string;
    status: WalletTransactionItem['status'];
    fraudFlag: boolean;
    fraudReason?: string;
    reviewNote: string;
  }) => Promise<void>;
  onAdminToggleWalletFreeze: (input: {
    userId: string;
    frozen: boolean;
    freezeReason: string;
  }) => Promise<void>;
  onAdminCreditWallet: (input: {
    userId: string;
    currency: CurrencyCode;
    amount: number;
    bucket: 'available' | 'creator_earning';
    note: string;
  }) => Promise<void>;
  onAdminReviewMonetization: (input: {
    userId: string;
    status: MonetizationApplicationItem['status'];
    reviewNote: string;
  }) => Promise<void>;
  onAdminCreateOpportunity: (input: {
    title: string;
    category: OpportunityCategory;
    sponsorName: string;
    description: string;
    requirements: string;
    eligibility: string;
    currency: CurrencyCode;
    rewardAmount: number;
    fundingStatus: EarningOpportunityItem['fundingStatus'];
    paymentStatus: EarningOpportunityItem['paymentStatus'];
  }) => Promise<void>;
  onAdminArchiveOpportunity: (oppId: string, visibility: 'public' | 'archived') => Promise<void>;
  onAdminUpdateOpportunityApp: (
    appId: string,
    status: OpportunityApplicationItem['status']
  ) => Promise<void>;
  onOpenPlatformHub?: () => void;
  businessAccounts?: BusinessAccountItem[];
  marketplaceOrders?: MarketplaceOrderItem[];
  brandPartnerships?: BrandPartnershipItem[];
  partnershipApplications?: PartnershipApplicationItem[];
  onAdminVerifyBusiness?: (input: {
    businessId: string;
    verificationStatus: BusinessVerificationStatus;
    verificationNote: string;
  }) => Promise<void>;
  onAdminReviewAdCampaign?: (input: {
    campaignId: string;
    approvalStatus: 'approved' | 'rejected';
    status: AdCampaignItem['status'];
    approvalNote: string;
  }) => Promise<void>;
  onAdminUpdateBrandPartnership?: (input: {
    campaignId: string;
    fundingStatus: BrandPartnershipItem['fundingStatus'];
  }) => Promise<void>;
  onAdminSettlePartnershipApp?: (input: {
    appId: string;
    paymentStatus: PartnershipApplicationItem['paymentStatus'];
  }) => Promise<void>;
}

type AdminSection = 'overview' | 'payments' | 'monetization' | 'business';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isOwnerAdmin,
  profiles,
  posts,
  communities,
  reports,
  adCampaigns,
  adminTransactions,
  adminWalletAccounts,
  adminMonetizationApps,
  opportunities,
  adminOpportunityApps,
  onUpdateReportStatus,
  onAdminReviewTransaction,
  onAdminToggleWalletFreeze,
  onAdminCreditWallet,
  onAdminReviewMonetization,
  onAdminCreateOpportunity,
  onAdminArchiveOpportunity,
  onAdminUpdateOpportunityApp,
  onOpenPlatformHub,
  businessAccounts = [],
  marketplaceOrders = [],
  brandPartnerships = [],
  partnershipApplications = [],
  onAdminVerifyBusiness,
  onAdminReviewAdCampaign,
  onAdminUpdateBrandPartnership,
  onAdminSettlePartnershipApp,
}) => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [bizNotes, setBizNotes] = useState<Record<string, string>>({});
  const [adNotes, setAdNotes] = useState<Record<string, string>>({});
  const [txFilter, setTxFilter] = useState<'all' | 'withdrawals' | 'flagged'>('all');
  const [txNotes, setTxNotes] = useState<Record<string, string>>({});

  // Wallet Account Adjustment Form
  const [creditUserId, setCreditUserId] = useState<string>('');
  const [creditCurrency, setCreditCurrency] = useState<CurrencyCode>('NGN');
  const [creditAmount, setCreditAmount] = useState<string>('5000');
  const [creditBucket, setCreditBucket] = useState<'available' | 'creator_earning'>('creator_earning');
  const [creditNote, setCreditNote] = useState<string>('');
  const [creditSaving, setCreditSaving] = useState(false);

  // Monetization Review Note
  const [monNotes, setMonNotes] = useState<Record<string, string>>({});

  // Opportunity Publisher State
  const [oppTitle, setOppTitle] = useState('');
  const [oppCat, setOppCat] = useState<OpportunityCategory>('creator_campaign');
  const [oppSponsor, setOppSponsor] = useState('');
  const [oppDesc, setOppDesc] = useState('');
  const [oppReqs, setOppReqs] = useState('');
  const [oppElig, setOppElig] = useState('');
  const [oppCurr, setOppCurr] = useState<CurrencyCode>('NGN');
  const [oppAmount, setOppAmount] = useState('50000');
  const [oppFunding, setOppFunding] =
    useState<EarningOpportunityItem['fundingStatus']>('funded_active');
  const [oppPayStatus, setOppPayStatus] =
    useState<EarningOpportunityItem['paymentStatus']>('open_for_applications');
  const [oppSaving, setOppSaving] = useState(false);

  const profileMap = useMemo(() => {
    const map: Record<string, PublicProfile> = {};
    profiles.forEach((p) => {
      map[p.uid] = p;
    });
    return map;
  }, [profiles]);

  const flaggedTxCount = useMemo(
    () => adminTransactions.filter((tx) => tx.fraudFlag || tx.status === 'flagged_suspicious').length,
    [adminTransactions]
  );

  const pendingWithdrawalsCount = useMemo(
    () =>
      adminTransactions.filter(
        (tx) =>
          (tx.kind === 'withdrawal_request' || tx.kind === 'payout_request_draft') &&
          (tx.status === 'pending_review' ||
            tx.status === 'awaiting_gateway_integration' ||
            tx.status === 'flagged_suspicious')
      ).length,
    [adminTransactions]
  );

  const filteredAdminTx = useMemo(() => {
    return adminTransactions.filter((tx) => {
      if (txFilter === 'flagged') {
        return Boolean(tx.fraudFlag || tx.status === 'flagged_suspicious');
      }
      if (txFilter === 'withdrawals') {
        return tx.kind === 'withdrawal_request' || tx.kind === 'payout_request_draft';
      }
      return true;
    });
  }, [adminTransactions, txFilter]);

  if (!isOwnerAdmin) {
    return (
      <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-[#171A21] p-8 text-center space-y-3">
        <Lock className="w-8 h-8 mx-auto text-stone-400" />
        <h1 className="font-display text-xl font-bold text-stone-900 dark:text-slate-100">
          Owner-Only Administration
        </h1>
        <p className="text-sm text-stone-600 dark:text-slate-400 max-w-md mx-auto">
          This private console is restricted strictly to the verified platform owner account.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="koraa-surface rounded-2xl p-5 md:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <div>
            <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
              Owner Administration Console
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Private platform governance, payment &amp; fraud controls, creator monetization review, and safety moderation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
          <div className="p-4 rounded-xl koraa-inset">
            <div className="text-xs text-zinc-500">Registered Profiles</div>
            <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 mt-1">
              {profiles.length}
            </div>
          </div>
          <div className="p-4 rounded-xl koraa-inset">
            <div className="text-xs text-zinc-500">Pending Withdrawals</div>
            <div className="text-2xl font-bold font-mono-tabular text-amber-700 dark:text-amber-400 mt-1">
              {pendingWithdrawalsCount}
            </div>
          </div>
          <div className="p-4 rounded-xl koraa-inset">
            <div className="text-xs text-zinc-500">Flagged Transactions</div>
            <div className="text-2xl font-bold font-mono-tabular text-rose-700 dark:text-rose-400 mt-1">
              {flaggedTxCount}
            </div>
          </div>
          <div className="p-4 rounded-xl koraa-inset">
            <div className="text-xs text-zinc-500">Open Safety Reports</div>
            <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 mt-1">
              {reports.filter((r) => r.status === 'open').length}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 border-t border-zinc-200/70 dark:border-white/[0.06]">
          {(
            [
              { id: 'overview', label: 'Safety & Readiness', icon: ShieldCheck },
              { id: 'payments', label: `Payments & Fraud (${adminTransactions.length})`, icon: CreditCard },
              { id: 'monetization', label: `Monetization & Opps (${adminMonetizationApps.length})`, icon: Award },
              { id: 'business', label: `Business, Ads & Orders (${businessAccounts.length})`, icon: Building2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'koraa-inset text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 1: OVERVIEW & SAFETY */}
      {section === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Moderation Queue */}
          <section className="lg:col-span-7 koraa-surface rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Safety Moderation Queue ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No safety reports submitted yet.
              </p>
            ) : (
              <div className="space-y-3">
                {reports.map((report) => (
                  <div key={report.id} className="rounded-xl koraa-inset p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-stone-900 dark:text-slate-100">
                        {report.targetType.toUpperCase()} · {report.targetId}
                      </span>
                      <span className="font-mono-tabular text-stone-500">{report.status}</span>
                    </div>
                    <p className="text-xs text-stone-700 dark:text-slate-300">{report.reason}</p>
                    {report.status !== 'resolved' && (
                      <div className="flex items-center gap-2 pt-1">
                        {report.status === 'open' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateReportStatus(report.id, 'reviewed')}
                            className="min-h-[36px] px-3 rounded-lg border border-stone-200 dark:border-slate-700 text-xs font-semibold text-stone-800 dark:text-slate-200"
                          >
                            Mark Reviewed
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onUpdateReportStatus(report.id, 'resolved')}
                          className="min-h-[36px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Resolve</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* External Integrations & Ad Drafts */}
          <section className="lg:col-span-5 koraa-surface rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Integration Checklist &amp; Campaigns</span>
            </h2>
            <div className="divide-y divide-zinc-100 dark:divide-white/[0.06] text-xs">
              <div className="py-2.5 flex justify-between gap-2">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  Firebase Auth &amp; Firestore
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  Connected
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  Paystack / Flutterwave (NGN)
                </span>
                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                  Server Keys &amp; Webhooks Needed
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  Stripe Connect &amp; Wise (Global)
                </span>
                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                  API Keys &amp; KYC Needed
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  LiveKit / Agora (Live &amp; Calls)
                </span>
                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                  SFU / Signaling Needed
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  Live Posts &amp; Communities
                </span>
                <span className="font-mono-tabular font-semibold">
                  {posts.length} posts · {communities.length} hubs
                </span>
              </div>
            </div>

            {onOpenPlatformHub && (
              <button
                type="button"
                onClick={onOpenPlatformHub}
                className="w-full min-h-[40px] px-3.5 rounded-xl koraa-inset text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-emerald-600 transition-colors"
              >
                Open Full Platform &amp; Roadmap View
              </button>
            )}

            <div className="pt-2 border-t border-zinc-100 dark:border-white/[0.06] space-y-2">
              <h3 className="text-xs font-semibold text-zinc-500">
                Business Ad Campaigns ({adCampaigns.length})
              </h3>
              {adCampaigns.slice(0, 6).map((ad) => (
                <div key={ad.id} className="text-xs text-zinc-700 dark:text-zinc-300">
                  <span className="font-semibold">{ad.businessName}</span> · {ad.targetRegion} ·{' '}
                  {ad.budgetCurrency} {ad.dailyBudget} ({ad.status.replace(/_/g, ' ')})
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 2: PAYMENTS & FRAUD */}
      {section === 'payments' && (
        <div className="space-y-5">
          {/* Wallet Account Freeze & Verified Admin Adjustment */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                <span>Wallet Account Security Controls ({adminWalletAccounts.length})</span>
              </h2>
              {adminWalletAccounts.length === 0 ? (
                <p className="text-xs text-zinc-500">No wallet accounts initialized yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {adminWalletAccounts.map((acc) => {
                    const prof = profileMap[acc.userId];
                    return (
                      <div key={acc.userId} className="koraa-inset rounded-xl p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-zinc-950 dark:text-zinc-100">
                              {prof?.displayName || acc.userId}
                            </div>
                            <div className="text-[11px] text-zinc-500 font-mono">
                              @{prof?.handle || acc.userId.slice(0, 10)} · Risk Score: {acc.fraudRiskScore}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void onAdminToggleWalletFreeze({
                                userId: acc.userId,
                                frozen: !acc.frozen,
                                freezeReason: acc.frozen
                                  ? ''
                                  : 'Frozen by administrator pending compliance review.',
                              })
                            }
                            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                              acc.frozen
                                ? 'bg-emerald-700 text-white'
                                : 'bg-rose-600 hover:bg-rose-700 text-white'
                            }`}
                          >
                            {acc.frozen ? (
                              <>
                                <Unlock className="w-3.5 h-3.5" />
                                <span>Unfreeze</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>Freeze Wallet</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2 text-[11px] font-mono-tabular text-zinc-600 dark:text-zinc-400">
                          <span>NGN Avail: {formatMoney(acc.availableByCurrency.NGN || 0, 'NGN')}</span>
                          <span>USD Avail: {formatMoney(acc.availableByCurrency.USD || 0, 'USD')}</span>
                          <span>GBP Avail: {formatMoney(acc.availableByCurrency.GBP || 0, 'GBP')}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Admin Verified Balance Credit / Grant
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Users cannot edit their own wallet balances. Only the platform owner can record verified admin grants or campaign settlements (always writes an immutable audit ledger record).
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const targetUid = creditUserId || adminWalletAccounts[0]?.userId;
                  const amt = Number(creditAmount);
                  if (!targetUid || !Number.isFinite(amt) || amt <= 0) return;
                  setCreditSaving(true);
                  try {
                    await onAdminCreditWallet({
                      userId: targetUid,
                      currency: creditCurrency,
                      amount: amt,
                      bucket: creditBucket,
                      note:
                        creditNote.trim() ||
                        `Verified admin ${creditBucket.replace('_', ' ')} credit`,
                    });
                    setCreditNote('');
                  } finally {
                    setCreditSaving(false);
                  }
                }}
                className="space-y-3"
              >
                <select
                  aria-label="Target Wallet User"
                  value={creditUserId || adminWalletAccounts[0]?.userId || ''}
                  onChange={(e) => setCreditUserId(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl koraa-inset px-3 text-xs font-medium"
                >
                  {adminWalletAccounts.map((acc) => (
                    <option key={acc.userId} value={acc.userId}>
                      {profileMap[acc.userId]?.displayName || acc.userId} (
                      {acc.userId.slice(0, 8)})
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    aria-label="Credit Currency"
                    value={creditCurrency}
                    onChange={(e) => setCreditCurrency(e.target.value as CurrencyCode)}
                    className="min-h-[42px] rounded-xl koraa-inset px-2.5 text-xs font-semibold"
                  >
                    {CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    required
                    value={creditAmount}
                    onChange={(e) => setCreditAmount(e.target.value)}
                    className="min-h-[42px] rounded-xl koraa-inset px-3 text-xs font-mono-tabular"
                  />
                  <select
                    aria-label="Credit Bucket"
                    value={creditBucket}
                    onChange={(e) =>
                      setCreditBucket(e.target.value as 'available' | 'creator_earning')
                    }
                    className="min-h-[42px] rounded-xl koraa-inset px-2.5 text-xs font-medium"
                  >
                    <option value="creator_earning">Creator Earning</option>
                    <option value="available">Available Balance</option>
                  </select>
                </div>

                <input
                  type="text"
                  maxLength={180}
                  value={creditNote}
                  onChange={(e) => setCreditNote(e.target.value)}
                  placeholder="Audit note (e.g. Sponsored challenge #12 payout)"
                  className="w-full min-h-[42px] rounded-xl koraa-inset px-3 text-xs"
                />

                <button
                  type="submit"
                  disabled={creditSaving || adminWalletAccounts.length === 0}
                  className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {creditSaving ? 'Recording...' : 'Credit Verified Balance & Log Audit Entry'}
                </button>
              </form>
            </section>
          </div>

          {/* Transaction & Fraud Review Queue */}
          <section className="koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Global Transaction &amp; Fraud Review Queue
              </h2>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'withdrawals', label: 'Withdrawals' },
                    { id: 'flagged', label: `Flagged (${flaggedTxCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTxFilter(f.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                      txFilter === f.id
                        ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                        : 'koraa-inset text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredAdminTx.length === 0 ? (
              <p className="text-xs text-zinc-500">No transactions match this filter.</p>
            ) : (
              <div className="space-y-3">
                {filteredAdminTx.map((tx) => {
                  const userProf = profileMap[tx.userId];
                  const noteDraft = txNotes[tx.id] ?? tx.reviewNote ?? '';
                  return (
                    <div key={tx.id} className="koraa-inset rounded-xl p-4 space-y-2.5 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-zinc-950 dark:text-zinc-100">
                            {tx.reference || tx.id}
                          </span>{' '}
                          ·{' '}
                          <span className="font-semibold">
                            {userProf?.displayName || tx.userId}
                          </span>{' '}
                          · <span className="text-zinc-500">{tx.kind.replace(/_/g, ' ')}</span>
                        </div>
                        <div className="font-mono-tabular font-bold text-sm text-zinc-950 dark:text-zinc-50">
                          {formatMoney(tx.amount, tx.currency)}
                        </div>
                      </div>

                      <div className="text-zinc-700 dark:text-zinc-300">
                        {tx.note}
                        {tx.destinationLabel ? ` · Dest: ${tx.destinationLabel}` : ''}
                      </div>

                      {tx.fraudFlag && (
                        <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-1.5 text-rose-800 dark:text-rose-200 inline-flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{tx.fraudReason || 'Flagged by automated risk detector'}</span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          maxLength={180}
                          value={noteDraft}
                          onChange={(e) =>
                            setTxNotes((prev) => ({ ...prev, [tx.id]: e.target.value }))
                          }
                          placeholder="Admin review note..."
                          className="flex-1 min-h-[36px] rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 text-xs"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void onAdminReviewTransaction({
                                txId: tx.id,
                                status: 'approved_awaiting_settlement',
                                fraudFlag: false,
                                fraudReason: '',
                                reviewNote: noteDraft || 'Approved for gateway settlement',
                              })
                            }
                            className="min-h-[36px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onAdminReviewTransaction({
                                txId: tx.id,
                                status: 'flagged_suspicious',
                                fraudFlag: true,
                                fraudReason: noteDraft || 'Manually flagged by administrator',
                                reviewNote: noteDraft || 'Escalated for manual KYC check',
                              })
                            }
                            className="min-h-[36px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Flag</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onAdminReviewTransaction({
                                txId: tx.id,
                                status: 'rejected',
                                fraudFlag: Boolean(tx.fraudFlag),
                                fraudReason: tx.fraudReason || '',
                                reviewNote: noteDraft || 'Rejected by administrator',
                              })
                            }
                            className="min-h-[36px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 3: MONETIZATION & OPPORTUNITIES */}
      {section === 'monetization' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Creator Monetization Applications */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Creator Monetization Applications ({adminMonetizationApps.length})
              </h2>
              {adminMonetizationApps.length === 0 ? (
                <p className="text-xs text-zinc-500">No creator applications submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {adminMonetizationApps.map((app) => {
                    const note = monNotes[app.userId] ?? app.reviewNote ?? '';
                    return (
                      <div key={app.userId} className="koraa-inset rounded-xl p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-zinc-950 dark:text-zinc-100">
                            {app.displayName} (@{app.handle}) · {app.country}
                          </span>
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            {app.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div className="text-zinc-600 dark:text-zinc-400">
                          {app.followersSnapshot} followers · {app.postsSnapshot} posts · Streams:{' '}
                          {app.requestedStreams.join(', ')}
                        </div>
                        {app.portfolioNote && (
                          <div className="text-zinc-700 dark:text-zinc-300">{app.portfolioNote}</div>
                        )}
                        <input
                          type="text"
                          maxLength={180}
                          value={note}
                          onChange={(e) =>
                            setMonNotes((prev) => ({ ...prev, [app.userId]: e.target.value }))
                          }
                          placeholder="Review note..."
                          className="w-full min-h-[36px] rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void onAdminReviewMonetization({
                                userId: app.userId,
                                status: 'approved_awaiting_gateway',
                                reviewNote: note || 'Eligible · Ready when payout gateway activates',
                              })
                            }
                            className="min-h-[36px] px-3 rounded-lg bg-emerald-700 text-white font-semibold"
                          >
                            Approve Creator
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onAdminReviewMonetization({
                                userId: app.userId,
                                status: 'needs_requirements',
                                reviewNote: note || 'Complete 100 followers & 3 original posts',
                              })
                            }
                            className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                          >
                            Request More Info
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Publish Funded Earning Opportunity */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Publish Verified Earning Opportunity</span>
              </h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!oppTitle.trim() || !oppSponsor.trim() || !oppDesc.trim()) return;
                  setOppSaving(true);
                  try {
                    await onAdminCreateOpportunity({
                      title: oppTitle.trim(),
                      category: oppCat,
                      sponsorName: oppSponsor.trim(),
                      description: oppDesc.trim(),
                      requirements: oppReqs.trim() || 'Original content published on Koraa.',
                      eligibility: oppElig.trim() || 'Verified Koraa account required.',
                      currency: oppCurr,
                      rewardAmount: Math.max(0, Number(oppAmount) || 0),
                      fundingStatus: oppFunding,
                      paymentStatus: oppPayStatus,
                    });
                    setOppTitle('');
                    setOppSponsor('');
                    setOppDesc('');
                    setOppReqs('');
                    setOppElig('');
                  } finally {
                    setOppSaving(false);
                  }
                }}
                className="space-y-2.5 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={oppTitle}
                    onChange={(e) => setOppTitle(e.target.value)}
                    placeholder="Opportunity Title"
                    className="min-h-[42px] rounded-xl koraa-inset px-3"
                  />
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={oppSponsor}
                    onChange={(e) => setOppSponsor(e.target.value)}
                    placeholder="Verified Sponsor / Brand Name"
                    className="min-h-[42px] rounded-xl koraa-inset px-3"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    aria-label="Opportunity Category"
                    value={oppCat}
                    onChange={(e) => setOppCat(e.target.value as OpportunityCategory)}
                    className="min-h-[42px] rounded-xl koraa-inset px-2"
                  >
                    {(Object.keys(OPPORTUNITY_CATEGORY_META) as OpportunityCategory[]).map((c) => (
                      <option key={c} value={c}>
                        {OPPORTUNITY_CATEGORY_META[c].label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Opportunity Currency"
                    value={oppCurr}
                    onChange={(e) => setOppCurr(e.target.value as CurrencyCode)}
                    className="min-h-[42px] rounded-xl koraa-inset px-2 font-semibold"
                  >
                    {CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={oppAmount}
                    onChange={(e) => setOppAmount(e.target.value)}
                    placeholder="Reward"
                    className="min-h-[42px] rounded-xl koraa-inset px-3 font-mono-tabular"
                  />
                </div>

                <textarea
                  rows={2}
                  required
                  maxLength={400}
                  value={oppDesc}
                  onChange={(e) => setOppDesc(e.target.value)}
                  placeholder="Campaign description & deliverables..."
                  className="w-full rounded-xl koraa-inset px-3 py-2"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={240}
                    value={oppReqs}
                    onChange={(e) => setOppReqs(e.target.value)}
                    placeholder="Requirements (e.g. 60s vertical video)"
                    className="min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                  <input
                    type="text"
                    maxLength={200}
                    value={oppElig}
                    onChange={(e) => setOppElig(e.target.value)}
                    placeholder="Eligibility (e.g. 100+ followers)"
                    className="min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Funding Status"
                    value={oppFunding}
                    onChange={(e) =>
                      setOppFunding(e.target.value as EarningOpportunityItem['fundingStatus'])
                    }
                    className="min-h-[40px] rounded-xl koraa-inset px-2"
                  >
                    <option value="funded_active">Funded Active</option>
                    <option value="escrow_required">Escrow Required</option>
                    <option value="closed">Closed</option>
                  </select>
                  <select
                    aria-label="Payment Status"
                    value={oppPayStatus}
                    onChange={(e) =>
                      setOppPayStatus(e.target.value as EarningOpportunityItem['paymentStatus'])
                    }
                    className="min-h-[40px] rounded-xl koraa-inset px-2"
                  >
                    <option value="open_for_applications">Open for Applications</option>
                    <option value="awaiting_sponsor_funding">Awaiting Sponsor Funding</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={oppSaving}
                  className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
                >
                  {oppSaving ? 'Publishing...' : 'Publish Earning Opportunity'}
                </button>
              </form>
            </section>
          </div>

          {/* Active Opportunities & Applicant Reviews */}
          <section className="koraa-surface rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Published Opportunities ({opportunities.length}) &amp; Applications ({adminOpportunityApps.length})
            </h2>
            {opportunities.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {opportunities.map((opp) => (
                  <div key={opp.id} className="koraa-inset rounded-xl p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-zinc-950 dark:text-zinc-100">{opp.title}</div>
                      <div className="text-zinc-500">
                        {opp.sponsorName} · {formatMoney(opp.rewardAmount, opp.currency)} · {opp.visibility}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void onAdminArchiveOpportunity(
                          opp.id,
                          opp.visibility === 'public' ? 'archived' : 'public'
                        )
                      }
                      className="min-h-[34px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                    >
                      {opp.visibility === 'public' ? 'Archive' : 'Restore'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {adminOpportunityApps.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] text-xs">
                {adminOpportunityApps.map((app) => (
                  <div key={app.id} className="koraa-inset rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-bold">{app.opportunityTitle}</div>
                      <div className="text-zinc-600 dark:text-zinc-400">
                        {app.applicantName} (@{app.applicantHandle}) — {app.pitch}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onAdminUpdateOpportunityApp(app.id, 'shortlisted')}
                        className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                      >
                        Shortlist
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void onAdminUpdateOpportunityApp(app.id, 'approved_awaiting_payout')
                        }
                        className="min-h-[34px] px-2.5 rounded-lg bg-emerald-700 text-white font-semibold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void onAdminUpdateOpportunityApp(app.id, 'declined')}
                        className="min-h-[34px] px-2.5 rounded-lg bg-rose-600 text-white font-semibold"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 4: BUSINESS ACCOUNTS, AD APPROVALS, PARTNERSHIP ESCROW & ORDERS */}
      {section === 'business' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Business Verification */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Business Accounts &amp; Verification ({businessAccounts.length})</span>
              </h2>
              {businessAccounts.length === 0 ? (
                <p className="text-xs text-zinc-500">No live business accounts registered yet.</p>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {businessAccounts.map((biz) => {
                    const note = bizNotes[biz.id] ?? biz.verificationNote ?? '';
                    return (
                      <div key={biz.id} className="koraa-inset rounded-xl p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-zinc-950 dark:text-zinc-100">
                              {biz.name} (@{biz.handle})
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {biz.industry} · {biz.city}, {biz.country} ({biz.currency})
                            </div>
                          </div>
                          <span
                            className={`font-semibold ${
                              biz.verificationStatus === 'verified'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : biz.verificationStatus === 'suspended'
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {biz.verificationStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-zinc-600 dark:text-zinc-400">{biz.contactInfo}</div>
                        <input
                          type="text"
                          maxLength={200}
                          value={note}
                          onChange={(e) =>
                            setBizNotes((prev) => ({ ...prev, [biz.id]: e.target.value }))
                          }
                          placeholder="Verification / compliance note..."
                          className="w-full min-h-[34px] rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3"
                        />
                        {onAdminVerifyBusiness && (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void onAdminVerifyBusiness({
                                  businessId: biz.id,
                                  verificationStatus: 'verified',
                                  verificationNote: note || 'Business account verified by Koraa Admin',
                                })
                              }
                              className="min-h-[34px] px-3 rounded-lg bg-emerald-700 text-white font-semibold"
                            >
                              Verify Business
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onAdminVerifyBusiness({
                                  businessId: biz.id,
                                  verificationStatus: 'unverified',
                                  verificationNote: note || 'Additional business details requested',
                                })
                              }
                              className="min-h-[34px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                            >
                              Request Info
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onAdminVerifyBusiness({
                                  businessId: biz.id,
                                  verificationStatus: 'suspended',
                                  verificationNote: note || 'Suspended pending policy review',
                                })
                              }
                              className="min-h-[34px] px-3 rounded-lg bg-rose-600 text-white font-semibold"
                            >
                              Suspend
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Ad Campaign Review Queue */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Ad Campaign Approval Queue ({adCampaigns.length})</span>
              </h2>
              {adCampaigns.length === 0 ? (
                <p className="text-xs text-zinc-500">No ad campaigns submitted yet.</p>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {adCampaigns.map((ad) => {
                    const note = adNotes[ad.id] ?? ad.approvalNote ?? '';
                    return (
                      <div key={ad.id} className="koraa-inset rounded-xl p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-zinc-950 dark:text-zinc-100">
                              {ad.businessName} · {(ad.mediaKind || 'sponsored_post').replace('_', ' ')}
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {ad.targetCountries || ad.targetRegion} ·{' '}
                              {formatMoney(ad.dailyBudget, ad.budgetCurrency)}/day
                            </div>
                          </div>
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            {ad.approvalStatus || 'pending_admin_review'} ({ad.status.replace(/_/g, ' ')})
                          </span>
                        </div>
                        <p className="text-zinc-700 dark:text-zinc-300">{ad.headline}</p>
                        <input
                          type="text"
                          maxLength={200}
                          value={note}
                          onChange={(e) =>
                            setAdNotes((prev) => ({ ...prev, [ad.id]: e.target.value }))
                          }
                          placeholder="Ad review / policy note..."
                          className="w-full min-h-[34px] rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3"
                        />
                        {onAdminReviewAdCampaign && (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void onAdminReviewAdCampaign({
                                  campaignId: ad.id,
                                  approvalStatus: 'approved',
                                  status: 'active_approved',
                                  approvalNote: note || 'Approved for Sponsored feed placement',
                                })
                              }
                              className="min-h-[34px] px-3 rounded-lg bg-emerald-700 text-white font-semibold"
                            >
                              Approve &amp; Activate Feed Ad
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onAdminReviewAdCampaign({
                                  campaignId: ad.id,
                                  approvalStatus: 'rejected',
                                  status: 'paused',
                                  approvalNote: note || 'Rejected — revise ad copy or targeting',
                                })
                              }
                              className="min-h-[34px] px-3 rounded-lg bg-rose-600 text-white font-semibold"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Partnership Escrow & Payout Verification */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Handshake className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Brand Partnerships Escrow ({brandPartnerships.length})</span>
              </h2>
              {brandPartnerships.length === 0 ? (
                <p className="text-xs text-zinc-500">No brand partnership campaigns published yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1 text-xs">
                  {brandPartnerships.map((camp) => (
                    <div key={camp.id} className="koraa-inset rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold">{camp.title}</div>
                          <div className="text-zinc-500">
                            {camp.businessName} · {formatMoney(camp.compensationAmount, camp.currency)}
                          </div>
                        </div>
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          {camp.fundingStatus.replace(/_/g, ' ')}
                        </span>
                      </div>
                      {onAdminUpdateBrandPartnership && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void onAdminUpdateBrandPartnership({
                                campaignId: camp.id,
                                fundingStatus: 'funded_by_brand_admin_verified',
                              })
                            }
                            className="min-h-[32px] px-3 rounded-lg bg-emerald-700 text-white font-semibold"
                          >
                            Verify Escrow Funded
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onAdminUpdateBrandPartnership({
                                campaignId: camp.id,
                                fundingStatus: 'closed',
                              })
                            }
                            className="min-h-[32px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                          >
                            Close
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {partnershipApplications.some((a) => a.paymentStatus === 'awaiting_escrow_release') &&
                    onAdminSettlePartnershipApp && (
                      <div className="pt-2 border-t border-zinc-200/70 dark:border-white/10 space-y-2">
                        <div className="font-semibold text-zinc-600 dark:text-zinc-300">
                          Completed Deliverables Awaiting Settlement
                        </div>
                        {partnershipApplications
                          .filter((a) => a.paymentStatus === 'awaiting_escrow_release')
                          .map((app) => (
                            <div
                              key={app.id}
                              className="koraa-inset rounded-lg p-2.5 flex items-center justify-between gap-2"
                            >
                              <span>
                                {app.creatorName} — {app.campaignTitle}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void onAdminSettlePartnershipApp({
                                    appId: app.id,
                                    paymentStatus: 'paid_via_external_settlement',
                                  })
                                }
                                className="min-h-[30px] px-2.5 rounded-lg bg-emerald-700 text-white font-semibold"
                              >
                                Mark Settled
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                </div>
              )}
            </section>

            {/* Marketplace Orders Oversight */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Global Marketplace Orders ({marketplaceOrders.length})</span>
              </h2>
              {marketplaceOrders.length === 0 ? (
                <p className="text-xs text-zinc-500">No marketplace orders recorded yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1 text-xs">
                  {marketplaceOrders.map((ord) => (
                    <div key={ord.id} className="koraa-inset rounded-xl p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold">{ord.id}</span>
                        <span className="font-mono-tabular font-bold">
                          {formatMoney(ord.subtotalAmount, ord.currency)}
                        </span>
                      </div>
                      <div className="text-zinc-600 dark:text-zinc-400">
                        {ord.businessName} · Buyer: {ord.buyerName} ({ord.deliveryCountry})
                      </div>
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">
                        Order: {ord.orderStatus.replace(/_/g, ' ')} · Payment:{' '}
                        {ord.paymentStatus.replace(/_/g, ' ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
