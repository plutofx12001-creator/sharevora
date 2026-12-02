import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Download,
  Eye,
  MousePointerClick,
  Package,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { formatMoney } from '../data/i18n';
import {
  AnalyticsDateRange,
  aggregateAdBudgetsByCurrency,
  aggregateOrdersByCurrency,
  buildBusinessCsvReport,
  formatBusinessRating,
  isWithinDateRange,
} from '../lib/business';
import {
  AdCampaignItem,
  BrandPartnershipItem,
  BusinessAccountItem,
  MarketplaceListingItem,
  MarketplaceOrderItem,
  PartnershipApplicationItem,
} from '../types';

interface BusinessAnalyticsProps {
  myBusinesses: BusinessAccountItem[];
  allBusinesses: BusinessAccountItem[];
  listings: MarketplaceListingItem[];
  orders: MarketplaceOrderItem[];
  adCampaigns: AdCampaignItem[];
  partnerships: BrandPartnershipItem[];
  partnershipApps: PartnershipApplicationItem[];
  currentUserId: string | null;
  onOpenStorefronts: () => void;
}

export const BusinessAnalytics: React.FC<BusinessAnalyticsProps> = ({
  myBusinesses,
  allBusinesses,
  listings,
  orders,
  adCampaigns,
  partnerships,
  partnershipApps,
  currentUserId,
  onOpenStorefronts,
}) => {
  const [dateRange, setDateRange] = useState<AnalyticsDateRange>('30d');
  const [selectedBizId, setSelectedBizId] = useState<string>('all');

  const activeBizList = useMemo(() => {
    if (selectedBizId === 'all') return myBusinesses;
    return myBusinesses.filter((b) => b.id === selectedBizId);
  }, [myBusinesses, selectedBizId]);

  const activeBizIds = useMemo(() => new Set(activeBizList.map((b) => b.id)), [activeBizList]);

  const scopedOrders = useMemo(() => {
    if (!currentUserId) return [];
    return orders.filter(
      (o) =>
        o.sellerId === currentUserId &&
        (selectedBizId === 'all' || activeBizIds.has(o.businessId)) &&
        isWithinDateRange(o.createdAt, dateRange)
    );
  }, [orders, currentUserId, selectedBizId, activeBizIds, dateRange]);

  const scopedListings = useMemo(() => {
    if (!currentUserId) return [];
    return listings.filter(
      (l) =>
        l.ownerId === currentUserId &&
        (selectedBizId === 'all' || activeBizIds.has(l.businessId))
    );
  }, [listings, currentUserId, selectedBizId, activeBizIds]);

  const scopedAds = useMemo(() => {
    if (!currentUserId) return [];
    return adCampaigns.filter(
      (ad) =>
        ad.ownerId === currentUserId &&
        (selectedBizId === 'all' || !ad.businessId || activeBizIds.has(ad.businessId)) &&
        isWithinDateRange(ad.createdAt, dateRange)
    );
  }, [adCampaigns, currentUserId, selectedBizId, activeBizIds, dateRange]);

  const scopedPartnerships = useMemo(() => {
    if (!currentUserId) return [];
    return partnerships.filter(
      (p) =>
        p.ownerId === currentUserId &&
        (selectedBizId === 'all' || activeBizIds.has(p.businessId)) &&
        isWithinDateRange(p.createdAt, dateRange)
    );
  }, [partnerships, currentUserId, selectedBizId, activeBizIds, dateRange]);

  const scopedPartnerApps = useMemo(() => {
    if (!currentUserId) return [];
    const campaignIds = new Set(scopedPartnerships.map((p) => p.id));
    return partnershipApps.filter(
      (a) => a.brandOwnerId === currentUserId && campaignIds.has(a.campaignId)
    );
  }, [partnershipApps, currentUserId, scopedPartnerships]);

  const kpis = useMemo(() => {
    const visits = activeBizList.reduce((sum, b) => sum + (b.visitsCount || 0), 0);
    const followers = activeBizList.reduce((sum, b) => sum + (b.followersCount || 0), 0);
    const ratingSum = activeBizList.reduce((sum, b) => sum + (b.ratingSum || 0), 0);
    const ratingCount = activeBizList.reduce((sum, b) => sum + (b.ratingCount || 0), 0);
    const impressions = scopedAds.reduce((sum, a) => sum + (a.impressionsCount || 0), 0);
    const clicks = scopedAds.reduce((sum, a) => sum + (a.clicksCount || 0), 0);
    const engagements = scopedAds.reduce((sum, a) => sum + (a.engagementsCount || 0), 0);
    const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(1) : '0.0';
    return {
      visits,
      followers,
      ratingAvg: formatBusinessRating(ratingSum, ratingCount),
      ratingCount,
      activeListings: scopedListings.filter((l) => l.status === 'active' && l.visibility === 'public').length,
      totalListings: scopedListings.length,
      ordersCount: scopedOrders.length,
      impressions,
      clicks,
      engagements,
      ctr,
    };
  }, [activeBizList, scopedListings, scopedOrders, scopedAds]);

  const orderStatusBars = useMemo(() => {
    const counts = {
      pending_seller_confirmation: 0,
      confirmed_preparing: 0,
      dispatched: 0,
      completed: 0,
      cancelled: 0,
    };
    scopedOrders.forEach((o) => {
      counts[o.orderStatus] = (counts[o.orderStatus] || 0) + 1;
    });
    const maxCount = Math.max(1, ...Object.values(counts));
    return [
      { label: 'Pending Seller Confirm', value: counts.pending_seller_confirmation, color: 'bg-amber-500', max: maxCount },
      { label: 'Confirmed / Preparing', value: counts.confirmed_preparing, color: 'bg-sky-600', max: maxCount },
      { label: 'Dispatched', value: counts.dispatched, color: 'bg-indigo-600', max: maxCount },
      { label: 'Completed', value: counts.completed, color: 'bg-emerald-600', max: maxCount },
      { label: 'Cancelled', value: counts.cancelled, color: 'bg-zinc-400', max: maxCount },
    ];
  }, [scopedOrders]);

  const adFunnelBars = useMemo(() => {
    const maxVal = Math.max(1, kpis.impressions, kpis.clicks, kpis.engagements);
    return [
      { label: 'Feed Ad Impressions', value: kpis.impressions, color: 'bg-emerald-600', max: maxVal },
      { label: 'CTA Clicks', value: kpis.clicks, color: 'bg-sky-600', max: maxVal },
      { label: 'Total Engagements', value: kpis.engagements, color: 'bg-amber-500', max: maxVal },
    ];
  }, [kpis]);

  const segregatedOrders = useMemo(() => aggregateOrdersByCurrency(scopedOrders), [scopedOrders]);
  const segregatedAdBudgets = useMemo(() => aggregateAdBudgetsByCurrency(scopedAds), [scopedAds]);

  const handleExportCsv = () => {
    const targetBiz: BusinessAccountItem =
      activeBizList[0] || {
        id: 'summary',
        ownerId: currentUserId || 'guest',
        name: 'Koraa Business Summary',
        handle: 'koraa.biz',
        industry: 'All Industries',
        description: '',
        country: 'Global',
        city: 'Global',
        timezone: 'UTC',
        currency: 'NGN',
        contactInfo: '',
        autoReplyEnabled: false,
        verificationStatus: 'unverified',
        followersCount: kpis.followers,
        visitsCount: kpis.visits,
        ratingSum: 0,
        ratingCount: kpis.ratingCount,
        visibility: 'public',
      };
    const csv = buildBusinessCsvReport({
      business: targetBiz,
      range: dateRange,
      orders: scopedOrders,
      campaigns: scopedAds,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `koraa_business_analytics_${dateRange}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!currentUserId || myBusinesses.length === 0) {
    return (
      <div className="space-y-5">
        <section className="koraa-surface rounded-2xl p-6 text-center space-y-3">
          <BarChart3 className="w-8 h-8 mx-auto text-emerald-700 dark:text-emerald-400" />
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
            Register a Business Account to Track Live Storefront Analytics
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto">
            Your analytics dashboard tracks real Firestore storefront visits, customer followers, verified reviews, multi-currency order reservations, and Sponsored feed ad impressions &amp; clicks—with zero inflated or fabricated numbers.
          </p>
          <button
            type="button"
            onClick={onOpenStorefronts}
            className="min-h-[42px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Building2 className="w-4 h-4" />
            <span>Open Business Accounts</span>
          </button>
        </section>

        <section className="koraa-surface rounded-2xl p-5 space-y-3">
          <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
            Global Marketplace Snapshot ({allBusinesses.length} Listed Storefronts)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="koraa-inset rounded-xl p-3">
              <div className="text-zinc-500">Registered Businesses</div>
              <div className="text-xl font-bold font-mono-tabular mt-1">
                {allBusinesses.filter((b) => !b.isShowcase).length} Live
              </div>
            </div>
            <div className="koraa-inset rounded-xl p-3">
              <div className="text-zinc-500">Showcase Previews</div>
              <div className="text-xl font-bold font-mono-tabular mt-1">
                {allBusinesses.filter((b) => b.isShowcase).length} Demo
              </div>
            </div>
            <div className="koraa-inset rounded-xl p-3">
              <div className="text-zinc-500">Active Marketplace Items</div>
              <div className="text-xl font-bold font-mono-tabular mt-1">{listings.length}</div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <section className="koraa-surface rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select business for analytics"
            value={selectedBizId}
            onChange={(e) => setSelectedBizId(e.target.value)}
            className="min-h-[40px] rounded-xl koraa-inset px-3 text-xs font-semibold"
          >
            <option value="all">All My Storefronts ({myBusinesses.length})</option>
            {myBusinesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.currency})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            {(
              [
                { id: '7d', label: 'Last 7d' },
                { id: '30d', label: 'Last 30d' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setDateRange(r.id)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                  dateRange === r.id
                    ? 'bg-emerald-700 text-white'
                    : 'koraa-inset text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[40px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-white/[0.05]"
        >
          <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
          <span>Export CSV Report</span>
        </button>
      </section>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="koraa-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Storefront Visits</span>
            <Eye className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50">
            {kpis.visits.toLocaleString()}
          </div>
          <p className="text-[11px] text-zinc-500">Verified member storefront opens</p>
        </div>

        <div className="koraa-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Followers &amp; Rating</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <span>{kpis.followers}</span>
            <span className="text-sm text-amber-600 inline-flex items-center gap-0.5">
              <Star className="w-3.5 h-3.5 fill-current" />
              {kpis.ratingAvg}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500">{kpis.ratingCount} customer reviews</p>
        </div>

        <div className="koraa-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Marketplace Orders</span>
            <Package className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50">
            {kpis.ordersCount}
          </div>
          <p className="text-[11px] text-zinc-500">
            {kpis.activeListings}/{kpis.totalListings} active listings
          </p>
        </div>

        <div className="koraa-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Ad Reach &amp; CTR</span>
            <MousePointerClick className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {kpis.impressions.toLocaleString()}
          </div>
          <p className="text-[11px] text-zinc-500">
            {kpis.clicks} clicks · {kpis.ctr}% CTR
          </p>
        </div>
      </section>

      {/* Segregated Multi-Currency Order & Ad Totals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="koraa-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
              Order Volume by Currency (Segregated)
            </h3>
            <span className="text-[11px] text-zinc-500">Never auto-mixed</span>
          </div>
          {segregatedOrders.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No marketplace orders recorded in this window yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {segregatedOrders.map((row) => (
                <div key={row.currency} className="koraa-inset rounded-xl p-3 space-y-1">
                  <div className="text-zinc-500">
                    {row.currency} · {row.orderCount} orders
                  </div>
                  <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                    {formatMoney(row.totalAmount, row.currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="koraa-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
              Ad Daily Budgets &amp; Partnerships
            </h3>
            <span className="text-[11px] text-zinc-500">
              {scopedPartnerships.length} campaigns · {scopedPartnerApps.length} applicants
            </span>
          </div>
          {segregatedAdBudgets.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No active or draft ad campaigns in this period.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {segregatedAdBudgets.map((row) => (
                <div key={row.currency} className="koraa-inset rounded-xl p-3 space-y-1">
                  <div className="text-zinc-500">
                    {row.currency} · {row.campaignCount} campaigns
                  </div>
                  <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                    {formatMoney(row.dailyBudgetSum, row.currency)} / day
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Charts: Order Statuses & Ad Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="koraa-surface rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Order Confirmation Breakdown</span>
          </h3>
          <div className="space-y-3 text-xs">
            {orderStatusBars.map((bar) => (
              <div key={bar.label}>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">{bar.label}</span>
                  <span className="font-mono-tabular font-bold">{bar.value}</span>
                </div>
                <div className="h-2.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${bar.color}`}
                    style={{ width: `${(bar.value / bar.max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="koraa-surface rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Sponsored Ad Engagement Funnel</span>
          </h3>
          <div className="space-y-3 text-xs">
            {adFunnelBars.map((bar) => (
              <div key={bar.label}>
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">{bar.label}</span>
                  <span className="font-mono-tabular font-bold">{bar.value.toLocaleString()}</span>
                </div>
                <div className="h-2.5 rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${bar.color}`}
                    style={{ width: `${(bar.value / bar.max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-zinc-500 pt-1">
            Counts increment strictly when signed-in members view or interact with admin-approved Sponsored placements in the feed.
          </p>
        </section>
      </div>
    </div>
  );
};
