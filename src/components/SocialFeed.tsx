import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  CornerDownRight,
  ExternalLink,
  Film,
  Flag,
  Globe,
  Heart,
  ImagePlus,
  Megaphone,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Radio,
  Send,
  Share2,
  ShieldBan,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  UserPlus,
  Video,
  Wifi,
  X,
} from 'lucide-react';
import {
  AdCampaignItem,
  CommentItem,
  ContentDiscoveryScope,
  DateFormatPreference,
  LanguageCode,
  PostItem,
  PublicProfile,
} from '../types';
import { ASSET_IMAGES } from '../data/showcase';
import { LANGUAGE_OPTIONS, getTranslations } from '../data/i18n';
import {
  compressImageToDataUrl,
  formatTimeInTimezone,
  isProfileOnline,
  isVideoMediaUrl,
  readShortVideoToDataUrl,
} from '../lib/firebase';
import {
  COUNTRIES_CATALOG,
  formatLocaleNumber,
  getCountryFlag,
  scorePostForDiscovery,
} from '../lib/global';
import { SafeImage } from './SafeImage';

interface SocialFeedProps {
  posts: PostItem[];
  creators: PublicProfile[];
  commentsByPost: Record<string, CommentItem[]>;
  likedPostIds: Set<string>;
  savedPostIds: Set<string>;
  followedUserIds: Set<string>;
  blockedUserIds: Set<string>;
  currentUserId: string | null;
  currentUserName: string;
  userTimezone?: string;
  userCountry?: string;
  dateFormat?: DateFormatPreference;
  dataSaver?: boolean;
  defaultScope?: ContentDiscoveryScope;
  language: LanguageCode;
  onRequireSignIn: () => void;
  onCreatePost: (input: {
    caption: string;
    category: string;
    region: string;
    kind: 'post' | 'short' | 'event';
    mediaUrl: string;
  }) => Promise<void>;
  onUpdatePost: (post: PostItem, newCaption: string) => Promise<void>;
  onDeletePost: (post: PostItem) => Promise<void>;
  onToggleLike: (post: PostItem) => Promise<void>;
  onToggleSavePost: (post: PostItem) => Promise<void>;
  onAddComment: (
    post: PostItem,
    text: string,
    replyTo?: { parentCommentId: string; replyToName: string }
  ) => Promise<void>;
  onLoadComments: (postId: string) => void;
  onSharePost: (post: PostItem) => Promise<void>;
  onToggleFollow: (targetUid: string, targetName: string) => Promise<void>;
  onBlockUser: (targetUid: string, targetName: string) => Promise<void>;
  onReportPost: (post: PostItem, reason: string) => Promise<void>;
  onOpenVideos: () => void;
  onOpenLive: () => void;
  onViewProfile: (authorId: string) => void;
  sponsoredAds?: AdCampaignItem[];
  onVisitAdBusiness?: (ad: AdCampaignItem) => void;
  onTrackAdImpression?: (ad: AdCampaignItem) => void;
  onTrackAdClick?: (ad: AdCampaignItem) => void;
  onReportAd?: (ad: AdCampaignItem, reason: string) => Promise<void>;
}

const MEDIA_PRESETS = [
  { label: 'No media', url: '' },
  { label: 'Lagos Studio', url: ASSET_IMAGES.lagosStudio },
  { label: 'Creators Hub', url: ASSET_IMAGES.creatorsMeetup },
  { label: 'Street Courtyard', url: ASSET_IMAGES.streetStyle },
  { label: 'Live Rooftop', url: ASSET_IMAGES.afrobeatsLive },
];

