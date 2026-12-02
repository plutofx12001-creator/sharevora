import React, { useMemo, useState } from 'react';
import {
  AtSign,
  Bell,
  Building2,
  Check,
  Gamepad2,
  Heart,
  MessageCircle,
  MessageSquare,
  Phone,
  Radio,
  Search,
  ShoppingBag,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AppTab,
  BusinessAccountItem,
  CommunityItem,
  DateFormatPreference,
  LanguageCode,
  MarketplaceListingItem,
  NotificationItem,
  PostItem,
  PublicProfile,
} from '../types';
import {
  formatMoney,
  getTranslations,
  localizeNotificationMessage,
} from '../data/i18n';
import { formatTimeInTimezone, isProfileOnline } from '../lib/firebase';
import { COUNTRIES_CATALOG, getCountryFlag } from '../lib/global';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  profiles: PublicProfile[];
  posts: PostItem[];
  communities: CommunityItem[];
  businesses?: BusinessAccountItem[];
  listings?: MarketplaceListingItem[];
  followedUserIds: Set<string>;
  joinedCommunityIds: Set<string>;
  blockedUserIds?: Set<string>;
  language?: LanguageCode;
  onNavigateTab: (tab: AppTab) => void;
  onToggleFollow: (targetUid: string, targetName: string) => Promise<void>;
  onStartDirectMessage: (target: PublicProfile) => Promise<void>;
  onToggleJoinCommunity: (community: CommunityItem) => Promise<void>;
  onViewProfile: (uid: string) => void;
  onViewBusiness?: (businessId: string) => void;
}

