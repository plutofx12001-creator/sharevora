import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Handshake,
  Plus,
  Send,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { CURRENCY_CODES, formatMoney } from '../data/i18n';
import { PARTNERSHIP_CATEGORY_LABELS, sanitizeHttpUrl } from '../lib/business';
import {
  BrandPartnershipCategory,
  BrandPartnershipItem,
  BusinessAccountItem,
  CurrencyCode,
  PartnershipApplicationItem,
} from '../types';

interface BusinessPartnershipsProps {
  partnerships: BrandPartnershipItem[];
  applications: PartnershipApplicationItem[];
  myBusinesses: BusinessAccountItem[];
  currentUserId: string | null;
  onRequireSignIn: () => void;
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
  onSubmitDeliverable: (app: PartnershipApplicationItem, deliverableUrl: string) => Promise<void>;
  onUpdatePartnershipApp: (input: {
    app: PartnershipApplicationItem;
    status: PartnershipApplicationItem['status'];
    paymentStatus: PartnershipApplicationItem['paymentStatus'];
    brandReviewNote: string;
  }) => Promise<void>;
  onOpenStorefronts: () => void;
}

export const BusinessPartnerships: React.FC<BusinessPartnershipsProps> = ({
  partnerships,
  applications,
  myBusinesses,
  currentUserId,
  onRequireSignIn,
  onCreatePartnership,
  onUpdatePartnershipVisibility,
  onApplyPartnership,
  onSubmitDeliverable,
  onUpdatePartnershipApp,
  onOpenStorefronts,
}) => {
  const [subMode, setSubMode] = useState<'creator' | 'brand'>('creator');
  const [catFilter, setCatFilter] = useState<string>('All');

  // Apply modal
  const [applyingCampaign, setApplyingCampaign] = useState<BrandPartnershipItem | null>(null);
  const [pitch, setPitch] = useState('');
  const [portfolioLink, setPortfolioLink] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [applySaving, setApplySaving] = useState(false);

  // Deliverable submission inputs keyed by application ID
  const [deliverableDrafts, setDeliverableDrafts] = useState<Record<string, string>>({});
  const [brandNotes, setBrandNotes] = useState<Record<string, string>>({});

  // Brand Publisher modal
  const [publishOpen, setPublishOpen] = useState(false);
  const [selectedBizId, setSelectedBizId] = useState(myBusinesses[0]?.id || '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BrandPartnershipCategory>('sponsored_post');
  const [description, setDescription] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [requirements, setRequirements] = useState('');
  const [targetCountries, setTargetCountries] = useState('Nigeria, Ghana, United Kingdom');
  const [deadlineLabel, setDeadlineLabel] = useState('Open for 21 days');
  const [currency, setCurrency] = useState<CurrencyCode>(myBusinesses[0]?.currency || 'NGN');
  const [compAmount, setCompAmount] = useState('75000');
  const [agreementSummary, setAgreementSummary] = useState(
    'Creator publishes original disclosure-tagged deliverables on Koraa; escrow payout is released upon verified completion.'
  );
  const [publishSaving, setPublishSaving] = useState(false);

  const visibleCampaigns = useMemo(() => {
    return partnerships.filter(
      (p) =>
        p.visibility === 'public' && (catFilter === 'All' || p.category === catFilter)
    );
  }, [partnerships, catFilter]);

  const myApplications = useMemo(
    () => (currentUserId ? applications.filter((a) => a.creatorId === currentUserId) : []),
    [applications, currentUserId]
  );

  const myBrandCampaigns = useMemo(
    () => (currentUserId ? partnerships.filter((p) => p.ownerId === currentUserId) : []),
    [partnerships, currentUserId]
  );

  const incomingBrandApps = useMemo(
    () => (currentUserId ? applications.filter((a) => a.brandOwnerId === currentUserId) : []),
    [applications, currentUserId]
  );

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!applyingCampaign || !pitch.trim() || !agreedToTerms) return;
    setApplySaving(true);
    try {
      await onApplyPartnership({
        campaign: applyingCampaign,
        pitch: pitch.trim(),
        portfolioLink: portfolioLink.trim(),
        agreedToTerms,
      });
      setApplyingCampaign(null);
      setPitch('');
      setPortfolioLink('');
      setAgreedToTerms(false);
    } finally {
      setApplySaving(false);
    }
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const biz = myBusinesses.find((b) => b.id === selectedBizId) || myBusinesses[0];
    if (!biz || !title.trim() || !description.trim() || !deliverables.trim()) return;
    setPublishSaving(true);
    try {
      await onCreatePartnership({
        business: biz,
        title: title.trim(),
        category,
        description: description.trim(),
        deliverables: deliverables.trim(),
        requirements: requirements.trim() || 'Original Koraa creator account with public portfolio.',
        targetCountries: targetCountries.trim() || 'Global',
        deadlineLabel: deadlineLabel.trim() || 'Open for 14 days',
        currency,
        compensationAmount: Math.max(1, Number(compAmount) || 1000),
        agreementSummary: agreementSummary.trim(),
      });
      setPublishOpen(false);
      setTitle('');
      setDescription('');
      setDeliverables('');
      setRequirements('');
    } finally {
      setPublishSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Role Switch */}
      <section className="koraa-surface rounded-2xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubMode('creator')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              subMode === 'creator'
                ? 'bg-emerald-700 text-white'
                : 'koraa-inset text-zinc-700 dark:text-zinc-300'
            }`}
          >
            <Handshake className="w-4 h-4" />
            <span>Creator Opportunities ({visibleCampaigns.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode('brand')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              subMode === 'brand'
                ? 'bg-emerald-700 text-white'
                : 'koraa-inset text-zinc-700 dark:text-zinc-300'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Manage Brand Campaigns ({myBrandCampaigns.length})</span>
          </button>
        </div>

        {myBusinesses.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              if (!selectedBizId && myBusinesses[0]) setSelectedBizId(myBusinesses[0].id);
              setPublishOpen(true);
            }}
            className="min-h-[40px] px-4 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Publish Partnership</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenStorefronts}
            className="min-h-[40px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold"
          >
            Create Business to Sponsor Creators
          </button>
        )}
      </section>

      <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-2.5 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Partnership Escrow Transparency:</strong> Brand partnerships launch in{' '}
          <strong>Awaiting Funding Escrow</strong> until commercial payment escrow is verified by Koraa Admin. Neither brands nor creators receive automated payouts without verified settlement.
        </span>
      </div>

      {/* CREATOR MODE */}
      {subMode === 'creator' && (
        <div className="space-y-5">
          {/* Category Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {['All', ...Object.keys(PARTNERSHIP_CATEGORY_LABELS)].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                  catFilter === cat
                    ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                    : 'koraa-surface text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {cat === 'All'
                  ? 'All Categories'
                  : PARTNERSHIP_CATEGORY_LABELS[cat as BrandPartnershipCategory]}
              </button>
            ))}
          </div>

          {visibleCampaigns.length === 0 ? (
            <div className="koraa-surface rounded-2xl p-8 text-center space-y-2">
              <Briefcase className="w-7 h-7 mx-auto text-zinc-400" />
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                No brand partnerships posted yet
              </p>
              <p className="text-xs text-zinc-500">
                Registered businesses can publish creator sponsorship briefs under Manage Brand Campaigns.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleCampaigns.map((camp) => {
                const alreadyApplied = myApplications.find((a) => a.campaignId === camp.id);
                const isOwn = currentUserId === camp.ownerId;
                return (
                  <article key={camp.id} className="koraa-surface rounded-2xl p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {PARTNERSHIP_CATEGORY_LABELS[camp.category]} · {camp.businessName}
                          </div>
                          <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
                            {camp.title}
                          </h3>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                            camp.fundingStatus === 'funded_by_brand_admin_verified'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {camp.fundingStatus === 'funded_by_brand_admin_verified'
                            ? 'Escrow Verified'
                            : camp.fundingStatus === 'closed'
                            ? 'Closed'
                            : 'Awaiting Escrow'}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {camp.description}
                      </p>

                      <div className="koraa-inset rounded-xl p-3 space-y-1 text-[11px]">
                        <div>
                          <strong className="text-zinc-900 dark:text-zinc-100">Deliverables:</strong>{' '}
                          {camp.deliverables}
                        </div>
                        <div>
                          <strong className="text-zinc-900 dark:text-zinc-100">Requirements:</strong>{' '}
                          {camp.requirements}
                        </div>
                        <div className="text-zinc-500">
                          Regions: {camp.targetCountries} · {camp.deadlineLabel} · {camp.applicantsCount} applicants
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] text-zinc-500">Proposed Fee</div>
                        <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                          {formatMoney(camp.compensationAmount, camp.currency)}
                        </div>
                      </div>

                      {isOwn ? (
                        <span className="text-xs font-semibold text-zinc-500">Your Campaign</span>
                      ) : alreadyApplied ? (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          Applied ({alreadyApplied.status.replace(/_/g, ' ')})
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={camp.fundingStatus === 'closed'}
                          onClick={() => {
                            if (!currentUserId) {
                              onRequireSignIn();
                              return;
                            }
                            setApplyingCampaign(camp);
                          }}
                          className="min-h-[40px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          Apply as Creator
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* My Creator Applications & Deliverable Submissions */}
          {myApplications.length > 0 && (
            <section className="koraa-surface rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
                My Creator Partnership Applications ({myApplications.length})
              </h3>
              <div className="space-y-3">
                {myApplications.map((app) => {
                  const canSubmitDeliverable =
                    app.status === 'agreement_accepted' || app.status === 'deliverable_submitted';
                  const safeDeliverable = sanitizeHttpUrl(app.deliverableUrl);
                  return (
                    <div key={app.id} className="koraa-inset rounded-xl p-4 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-zinc-950 dark:text-zinc-100">
                            {app.campaignTitle}
                          </span>{' '}
                          · <span className="text-zinc-500">{app.businessName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {app.status.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            · Payment: {app.paymentStatus.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>

                      <p className="text-zinc-600 dark:text-zinc-400">{app.pitch}</p>

                      {app.brandReviewNote && (
                        <div className="text-[11px] text-zinc-700 dark:text-zinc-300">
                          <strong>Brand Note:</strong> {app.brandReviewNote}
                        </div>
                      )}

                      {safeDeliverable && (
                        <a
                          href={safeDeliverable}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
                        >
                          <span>Submitted Deliverable Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}

                      {canSubmitDeliverable && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const url = (deliverableDrafts[app.id] || '').trim();
                            if (!sanitizeHttpUrl(url)) return;
                            await onSubmitDeliverable(app, url);
                            setDeliverableDrafts((prev) => ({ ...prev, [app.id]: '' }));
                          }}
                          className="flex flex-col sm:flex-row gap-2 pt-1"
                        >
                          <input
                            type="url"
                            required
                            value={deliverableDrafts[app.id] ?? app.deliverableUrl ?? ''}
                            onChange={(e) =>
                              setDeliverableDrafts((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="https://... deliverable URL for brand verification"
                            className="flex-1 min-h-[38px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 text-xs"
                          />
                          <button
                            type="submit"
                            className="min-h-[38px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Submit Deliverable</span>
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* BRAND OWNER MODE */}
      {subMode === 'brand' && (
        <div className="space-y-5">
          {myBrandCampaigns.length === 0 ? (
            <div className="koraa-surface rounded-2xl p-8 text-center space-y-2">
              <Users className="w-7 h-7 mx-auto text-zinc-400" />
              <p className="text-sm font-semibold">No brand sponsorship campaigns published yet</p>
              <p className="text-xs text-zinc-500">
                Publish a campaign above to collaborate with verified Nigerian and global Koraa creators.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myBrandCampaigns.map((camp) => (
                <div key={camp.id} className="koraa-surface rounded-2xl p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-zinc-950 dark:text-zinc-100">
                        {camp.title}
                      </div>
                      <div className="text-zinc-500">
                        {camp.businessName} · {formatMoney(camp.compensationAmount, camp.currency)} ·{' '}
                        {camp.applicantsCount} applicants
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdatePartnershipVisibility(
                          camp.id,
                          camp.visibility === 'public' ? 'archived' : 'public'
                        )
                      }
                      className="min-h-[34px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                    >
                      {camp.visibility === 'public' ? 'Archive' : 'Restore'}
                    </button>
                  </div>
                  <div className="text-[11px] text-amber-700 dark:text-amber-400">
                    Escrow Status: {camp.fundingStatus.replace(/_/g, ' ')}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Brand Incoming Applications Management */}
          <section className="koraa-surface rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
              Creator Applicants &amp; Deliverables ({incomingBrandApps.length})
            </h3>
            {incomingBrandApps.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No creator applications received for your campaigns yet.
              </p>
            ) : (
              <div className="space-y-3">
                {incomingBrandApps.map((app) => {
                  const safePortfolio = sanitizeHttpUrl(app.portfolioLink);
                  const safeDeliverable = sanitizeHttpUrl(app.deliverableUrl);
                  const noteDraft = brandNotes[app.id] ?? app.brandReviewNote ?? '';
                  return (
                    <div key={app.id} className="koraa-inset rounded-xl p-4 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-zinc-950 dark:text-zinc-100">
                            {app.creatorName} (@{app.creatorHandle})
                          </span>{' '}
                          · <span className="text-zinc-500">{app.campaignTitle}</span>
                        </div>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {app.status.replace(/_/g, ' ')} ·{' '}
                          {app.paymentStatus.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <p className="text-zinc-700 dark:text-zinc-300">{app.pitch}</p>

                      <div className="flex flex-wrap gap-3 text-[11px]">
                        {safePortfolio && (
                          <a
                            href={safePortfolio}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
                          >
                            <span>Creator Portfolio</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {safeDeliverable && (
                          <a
                            href={safeDeliverable}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400 font-semibold hover:underline"
                          >
                            <span>Review Submitted Deliverable</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          maxLength={240}
                          value={noteDraft}
                          onChange={(e) =>
                            setBrandNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                          }
                          placeholder="Feedback or deliverable brief note..."
                          className="flex-1 min-h-[38px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdatePartnershipApp({
                                app,
                                status: 'shortlisted',
                                paymentStatus: app.paymentStatus,
                                brandReviewNote: noteDraft || 'Shortlisted by brand team',
                              })
                            }
                            className="min-h-[38px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                          >
                            Shortlist
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdatePartnershipApp({
                                app,
                                status: 'agreement_accepted',
                                paymentStatus: app.paymentStatus,
                                brandReviewNote:
                                  noteDraft || 'Agreement accepted. Please submit deliverable link.',
                              })
                            }
                            className="min-h-[38px] px-3 rounded-lg bg-emerald-700 text-white font-semibold"
                          >
                            Accept Agreement
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdatePartnershipApp({
                                app,
                                status: 'completed',
                                paymentStatus:
                                  app.paymentStatus === 'paid_via_external_settlement'
                                    ? 'paid_via_external_settlement'
                                    : 'awaiting_escrow_release',
                                brandReviewNote:
                                  noteDraft || 'Deliverable approved; awaiting escrow settlement.',
                              })
                            }
                            className="min-h-[38px] px-3 rounded-lg bg-sky-700 text-white font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Completed</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdatePartnershipApp({
                                app,
                                status: 'declined',
                                paymentStatus: app.paymentStatus,
                                brandReviewNote: noteDraft || 'Declined for this brief',
                              })
                            }
                            className="min-h-[38px] px-3 rounded-lg bg-rose-600 text-white font-semibold"
                          >
                            Decline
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

      {/* Creator Apply Modal */}
      {applyingCampaign && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                Apply: {applyingCampaign.title}
              </h3>
              <button
                type="button"
                onClick={() => setApplyingCampaign(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="koraa-inset rounded-xl p-3 text-xs space-y-1">
              <div className="font-bold">Agreement Terms Summary</div>
              <p className="text-zinc-600 dark:text-zinc-400">
                {applyingCampaign.agreementSummary}
              </p>
              <div className="text-amber-700 dark:text-amber-400 font-semibold">
                Proposed Fee: {formatMoney(applyingCampaign.compensationAmount, applyingCampaign.currency)} ·{' '}
                {applyingCampaign.fundingStatus.replace(/_/g, ' ')}
              </div>
            </div>

            <form onSubmit={handleApplySubmit} className="space-y-3 text-xs">
              <textarea
                required
                rows={3}
                maxLength={500}
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
                placeholder="Explain your audience fit, creative concept, and timeline..."
                className="w-full rounded-xl koraa-inset p-3 text-sm"
              />
              <input
                type="url"
                value={portfolioLink}
                onChange={(e) => setPortfolioLink(e.target.value)}
                placeholder="https://... optional portfolio or sample reel URL"
                className="w-full min-h-[42px] rounded-xl koraa-inset px-3"
              />
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  required
                  className="mt-0.5 rounded"
                />
                <span className="text-zinc-700 dark:text-zinc-300">
                  I agree to the deliverables, disclosure rules, and acknowledge payout depends on verified brand escrow settlement.
                </span>
              </label>
              <button
                type="submit"
                disabled={applySaving || !agreedToTerms}
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold"
              >
                {applySaving ? 'Submitting...' : 'Submit Creator Application'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Brand Partnership Publisher Modal */}
      {publishOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Publish Brand Partnership</h3>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePublishSubmit} className="space-y-3 text-xs">
              <select
                aria-label="Sponsoring business"
                value={selectedBizId || myBusinesses[0]?.id || ''}
                onChange={(e) => setSelectedBizId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl koraa-inset px-3 font-semibold"
              >
                {myBusinesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Campaign Title (e.g. Lagos Summer Drop Reel Series)"
                className="w-full min-h-[42px] rounded-xl koraa-inset px-3 text-sm"
              />

              <div className="grid grid-cols-3 gap-2">
                <select
                  aria-label="Partnership category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BrandPartnershipCategory)}
                  className="min-h-[42px] rounded-xl koraa-inset px-2"
                >
                  {(Object.keys(PARTNERSHIP_CATEGORY_LABELS) as BrandPartnershipCategory[]).map(
                    (c) => (
                      <option key={c} value={c}>
                        {PARTNERSHIP_CATEGORY_LABELS[c]}
                      </option>
                    )
                  )}
                </select>
                <select
                  aria-label="Compensation currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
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
                  min={1}
                  required
                  value={compAmount}
                  onChange={(e) => setCompAmount(e.target.value)}
                  placeholder="Fee"
                  className="min-h-[42px] rounded-xl koraa-inset px-3 font-mono-tabular"
                />
              </div>

              <textarea
                required
                rows={2}
                maxLength={600}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Campaign brief & brand story..."
                className="w-full rounded-xl koraa-inset p-3"
              />
              <input
                type="text"
                required
                maxLength={300}
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                placeholder="Deliverables (e.g. 1 vertical video + 2 feed story posts)"
                className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
              />
              <input
                type="text"
                maxLength={240}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder="Creator eligibility requirements"
                className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={120}
                  value={targetCountries}
                  onChange={(e) => setTargetCountries(e.target.value)}
                  placeholder="Target Countries"
                  className="min-h-[40px] rounded-xl koraa-inset px-3"
                />
                <input
                  type="text"
                  maxLength={60}
                  value={deadlineLabel}
                  onChange={(e) => setDeadlineLabel(e.target.value)}
                  placeholder="Deadline label"
                  className="min-h-[40px] rounded-xl koraa-inset px-3"
                />
              </div>
              <textarea
                rows={2}
                maxLength={400}
                value={agreementSummary}
                onChange={(e) => setAgreementSummary(e.target.value)}
                placeholder="Agreement terms summary..."
                className="w-full rounded-xl koraa-inset p-3"
              />
              <button
                type="submit"
                disabled={publishSaving}
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold"
              >
                {publishSaving ? 'Publishing...' : 'Publish Campaign (Awaiting Escrow)'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
