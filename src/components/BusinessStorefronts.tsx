import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Clock,
  ExternalLink,
  Flag,
  Globe,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { CURRENCY_CODES, formatMoney } from '../data/i18n';
import { ASSET_IMAGES } from '../data/showcase';
import { compressImageToDataUrl, sanitizeHandle } from '../lib/firebase';
import {
  BUSINESS_INDUSTRIES,
  formatBusinessRating,
  sanitizeHttpUrl,
} from '../lib/business';
import {
  BusinessAccountItem,
  BusinessReviewItem,
  CurrencyCode,
  MarketplaceListingItem,
} from '../types';
import { SafeImage } from './SafeImage';

interface BusinessStorefrontsProps {
  businesses: BusinessAccountItem[];
  myBusinesses: BusinessAccountItem[];
  listings: MarketplaceListingItem[];
  reviewsByBusiness: Record<string, BusinessReviewItem[]>;
  followedBusinessIds: Set<string>;
  selectedBusiness: BusinessAccountItem | null;
  currentUserId: string | null;
  userCountry?: string;
  userTimezone?: string;
  onRequireSignIn: () => void;
  onSelectBusiness: (business: BusinessAccountItem | null) => void;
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
  onRequestVerification: (business: BusinessAccountItem) => Promise<void>;
  onToggleFollowBusiness: (business: BusinessAccountItem) => Promise<void>;
  onSubmitBusinessReview: (input: {
    business: BusinessAccountItem;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onContactBusiness: (business: BusinessAccountItem, contextNote?: string) => Promise<void>;
  onReportBusiness: (business: BusinessAccountItem, reason: string) => Promise<void>;
}

export const BusinessStorefronts: React.FC<BusinessStorefrontsProps> = ({
  businesses,
  myBusinesses,
  listings,
  reviewsByBusiness,
  followedBusinessIds,
  selectedBusiness,
  currentUserId,
  userCountry,
  userTimezone,
  onRequireSignIn,
  onSelectBusiness,
  onCreateOrUpdateBusiness,
  onRequestVerification,
  onToggleFollowBusiness,
  onSubmitBusinessReview,
  onContactBusiness,
  onReportBusiness,
}) => {
  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBiz, setEditingBiz] = useState<BusinessAccountItem | null>(null);

  // Business form state
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [industry, setIndustry] = useState<string>(BUSINESS_INDUSTRIES[0]);
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState(ASSET_IMAGES.lagosStudio);
  const [country, setCountry] = useState(userCountry || 'Nigeria');
  const [city, setCity] = useState('Lagos');
  const [address, setAddress] = useState('');
  const [timezone, setTimezone] = useState(
    userTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos'
  );
  const [currency, setCurrency] = useState<CurrencyCode>('NGN');
  const [contactInfo, setContactInfo] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [openingHours, setOpeningHours] = useState('Mon–Sat 09:00–18:00');
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(true);
  const [autoReplyMessage, setAutoReplyMessage] = useState(
    'Thanks for messaging us on Koraa! Our team replies within 2 business hours.'
  );
  const [visibility, setVisibility] = useState<'public' | 'paused'>('public');
  const [mediaErr, setMediaErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Review & Report inside modal
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reportingBiz, setReportingBiz] = useState<BusinessAccountItem | null>(null);
  const [reportReason, setReportReason] = useState('');

  const openEditor = (biz?: BusinessAccountItem) => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (biz) {
      setEditingBiz(biz);
      setName(biz.name);
      setHandle(biz.handle);
      setIndustry(biz.industry);
      setDescription(biz.description);
      setLogoUrl(biz.logoUrl || '');
      setCoverUrl(biz.coverUrl || ASSET_IMAGES.lagosStudio);
      setCountry(biz.country);
      setCity(biz.city);
      setAddress(biz.address || '');
      setTimezone(biz.timezone);
      setCurrency(biz.currency);
      setContactInfo(biz.contactInfo);
      setWebsiteUrl(biz.websiteUrl || '');
      setOpeningHours(biz.openingHours || 'Mon–Sat 09:00–18:00');
      setAutoReplyEnabled(biz.autoReplyEnabled);
      setAutoReplyMessage(biz.autoReplyMessage || '');
      setVisibility(biz.visibility);
    } else {
      setEditingBiz(null);
      setName('');
      setHandle('');
      setIndustry(BUSINESS_INDUSTRIES[0]);
      setDescription('');
      setLogoUrl('');
      setCoverUrl(ASSET_IMAGES.lagosStudio);
      setCountry(userCountry || 'Nigeria');
      setCity('Lagos');
      setAddress('');
      setTimezone(userTimezone || 'Africa/Lagos');
      setCurrency('NGN');
      setContactInfo('');
      setWebsiteUrl('');
      setOpeningHours('Mon–Sat 09:00–18:00');
      setAutoReplyEnabled(true);
      setAutoReplyMessage(
        'Thanks for messaging us on Koraa! Our support desk responds during business hours.'
      );
      setVisibility('public');
    }
    setMediaErr(null);
    setEditorOpen(true);
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    setSaving(true);
    try {
      await onCreateOrUpdateBusiness({
        existingId: editingBiz?.id,
        name: name.trim(),
        handle: sanitizeHandle(handle || name, 'koraa.biz'),
        industry,
        description: description.trim(),
        logoUrl,
        coverUrl,
        country: country.trim(),
        city: city.trim(),
        address: address.trim(),
        timezone: timezone.trim(),
        currency,
        contactInfo: contactInfo.trim(),
        websiteUrl: websiteUrl.trim(),
        openingHours: openingHours.trim(),
        autoReplyEnabled,
        autoReplyMessage: autoReplyMessage.trim(),
        visibility,
      });
      setEditorOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const filteredBusinesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return businesses.filter((b) => {
      if (b.visibility !== 'public' && b.ownerId !== currentUserId) return false;
      if (industryFilter !== 'All' && b.industry !== industryFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.handle.toLowerCase().includes(q) ||
        b.industry.toLowerCase().includes(q) ||
        b.country.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q)
      );
    });
  }, [businesses, search, industryFilter, currentUserId]);

  const selectedReviews = selectedBusiness ? reviewsByBusiness[selectedBusiness.id] || [] : [];
  const selectedListings = useMemo(
    () =>
      selectedBusiness
        ? listings.filter(
            (l) => l.businessId === selectedBusiness.id && l.visibility === 'public'
          )
        : [],
    [selectedBusiness, listings]
  );
  const alreadyReviewedSelected = Boolean(
    currentUserId && selectedReviews.some((r) => r.authorId === currentUserId)
  );
  const safeSelectedWebsite = sanitizeHttpUrl(selectedBusiness?.websiteUrl);

  return (
    <div className="space-y-6">
      {/* My Registered Businesses Panel */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Store className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>My Business Storefronts ({myBusinesses.length})</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Create your official commercial profile with country, currency, opening hours, customer auto-reply, and verification badge request.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openEditor()}
            className="min-h-[42px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Register Business Account</span>
          </button>
        </div>

        {myBusinesses.length === 0 ? (
          <div className="koraa-inset rounded-xl p-4 text-xs text-zinc-600 dark:text-zinc-400">
            You do not have a registered Business Account yet. Register a storefront to publish Marketplace listings, run ads, and host creator partnerships.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {myBusinesses.map((biz) => (
              <div key={biz.id} className="koraa-inset rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-zinc-200 dark:bg-white/10 shrink-0">
                      <SafeImage
                        src={biz.logoUrl}
                        alt={biz.name}
                        className="w-full h-full object-cover"
                        fallbackLabel={biz.name.slice(0, 2).toUpperCase()}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-zinc-950 dark:text-zinc-100 truncate flex items-center gap-1">
                        <span>{biz.name}</span>
                        {biz.verificationStatus === 'verified' && (
                          <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        @{biz.handle} · {biz.industry} · {biz.city}, {biz.country} ({biz.currency})
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                      biz.verificationStatus === 'verified'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : biz.verificationStatus === 'suspended'
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {biz.verificationStatus.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="flex flex-wrap gap-3 text-[11px] font-mono-tabular text-zinc-600 dark:text-zinc-400">
                  <span>{biz.followersCount} followers</span>
                  <span>{biz.visitsCount} visits</span>
                  <span>
                    ★ {formatBusinessRating(biz.ratingSum, biz.ratingCount)} ({biz.ratingCount})
                  </span>
                  <span>Auto-reply: {biz.autoReplyEnabled ? 'ON' : 'OFF'}</span>
                </div>

                {biz.verificationNote && (
                  <div className="text-[11px] text-zinc-500">Admin note: {biz.verificationNote}</div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openEditor(biz)}
                    className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                  >
                    Edit Storefront &amp; Hours
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectBusiness(biz)}
                    className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                  >
                    Preview Public Page
                  </button>
                  {biz.verificationStatus === 'unverified' && (
                    <button
                      type="button"
                      onClick={() => void onRequestVerification(biz)}
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-700 text-white font-semibold"
                    >
                      Submit for Verification
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Global Business Directory */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
            Global Business Directory ({filteredBusinesses.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search brands or cities..."
                className="min-h-[38px] rounded-xl koraa-inset pl-8 pr-3 text-xs"
              />
            </div>
            <select
              aria-label="Filter by industry"
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              className="min-h-[38px] rounded-xl koraa-inset px-2.5 text-xs"
            >
              <option value="All">All Industries</option>
              {BUSINESS_INDUSTRIES.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredBusinesses.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4">
            No registered businesses match this search yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredBusinesses.map((biz) => {
              const following = followedBusinessIds.has(biz.id);
              const isOwn = biz.ownerId === currentUserId;
              return (
                <article
                  key={biz.id}
                  className="koraa-inset rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="h-24 bg-zinc-200 dark:bg-black/40 relative">
                      <SafeImage
                        src={biz.coverUrl || ASSET_IMAGES.lagosStudio}
                        alt={biz.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 pt-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl overflow-hidden border border-zinc-200 dark:border-white/10 shrink-0 bg-white dark:bg-zinc-900">
                            <SafeImage
                              src={biz.logoUrl}
                              alt={biz.name}
                              className="w-full h-full object-cover"
                              fallbackLabel={biz.name.slice(0, 2).toUpperCase()}
                            />
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectBusiness(biz)}
                              className="text-sm font-bold text-zinc-950 dark:text-zinc-50 hover:underline flex items-center gap-1 truncate"
                            >
                              <span className="truncate">{biz.name}</span>
                              {biz.verificationStatus === 'verified' && (
                                <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              )}
                            </button>
                            <div className="text-[11px] text-zinc-500 truncate">
                              {biz.industry} · {biz.currency}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono-tabular font-bold text-amber-600 shrink-0">
                          ★ {formatBusinessRating(biz.ratingSum, biz.ratingCount)}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                        {biz.description}
                      </p>

                      <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {biz.city}, {biz.country} · {biz.followersCount} followers
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectBusiness(biz)}
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-semibold"
                    >
                      Open Storefront
                    </button>
                    {!isOwn && (
                      <button
                        type="button"
                        onClick={() => void onToggleFollowBusiness(biz)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 ${
                          following
                            ? 'border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                            : 'bg-emerald-700 text-white'
                        }`}
                      >
                        {following ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                        <span>{following ? 'Following' : 'Follow'}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* BUSINESS ACCOUNT EDITOR MODAL */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-2xl koraa-surface rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {editingBiz ? `Edit ${editingBiz.name}` : 'Create Global Business Account'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBusiness} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Business Name</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Adire Atelier Lagos"
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Store Handle</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="e.g. adire.atelier"
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Industry</span>
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-2.5"
                  >
                    {BUSINESS_INDUSTRIES.map((ind) => (
                      <option key={ind} value={ind}>
                        {ind}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Primary Currency
                  </span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-2.5 font-semibold"
                  >
                    {CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">Description</span>
                <textarea
                  rows={2}
                  required
                  minLength={4}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your products, global shipping reach, and brand story..."
                  className="w-full rounded-xl koraa-inset px-3 py-2"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Country</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={64}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">City</span>
                  <input
                    type="text"
                    required
                    minLength={1}
                    maxLength={80}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Timezone</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={64}
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Contact Email / Support Line
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={140}
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="hello@brand.com · +234..."
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Website URL (Optional https://)
                  </span>
                  <input
                    type="url"
                    maxLength={200}
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://yourstore.example"
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Physical Address / District (Optional)
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Victoria Island, Lagos"
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Opening Hours</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={openingHours}
                    onChange={(e) => setOpeningHours(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                  />
                </label>
              </div>

              <div className="koraa-inset rounded-xl p-3 space-y-2">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoReplyEnabled}
                    onChange={(e) => setAutoReplyEnabled(e.target.checked)}
                    className="rounded"
                  />
                  <span>Enable Customer Auto-Reply Greeting in Business Inquiries</span>
                </label>
                {autoReplyEnabled && (
                  <input
                    type="text"
                    maxLength={300}
                    value={autoReplyMessage}
                    onChange={(e) => setAutoReplyMessage(e.target.value)}
                    placeholder="Auto-reply message..."
                    className="w-full min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Logo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        setLogoUrl(await compressImageToDataUrl(file, 480, 120000));
                      } catch (err) {
                        setMediaErr(err instanceof Error ? err.message : 'Logo upload failed');
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <label className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Cover</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        setCoverUrl(await compressImageToDataUrl(file, 960, 160000));
                      } catch (err) {
                        setMediaErr(err instanceof Error ? err.message : 'Cover upload failed');
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <select
                  aria-label="Storefront visibility"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'paused')}
                  className="min-h-[38px] rounded-xl koraa-inset px-2.5 ml-auto"
                >
                  <option value="public">Public Storefront</option>
                  <option value="paused">Paused (Owner Only)</option>
                </select>
              </div>
              {mediaErr && <p className="text-rose-600">{mediaErr}</p>}

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold"
              >
                {saving
                  ? 'Saving Business Account...'
                  : editingBiz
                  ? 'Save Business Updates'
                  : 'Create Business Account'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PUBLIC STOREFRONT MODAL */}
      {selectedBusiness && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-3xl koraa-surface rounded-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="relative h-36 bg-zinc-200 dark:bg-black/40">
              <SafeImage
                src={selectedBusiness.coverUrl || ASSET_IMAGES.lagosStudio}
                alt={selectedBusiness.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => onSelectBusiness(null)}
                aria-label="Close storefront"
                className="absolute top-3 right-3 min-h-[38px] min-w-[38px] rounded-xl bg-black/65 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-white dark:border-zinc-900 bg-zinc-100 shrink-0 -mt-10 relative z-10 shadow-md">
                    <SafeImage
                      src={selectedBusiness.logoUrl}
                      alt={selectedBusiness.name}
                      className="w-full h-full object-cover"
                      fallbackLabel={selectedBusiness.name.slice(0, 2).toUpperCase()}
                    />
                  </div>
                  <div>
                    <div className="text-lg font-display font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-1.5">
                      <span>{selectedBusiness.name}</span>
                      {selectedBusiness.verificationStatus === 'verified' && (
                        <BadgeCheck className="w-4 h-4 text-emerald-600" />
                      )}
                    </div>
                    <div className="text-zinc-500">
                      @{selectedBusiness.handle} · {selectedBusiness.industry} ·{' '}
                      {selectedBusiness.city}, {selectedBusiness.country} ({selectedBusiness.currency})
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedBusiness.ownerId !== currentUserId && (
                    <>
                      <button
                        type="button"
                        onClick={() => void onToggleFollowBusiness(selectedBusiness)}
                        className={`min-h-[38px] px-3.5 rounded-xl font-semibold inline-flex items-center gap-1.5 ${
                          followedBusinessIds.has(selectedBusiness.id)
                            ? 'koraa-inset text-zinc-800 dark:text-zinc-200'
                            : 'bg-emerald-700 text-white'
                        }`}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>
                          {followedBusinessIds.has(selectedBusiness.id) ? 'Following' : 'Follow'} (
                          {selectedBusiness.followersCount})
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectBusiness(null);
                          void onContactBusiness(selectedBusiness);
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 font-semibold inline-flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message Business</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setReportingBiz(selectedBusiness)}
                        aria-label="Report business"
                        className="min-h-[38px] min-w-[38px] rounded-xl border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-500 hover:text-rose-600"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                {selectedBusiness.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="koraa-inset rounded-xl p-3 space-y-0.5">
                  <div className="text-zinc-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Opening Hours ({selectedBusiness.timezone})</span>
                  </div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedBusiness.openingHours || 'Mon–Sat 09:00–18:00'}
                  </div>
                </div>
                <div className="koraa-inset rounded-xl p-3 space-y-0.5">
                  <div className="text-zinc-500 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verification &amp; Contact</span>
                  </div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {selectedBusiness.verificationStatus.replace(/_/g, ' ')} ·{' '}
                    {selectedBusiness.contactInfo}
                  </div>
                </div>
                <div className="koraa-inset rounded-xl p-3 space-y-0.5">
                  <div className="text-zinc-500 flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Storefront Metrics &amp; Web</span>
                  </div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center justify-between gap-2">
                    <span>
                      ★ {formatBusinessRating(selectedBusiness.ratingSum, selectedBusiness.ratingCount)} (
                      {selectedBusiness.ratingCount}) · {selectedBusiness.visitsCount} visits
                    </span>
                    {safeSelectedWebsite && (
                      <a
                        href={safeSelectedWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-0.5 hover:underline"
                      >
                        <span>Site</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Listings by this Business */}
              <div className="space-y-2">
                <h4 className="font-display text-sm font-bold">
                  Products &amp; Services ({selectedListings.length})
                </h4>
                {selectedListings.length === 0 ? (
                  <p className="text-zinc-500">No active marketplace listings published yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedListings.map((l) => (
                      <div key={l.id} className="koraa-inset rounded-xl p-3 flex justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{l.title}</div>
                          <div className="text-[11px] text-zinc-500 truncate">{l.category}</div>
                        </div>
                        <div className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                          {formatMoney(l.price, l.currency)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Customer Reviews (Spam Protected: 1 per userId, owner blocked) */}
              <div className="space-y-3 border-t border-zinc-200/70 dark:border-white/10 pt-4">
                <h4 className="font-display text-sm font-bold flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-500" />
                  <span>Customer Reviews ({selectedReviews.length})</span>
                </h4>

                {currentUserId &&
                  selectedBusiness.ownerId !== currentUserId &&
                  !alreadyReviewedSelected && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!reviewComment.trim()) return;
                        setReviewSaving(true);
                        try {
                          await onSubmitBusinessReview({
                            business: selectedBusiness,
                            rating: reviewRating,
                            comment: reviewComment.trim(),
                          });
                          setReviewComment('');
                        } finally {
                          setReviewSaving(false);
                        }
                      }}
                      className="koraa-inset rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold mr-1">Your Rating:</span>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            aria-label={`Rate ${star} stars`}
                            className="p-1"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= reviewRating
                                  ? 'text-amber-500 fill-current'
                                  : 'text-zinc-400'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          minLength={5}
                          maxLength={400}
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="Share honest feedback about product quality, delivery, or service..."
                          className="flex-1 min-h-[38px] rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3"
                        />
                        <button
                          type="submit"
                          disabled={reviewSaving}
                          className="min-h-[38px] px-4 rounded-lg bg-emerald-700 text-white font-semibold"
                        >
                          {reviewSaving ? 'Saving...' : 'Post Review'}
                        </button>
                      </div>
                    </form>
                  )}

                {selectedReviews.length === 0 ? (
                  <p className="text-zinc-500">No customer reviews yet.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedReviews.map((rev) => (
                      <div key={rev.id} className="koraa-inset rounded-xl p-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{rev.authorName}</span>
                          <span className="text-amber-500 font-bold">
                            {'★'.repeat(rev.rating)} ({rev.rating}/5)
                          </span>
                        </div>
                        <p className="text-zinc-700 dark:text-zinc-300">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REPORT BUSINESS MODAL */}
      {reportingBiz && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>Report Business: {reportingBiz.name}</span>
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!reportReason.trim()) return;
                await onReportBusiness(reportingBiz, reportReason.trim());
                setReportingBiz(null);
                setReportReason('');
              }}
              className="space-y-3"
            >
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={400}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe impersonation, fraud, or policy violation..."
                className="w-full rounded-xl koraa-inset p-3 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportingBiz(null)}
                  className="min-h-[40px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-rose-700 text-white text-xs font-semibold"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