export const SocialFeed: React.FC<SocialFeedProps> = ({
  posts,
  creators,
  commentsByPost,
  likedPostIds,
  savedPostIds,
  followedUserIds,
  blockedUserIds,
  currentUserId,
  userTimezone,
  userCountry = 'Nigeria',
  dateFormat = 'auto',
  dataSaver = false,
  defaultScope = 'global',
  language,
  onRequireSignIn,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
  onToggleLike,
  onToggleSavePost,
  onAddComment,
  onLoadComments,
  onSharePost,
  onToggleFollow,
  onBlockUser,
  onReportPost,
  onOpenVideos,
  onOpenLive,
  onViewProfile,
  sponsoredAds = [],
  onVisitAdBusiness,
  onTrackAdImpression,
  onTrackAdClick,
  onReportAd,
}) => {
  const t = getTranslations(language);
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [discoveryScope, setDiscoveryScope] = useState<ContentDiscoveryScope>(defaultScope);
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [languageFilter, setLanguageFilter] = useState<string>('ALL');
  const [loadedVideoIds, setLoadedVideoIds] = useState<Set<string>>(new Set());

  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState('Music & Culture');
  const [region, setRegion] = useState(userCountry || 'Global');
  const [kind, setKind] = useState<'post' | 'short' | 'event'>('post');
  const [mediaUrl, setMediaUrl] = useState('');
  const [showMediaOptions, setShowMediaOptions] = useState(false);
  const [mediaErr, setMediaErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<{
    parentCommentId: string;
    replyToName: string;
  } | null>(null);
  const [menuPostId, setMenuPostId] = useState<string | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editCaption, setEditCaption] = useState('');
  const [reportingPost, setReportingPost] = useState<PostItem | null>(null);
  const [reportingAd, setReportingAd] = useState<AdCampaignItem | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [shareToast, setShareToast] = useState<string | null>(null);
  const trackedAdIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setDiscoveryScope(defaultScope);
  }, [defaultScope]);

  const creatorById = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    creators.forEach((c) => map.set(c.uid, c));
    return map;
  }, [creators]);

  const activeSponsoredAds = useMemo(
    () =>
      sponsoredAds.filter(
        (ad) => ad.status === 'active_approved' && ad.approvalStatus === 'approved'
      ),
    [sponsoredAds]
  );

  useEffect(() => {
    if (!onTrackAdImpression || activeSponsoredAds.length === 0) return;
    activeSponsoredAds.slice(0, 3).forEach((ad) => {
      if (!trackedAdIdsRef.current.has(ad.id)) {
        trackedAdIdsRef.current.add(ad.id);
        onTrackAdImpression(ad);
      }
    });
  }, [activeSponsoredAds, onTrackAdImpression]);

  const internationalTrending = useMemo(() => {
    return posts
      .filter((p) => !blockedUserIds.has(p.authorId))
      .map((p) => {
        const author = creatorById.get(p.authorId);
        const country = author?.country || p.region || 'Global';
        const score = p.likesCount + p.commentsCount * 2 + p.sharesCount * 2;
        return { post: p, country, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [posts, blockedUserIds, creatorById]);

  const visiblePosts = useMemo(() => {
    const filtered = posts.filter((p) => {
      if (blockedUserIds.has(p.authorId)) return false;
      const author = creatorById.get(p.authorId);
      if (countryFilter !== 'ALL') {
        const matchCountry =
          p.region.toLowerCase() === countryFilter.toLowerCase() ||
          author?.country?.toLowerCase() === countryFilter.toLowerCase();
        if (!matchCountry) return false;
      }
      if (languageFilter !== 'ALL') {
        const authorLang = (author?.language || 'English').toLowerCase();
        if (authorLang !== languageFilter.toLowerCase()) return false;
      }
      if (regionFilter === 'All') return true;
      if (regionFilter === 'Following') return followedUserIds.has(p.authorId);
      if (regionFilter === 'Saved') return savedPostIds.has(p.id);
      if (regionFilter === 'Nigeria' || regionFilter === 'Global') {
        return p.region === regionFilter;
      }
      return p.category === regionFilter;
    });

    if (discoveryScope === 'local') {
      return [...filtered].sort((a, b) => {
        const scoreA = scorePostForDiscovery({
          post: a,
          authorProfile: creatorById.get(a.authorId),
          userCountry,
          userLanguage: language,
          scope: 'local',
        });
        const scoreB = scorePostForDiscovery({
          post: b,
          authorProfile: creatorById.get(b.authorId),
          userCountry,
          userLanguage: language,
          scope: 'local',
        });
        return scoreB - scoreA;
      });
    }

    return filtered;
  }, [
    posts,
    blockedUserIds,
    creatorById,
    countryFilter,
    languageFilter,
    regionFilter,
    followedUserIds,
    savedPostIds,
    discoveryScope,
    userCountry,
    language,
  ]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaErr(null);
    try {
      if (file.type.startsWith('video/')) {
        const videoData = await readShortVideoToDataUrl(file);
        setMediaUrl(videoData);
        setKind('short');
      } else {
        const imgData = await compressImageToDataUrl(file, 880, 180000);
        setMediaUrl(imgData);
      }
    } catch (err) {
      setMediaErr(err instanceof Error ? err.message : 'Unable to attach file.');
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!caption.trim()) return;
    setSubmitting(true);
    try {
      await onCreatePost({
        caption: caption.trim(),
        category,
        region,
        kind,
        mediaUrl: mediaUrl.trim(),
      });
      setCaption('');
      setMediaUrl('');
      setShowMediaOptions(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleComments = (postId: string) => {
    setReplyingTo(null);
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
    } else {
      setOpenCommentsPostId(postId);
      onLoadComments(postId);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent, post: PostItem) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!commentText.trim()) return;
    await onAddComment(post, commentText.trim(), replyingTo || undefined);
    setCommentText('');
    setReplyingTo(null);
  };

  const handleShare = async (post: PostItem) => {
    await onSharePost(post);
    setShareToast(`Shared "${post.authorName}" post`);
    window.setTimeout(() => setShareToast(null), 2600);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    if (reportingPost) {
      await onReportPost(reportingPost, reportReason.trim());
      setReportingPost(null);
      setReportReason('');
    } else if (reportingAd && onReportAd) {
      await onReportAd(reportingAd, reportReason.trim());
      setReportingAd(null);
      setReportReason('');
    }
  };

  const filterTabs = ['All', 'Nigeria', 'Global', 'Following', 'Saved', 'Music & Culture', 'Tech & Business'];

  return (
    <div className="space-y-6">
      {/* Cinematic Koraa Hero Showcase */}
      <section className="relative rounded-3xl overflow-hidden border border-zinc-200/80 dark:border-white/10 min-h-[210px] flex items-end">
        <SafeImage
          src={ASSET_IMAGES.lagosStudio}
          alt="Koraa Lagos to Global Creator Studio"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/25" />

        <div className="relative z-10 w-full p-5 md:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl text-white">
            <div className="text-[11px] font-medium text-emerald-300">
              Nigeria · Africa · Worldwide Network
            </div>
            <h1 className="font-display text-2xl md:text-[28px] font-bold leading-tight [text-wrap:balance]">
              {t.heroGreeting}
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              {t.heroSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenVideos}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.98]"
            >
              <Video className="w-4 h-4" />
              <span>{t.shortsBtn}</span>
            </button>
            <button
              type="button"
              onClick={onOpenLive}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.98]"
            >
              <Radio className="w-4 h-4 text-rose-400" />
              <span>{t.liveStageBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Creator Spotlight Strip */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.recommendedCreatorsTitle}
          </h2>
        </div>
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
          {creators.slice(0, 10).map((c) => {
            const online = isProfileOnline(c);
            return (
              <button
                key={c.uid}
                type="button"
                onClick={() => onViewProfile(c.uid)}
                className="koraa-surface rounded-2xl p-2.5 pe-3.5 flex items-center gap-2.5 shrink-0 hover:border-emerald-600/50 transition-colors"
              >
                <div className="relative shrink-0">
                  <div className="w-9 h-9 rounded-full overflow-hidden border border-emerald-600/40">
                    <SafeImage
                      src={c.avatarUrl}
                      alt={c.displayName}
                      className="w-full h-full object-cover"
                      fallbackLabel={c.displayName.slice(0, 2).toUpperCase()}
                    />
                  </div>
                  {online && (
                    <span
                      title="Online now"
                      className="absolute -bottom-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#0E1218]"
                    />
                  )}
                </div>
                <div className="text-start min-w-0">
                  <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 whitespace-nowrap max-w-[120px] truncate">
                    {c.displayName}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                    {getCountryFlag(c.country)} {c.location ? c.location.split(',')[0] : c.country}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* International Trending Across Countries */}
      {internationalTrending.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>{t.trendingGlobal}</span>
            </h2>
            {dataSaver && (
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                <Wifi className="w-3 h-3" />
                <span>{t.dataSaverLabel}</span>
              </span>
            )}
          </div>
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {internationalTrending.map((item) => (
              <button
                key={item.post.id}
                type="button"
                onClick={() => onViewProfile(item.post.authorId)}
                className="min-w-[210px] max-w-[235px] shrink-0 rounded-2xl koraa-surface p-3 text-start space-y-1.5 hover:border-emerald-600/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                    {getCountryFlag(item.country)} {item.country}
                  </span>
                  <span className="font-mono-tabular text-amber-700 dark:text-amber-400 shrink-0">
                    {formatLocaleNumber(item.score, language)} pts
                  </span>
                </div>
                <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 line-clamp-2 leading-snug">
                  {item.post.caption}
                </p>
                <div className="text-[11px] text-zinc-500 truncate">
                  @{item.post.authorHandle} · {item.post.category}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Post Composer */}
      <section className="koraa-surface rounded-2xl p-4 md:p-5">
        <form onSubmit={handlePublish} className="space-y-3">
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={2}
            maxLength={1200}
            placeholder={
              currentUserId
                ? 'Share a photo, short video, or update live to Koraa...'
                : 'Write a post (sign in to publish live to the network)...'
            }
            className="w-full resize-none rounded-xl koraa-inset px-3.5 py-3 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />

          {showMediaOptions && (
            <div className="rounded-xl koraa-inset p-3.5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Photo or Clip (&le;550KB)</span>
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                {MEDIA_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setMediaUrl(preset.url)}
                    className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-medium transition-colors ${
                      mediaUrl === preset.url
                        ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'bg-white dark:bg-[#141923] border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <input
                type="url"
                value={mediaUrl.startsWith('data:') ? '' : mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="Or paste an image or .mp4/.webm video URL"
                className="w-full min-h-[40px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />

              {mediaUrl && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5" />
                    <span>
                      {isVideoMediaUrl(mediaUrl)
                        ? 'Video clip attached and ready to publish'
                        : 'Image attached and ready to publish'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMediaUrl('')}
                    className="text-zinc-500 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              )}
              {mediaErr && <p className="text-xs text-rose-600">{mediaErr}</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMediaOptions((v) => !v)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors"
              >
                <ImagePlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Photo / Video</span>
              </button>

              <select
                aria-label="Post format"
                value={kind}
                onChange={(e) => setKind(e.target.value as 'post' | 'short' | 'event')}
                className="min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                <option value="post">Feed Post</option>
                <option value="short">Short Video</option>
                <option value="event">Event</option>
              </select>

              <select
                aria-label="Post category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                <option value="Music & Culture">Music &amp; Culture</option>
                <option value="Tech & Business">Tech &amp; Business</option>
                <option value="Fashion & Art">Fashion &amp; Art</option>
                <option value="Gaming">Gaming</option>
              </select>

              <select
                aria-label="Target region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#141923] px-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                <option value="Global">🌍 Global</option>
                {COUNTRIES_CATALOG.map((c) => (
                  <option key={c.iso2} value={c.name}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap transition-all active:scale-[0.98]"
            >
              {submitting ? 'Publishing...' : t.createPostCta}
            </button>
          </div>
        </form>
      </section>

      {/* Global vs Local Discovery & International Filters */}
      <section className="koraa-surface rounded-2xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl koraa-inset p-1 gap-1">
            <button
              type="button"
              onClick={() => setDiscoveryScope('global')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                discoveryScope === 'global'
                  ? 'bg-emerald-700 text-white'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              🌍 {t.discoveryGlobal}
            </button>
            <button
              type="button"
              onClick={() => setDiscoveryScope('local')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                discoveryScope === 'local'
                  ? 'bg-emerald-700 text-white'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {getCountryFlag(userCountry)} {t.discoveryLocal}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t.countryFilterLabel}
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="min-h-[36px] rounded-xl koraa-inset px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200"
            >
              <option value="ALL">🌍 {t.allCountriesLabel}</option>
              <option value="Global">🌐 Global</option>
              {COUNTRIES_CATALOG.map((c) => (
                <option key={c.iso2} value={c.name}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label={t.languageFilterLabel}
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              className="min-h-[36px] rounded-xl koraa-inset px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200"
            >
              <option value="ALL">{t.allLanguagesLabel}</option>
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.label}>
                  {opt.nativeLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive Filter Segmented Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" role="tablist" aria-label="Feed filters">
          {filterTabs.map((tab) => {
            const active = regionFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRegionFilter(tab)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-zinc-950 text-white dark:bg-emerald-600 dark:text-white'
                    : 'koraa-inset text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </section>

      {shareToast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-200"
        >
          {shareToast}
        </div>
      )}

      {/* Feed Cards */}
      {visiblePosts.length === 0 ? (
        <div className="koraa-surface rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            No posts match this filter yet
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Switch back to All or publish the first story in this category.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visiblePosts.map((post, idx) => {
            const sponsoredAd =
              activeSponsoredAds.length > 0 && idx % 4 === 1
                ? activeSponsoredAds[Math.floor(idx / 4) % activeSponsoredAds.length]
                : null;
            const isLiked = likedPostIds.has(post.id);
            const isSaved = savedPostIds.has(post.id);
            const isFollowing = followedUserIds.has(post.authorId);
            const postComments = commentsByPost[post.id] || [];
            const topComments = postComments.filter((c) => !c.parentCommentId);
            const repliesByParent: Record<string, CommentItem[]> = {};
            postComments.forEach((c) => {
              if (c.parentCommentId) {
                repliesByParent[c.parentCommentId] = [
                  ...(repliesByParent[c.parentCommentId] || []),
                  c,
                ];
              }
            });
            const isOwnPost = currentUserId === post.authorId && !post.isShowcase;
            const isVideo = isVideoMediaUrl(post.mediaUrl);
            const authorCreator = creators.find((c) => c.uid === post.authorId);
            const authorOnline = isProfileOnline(authorCreator);

            return (
              <React.Fragment key={post.id}>
              <article className="koraa-surface rounded-2xl overflow-hidden">
                {/* Header */}
                <div className="p-4 md:p-5 flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onViewProfile(post.authorId)}
                    className="flex items-center gap-3 min-w-0 text-start hover:opacity-90"
                  >
                    <div className="relative shrink-0">
                      <div className="w-11 h-11 rounded-full overflow-hidden border border-zinc-200 dark:border-white/10">
                        <SafeImage
                          src={post.authorAvatar}
                          alt={post.authorName}
                          className="w-full h-full object-cover"
                          fallbackLabel={post.authorName.slice(0, 2).toUpperCase()}
                        />
                      </div>
                      {authorOnline && (
                        <span
                          title="Online now"
                          className="absolute bottom-0 end-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#0E1218]"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                          {post.authorName}
                        </h2>
                        <BadgeCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        @{post.authorHandle} · {getCountryFlag(post.region)} {post.region} ·{' '}
                        {post.category} ·{' '}
                        {post.isShowcase
                          ? `${post.timeLabel || 'Featured'} (Showcase)`
                          : formatTimeInTimezone(post.createdAt, userTimezone, post.timeLabel || 'Live', {
                              language,
                              dateFormat,
                              mode: 'datetime',
                            })}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0 relative">
                    {currentUserId !== post.authorId && (
                      <button
                        type="button"
                        onClick={() => onToggleFollow(post.authorId, post.authorName)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                          isFollowing
                            ? 'bg-zinc-100 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-300'
                            : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
                        }`}
                      >
                        {isFollowing ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{t.followingCta}</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{t.followCta}</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label="Post options"
                      onClick={() => setMenuPostId(menuPostId === post.id ? null : post.id)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {menuPostId === post.id && (
                      <div className="absolute end-0 top-11 z-20 w-48 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#141923] shadow-xl py-1">
                        {isOwnPost ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuPostId(null);
                                setEditingPostId(post.id);
                                setEditCaption(post.caption);
                              }}
                              className="w-full min-h-[44px] px-3.5 text-start text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center gap-2"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit caption</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setMenuPostId(null);
                                await onDeletePost(post);
                              }}
                              className="w-full min-h-[44px] px-3.5 text-start text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete post</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setMenuPostId(null);
                                setReportingPost(post);
                              }}
                              className="w-full min-h-[44px] px-3.5 text-start text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center gap-2"
                            >
                              <Flag className="w-3.5 h-3.5 text-amber-600" />
                              <span>Report post</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setMenuPostId(null);
                                await onBlockUser(post.authorId, post.authorName);
                              }}
                              className="w-full min-h-[44px] px-3.5 text-start text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-zinc-100 dark:hover:bg-white/[0.06] flex items-center gap-2"
                            >
                              <ShieldBan className="w-3.5 h-3.5" />
                              <span>Block @{post.authorHandle}</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Body or Inline Edit */}
                <div className="px-4 md:px-5 pb-3.5">
                  {editingPostId === post.id ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!editCaption.trim()) return;
                        await onUpdatePost(post, editCaption.trim());
                        setEditingPostId(null);
                      }}
                      className="space-y-2"
                    >
                      <textarea
                        rows={2}
                        maxLength={1200}
                        value={editCaption}
                        onChange={(e) => setEditCaption(e.target.value)}
                        className="w-full rounded-xl koraa-inset p-2.5 text-sm"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingPostId(null)}
                          className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="min-h-[36px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200 whitespace-pre-line">
                      {post.caption}
                    </p>
                  )}
                </div>

                {/* Media (Image or Real Video with Data-Saver Guard) */}
                {post.mediaUrl && (
                  <div className="bg-zinc-100 dark:bg-black max-h-[480px] overflow-hidden">
                    {isVideo ? (
                      dataSaver && !loadedVideoIds.has(post.id) ? (
                        <div className="p-6 text-center space-y-2.5 bg-zinc-900 text-zinc-100">
                          <div className="text-xs font-semibold inline-flex items-center gap-1.5 text-emerald-400">
                            <Wifi className="w-4 h-4" />
                            <span>{t.dataSaverLabel}</span>
                          </div>
                          <p className="text-[11px] text-zinc-400">
                            Video loading paused to conserve mobile bandwidth.
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setLoadedVideoIds((prev) => new Set(prev).add(post.id))
                            }
                            className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Film className="w-3.5 h-3.5" />
                            <span>Load &amp; Play Video</span>
                          </button>
                        </div>
                      ) : (
                        <video
                          src={post.mediaUrl}
                          controls
                          playsInline
                          preload={dataSaver ? 'none' : 'metadata'}
                          className="w-full max-h-[480px] bg-black"
                        />
                      )
                    ) : (
                      <SafeImage
                        src={post.mediaUrl}
                        alt={post.caption.slice(0, 80)}
                        className="w-full h-full max-h-[480px] object-cover"
                      />
                    )}
                  </div>
                )}

                {/* Action Footer */}
                <div className="px-3 md:px-4 py-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleLike(post)}
                      className={`min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                        isLiked
                          ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                      <span className="font-mono-tabular">
                        {formatLocaleNumber(post.likesCount, language)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleComments(post.id)}
                      className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span className="font-mono-tabular">
                        {formatLocaleNumber(post.commentsCount, language)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShare(post)}
                      className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05] transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                      <span className="font-mono-tabular">
                        {formatLocaleNumber(post.sharesCount, language)}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {post.kind === 'short' && (
                      <button
                        type="button"
                        onClick={onOpenVideos}
                        className="min-h-[40px] px-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline hidden sm:inline-flex items-center"
                      >
                        {t.shortsBtn}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void onToggleSavePost(post)}
                      aria-label={isSaved ? t.savedCta : t.saveCta}
                      className={`min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                        isSaved
                          ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      <span className="hidden sm:inline">{isSaved ? t.savedCta : t.saveCta}</span>
                    </button>
                  </div>
                </div>

                {/* Comments & Nested Replies Drawer */}
                {openCommentsPostId === post.id && (
                  <div className="border-t border-zinc-200/70 dark:border-white/[0.06] koraa-inset p-4 space-y-3">
                    {postComments.length === 0 ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        No comments yet. Mention someone with @handle or start the conversation.
                      </p>
                    ) : (
                      <div className="space-y-3 max-h-64 overflow-y-auto pe-1">
                        {(topComments.length > 0 ? topComments : postComments).map((c) => {
                          const childReplies = repliesByParent[c.id] || [];
                          return (
                            <div key={c.id} className="space-y-2">
                              <div className="text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <span className="font-semibold text-zinc-950 dark:text-zinc-100 me-1.5">
                                      {c.authorName}
                                    </span>
                                    <span className="text-zinc-500 dark:text-zinc-400">
                                      @{c.authorHandle}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReplyingTo({
                                        parentCommentId: c.id,
                                        replyToName: c.authorName,
                                      })
                                    }
                                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline px-1.5 py-0.5"
                                  >
                                    Reply
                                  </button>
                                </div>
                                <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                                  {c.text}
                                </p>
                              </div>

                              {childReplies.length > 0 && (
                                <div className="ms-4 ps-3 border-s-2 border-emerald-600/35 space-y-2">
                                  {childReplies.map((reply) => (
                                    <div key={reply.id} className="text-xs space-y-0.5">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <CornerDownRight className="w-3 h-3 text-emerald-600" />
                                        <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                                          {reply.authorName}
                                        </span>
                                        <span className="text-zinc-500 dark:text-zinc-400">
                                          @{reply.authorHandle}
                                        </span>
                                        {reply.replyToName && (
                                          <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                            → {reply.replyToName}
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-zinc-700 dark:text-zinc-300 ps-4">
                                        {reply.text}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {replyingTo && (
                      <div className="flex items-center justify-between rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                        <span>
                          Replying to <strong>{replyingTo.replyToName}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          className="p-0.5 hover:opacity-75"
                          aria-label="Cancel reply"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <form onSubmit={(e) => handleCommentSubmit(e, post)} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        maxLength={500}
                        placeholder={
                          replyingTo
                            ? `Reply to ${replyingTo.replyToName}...`
                            : 'Add a comment or @mention...'
                        }
                        className="flex-1 min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 text-xs text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <button
                        type="submit"
                        aria-label="Send comment"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}
              </article>

              {sponsoredAd && (
                <aside className="koraa-surface rounded-2xl overflow-hidden border border-amber-300/60 dark:border-amber-700/40">
                  <div className="px-4 py-2.5 bg-amber-50/70 dark:bg-amber-950/30 border-b border-amber-200/60 dark:border-amber-900/40 flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                      <Megaphone className="w-3.5 h-3.5" />
                      <span>Sponsored · {sponsoredAd.businessName}</span>
                    </span>
                    <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3 h-3" />
                        {sponsoredAd.targetCountries || sponsoredAd.targetRegion}
                      </span>
                      {onReportAd && (
                        <button
                          type="button"
                          onClick={() => setReportingAd(sponsoredAd)}
                          className="text-zinc-500 hover:text-rose-600 inline-flex items-center gap-0.5"
                          title="Report promotion"
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  {sponsoredAd.mediaUrl && (
                    <div className="bg-black max-h-72 overflow-hidden">
                      {isVideoMediaUrl(sponsoredAd.mediaUrl) || sponsoredAd.mediaKind === 'video' ? (
                        <video
                          src={sponsoredAd.mediaUrl}
                          controls
                          playsInline
                          className="w-full max-h-72 object-cover"
                        />
                      ) : (
                        <SafeImage
                          src={sponsoredAd.mediaUrl}
                          alt={sponsoredAd.headline}
                          className="w-full max-h-72 object-cover"
                        />
                      )}
                    </div>
                  )}
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                        {sponsoredAd.headline}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {sponsoredAd.targetInterests || sponsoredAd.targetAudience || 'Commercial Promotion'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onTrackAdClick?.(sponsoredAd);
                        onVisitAdBusiness?.(sponsoredAd);
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <span>Explore Business</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </aside>
              )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Safety Report Modal */}
      {(reportingPost || reportingAd) && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              {reportingPost
                ? `Report post by @${reportingPost.authorHandle}`
                : `Report promotion by ${reportingAd?.businessName}`}
            </h3>
            <form onSubmit={handleSubmitReport} className="space-y-3">
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                rows={3}
                maxLength={400}
                required
                placeholder="Describe why this content violates Koraa safety guidelines..."
                className="w-full rounded-xl koraa-inset p-3 text-sm text-zinc-950 dark:text-zinc-100"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReportingPost(null);
                    setReportingAd(null);
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold"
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
