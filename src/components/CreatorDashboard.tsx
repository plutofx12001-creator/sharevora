import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  BadgeDollarSign,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { formatMoney } from '../data/i18n';
import {
  LiveFxSnapshot,
  MONETIZATION_STREAM_META,
  fetchLiveExchangeRates,
} from '../lib/wallet';
import {
  CurrencyCode,
  MonetizationApplicationItem,
  MonetizationStream,
  PartnershipApplicationItem,
  PostItem,
  WalletAccountItem,
  WalletTransactionItem,
} from '../types';

interface CreatorDashboardProps {
  currency: CurrencyCode;
  currentUserId: string | null;
  emailVerified: boolean;
  displayName: string;
  followersCount: number;
  userPosts: PostItem[];
  walletAccount: WalletAccountItem | null;
  transactions: WalletTransactionItem[];
  monetizationApp: MonetizationApplicationItem | null;
  partnershipApplications?: PartnershipApplicationItem[];
  onSubmitMonetizationApp: (input: {
    requestedStreams: MonetizationStream[];
    portfolioNote: string;
  }) => Promise<void>;
  onOpenWallet: () => void;
  onOpenFeed: () => void;
  onOpenPartnerships?: () => void;
  onRequireSignIn: () => void;
}

const ALL_STREAMS: MonetizationStream[] = [
  'video_content',
  'live_gifts',
  'brand_sponsorships',
  'platform_rewards',
];

