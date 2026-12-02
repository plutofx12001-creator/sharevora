import React from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clapperboard,
  Compass,
  CreditCard,
  Gamepad2,
  Globe,
  HardDrive,
  Lock,
  Megaphone,
  MessageSquare,
  Moon,
  Radio,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import { CURRENCIES, LANGUAGE_OPTIONS } from '../data/i18n';
import { AppTab, CurrencyCode, LanguageCode } from '../types';

interface PlatformHubProps {
  currency: CurrencyCode;
  language: LanguageCode;
  darkMode: boolean;
  isOwnerAdmin: boolean;
  isSignedIn: boolean;
  emailVerified: boolean;
  profilesCount: number;
  postsCount: number;
  communitiesCount: number;
  onSelectTab: (tab: AppTab) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleDarkMode: () => void;
  onRequireSignIn: () => void;
}

export const PlatformHub: React.FC<PlatformHubProps> = ({
  currency,
  language,
  darkMode,
  isOwnerAdmin,
  isSignedIn,
  emailVerified,
  profilesCount,
  postsCount,
  communitiesCount,
  onSelectTab,
  onChangeLanguage,
  onToggleDarkMode,
  onRequireSignIn,
}) => {
  const modules: {
    id: AppTab;
    title: string;
    subtitle: string;
    detail: string;
    icon: React.ComponentType<{ className?: string }>;
    actionLabel: string;
    ownerOnly?: boolean;
  }[] = [
    {
      id: 'feed',
      title: 'Home Social Feed',
      subtitle: 'Stories, photos, video posts & regional discovery',
      detail:
        'Editorial hero showcase, horizontal Creator Spotlight strip, media-capable composer, likes, comments, shares, follows, blocking, and safety reporting.',
      icon: Compass,
      actionLabel: 'Open Home',
    },
    {
      id: 'videos',
      title: 'Vertical Short Videos',
      subtitle: 'Full-screen snap-scrolling theater & clip publishing',
      detail:
        'Mobile-first snap-scrolling video player with auto-play, video uploads, likes, comments, creator profiles, follows, and Live Stage entry.',
      icon: Clapperboard,
      actionLabel: 'Open Videos',
    },
    {
      id: 'live',
      title: 'Live Streaming Stage',
      subtitle: 'Broadcast showcase, camera preview & stage chat',
      detail:
        'Dedicated broadcast screen featuring acoustic & creator roundtable rooms, host camera preview controls, live audience chat, and virtual gift tiers.',
      icon: Radio,
      actionLabel: 'Open Live Stage',
    },
    {
      id: 'messages',
      title: 'Messages & Voice/Video Calls',
      subtitle: 'Direct messages, group rooms & call preview',
      detail:
        'Split-pane DMs and multi-person group rooms persisted to Firestore, paired with local WebRTC voice/video call preview, mic/cam toggles, and call logs.',
      icon: MessageSquare,
      actionLabel: 'Open Messages',
    },
    {
      id: 'play',
      title: 'Gaming & Leaderboards',
      subtitle: 'Grid Blitz, Memory Pattern & Pulse Reflex',
      detail:
        '3 real playable skill games with live Firestore leaderboards and Competition Points (KP) ready for sponsor-funded tournament escrow.',
      icon: Gamepad2,
      actionLabel: 'Open Play',
    },
    {
      id: 'communities',
      title: 'Communities & Interactive Events',
      subtitle: 'Regional clubs, creator circles & RSVPs',
      detail:
        'Join or launch public communities across Lagos, Abuja, London, Nairobi, Accra, and worldwide with scheduled events and instant RSVP tracking.',
      icon: Users,
      actionLabel: 'Open Communities',
    },
    {
      id: 'creator',
      title: 'Creator Studio & Analytics',
      subtitle: 'Real post engagement & revenue planning',
      detail:
        'Live analytics from your published Firestore posts, top-performing content breakdown, partner milestone progress, and a multi-currency revenue planner.',
      icon: BarChart3,
      actionLabel: 'Open Creator Studio',
    },
    {
      id: 'business',
      title: 'Business Accounts & Advertising',
      subtitle: 'Targeted regional & global promotion drafts',
      detail:
        'Interactive campaign builder with live Sponsored Feed Ad preview, daily reach estimates, and Firestore campaign draft saving.',
      icon: Megaphone,
      actionLabel: 'Open Business & Ads',
    },
    {
      id: 'wallet',
      title: 'Global Multi-Currency Wallet',
      subtitle: '12 currencies, sandbox ledger & CSV export',
      detail:
        'Manage NGN, USD, GBP, EUR, CAD, AUD, KES, GHS, ZAR, JPY, INR, and AED views with live exchange-rate conversion, payout rail selection, CSV export, and transparent sandbox ledgering.',
      icon: Wallet,
      actionLabel: 'Open Wallet',
    },
    {
      id: 'profile',
      title: 'Profile, Languages & Safety',
      subtitle: 'Identity, blocking, reporting & 12 languages (with Arabic RTL)',
      detail:
        'Edit profile photo, handle, bio, and global country/timezone; switch across 12 languages with full Arabic RTL support, data-saving video controls, readable text scaling, privacy preferences, and JSON data export.',
      icon: User,
      actionLabel: 'Open Profile',
    },
    {
      id: 'admin',
      title: 'Owner Administration Console',
      subtitle: 'Verified owner governance & moderation queue',
      detail:
        'Private management screen restricted to the verified owner email for reviewing reports, resolving safety flags, and monitoring business ad drafts.',
      icon: ShieldCheck,
      actionLabel: 'Open Console',
      ownerOnly: true,
    },
  ];

  const externalIntegrations = [
    {
      id: 'payments',
      title: 'Live Payments, Payouts & Ad Billing',
      providers: 'Paystack & Flutterwave (NGN, KES, GHS, ZAR) · Stripe Connect & Wise (USD, GBP, EUR)',
      activeNow:
        'Sandbox transaction ledger, multi-currency converter, payout provider selector, CSV ledger export, and ad campaign drafts saved in Firestore.',
      needed:
        'Connect verified merchant API keys and secure backend webhook handlers before processing real deposits, creator cashouts, virtual gifts, or ad billing.',
      icon: CreditCard,
      actions: [
        { label: 'Open Wallet', tab: 'wallet' as AppTab },
        { label: 'Open Business & Ads', tab: 'business' as AppTab },
      ],
    },
    {
      id: 'realtime-media',
      title: 'Multi-User Live Streaming & Calls',
      providers: 'LiveKit, Agora, or Mux Real-Time Media SFU',
      activeNow:
        'Local camera & microphone preview (WebRTC getUserMedia), mute/video controls, live stage room switcher, stage chat, and Firestore call logs.',
      needed:
        'Attach an external SFU / signaling token server so multiple remote devices can watch live broadcasts and join two-way voice/video calls simultaneously.',
      icon: Radio,
      actions: [
        { label: 'Open Live Stage', tab: 'live' as AppTab },
        { label: 'Open Messages', tab: 'messages' as AppTab },
      ],
    },
    {
      id: 'media-storage',
      title: 'Long HD Video & Large Media Storage',
      providers: 'Firebase Storage, Cloudflare Stream, or Mux VOD',
      activeNow:
        'Compressed profile/post photography and short video clips stored directly inside Firestore document limits.',
      needed:
        'Connect object/video CDN storage with transcoding so creators can upload full-length 4K/HD videos without document size restrictions.',
      icon: HardDrive,
      actions: [
        { label: 'Open Videos', tab: 'videos' as AppTab },
        { label: 'Open Home', tab: 'feed' as AppTab },
      ],
    },
    {
      id: 'auth-governance',
      title: 'Production Auth & Owner Governance',
      providers: 'Firebase Authentication (Email/Password + Google OAuth) & Firestore Security Rules',
      activeNow:
        'Email verification checks, Google Sign-In, role-enforced Firestore security rules, blocking, reporting, and owner-only moderation console.',
      needed:
        'Confirm the Email/Password provider is enabled inside the Firebase Console Authentication tab alongside Google Sign-In for all new sign-ups.',
      icon: Lock,
      actions: [
        { label: 'Open Profile & Safety', tab: 'profile' as AppTab },
        ...(isOwnerAdmin ? [{ label: 'Open Owner Console', tab: 'admin' as AppTab }] : []),
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Platform Overview Hero */}
      <section className="koraa-surface rounded-2xl p-5 md:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Nigeria to the World · Platform Architecture &amp; Launch Roadmap</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-zinc-950 dark:text-zinc-50">
              Everything inside Koraa
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Explore every interactive screen, switch themes or languages on the fly, and review which production capabilities are live on Firebase today versus which require external API connections.
            </p>
          </div>

          {!isSignedIn ? (
            <button
              type="button"
              onClick={onRequireSignIn}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 transition-colors"
            >
              Sign in / Register
            </button>
          ) : (
            <div className="rounded-xl koraa-inset px-4 py-2.5 text-xs space-y-0.5 shrink-0">
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                {emailVerified ? 'Verified Account Active' : 'Email Verification Pending'}
              </div>
              <div className="text-zinc-500 dark:text-zinc-400">
                Active currency: {currency} · {CURRENCIES[currency].rail}
              </div>
            </div>
          )}
        </div>

        {/* Live Metrics & Interactive Theme/Language Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl koraa-inset p-3.5">
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Dedicated Screens</div>
            <div className="text-xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 mt-0.5">
              {modules.length}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Home · Videos · + · Chat · Play · Wallet</div>
          </div>

          <div className="rounded-xl koraa-inset p-3.5">
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">Active Platform Data</div>
            <div className="text-xl font-bold font-mono-tabular text-zinc-950 dark:text-zinc-50 mt-0.5">
              {profilesCount} · {postsCount} · {communitiesCount}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Profiles · Posts · Communities</div>
          </div>

          <div className="rounded-xl koraa-inset p-3.5 flex flex-col justify-between gap-2">
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
              {darkMode ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
              <span>Theme Mode</span>
            </div>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-100 text-start flex items-center justify-between hover:border-emerald-600 transition-colors"
            >
              <span>{darkMode ? 'Obsidian Dark' : 'Pearl Light'}</span>
              <span className="text-emerald-600 dark:text-emerald-400">Switch</span>
            </button>
          </div>

          <div className="rounded-xl koraa-inset p-3.5 flex flex-col justify-between gap-2">
            <label
              htmlFor="hub-language-select"
              className="text-[11px] text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1"
            >
              <Globe className="w-3 h-3" />
              <span>12 Languages · RTL</span>
            </label>
            <select
              id="hub-language-select"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-100"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel} ({opt.regionNote})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* External Integrations Required for Full Live Production */}
      <section className="space-y-3">
        <div className="px-1">
          <h2 className="font-display text-lg md:text-xl font-bold text-zinc-950 dark:text-zinc-50">
            External Integrations &amp; Live Readiness
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Honest distinction between interactive features already wired to Firebase versus services requiring external keys or media servers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {externalIntegrations.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="koraa-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
                        {item.title}
                      </h3>
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                        {item.providers}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="rounded-xl koraa-inset p-3 space-y-1">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Active in App Today</span>
                      </div>
                      <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {item.activeNow}
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-3 space-y-1">
                      <div className="font-semibold text-amber-900 dark:text-amber-200">
                        Required for Live Production
                      </div>
                      <p className="text-amber-800 dark:text-amber-300/90 leading-relaxed">
                        {item.needed}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {item.actions.map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      onClick={() => onSelectTab(act.tab)}
                      className="min-h-[40px] px-3.5 rounded-xl koraa-inset hover:border-emerald-600 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>{act.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Module Directory */}
      <section className="space-y-3">
        <div className="px-1 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg md:text-xl font-bold text-zinc-950 dark:text-zinc-50">
              Complete Platform Directory
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Jump directly to any screen in Koraa. Supported currencies include{' '}
              {Object.keys(CURRENCIES).join(', ')} (strictly segregated per currency; live FX rates require network feed).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            const lockedAdmin = mod.ownerOnly && !isOwnerAdmin;
            return (
              <div
                key={mod.id}
                className="koraa-surface rounded-2xl p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-9 h-9 rounded-xl koraa-inset flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    {mod.ownerOnly && (
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        Owner Restricted
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
                      {mod.title}
                    </h3>
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {mod.subtitle}
                    </p>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {mod.detail}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTab(mod.id)}
                  className={`w-full min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-between transition-colors ${
                    lockedAdmin
                      ? 'koraa-inset text-zinc-600 dark:text-zinc-400'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <span>{lockedAdmin ? 'Owner Access Required' : mod.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