export const GlobalSearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  profiles,
  posts,
  communities,
  businesses = [],
  listings = [],
  followedUserIds,
  joinedCommunityIds,
  blockedUserIds,
  language = 'en',
  onNavigateTab,
  onToggleFollow,
  onStartDirectMessage,
  onToggleJoinCommunity,
  onViewProfile,
  onViewBusiness,
}) => {
  const t = getTranslations(language);
  const [query, setQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [scope, setScope] = useState<'all' | 'creators' | 'business' | 'posts' | 'communities'>(
    'all'
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cf = countryFilter.toLowerCase();
    const matchCountry = (val?: string) =>
      countryFilter === 'ALL' || (val || '').toLowerCase() === cf;

    const visibleProfiles = profiles.filter((p) => !blockedUserIds?.has(p.uid));
    const filteredCreators = visibleProfiles.filter((p) => {
      if (!matchCountry(p.country)) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.bio.toLowerCase().includes(q)
      );
    });
    const filteredCommunities = communities.filter((c) => {
      if (countryFilter !== 'ALL' && !c.region.toLowerCase().includes(cf)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
      );
    });
    const filteredPosts = posts.filter((p) => {
      if (blockedUserIds?.has(p.authorId)) return false;
      if (!matchCountry(p.region)) return false;
      if (!q) return true;
      return (
        p.caption.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
    const filteredBusinesses = businesses.filter((b) => {
      if (!matchCountry(b.country)) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.industry.toLowerCase().includes(q) ||
        b.country.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q)
      );
    });
    const filteredListings = listings.filter((l) => {
      if (!matchCountry(l.country)) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.businessName.toLowerCase().includes(q) ||
        l.country.toLowerCase().includes(q)
      );
    });

    return {
      creators: !q && countryFilter === 'ALL' ? filteredCreators.slice(0, 6) : filteredCreators,
      communities:
        !q && countryFilter === 'ALL' ? filteredCommunities.slice(0, 4) : filteredCommunities,
      posts: !q && countryFilter === 'ALL' ? filteredPosts.slice(0, 4) : filteredPosts,
      businesses:
        !q && countryFilter === 'ALL' ? filteredBusinesses.slice(0, 4) : filteredBusinesses,
      listings: !q && countryFilter === 'ALL' ? filteredListings.slice(0, 4) : filteredListings,
    };
  }, [query, countryFilter, profiles, posts, communities, businesses, listings, blockedUserIds]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-start justify-center p-4 pt-12">
      <div className="w-full max-w-xl koraa-surface rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-3 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center gap-2">
          <Search className="w-4 h-4 text-stone-400 ms-2 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="flex-1 min-h-[44px] bg-transparent text-sm text-stone-900 dark:text-slate-100 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 border-b border-stone-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['all', 'creators', 'business', 'posts', 'communities'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setScope(tab)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold capitalize whitespace-nowrap ${
                  scope === tab
                    ? 'bg-emerald-700 text-white'
                    : 'text-stone-600 dark:text-slate-400 hover:bg-stone-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab === 'business' ? 'Businesses & Shop' : tab}
              </button>
            ))}
          </div>

          <select
            aria-label={t.countryFilterLabel}
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="min-h-[34px] rounded-lg koraa-inset px-2.5 text-xs font-medium text-zinc-900 dark:text-zinc-100"
          >
            <option value="ALL">🌍 {t.allCountriesLabel}</option>
            {COUNTRIES_CATALOG.map((c) => (
              <option key={c.iso2} value={c.name}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-5">
          {(scope === 'all' || scope === 'creators') && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-stone-500">Creators &amp; People</h3>
              {results.creators.length === 0 ? (
                <p className="text-xs text-stone-400">No creators match.</p>
              ) : (
                results.creators.map((c) => {
                  const following = followedUserIds.has(c.uid);
                  return (
                    <div
                      key={c.uid}
                      className="min-h-[52px] px-3 py-2 rounded-xl hover:bg-stone-50 dark:hover:bg-slate-800/50 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onViewProfile(c.uid);
                        }}
                        className="text-start min-w-0 flex-1"
                      >
                        <div className="text-xs font-semibold text-stone-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                          {isProfileOnline(c) && (
                            <span
                              title="Online now"
                              className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                            />
                          )}
                          <span className="truncate">{c.displayName}</span>
                        </div>
                        <div className="text-[11px] text-stone-500 truncate">
                          @{c.handle} · {getCountryFlag(c.country)}{' '}
                          {c.location ? `${c.location}, ` : ''}
                          {c.country}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void onToggleFollow(c.uid, c.displayName)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                            following
                              ? 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300'
                              : 'bg-emerald-700 text-white'
                          }`}
                        >
                          {following ? (
                            <UserCheck className="w-3 h-3" />
                          ) : (
                            <UserPlus className="w-3 h-3" />
                          )}
                          <span>{following ? t.followingCta : t.followCta}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Message ${c.displayName}`}
                          onClick={() => {
                            onClose();
                            void onStartDirectMessage(c);
                          }}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-stone-200 dark:border-slate-700 text-stone-700 dark:text-slate-300"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {(scope === 'all' || scope === 'communities') && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-stone-500">{t.navCommunities}</h3>
              {results.communities.length === 0 ? (
                <p className="text-xs text-stone-400">No communities match.</p>
              ) : (
                results.communities.map((comm) => {
                  const joined = joinedCommunityIds.has(comm.id);
                  return (
                    <div
                      key={comm.id}
                      className="min-h-[48px] px-3 py-2 rounded-xl hover:bg-stone-50 dark:hover:bg-slate-800/50 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateTab('communities');
                          onClose();
                        }}
                        className="text-start min-w-0 flex-1"
                      >
                        <div className="text-xs font-semibold text-stone-900 dark:text-slate-100 truncate">
                          {comm.name}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {getCountryFlag(comm.region)} {comm.region} ·{' '}
                          {comm.membersCount.toLocaleString()} members
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onToggleJoinCommunity(comm)}
                        className={`min-h-[34px] px-3 rounded-lg text-[11px] font-semibold shrink-0 ${
                          joined
                            ? 'bg-stone-100 dark:bg-slate-800 text-stone-700 dark:text-slate-300'
                            : 'bg-emerald-700 text-white'
                        }`}
                      >
                        {joined ? 'Joined' : 'Join'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {(scope === 'all' || scope === 'business') && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-stone-500">
                Businesses &amp; Marketplace Listings
              </h3>
              {results.businesses.length === 0 && results.listings.length === 0 ? (
                <p className="text-xs text-stone-400">No businesses or listings match.</p>
              ) : (
                <div className="space-y-1.5">
                  {results.businesses.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        if (onViewBusiness) onViewBusiness(b.id);
                        else onNavigateTab('business');
                      }}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-slate-800 text-start flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-stone-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{b.name}</span>
                        </div>
                        <div className="text-[11px] text-stone-500 truncate">
                          {b.industry} · {getCountryFlag(b.country)} {b.city}, {b.country} (
                          {b.currency})
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                        Storefront
                      </span>
                    </button>
                  ))}
                  {results.listings.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateTab('business');
                      }}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-slate-800 text-start flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-stone-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                          <ShoppingBag className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{item.title}</span>
                        </div>
                        <div className="text-[11px] text-stone-500 truncate">
                          {item.businessName} · {item.category} · {getCountryFlag(item.country)}{' '}
                          {item.country}
                        </div>
                      </div>
                      <span className="text-xs font-bold font-mono-tabular text-stone-900 dark:text-slate-100 shrink-0">
                        {formatMoney(item.price, item.currency, language)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {(scope === 'all' || scope === 'posts') && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-stone-500">Posts &amp; Videos</h3>
              {results.posts.length === 0 ? (
                <p className="text-xs text-stone-400">No posts match.</p>
              ) : (
                results.posts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onNavigateTab(p.kind === 'short' ? 'videos' : 'feed');
                      onClose();
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-stone-100 dark:hover:bg-slate-800 text-start"
                  >
                    <div className="text-xs font-semibold text-stone-900 dark:text-slate-100">
                      {p.authorName} · {p.category} · {getCountryFlag(p.region)} {p.region}
                    </div>
                    <div className="text-[11px] text-stone-500 line-clamp-1">{p.caption}</div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface NotificationsModalProps {
  open: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  userTimezone?: string;
  language?: LanguageCode;
  dateFormat?: DateFormatPreference;
  onMarkOneRead: (notif: NotificationItem) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onNavigateFromNotif: (notif: NotificationItem) => void;
}

function getNotifBadge(kind: NotificationItem['kind'], labels: Record<string, string>) {
  const label = labels[kind] || labels.system || 'Activity';
  switch (kind) {
    case 'friend_request':
      return { icon: Users, label, color: 'text-emerald-600 dark:text-emerald-400' };
    case 'follow':
      return { icon: UserPlus, label, color: 'text-emerald-600 dark:text-emerald-400' };
    case 'message':
      return { icon: MessageSquare, label, color: 'text-sky-600 dark:text-sky-400' };
    case 'like':
      return { icon: Heart, label, color: 'text-rose-600 dark:text-rose-400' };
    case 'comment':
      return { icon: MessageCircle, label, color: 'text-indigo-600 dark:text-indigo-400' };
    case 'mention':
      return { icon: AtSign, label, color: 'text-amber-600 dark:text-amber-400' };
    case 'community':
      return { icon: Users, label, color: 'text-teal-600 dark:text-teal-400' };
    case 'game':
      return { icon: Gamepad2, label, color: 'text-purple-600 dark:text-purple-400' };
    case 'live':
      return { icon: Radio, label, color: 'text-rose-600 dark:text-rose-400' };
    case 'call':
      return { icon: Phone, label, color: 'text-emerald-600 dark:text-emerald-400' };
    case 'business':
      return { icon: Building2, label, color: 'text-emerald-600 dark:text-emerald-400' };
    case 'order':
      return { icon: ShoppingBag, label, color: 'text-amber-600 dark:text-amber-400' };
    default:
      return { icon: Bell, label, color: 'text-zinc-500 dark:text-zinc-400' };
  }
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  open,
  onClose,
  notifications,
  userTimezone,
  language = 'en',
  dateFormat = 'auto',
  onMarkOneRead,
  onMarkAllRead,
  onNavigateFromNotif,
}) => {
  if (!open) return null;
  const t = getTranslations(language);

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
      <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>{t.notificationsTitle}</span>
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void onMarkAllRead()}
              className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t.markAllRead}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-stone-100 dark:divide-slate-800">
          {notifications.length === 0 ? (
            <p className="text-xs text-stone-500 py-4">{t.caughtUp}</p>
          ) : (
            notifications.map((n) => {
              const badge = getNotifBadge(n.kind, t.notifLabels);
              const Icon = badge.icon;
              const timeStr = n.createdAt
                ? formatTimeInTimezone(n.createdAt, userTimezone, n.timeLabel, {
                    language,
                    dateFormat,
                    mode: 'datetime',
                  })
                : n.timeLabel;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={async () => {
                    await onMarkOneRead(n);
                    onNavigateFromNotif(n);
                    onClose();
                  }}
                  className="w-full text-start py-3 px-2 rounded-lg hover:bg-stone-50 dark:hover:bg-slate-800/40 text-xs flex items-start gap-3 transition-colors"
                >
                  <div
                    className={`w-8 h-8 rounded-full koraa-inset flex items-center justify-center shrink-0 mt-0.5 ${badge.color}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900 dark:text-slate-100 truncate">
                        {n.actorName}
                      </span>
                      <span
                        className={`text-[11px] font-medium shrink-0 ${
                          n.read ? 'text-stone-400' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {n.read ? t.readLabel : t.newLabel} {timeStr ? `· ${timeStr}` : ''}
                      </span>
                    </div>
                    <p className="text-stone-600 dark:text-slate-400 leading-relaxed">
                      {localizeNotificationMessage(n, language)}
                    </p>
                    <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      {badge.label}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
