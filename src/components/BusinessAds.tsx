import React, { useMemo, useState } from 'react';
import {
  Archive,
  BarChart3,
  Building2,
  CheckCircle2,
  Film,
  Flag,
  Globe,
  Handshake,
  Info,
  Megaphone,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import { CURRENCY_CODES, formatMoney } from '../data/i18n';
import { ASSET_IMAGES } from '../data/showcase';
import {
  compressImageToDataUrl,
  isVideoMediaUrl,
  readShortVideoToDataUrl,
} from '../lib/firebase';
import {
  AD_AGE_RANGES,
  aggregateAdBudgetsByCurrency,
  groupCartItemsByBusinessAndCurrency,
} from '../lib/business';
import {
  AdAgeRange,
  AdCampaignItem,
  AdMediaKind,
  BrandPartnershipCategory,
  BrandPartnershipItem,
  BusinessAccountItem,
  BusinessReviewItem,
  CurrencyCode,
  MarketplaceListingItem,
  MarketplaceOrderItem,
  MarketplaceOrderStatus,
  MarketplacePaymentStatus,
  MarketplaceShippingType,
  PartnershipApplicationItem,
} from '../types';
import { BusinessAnalytics } from './BusinessAnalytics';
import { BusinessMarketplace } from './BusinessMarketplace';
import { BusinessPartnerships } from './BusinessPartnerships';
import { BusinessStorefronts } from './BusinessStorefronts';
import { SafeImage } from './SafeImage';

export type BusinessCentreTab =
  | 'marketplace'
  | 'businesses'
  | 'advertising'
  | 'partnerships'
  | 'analytics'
  | 'transparency';

interface BusinessAdsProps {
  businesses: BusinessAccountItem[];
  reviewsByBusiness: Record<string, BusinessReviewItem[]>;
  followedBusinessIds: Set<string>;
  listings: MarketplaceListingItem[];
  orders: MarketplaceOrderItem[];
  adCampaigns: AdCampaignItem[];
  partnerships: BrandPartnershipItem[];
  partnershipApps: PartnershipApplicationItem[];
  currentUserId: string | null;
  userCountry?: string;
  userTimezone?: string;
  externalSubTab?: BusinessCentreTab | null;
  externalSelectedBusinessId?: string | null;
  onRequireSignIn: () => void;
  // Businesses
  onVisitBusiness: (business: BusinessAccountItem) => void;
  onCreateOrUpdateBusiness: (input: {
    existingId?: string;
    name: string;
    handle: string;
    industry: string;
    description: string;
    logoUrl: string;
    coverUrl: string;
    country: string;
    city: string;
    address: string;
    timezone: string;
    currency: CurrencyCode;
    contactInfo: string;
    websiteUrl: string;
    openingHours: string;
    autoReplyEnabled: boolean;
    autoReplyMessage: string;
    visibility: 'public' | 'paused';
  }) => Promise<void>;
  onRequestBusinessVerification: (business: BusinessAccountItem) => Promise<void>;
  onToggleFollowBusiness: (business: BusinessAccountItem) => Promise<void>;
  onSubmitBusinessReview: (input: {
    business: BusinessAccountItem;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onContactBusiness: (business: BusinessAccountItem, contextNote?: string) => Promise<void>;
  // Marketplace
  onCreateListing: (input: {
    business: BusinessAccountItem;
    title: string;
    description: string;
    category: string;
    listingType: 'product' | 'service';
    price: number;
    currency: CurrencyCode;
    imageUrl: string;
    stockCount: number;
    shippingType: MarketplaceShippingType;
    shippingInfo: string;
    paymentDisclosure: string;
    country: string;
  }) => Promise<void>;
  onUpdateListingStatus: (
    listingId: string,
    updates: Partial<Pick<MarketplaceListingItem, 'status' | 'visibility' | 'stockCount'>>
  ) => Promise<void>;
  onPlaceOrders: (input: {
    groups: ReturnType<typeof groupCartItemsByBusinessAndCurrency>;
    shippingMethod: MarketplaceShippingType;
    deliveryCountry: string;
    deliveryAddress: string;
    deliveryNote: string;
  }) => Promise<void>;
  onUpdateOrderStatus: (input: {
    order: MarketplaceOrderItem;
    orderStatus: MarketplaceOrderStatus;
    paymentStatus: MarketplacePaymentStatus;
    sellerNote: string;
  }) => Promise<void>;
  // Advertising
  onCreateAdCampaign: (input: {
    businessId?: string;
    businessName: string;
    headline: string;
    objective: 'reach' | 'traffic' | 'conversions' | 'community';
    mediaKind: AdMediaKind;
    mediaUrl: string;
    targetAudience: string;
    targetRegion: string;
    targetCountries: string;
    targetLanguage: string;
    targetInterests: string;
    targetAgeRange: AdAgeRange;
    budgetCurrency: CurrencyCode;
    dailyBudget: number;
    durationDays: number;
  }) => Promise<void>;
  onUpdateAdCampaignStatus: (
    campaignId: string,
    status: AdCampaignItem['status']
  ) => Promise<void>;
  // Partnerships
  onCreatePartnership: (input: {
    business: BusinessAccountItem;
    title: string;
    category: BrandPartnershipCategory;
    description: string;
    deliverables: string;
    requirements: string;
    targetCountries: string;
    deadlineLabel: string;
    currency: CurrencyCode;
    compensationAmount: number;
    agreementSummary: string;
  }) => Promise<void>;
  onUpdatePartnershipVisibility: (
    campaignId: string,
    visibility: 'public' | 'archived'
  ) => Promise<void>;
  onApplyPartnership: (input: {
    campaign: BrandPartnershipItem;
    pitch: string;
    portfolioLink: string;
    agreedToTerms: boolean;
  }) => Promise<void>;
  onSubmitPartnershipDeliverable: (
    app: PartnershipApplicationItem,
    deliverableUrl: string
  ) => Promise<void>;
  onUpdatePartnershipApp: (input: {
    app: PartnershipApplicationItem;
    status: PartnershipApplicationItem['status'];
    paymentStatus: PartnershipApplicationItem['paymentStatus'];
    brandReviewNote: string;
  }) => Promise<void>;
  // Safety & Nav
  onReportEntity: (
    targetType: 'business' | 'listing' | 'ad_campaign',
    targetId: string,
    reason: string
  ) => Promise<void>;
  onOpenCommunities: () => void;
}

const OBJECTIVE_LABELS: Record<'reach' | 'traffic' | 'conversions' | 'community', string> = {
  reach: 'Brand Reach',
  traffic: 'Storefront & Link Traffic',
  conversions: 'Marketplace Conversions',
  community: 'Community Growth',
};

const AD_MEDIA_PRESETS = [
  { label: 'Lagos Studio', url: ASSET_IMAGES.lagosStudio },
  { label: 'Street Style', url: ASSET_IMAGES.streetStyle },
  { label: 'Live Rooftop', url: ASSET_IMAGES.afrobeatsLive },
  { label: 'None', url: '' },
];

export const BusinessAds: React.FC<BusinessAdsProps> = ({
  businesses,
  reviewsByBusiness,
  followedBusinessIds,
  listings,
  orders,
  adCampaigns,
  partnerships,
  partnershipApps,
  currentUserId,
  userCountry,
  userTimezone,
  externalSubTab,
  externalSelectedBusinessId,
  onRequireSignIn,
  onVisitBusiness,
  onCreateOrUpdateBusiness,
  onRequestBusinessVerification,
  onToggleFollowBusiness,
  onSubmitBusinessReview,
  onContactBusiness,
  onCreateListing,
  onUpdateListingStatus,
  onPlaceOrders,
  onUpdateOrderStatus,
  onCreateAdCampaign,
  onUpdateAdCampaignStatus,
  onCreatePartnership,
  onUpdatePartnershipVisibility,
  onApplyPartnership,
  onSubmitPartnershipDeliverable,
  onUpdatePartnershipApp,
  onReportEntity,
  onOpenCommunities,
}) => {
  const [subTab, setSubTab] = useState<BusinessCentreTab>(externalSubTab || 'marketplace');
  const [selectedBizId, setSelectedBizId] = useState<string | null>(
    externalSelectedBusinessId || null
  );

  // Sync external navigation triggers cleanly
  React.useEffect(() => {
    if (externalSubTab) setSubTab(externalSubTab);
  }, [externalSubTab]);

  React.useEffect(() => {
    if (externalSelectedBusinessId) {
      const target = businesses.find((b) => b.id === externalSelectedBusinessId);
      if (target) {
        setSelectedBizId(target.id);
        setSubTab('businesses');
        onVisitBusiness(target);
      }
    }
  }, [externalSelectedBusinessId, businesses, onVisitBusiness]);

  const myBusinesses = useMemo(
    () =>
      currentUserId
        ? businesses.filter((b) => b.ownerId === currentUserId && !b.isShowcase)
        : [],
    [businesses, currentUserId]
  );

  const selectedBusiness = useMemo(
    () => (selectedBizId ? businesses.find((b) => b.id === selectedBizId) || null : null),
    [selectedBizId, businesses]
  );

  const myAdCampaigns = useMemo(
    () => (currentUserId ? adCampaigns.filter((a) => a.ownerId === currentUserId) : []),
    [adCampaigns, currentUserId]
  );

  // Advertising builder state
  const [adBizId, setAdBizId] = useState<string>(myBusinesses[0]?.id || '');
  const [bizName, setBizName] = useState('');
  const [headline, setHeadline] = useState('');
  const [objective, setObjective] = useState<'reach' | 'traffic' | 'conversions' | 'community'>(
    'reach'
  );
  const [mediaKind, setMediaKind] = useState<AdMediaKind>('image');
  const [mediaUrl, setMediaUrl] = useState(ASSET_IMAGES.lagosStudio);
  const [mediaErr, setMediaErr] = useState<string | null>(null);
  const [targetAudience, setTargetAudience] = useState('Young creators & global shoppers (18-34)');
  const [targetRegion, setTargetRegion] = useState('Nigeria');
  const [targetCountries, setTargetCountries] = useState('Nigeria, Ghana, United Kingdom');
  const [targetLanguage, setTargetLanguage] = useState('English');
  const [targetInterests, setTargetInterests] = useState('Music, Fashion, Tech');
  const [targetAgeRange, setTargetAgeRange] = useState<AdAgeRange>('18_plus');
  const [budgetCurrency, setBudgetCurrency] = useState<CurrencyCode>('NGN');
  const [dailyBudget, setDailyBudget] = useState('15000');
  const [durationDays, setDurationDays] = useState('7');
  const [saving, setSaving] = useState(false);

  const budgetVal = Math.max(1, Number(dailyBudget) || 0);
  const daysVal = Math.max(1, Math.min(365, Number(durationDays) || 7));
  const totalBudgetVal = budgetVal * daysVal;

  const segregatedDailyBudgets = useMemo(
    () => aggregateAdBudgetsByCurrency(myAdCampaigns),
    [myAdCampaigns]
  );

  const selectedAdBiz = myBusinesses.find((b) => b.id === adBizId) || null;
  const effectiveAdBizName = selectedAdBiz?.name || bizName.trim();

  const handleAdMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaErr(null);
    try {
      if (file.type.startsWith('video/')) {
        const videoData = await readShortVideoToDataUrl(file);
        setMediaUrl(videoData);
        setMediaKind('video');
      } else {
        const imgData = await compressImageToDataUrl(file, 880, 180000);
        setMediaUrl(imgData);
        if (mediaKind === 'video') setMediaKind('image');
      }
    } catch (err) {
      setMediaErr(err instanceof Error ? err.message : 'Unable to attach media.');
    }
  };

  const handleAdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!effectiveAdBizName || !headline.trim()) return;
    setSaving(true);
    try {
      await onCreateAdCampaign({
        businessId: selectedAdBiz?.id || '',
        businessName: effectiveAdBizName,
        headline: headline.trim(),
        objective,
        mediaKind,
        mediaUrl: mediaUrl.trim(),
        targetAudience: targetAudience.trim(),
        targetRegion,
        targetCountries: targetCountries.trim() || targetRegion,
        targetLanguage: targetLanguage.trim() || 'English',
        targetInterests: targetInterests.trim() || 'General',
        targetAgeRange,
        budgetCurrency,
        dailyBudget: budgetVal,
        durationDays: daysVal,
      });
      setBizName('');
      setHeadline('');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectBusinessAndTrackVisit = (biz: BusinessAccountItem | null) => {
    setSelectedBizId(biz?.id || null);
    if (biz) onVisitBusiness(biz);
  };

  return (
    <div className="space-y-6">
      {/* Global Business Centre Header */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Koraa Global Business Centre · Nigeria to Worldwide Commerce
            </div>
            <h1 className="font-display text-2xl md:text-[26px] font-bold text-zinc-950 dark:text-zinc-50">
              Business Storefronts, Marketplace, Ads &amp; Partnerships
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              Launch multi-currency storefronts, list global products or services, manage customer orders, run targeted feed ads, and collaborate with creators.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCommunities}
            className="min-h-[42px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.05] inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Communities</span>
          </button>
        </div>

        {/* Sub-navigation tabs */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-zinc-200/70 dark:border-white/[0.06]"
          role="tablist"
          aria-label="Global Business Centre Sections"
        >
          {(
            [
              { id: 'marketplace', label: `Marketplace (${listings.length})`, icon: ShoppingBag },
              { id: 'businesses', label: `Businesses (${businesses.length})`, icon: Building2 },
              { id: 'advertising', label: `Advertising (${myAdCampaigns.length})`, icon: Megaphone },
              { id: 'partnerships', label: `Partnerships (${partnerships.length})`, icon: Handshake },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'transparency', label: 'Transparency', icon: Info },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(item.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'koraa-inset text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: GLOBAL MARKETPLACE */}
      {subTab === 'marketplace' && (
        <BusinessMarketplace
          listings={listings}
          businesses={businesses}
          orders={orders}
          myBusinesses={myBusinesses}
          currentUserId={currentUserId}
          userCountry={userCountry}
          userTimezone={userTimezone}
          onRequireSignIn={onRequireSignIn}
          onCreateListing={onCreateListing}
          onUpdateListingStatus={onUpdateListingStatus}
          onPlaceOrders={onPlaceOrders}
          onUpdateOrderStatus={onUpdateOrderStatus}
          onContactBusiness={onContactBusiness}
          onViewBusiness={(biz) => {
            handleSelectBusinessAndTrackVisit(biz);
            setSubTab('businesses');
          }}
          onReportListing={(listing, reason) => onReportEntity('listing', listing.id, reason)}
          onOpenBusinessTab={() => setSubTab('businesses')}
        />
      )}

      {/* TAB 2: BUSINESS ACCOUNTS & STOREFRONTS */}
      {subTab === 'businesses' && (
        <BusinessStorefronts
          businesses={businesses}
          myBusinesses={myBusinesses}
          listings={listings}
          reviewsByBusiness={reviewsByBusiness}
          followedBusinessIds={followedBusinessIds}
          selectedBusiness={selectedBusiness}
          currentUserId={currentUserId}
          userCountry={userCountry}
          userTimezone={userTimezone}
          onRequireSignIn={onRequireSignIn}
          onSelectBusiness={handleSelectBusinessAndTrackVisit}
          onCreateOrUpdateBusiness={onCreateOrUpdateBusiness}
          onRequestVerification={onRequestBusinessVerification}
          onToggleFollowBusiness={onToggleFollowBusiness}
          onSubmitBusinessReview={onSubmitBusinessReview}
          onContactBusiness={onContactBusiness}
          onReportBusiness={(biz, reason) => onReportEntity('business', biz.id, reason)}
        />
      )}

      {/* TAB 3: ADVERTISING SYSTEM */}
      {subTab === 'advertising' && (
        <div className="space-y-6">
          <section className="koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Commercial Ad Ledger Isolation &amp; Admin Review</span>
              </div>
              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                Billed Spend: {formatMoney(0, budgetCurrency)} (Ad Billing Gateway Pending)
              </span>
            </div>

            {segregatedDailyBudgets.length === 0 ? (
              <div className="koraa-inset rounded-xl p-3 text-xs text-zinc-500">
                No active ad budgets configured yet. All campaign currencies remain strictly segregated.
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {segregatedDailyBudgets.map((row) => (
                  <div key={row.currency} className="koraa-inset rounded-xl p-3 space-y-1">
                    <div className="text-zinc-500 font-medium">
                      Daily Budget ({row.currency} · {row.campaignCount})
                    </div>
                    <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                      {formatMoney(row.dailyBudgetSum, row.currency)}
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      Billed Spend: {formatMoney(0, row.currency)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Campaign Builder */}
            <section className="lg:col-span-6 koraa-surface rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Create Targeted Advertisement</span>
              </h2>

              <form onSubmit={handleAdSubmit} className="space-y-3.5 text-xs">
                {myBusinesses.length > 0 && (
                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Link Storefront (Optional)
                    </span>
                    <select
                      aria-label="Linked Business Storefront"
                      value={adBizId}
                      onChange={(e) => setAdBizId(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-3 font-medium"
                    >
                      <option value="">Custom Brand Name</option>
                      {myBusinesses.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.country})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {!selectedAdBiz && (
                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Business or Brand Name
                    </span>
                    <input
                      type="text"
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      maxLength={80}
                      required={!selectedAdBiz}
                      placeholder="e.g. Eko Sound Collective"
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-3.5 text-sm"
                    />
                  </label>
                )}

                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Ad Headline / Promotional Copy
                  </span>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    maxLength={160}
                    required
                    placeholder="e.g. Lagos Streetwear Pop-Up Weekend — Worldwide Shipping"
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3.5 text-sm"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">Ad Format</span>
                    <select
                      aria-label="Ad Format"
                      value={mediaKind}
                      onChange={(e) => setMediaKind(e.target.value as AdMediaKind)}
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-2.5 font-medium"
                    >
                      <option value="image">Image Advertisement</option>
                      <option value="video">Video Advertisement</option>
                      <option value="sponsored_post">Sponsored Post</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Campaign Objective
                    </span>
                    <select
                      aria-label="Campaign Objective"
                      value={objective}
                      onChange={(e) =>
                        setObjective(
                          e.target.value as 'reach' | 'traffic' | 'conversions' | 'community'
                        )
                      }
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-2.5 font-medium"
                    >
                      {(Object.keys(OBJECTIVE_LABELS) as Array<keyof typeof OBJECTIVE_LABELS>).map(
                        (obj) => (
                          <option key={obj} value={obj}>
                            {OBJECTIVE_LABELS[obj]}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                </div>

                {/* Creative Media Attachment */}
                <div className="koraa-inset rounded-xl p-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="min-h-[36px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Image / Short Video</span>
                      <input
                        type="file"
                        accept="image/*,video/mp4,video/webm"
                        onChange={handleAdMediaUpload}
                        className="hidden"
                      />
                    </label>
                    {AD_MEDIA_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setMediaUrl(p.url)}
                        className={`min-h-[34px] px-2.5 rounded-lg font-medium ${
                          mediaUrl === p.url
                            ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                            : 'bg-white dark:bg-[#141923] border border-zinc-200 dark:border-white/10'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="url"
                    value={mediaUrl.startsWith('data:') ? '' : mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="Or paste HTTPS creative image or .mp4 URL"
                    className="w-full min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3"
                  />
                  {mediaErr && <p className="text-rose-600">{mediaErr}</p>}
                </div>

                {/* International Targeting */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Primary Region
                    </span>
                    <select
                      aria-label="Primary Region"
                      value={targetRegion}
                      onChange={(e) => setTargetRegion(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-2.5 font-medium"
                    >
                      <option value="Nigeria">Nigeria</option>
                      <option value="West Africa">West Africa</option>
                      <option value="East Africa">East Africa</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="United States">United States</option>
                      <option value="Global">Global</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Target Countries
                    </span>
                    <input
                      type="text"
                      maxLength={120}
                      value={targetCountries}
                      onChange={(e) => setTargetCountries(e.target.value)}
                      placeholder="Nigeria, Ghana, UK"
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-3"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">Language</span>
                    <input
                      type="text"
                      maxLength={64}
                      value={targetLanguage}
                      onChange={(e) => setTargetLanguage(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">Interests</span>
                    <input
                      type="text"
                      maxLength={120}
                      value={targetInterests}
                      onChange={(e) => setTargetInterests(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Age Eligibility
                    </span>
                    <select
                      aria-label="Age Eligibility"
                      value={targetAgeRange}
                      onChange={(e) => setTargetAgeRange(e.target.value as AdAgeRange)}
                      className="w-full min-h-[40px] rounded-xl koraa-inset px-2 font-medium"
                    >
                      {AD_AGE_RANGES.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <input
                  type="text"
                  maxLength={160}
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  placeholder="Audience summary note..."
                  className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                />

                <div className="grid grid-cols-3 gap-2">
                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">Currency</span>
                    <select
                      aria-label="Budget Currency"
                      value={budgetCurrency}
                      onChange={(e) => setBudgetCurrency(e.target.value as CurrencyCode)}
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-2.5 font-semibold"
                    >
                      {CURRENCY_CODES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Daily Budget
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={dailyBudget}
                      onChange={(e) => setDailyBudget(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-3 font-mono-tabular"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Duration (Days)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={durationDays}
                      onChange={(e) => setDurationDays(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl koraa-inset px-3 font-mono-tabular"
                    />
                  </label>
                </div>

                <div className="koraa-inset rounded-xl p-3 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Planned Campaign Total ({daysVal}d):
                  </span>
                  <span className="font-mono-tabular font-bold text-zinc-950 dark:text-zinc-100">
                    {formatMoney(totalBudgetVal, budgetCurrency)}
                  </span>
                </div>

                <div className="koraa-inset rounded-xl p-3 flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <Building2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>
                    Campaigns enter <strong>Pending Admin Review</strong>. Once approved by Koraa Admin, your Sponsored promotion renders live in the Social Feed with tracked impressions &amp; clicks.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold transition-colors"
                >
                  {currentUserId
                    ? saving
                      ? 'Submitting Campaign...'
                      : 'Submit Ad Campaign for Review'
                    : 'Sign in to Create Campaign'}
                </button>
              </form>
            </section>

            {/* Live Sponsored Preview & My Campaigns */}
            <div className="lg:col-span-6 space-y-5">
              <section className="koraa-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    <span>Live Feed &ldquo;Sponsored&rdquo; Preview</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold text-[10px]">
                    Sponsored · {mediaKind.replace('_', ' ')}
                  </span>
                </div>

                <div className="koraa-inset rounded-xl overflow-hidden">
                  {mediaUrl && (
                    <div className="max-h-52 bg-black overflow-hidden">
                      {isVideoMediaUrl(mediaUrl) || mediaKind === 'video' ? (
                        <video
                          src={mediaUrl}
                          controls
                          playsInline
                          className="w-full max-h-52 object-cover"
                        />
                      ) : (
                        <SafeImage
                          src={mediaUrl}
                          alt="Ad preview creative"
                          className="w-full max-h-52 object-cover"
                        />
                      )}
                    </div>
                  )}
                  <div className="p-4 space-y-1.5">
                    <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                      {effectiveAdBizName || 'Your Business Name'}
                    </div>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {headline.trim() ||
                        'Your promotional headline will display clearly marked as Sponsored across Nigerian and global feeds.'}
                    </p>
                    <div className="text-[11px] font-mono-tabular text-emerald-700 dark:text-emerald-400 pt-1 inline-flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5" />
                      <span>
                        {targetCountries || targetRegion} · {targetLanguage} ·{' '}
                        {formatMoney(budgetVal, budgetCurrency)}/day
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              <section className="koraa-surface rounded-2xl p-5 space-y-3.5">
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>My Ad Campaigns &amp; Metrics ({myAdCampaigns.length})</span>
                </h2>

                {myAdCampaigns.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    No campaigns submitted yet. Use the builder to create an image, video, or sponsored post ad.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myAdCampaigns.map((ad) => {
                      const impr = ad.impressionsCount || 0;
                      const clicks = ad.clicksCount || 0;
                      const ctr = impr > 0 ? ((clicks / impr) * 100).toFixed(1) : '0.0';
                      const isApproved = ad.approvalStatus === 'approved';
                      return (
                        <div key={ad.id} className="koraa-inset rounded-xl p-3.5 space-y-2 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                                {ad.businessName}
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {(ad.mediaKind || 'sponsored_post').replace('_', ' ')} ·{' '}
                                {ad.targetCountries || ad.targetRegion} · {ad.targetLanguage || 'English'}
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-semibold ${
                                ad.status === 'active_approved'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : ad.approvalStatus === 'rejected'
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {ad.status === 'active_approved'
                                ? 'Live Sponsored'
                                : ad.approvalStatus === 'rejected'
                                ? 'Rejected'
                                : ad.status === 'paused'
                                ? 'Paused'
                                : ad.status === 'archived'
                                ? 'Archived'
                                : 'Pending Admin Review'}
                            </span>
                          </div>

                          <p className="text-zinc-700 dark:text-zinc-300">{ad.headline}</p>
                          {ad.approvalNote && (
                            <p className="text-[11px] text-zinc-500">
                              Admin Note: {ad.approvalNote}
                            </p>
                          )}

                          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-zinc-200/60 dark:border-white/[0.06] text-[11px] font-mono-tabular">
                            <div>
                              <span className="text-zinc-500 block">Daily</span>
                              <span className="font-bold">
                                {formatMoney(ad.dailyBudget, ad.budgetCurrency)}
                              </span>
                            </div>
                            <div>
                              <span className="text-zinc-500 block">Impr.</span>
                              <span className="font-bold">{impr}</span>
                            </div>
                            <div>
                              <span className="text-zinc-500 block">Clicks</span>
                              <span className="font-bold">
                                {clicks} ({ctr}%)
                              </span>
                            </div>
                            <div>
                              <span className="text-zinc-500 block">Billed</span>
                              <span className="font-bold">
                                {formatMoney(0, ad.budgetCurrency)}
                              </span>
                            </div>
                          </div>

                          {ad.status !== 'archived' && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {ad.status === 'paused' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onUpdateAdCampaignStatus(
                                      ad.id,
                                      isApproved ? 'active_approved' : 'draft_integration_required'
                                    )
                                  }
                                  className="min-h-[34px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  <span>{isApproved ? 'Resume Live Sponsored' : 'Resume Draft'}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void onUpdateAdCampaignStatus(ad.id, 'paused')}
                                  className="min-h-[34px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <PauseCircle className="w-3.5 h-3.5" />
                                  <span>Pause</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void onUpdateAdCampaignStatus(ad.id, 'archived')}
                                className="min-h-[34px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1"
                              >
                                <Archive className="w-3.5 h-3.5" />
                                <span>Archive</span>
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
          </div>
        </div>
      )}

      {/* TAB 4: CREATOR & BRAND PARTNERSHIPS */}
      {subTab === 'partnerships' && (
        <BusinessPartnerships
          partnerships={partnerships}
          applications={partnershipApps}
          myBusinesses={myBusinesses}
          currentUserId={currentUserId}
          onRequireSignIn={onRequireSignIn}
          onCreatePartnership={onCreatePartnership}
          onUpdatePartnershipVisibility={onUpdatePartnershipVisibility}
          onApplyPartnership={onApplyPartnership}
          onSubmitDeliverable={onSubmitPartnershipDeliverable}
          onUpdatePartnershipApp={onUpdatePartnershipApp}
          onOpenStorefronts={() => setSubTab('businesses')}
        />
      )}

      {/* TAB 5: REAL BUSINESS ANALYTICS */}
      {subTab === 'analytics' && (
        <BusinessAnalytics
          myBusinesses={myBusinesses}
          allBusinesses={businesses}
          listings={listings}
          orders={orders}
          adCampaigns={adCampaigns}
          partnerships={partnerships}
          partnershipApps={partnershipApps}
          currentUserId={currentUserId}
          onOpenStorefronts={() => setSubTab('businesses')}
        />
      )}

      {/* TAB 6: COMMERCIAL TRANSPARENCY & READINESS */}
      {subTab === 'transparency' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="koraa-surface rounded-2xl p-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Working Features (Live in Firestore)</span>
            </div>
            <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
              <li>• Business account creation, editing, country/currency/timezone selection, opening hours, and auto-reply settings.</li>
              <li>• Public business storefronts, customer follow/unfollow, visit tracking, and 1-per-user verified customer reviews.</li>
              <li>• Multi-currency product &amp; service listings ({CURRENCY_CODES.join(', ')}).</li>
              <li>• Cart grouped strictly by Seller + Currency with live seller/buyer order reservation workflows.</li>
              <li>• Targeted image/video/sponsored-post ad drafts, Admin approval queue, and live Sponsored feed tracking (impressions, clicks, CTR).</li>
              <li>• Brand Partnership briefs, creator applications with agreement consent, and deliverable link verification.</li>
              <li>• Real storefront analytics, date filtering, and CSV report downloads.</li>
              <li>• Direct customer-to-business inquiries in Koraa Messaging plus Admin verification &amp; safety reports.</li>
            </ul>
          </section>

          <section className="koraa-surface rounded-2xl p-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
              <Film className="w-4 h-4" />
              <span>Demonstration &amp; Showcase Previews</span>
            </div>
            <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
              <li>• Curated Editorial Showcase storefronts &amp; catalog items labeled <strong>Showcase Preview</strong> so visitors can explore the marketplace before registering.</li>
              <li>• Showcase previews are local read-only examples—real purchases, reviews, and follows target verified Firestore-backed businesses.</li>
              <li>• Ad Spend &ldquo;Billed Spend&rdquo; displays 0 until external invoicing webhooks are wired, so no fake billing charges ever appear.</li>
            </ul>
          </section>

          <section className="koraa-surface rounded-2xl p-5 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-400">
              <Flag className="w-4 h-4" />
              <span>External Services Required for Live Settlement</span>
            </div>
            <ul className="space-y-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
              <li>• <strong>Merchant Checkout Processing:</strong> Paystack / Flutterwave (NGN, GHS, KES, ZAR) &amp; Stripe Connect (USD, GBP, EUR) server webhooks to process card/bank payments automatically.</li>
              <li>• <strong>Logistics &amp; Shipping Labels:</strong> External courier APIs (DHL, GIG Logistics, Sendbox, FedEx) for live shipping quotes and waybill tracking.</li>
              <li>• <strong>Automated Ad Billing &amp; Escrow Payouts:</strong> Server-side commercial invoicing &amp; KYC escrow release pipelines before charging advertiser cards or settling brand sponsorship fees automatically.</li>
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};