export const CreatorDashboard: React.FC<CreatorDashboardProps> = ({
  currency,
  currentUserId,
  emailVerified,
  displayName,
  followersCount,
  userPosts,
  walletAccount,
  transactions,
  monetizationApp,
  partnershipApplications = [],
  onSubmitMonetizationApp,
  onOpenWallet,
  onOpenFeed,
  onOpenPartnerships,
  onRequireSignIn,
}) => {
  const [selectedStreams, setSelectedStreams] = useState<MonetizationStream[]>(
    monetizationApp?.requestedStreams || ['video_content', 'live_gifts']
  );
  const [portfolioNote, setPortfolioNote] = useState<string>(
    monetizationApp?.portfolioNote || ''
  );
  const [appSubmitting, setAppSubmitting] = useState(false);

  // Simulator (strictly USD unless live FX fetched)
  const [estSubscribers, setEstSubscribers] = useState<number>(120);
  const [estSubPriceUsd, setEstSubPriceUsd] = useState<number>(3);
  const [estGiftsUsd, setEstGiftsUsd] = useState<number>(80);
  const [liveFx, setLiveFx] = useState<LiveFxSnapshot | null>(null);
  const [fxLoading, setFxLoading] = useState(false);

  const grossMonthlyUsd = estSubscribers * estSubPriceUsd + estGiftsUsd;
  const creatorNetUsd = grossMonthlyUsd * 0.85;
  const convertedNet =
    liveFx && liveFx.rates[currency] ? creatorNetUsd * (liveFx.rates[currency] || 1) : null;

  const verifiedEarningsSelected = walletAccount?.earningsByCurrency?.[currency] || 0;

  const creatorPayoutHistory = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          tx.kind === 'creator_earning' ||
          tx.kind === 'withdrawal_request' ||
          tx.kind === 'payout_request_draft'
      ),
    [transactions]
  );

  const analytics = useMemo(() => {
    const feedPosts = userPosts.filter((p) => p.kind !== 'short');
    const shortPosts = userPosts.filter((p) => p.kind === 'short');
    const totalLikes = userPosts.reduce((sum, p) => sum + p.likesCount, 0);
    const totalComments = userPosts.reduce((sum, p) => sum + p.commentsCount, 0);
    const totalShares = userPosts.reduce((sum, p) => sum + p.sharesCount, 0);
    const totalEngagements = totalLikes + totalComments + totalShares;
    const avgEngagement = userPosts.length > 0 ? totalEngagements / userPosts.length : 0;

    const feedLikes = feedPosts.reduce((s, p) => s + p.likesCount, 0);
    const shortLikes = shortPosts.reduce((s, p) => s + p.likesCount, 0);
    const topPost = [...userPosts].sort(
      (a, b) =>
        b.likesCount +
        b.commentsCount +
        b.sharesCount -
        (a.likesCount + a.commentsCount + a.sharesCount)
    )[0];

    return {
      totalPosts: userPosts.length,
      feedCount: feedPosts.length,
      shortCount: shortPosts.length,
      totalLikes,
      totalComments,
      totalShares,
      totalEngagements,
      avgEngagement,
      feedLikes,
      shortLikes,
      topPost,
    };
  }, [userPosts]);

  const eligibilityChecks = [
    {
      label: 'Verified Koraa Account Email',
      met: Boolean(currentUserId && emailVerified),
      detail: emailVerified ? 'Verified' : 'Sign in & verify email',
    },
    {
      label: '100+ Audience Followers',
      met: followersCount >= 100,
      detail: `${followersCount}/100 followers`,
    },
    {
      label: '3+ Original Posts or Shorts',
      met: analytics.totalPosts >= 3,
      detail: `${analytics.totalPosts}/3 published`,
    },
  ];

  const maxChartVal = Math.max(1, analytics.feedLikes, analytics.shortLikes);
  const partnerPct = Math.min(100, Math.round((followersCount / 100) * 100));

  const toggleStream = (stream: MonetizationStream) => {
    setSelectedStreams((prev) => {
      if (prev.includes(stream)) {
        return prev.length > 1 ? prev.filter((s) => s !== stream) : prev;
      }
      return [...prev, stream];
    });
  };

  const handleApplyMonetization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    setAppSubmitting(true);
    try {
      await onSubmitMonetizationApp({
        requestedStreams: selectedStreams,
        portfolioNote: portfolioNote.trim(),
      });
    } finally {
      setAppSubmitting(false);
    }
  };

  const handleExportReport = () => {
    const header = 'Reference,Kind,Currency,Amount,Status,Note\n';
    const rows = creatorPayoutHistory
      .map((tx) =>
        [
          tx.reference || tx.id,
          tx.kind,
          tx.currency,
          tx.amount,
          tx.status,
          `"${tx.note.replace(/"/g, '""')}"`,
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `koraa_creator_earnings_report_${currency}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Studio Hero Header */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Koraa Creator Studio · Funded Programme Monetization
          </div>
          <h1 className="font-display text-2xl md:text-[26px] font-bold text-zinc-950 dark:text-zinc-50">
            Creator Earnings &amp; Monetization
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            Real engagement metrics for {displayName}. Koraa never pays unbacked cash for raw likes or views—earnings open strictly through funded sponsorships, tips, and approved monetization programmes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!currentUserId && (
            <button
              type="button"
              onClick={onRequireSignIn}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
            >
              Sign in for Live Data
            </button>
          )}
          <button
            type="button"
            onClick={onOpenWallet}
            className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5"
          >
            <Wallet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Open Global Wallet</span>
          </button>
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="koraa-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Verified Earnings ({currency})</span>
            <BadgeDollarSign className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50">
            {formatMoney(verifiedEarningsSelected, currency)}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Settled in {currency} only (gateway webhooks / verified grants)
          </p>
        </div>

        <div className="koraa-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Total Engagements</span>
            <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {analytics.totalEngagements.toLocaleString()}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {analytics.totalLikes} likes · {analytics.totalComments} comments
          </p>
        </div>

        <div className="koraa-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Published Posts</span>
            <BarChart3 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50">
            {analytics.totalPosts}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {analytics.feedCount} feed · {analytics.shortCount} shorts
          </p>
        </div>

        <div className="koraa-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Followers</span>
            <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50">
            {followersCount.toLocaleString()}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {followersCount >= 100 ? 'Partner threshold met' : `${partnerPct}% to 100 Partner goal`}
          </p>
        </div>
      </section>

      {/* 4 Monetization Streams Breakdown */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
            Monetization Streams &amp; Funding Status
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Payouts are tied strictly to funded creator streams—never unbacked view or like rewards.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ALL_STREAMS.map((stream) => {
            const meta = MONETIZATION_STREAM_META[stream];
            const approved = monetizationApp?.status === 'approved_awaiting_gateway';
            const applied = monetizationApp?.requestedStreams.includes(stream);
            return (
              <div key={stream} className="koraa-inset rounded-xl p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-zinc-950 dark:text-zinc-100">
                    {meta.label}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      approved && applied
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {approved && applied ? 'Approved · Awaiting Gateway' : 'Gateway / Escrow Setup'}
                  </span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {meta.description}
                </p>
                <div className="text-xs font-mono-tabular font-bold text-zinc-900 dark:text-zinc-100 pt-1">
                  Stream Ledger ({currency}): {formatMoney(0, currency)}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {onOpenPartnerships && (
        <section className="koraa-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
              Brand Sponsorships &amp; Creator Collaborations ({partnershipApplications.length})
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {partnershipApplications.length === 0
                ? 'Browse open brand partnership briefs in the Global Business Centre.'
                : `${partnershipApplications.filter((a) => a.status === 'agreement_accepted' || a.status === 'deliverable_submitted').length} active agreements · ${partnershipApplications.filter((a) => a.status === 'completed').length} completed`}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPartnerships}
            className="min-h-[40px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shrink-0"
          >
            Open Brand Partnerships
          </button>
        </section>
      )}

      {/* Eligibility & Persistent Monetization Application */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Monetization Eligibility &amp; Application</span>
            </h2>
            {monetizationApp && (
              <span
                className={`text-[11px] font-bold ${
                  monetizationApp.status === 'approved_awaiting_gateway'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : monetizationApp.status === 'needs_requirements'
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {monetizationApp.status.replace(/_/g, ' ')}
              </span>
            )}
          </div>

          <div className="space-y-2">
            {eligibilityChecks.map((item) => (
              <div
                key={item.label}
                className="koraa-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <span className="inline-flex items-center gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                  {item.met ? (
                    <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span>{item.label}</span>
                </span>
                <span className="font-mono-tabular text-zinc-500">{item.detail}</span>
              </div>
            ))}
          </div>

          {monetizationApp?.reviewNote && (
            <div className="rounded-xl border border-zinc-200 dark:border-white/10 p-3 text-xs text-zinc-700 dark:text-zinc-300">
              <span className="font-bold">Admin Review Note:</span> {monetizationApp.reviewNote}
            </div>
          )}

          <form onSubmit={handleApplyMonetization} className="space-y-3 pt-1">
            <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Select Streams to Enable:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ALL_STREAMS.map((stream) => {
                const checked = selectedStreams.includes(stream);
                return (
                  <label
                    key={stream}
                    className={`rounded-xl border p-2.5 text-xs flex items-center gap-2 cursor-pointer ${
                      checked
                        ? 'border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/25'
                        : 'border-zinc-200 dark:border-white/10 koraa-inset'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStream(stream)}
                      className="rounded"
                    />
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {MONETIZATION_STREAM_META[stream].label}
                    </span>
                  </label>
                );
              })}
            </div>

            <textarea
              rows={2}
              maxLength={300}
              value={portfolioNote}
              onChange={(e) => setPortfolioNote(e.target.value)}
              placeholder="Briefly describe your original content format, niche, and audience..."
              className="w-full rounded-xl koraa-inset px-3 py-2 text-xs"
            />

            <button
              type="submit"
              disabled={appSubmitting}
              className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {appSubmitting
                ? 'Submitting Application...'
                : monetizationApp
                ? 'Update & Resubmit Application'
                : 'Submit Creator Monetization Application'}
            </button>
          </form>
        </section>

        {/* Creator Earnings & Payment Reports */}
        <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Earnings Reports &amp; Payment History
              </h2>
              {creatorPayoutHistory.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>

            {creatorPayoutHistory.length === 0 ? (
              <div className="koraa-inset rounded-xl p-4 text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5">
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                  No verified creator payouts recorded yet
                </div>
                <p>
                  Once your creator streams receive funded sponsorships, live gifts, or platform grants—or when you submit withdrawal requests in Global Wallet—your full payout report appears here.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {creatorPayoutHistory.map((tx) => (
                  <div
                    key={tx.id}
                    className="koraa-inset rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {tx.reference || tx.id}
                      </div>
                      <div className="text-zinc-600 dark:text-zinc-400 truncate">{tx.note}</div>
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">
                        {tx.status.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <div className="font-mono-tabular font-bold text-zinc-950 dark:text-zinc-100 shrink-0">
                      {formatMoney(tx.amount, tx.currency)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>85% Creator / 15% Platform split model</span>
            </span>
            <button
              type="button"
              onClick={onOpenWallet}
              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Manage Payouts
            </button>
          </div>
        </section>
      </div>

      {/* Format Breakdown + Top Post */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Likes by Format
            </h2>
            <span className="text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400">
              Avg {analytics.avgEngagement.toFixed(1)} / post
            </span>
          </div>

          <div className="space-y-3.5 text-xs">
            <div>
              <div className="flex justify-between mb-1.5">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Feed Posts ({analytics.feedCount})
                </span>
                <span className="font-mono-tabular font-bold text-zinc-950 dark:text-zinc-100">
                  {analytics.feedLikes} likes
                </span>
              </div>
              <div className="h-3 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                  style={{ width: `${(analytics.feedLikes / maxChartVal) * 100}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1.5">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  Vertical Shorts ({analytics.shortCount})
                </span>
                <span className="font-mono-tabular font-bold text-zinc-950 dark:text-zinc-100">
                  {analytics.shortLikes} likes
                </span>
              </div>
              <div className="h-3 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${(analytics.shortLikes / maxChartVal) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">
              Total shares: <strong className="font-mono-tabular text-zinc-900 dark:text-zinc-100">{analytics.totalShares}</strong>
            </span>
            <button
              type="button"
              onClick={onOpenFeed}
              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Publish New Post
            </button>
          </div>
        </section>

        <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Top Performing Post
            </h2>
            {analytics.topPost ? (
              <div className="koraa-inset rounded-xl p-4 space-y-2">
                <p className="text-sm text-zinc-800 dark:text-zinc-200 line-clamp-3 leading-relaxed">
                  {analytics.topPost.caption}
                </p>
                <div className="text-xs font-mono-tabular text-emerald-700 dark:text-emerald-400 font-semibold">
                  {analytics.topPost.likesCount} likes · {analytics.topPost.commentsCount} comments ·{' '}
                  {analytics.topPost.sharesCount} shares
                </div>
              </div>
            ) : (
              <div className="koraa-inset rounded-xl p-4 text-xs text-zinc-500 dark:text-zinc-400">
                Publish your first post or short video to unlock live post ranking analytics.
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 text-xs pt-2 border-t border-zinc-200/80 dark:border-white/[0.08]">
            <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Real Firestore engagement metrics</span>
            </span>
            <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
              {partnerPct}% Partner Goal
            </span>
          </div>
        </section>
      </div>

      {/* Revenue Planning Simulator (No static fake FX conversions) */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Creator Revenue Planning Simulator (USD Baseline)
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Non-binding planning calculator. Optionally pull live FX rates to view in {currency}.
            </p>
          </div>
          <button
            type="button"
            disabled={fxLoading}
            onClick={async () => {
              setFxLoading(true);
              const snap = await fetchLiveExchangeRates();
              setLiveFx(snap);
              setFxLoading(false);
            }}
            className="min-h-[36px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${fxLoading ? 'animate-spin' : ''}`} />
            <span>{liveFx ? 'Live FX Connected' : `Convert to ${currency} via Live FX`}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">Paid Supporters</span>
              <span className="font-mono-tabular font-bold">{estSubscribers}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2000}
              step={10}
              value={estSubscribers}
              onChange={(e) => setEstSubscribers(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>

          <label className="block space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">Monthly Tier Price (USD)</span>
              <span className="font-mono-tabular font-bold">${estSubPriceUsd}</span>
            </div>
            <input
              type="range"
              min={1}
              max={25}
              step={1}
              value={estSubPriceUsd}
              onChange={(e) => setEstSubPriceUsd(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>

          <label className="block space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-600 dark:text-zinc-400">Live Gifts (USD)</span>
              <span className="font-mono-tabular font-bold">${estGiftsUsd}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2000}
              step={20}
              value={estGiftsUsd}
              onChange={(e) => setEstGiftsUsd(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </label>
        </div>

        <div className="koraa-inset rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Estimated Net Creator Take-Home (85% · Planning Only)
            </div>
            <div className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 mt-0.5">
              {formatMoney(creatorNetUsd, 'USD')} / month
            </div>
          </div>
          {convertedNet !== null && (
            <div className="text-xs font-mono-tabular text-zinc-600 dark:text-zinc-300">
              Live FX ({liveFx?.source}): {formatMoney(convertedNet, currency)}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
