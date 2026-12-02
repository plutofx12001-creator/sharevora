import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Bell,
  Bookmark,
  Camera,
  Check,
  Clock,
  Compass,
  Download,
  Film,
  Globe,
  Image as ImageIcon,
  Lock,
  LogIn,
  LogOut,
  MailCheck,
  MapPin,
  MessageSquare,
  Moon,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Sun,
  Type,
  UserCheck,
  UserPlus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { ASSET_IMAGES } from '../data/showcase';
import {
  CURRENCIES,
  CURRENCY_CODES,
  LANGUAGE_OPTIONS,
  getTranslations,
} from '../data/i18n';
import {
  TIMEZONE_OPTIONS,
  compressImageToDataUrl,
  formatLastSeenLabel,
  isProfileOnline,
  isVideoMediaUrl,
} from '../lib/firebase';
import {
  COUNTRIES_CATALOG,
  formatLocaleDateTime,
  formatLocaleNumber,
  getCountryFlag,
  getCountryMeta,
  isValidInternationalPhone,
  normalizeInternationalPhone,
} from '../lib/global';
import {
  AccountType,
  AgeEligibilityGroup,
  CallPrivacyLevel,
  ContentDiscoveryScope,
  CurrencyCode,
  DateFormatPreference,
  FriendRequestItem,
  GameScoreItem,
  LanguageCode,
  NotificationPreferences,
  PostItem,
  PrivacyPreferences,
  PublicProfile,
  ReportItem,
  TextScaleOption,
} from '../types';
import { computePlayerProgression, getGameTitle } from '../lib/gaming';
import { CALL_PRIVACY_OPTIONS } from '../lib/liveAndCalls';
import { SafeImage } from './SafeImage';

export interface GlobalPrefsUpdatePayload {
  preferredCountry?: string;
  preferredLanguage?: LanguageCode;
  preferredCurrency?: CurrencyCode;
  dateFormatPreference?: DateFormatPreference;
  textScale?: TextScaleOption;
  dataSaver?: boolean;
  contentDiscoveryScope?: ContentDiscoveryScope;
  ageGroup?: AgeEligibilityGroup;
  phoneNumber?: string;
  notificationPrefs?: NotificationPreferences;
  privacyPrefs?: PrivacyPreferences;
}

interface ProfileAndSafetyProps {
  currentUserId: string | null;
  currentUserEmail: string | null;
  emailVerified: boolean;
  profile: PublicProfile | null;
  callPrivacy: CallPrivacyLevel;
  notifyFollowedLive: boolean;
  preferredCurrency: CurrencyCode;
  dateFormat: DateFormatPreference;
  textScale: TextScaleOption;
  dataSaver: boolean;
  contentScope: ContentDiscoveryScope;
  ageGroup: AgeEligibilityGroup;
  phoneNumber: string;
  notificationPrefs: NotificationPreferences;
  privacyPrefs: PrivacyPreferences;
  allProfiles: PublicProfile[];
  allPosts: PostItem[];
  allScores: GameScoreItem[];
  savedPostIds: Set<string>;
  followedUserIds: Set<string>;
  followerUserIds: Set<string>;
  friendRequests: FriendRequestItem[];
  blockedUsers: { id: string; blockedUserId: string }[];
  reports: ReportItem[];
  language: LanguageCode;
  darkMode: boolean;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleDarkMode: () => void;
  onUpdateCallPrivacy: (updates: {
    callPrivacy?: CallPrivacyLevel;
    notifyFollowedLive?: boolean;
  }) => Promise<void>;
  onUpdateGlobalPreferences: (updates: GlobalPrefsUpdatePayload) => Promise<void>;
  onOpenAuthModal: () => void;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (updates: {
    displayName: string;
    handle: string;
    bio: string;
    avatarUrl: string;
    coverUrl: string;
    country: string;
    location: string;
    timezone: string;
    language: string;
    accountType: AccountType;
    visibility: 'public' | 'private';
  }) => Promise<void>;
  onUnblockUser: (blockId: string) => Promise<void>;
  onToggleFollow: (targetUid: string, targetName: string) => Promise<void>;
  onSendFriendRequest: (target: PublicProfile) => Promise<void>;
  onRespondFriendRequest: (req: FriendRequestItem, status: 'accepted' | 'declined') => Promise<void>;
  onCancelOrRemoveFriend: (req: FriendRequestItem) => Promise<void>;
  onStartDirectMessage: (target: PublicProfile) => Promise<void>;
  onViewProfile: (uid: string) => void;
  onToggleSavePost: (post: PostItem) => Promise<void>;
  onOpenAdmin?: () => void;
  onOpenPlatformHub?: () => void;
  onOpenPlayArena?: () => void;
  isOwnerAdmin: boolean;
}

const AVATAR_PRESETS = [
  { label: 'Studio 1', url: ASSET_IMAGES.amaraPortrait },
  { label: 'Studio 2', url: ASSET_IMAGES.tundePortrait },
  { label: 'Lagos Lab', url: ASSET_IMAGES.lagosStudio },
];

const COVER_PRESETS = [
  { label: 'Creators Hub', url: ASSET_IMAGES.creatorsMeetup },
  { label: 'Live Stage', url: ASSET_IMAGES.afrobeatsLive },
  { label: 'Street Style', url: ASSET_IMAGES.streetStyle },
];

export const ProfileAndSafety: React.FC<ProfileAndSafetyProps> = ({
  currentUserId,
  currentUserEmail,
  emailVerified,
  profile,
  callPrivacy,
  notifyFollowedLive,
  preferredCurrency,
  dateFormat,
  textScale,
  dataSaver,
  contentScope,
  ageGroup,
  phoneNumber,
  notificationPrefs,
  privacyPrefs,
  allProfiles,
  allPosts,
  allScores,
  savedPostIds,
  followedUserIds,
  followerUserIds,
  friendRequests,
  blockedUsers,
  reports,
  language,
  darkMode,
  onChangeLanguage,
  onToggleDarkMode,
  onUpdateCallPrivacy,
  onUpdateGlobalPreferences,
  onOpenAuthModal,
  onResendVerification,
  onRefreshVerification,
  onSignOut,
  onSaveProfile,
  onUnblockUser,
  onToggleFollow,
  onSendFriendRequest,
  onRespondFriendRequest,
  onCancelOrRemoveFriend,
  onStartDirectMessage,
  onViewProfile,
  onToggleSavePost,
  onOpenAdmin,
  onOpenPlatformHub,
  onOpenPlayArena,
  isOwnerAdmin,
}) => {
  const t = getTranslations(language);
  const gamingStats = useMemo(
    () => computePlayerProgression(allScores, currentUserId),
    [allScores, currentUserId]
  );
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [handle, setHandle] = useState(profile?.handle || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [coverUrl, setCoverUrl] = useState(profile?.coverUrl || '');
  const [country, setCountry] = useState(profile?.country || 'Nigeria');
  const [location, setLocation] = useState(profile?.location || 'Lagos');
  const [timezone, setTimezone] = useState(profile?.timezone || 'Africa/Lagos');
  const [prefLang, setPrefLang] = useState(profile?.language || 'English');
  const [phoneInput, setPhoneInput] = useState(phoneNumber || '');
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  const [accountType, setAccountType] = useState<AccountType>(profile?.accountType || 'creator');
  const [visibility, setVisibility] = useState<'public' | 'private'>(profile?.visibility || 'public');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [networkTab, setNetworkTab] = useState<'friends' | 'requests' | 'following' | 'followers' | 'discover'>('friends');
  const [postsTab, setPostsTab] = useState<'mine' | 'saved'>('mine');

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setHandle(profile.handle);
      setBio(profile.bio);
      setAvatarUrl(profile.avatarUrl);
      setCoverUrl(profile.coverUrl || '');
      setCountry(profile.country);
      setLocation(profile.location || '');
      setTimezone(profile.timezone || 'Africa/Lagos');
      setPrefLang(profile.language);
      setAccountType(profile.accountType);
      setVisibility(profile.visibility);
    }
  }, [profile]);

  useEffect(() => {
    setPhoneInput(phoneNumber || '');
  }, [phoneNumber]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadErr(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 260, 55000);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Failed to process profile photo.');
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadErr(null);
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 180000);
      setCoverUrl(dataUrl);
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Failed to process cover photo.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneErr(null);
    const meta = getCountryMeta(country);
    const trimmedPhone = phoneInput.trim();
    const formattedPhone = trimmedPhone
      ? trimmedPhone.startsWith('+')
        ? `+${trimmedPhone.replace(/\D/g, '')}`
        : normalizeInternationalPhone(meta?.dialCode || '+234', trimmedPhone)
      : '';

    if (formattedPhone && !isValidInternationalPhone(formattedPhone)) {
      setPhoneErr('Enter a valid international E.164 phone number (e.g. +2348012345678).');
      return;
    }

    setSaving(true);
    setSavedMsg(false);
    try {
      await onSaveProfile({
        displayName,
        handle,
        bio,
        avatarUrl,
        coverUrl,
        country,
        location,
        timezone,
        language: prefLang,
        accountType,
        visibility,
      });
      await onUpdateGlobalPreferences({
        preferredCountry: country,
        phoneNumber: formattedPhone,
      });
      setPhoneInput(formattedPhone);
      setSavedMsg(true);
      window.setTimeout(() => setSavedMsg(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const incomingRequests = useMemo(
    () =>
      friendRequests.filter(
        (r) => r.status === 'pending' && r.toId === currentUserId
      ),
    [friendRequests, currentUserId]
  );

  const outgoingRequests = useMemo(
    () =>
      friendRequests.filter(
        (r) => r.status === 'pending' && r.fromId === currentUserId
      ),
    [friendRequests, currentUserId]
  );

  const acceptedFriendPairs = useMemo(() => {
    return friendRequests
      .filter((r) => r.status === 'accepted')
      .map((req) => {
        const peerUid = req.fromId === currentUserId ? req.toId : req.fromId;
        const peerProfile = allProfiles.find((p) => p.uid === peerUid) || {
          uid: peerUid,
          displayName: req.fromId === currentUserId ? req.toName : req.fromName,
          handle: req.fromId === currentUserId ? req.toHandle : req.fromHandle,
          bio: '',
          avatarUrl: '',
          country: 'Global',
          language: 'English',
          accountType: 'personal' as AccountType,
          visibility: 'public' as const,
          followersCount: 0,
          followingCount: 0,
          isVerifiedCreator: false,
        };
        return { req, peerProfile };
      });
  }, [friendRequests, currentUserId, allProfiles]);

  const followedProfiles = useMemo(
    () => allProfiles.filter((p) => followedUserIds.has(p.uid)),
    [allProfiles, followedUserIds]
  );

  const followerProfiles = useMemo(
    () => allProfiles.filter((p) => followerUserIds.has(p.uid)),
    [allProfiles, followerUserIds]
  );

  const blockedIdSet = useMemo(
    () => new Set(blockedUsers.map((b) => b.blockedUserId)),
    [blockedUsers]
  );

  const suggestedProfiles = useMemo(() => {
    return allProfiles
      .filter(
        (p) =>
          p.uid !== currentUserId &&
          !followedUserIds.has(p.uid) &&
          !blockedIdSet.has(p.uid)
      )
      .sort((a, b) => {
        const aSameCountry = a.country === (profile?.country || 'Nigeria') ? 1 : 0;
        const bSameCountry = b.country === (profile?.country || 'Nigeria') ? 1 : 0;
        if (aSameCountry !== bSameCountry) return bSameCountry - aSameCountry;
        return b.followersCount - a.followersCount;
      });
  }, [allProfiles, currentUserId, followedUserIds, blockedIdSet, profile?.country]);

  const myPosts = useMemo(
    () => (currentUserId ? allPosts.filter((p) => p.authorId === currentUserId) : []),
    [allPosts, currentUserId]
  );

  const savedPosts = useMemo(
    () => allPosts.filter((p) => savedPostIds.has(p.id)),
    [allPosts, savedPostIds]
  );

  const findReqForUser = (targetUid: string) =>
    friendRequests.find(
      (r) =>
        (r.fromId === currentUserId && r.toId === targetUid) ||
        (r.fromId === targetUid && r.toId === currentUserId)
    );

  return (
    <div className="space-y-6">
      {/* Account & Cover Photo Header */}
      <section className="koraa-surface rounded-2xl overflow-hidden">
        {!currentUserId ? (
          <div className="p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                Your Koraa Account
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Register or sign in with Google or Email to customize your cover photo, profile, location &amp; timezone, add friends, save posts, and sync live across devices.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="min-h-[48px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In / Register</span>
            </button>
          </div>
        ) : (
          <div>
            {/* Cover Banner */}
            <div className="relative h-36 sm:h-44 bg-gradient-to-br from-emerald-900 via-zinc-900 to-zinc-950">
              {(coverUrl || profile?.coverUrl) && (
                <SafeImage
                  src={coverUrl || profile?.coverUrl}
                  alt="Profile cover banner"
                  className="w-full h-full object-cover opacity-90"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
            </div>

            <div className="p-5 md:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-14 relative z-10">
                <div className="flex items-end gap-4 min-w-0">
                  <div className="relative shrink-0">
                    <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-white dark:border-[#11151E] bg-zinc-200 dark:bg-zinc-800 shadow-lg">
                      <SafeImage
                        src={avatarUrl || profile?.avatarUrl}
                        alt={profile?.displayName || 'Profile'}
                        className="w-full h-full object-cover"
                        fallbackLabel={(profile?.displayName || 'K').slice(0, 2).toUpperCase()}
                      />
                    </div>
                    <span
                      title="Online now"
                      className="absolute bottom-1 end-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-[#11151E]"
                    />
                  </div>
                  <div className="min-w-0 pt-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 truncate">
                        {profile?.displayName || 'Koraa Member'}
                      </h1>
                      {profile?.isVerifiedCreator && (
                        <BadgeCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      )}
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                        Online now
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      @{profile?.handle || 'member'} · {getCountryFlag(profile?.country)}{' '}
                      {profile?.location ? `${profile.location}, ` : ''}
                      {profile?.country || 'Nigeria'} · {profile?.timezone || 'Africa/Lagos'}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {currentUserEmail} · {emailVerified ? 'Verified' : 'Email verification pending'}
                      {phoneNumber ? ` · ${phoneNumber}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isOwnerAdmin && onOpenAdmin && (
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="min-h-[44px] px-4 rounded-xl bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-semibold"
                    >
                      Open Owner Console
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>

              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                {profile?.bio || 'Add a biography below so creators worldwide know what you share.'}
              </p>

              <div className="grid grid-cols-4 gap-2 text-center koraa-inset rounded-xl p-3">
                <div>
                  <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                    {profile?.followersCount ?? followerProfiles.length}
                  </div>
                  <div className="text-[11px] text-zinc-500">Followers</div>
                </div>
                <div>
                  <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                    {profile?.followingCount ?? followedProfiles.length}
                  </div>
                  <div className="text-[11px] text-zinc-500">Following</div>
                </div>
                <div>
                  <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                    {acceptedFriendPairs.length}
                  </div>
                  <div className="text-[11px] text-zinc-500">Friends</div>
                </div>
                <div>
                  <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                    {myPosts.length}
                  </div>
                  <div className="text-[11px] text-zinc-500">Posts</div>
                </div>
              </div>

              {!emailVerified && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-semibold">
                    Verify your email address to unlock Firestore profile edits, posts, friend requests, and messages.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onRefreshVerification();
                        setVerifyNotice('Checked latest verification status.');
                      }}
                      className="min-h-[38px] px-3 rounded-lg bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh Verification Status</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onResendVerification();
                        setVerifyNotice('Verification email sent! Please check your inbox.');
                      }}
                      className="min-h-[38px] px-3 rounded-lg border border-amber-300 dark:border-amber-700 font-semibold inline-flex items-center gap-1.5"
                    >
                      <MailCheck className="w-3.5 h-3.5" />
                      <span>Resend Verification Email</span>
                    </button>
                  </div>
                  {verifyNotice && <p className="text-[11px]">{verifyNotice}</p>}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Global Language, Currency, Date Format & Theme */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>{t.globalSettingsTitle}</span>
          </h2>
          <span className="text-[11px] font-mono-tabular text-zinc-500 dark:text-zinc-400">
            {formatLocaleDateTime(Date.now(), {
              language,
              timezone: profile?.timezone || timezone,
              dateFormat,
              mode: 'datetime',
            })}{' '}
            · {formatLocaleNumber(12345.67, language)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-400">
              {t.settingsLanguage}
            </span>
            <select
              aria-label="Interface Language"
              value={language}
              onChange={(e) => {
                const next = e.target.value as LanguageCode;
                onChangeLanguage(next);
                void onUpdateGlobalPreferences({ preferredLanguage: next });
              }}
              className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-semibold text-zinc-950 dark:text-zinc-100"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nativeLabel} · {opt.label} ({opt.dir.toUpperCase()})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-400">
              {t.preferredCurrencyLabel}
            </span>
            <select
              aria-label="Preferred Display Currency"
              value={preferredCurrency}
              onChange={(e) =>
                void onUpdateGlobalPreferences({
                  preferredCurrency: e.target.value as CurrencyCode,
                })
              }
              className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-semibold text-zinc-950 dark:text-zinc-100"
            >
              {CURRENCY_CODES.map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCIES[code].symbol}) · {CURRENCIES[code].name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-zinc-600 dark:text-zinc-400">
              {t.dateFormatLabel}
            </span>
            <select
              aria-label="Date and Number Format"
              value={dateFormat}
              onChange={(e) =>
                void onUpdateGlobalPreferences({
                  dateFormatPreference: e.target.value as DateFormatPreference,
                })
              }
              className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-semibold text-zinc-950 dark:text-zinc-100"
            >
              <option value="auto">Auto (Locale Default)</option>
              <option value="DMY">DD/MM/YYYY (International)</option>
              <option value="MDY">MM/DD/YYYY (North America)</option>
              <option value="YMD">YYYY-MM-DD (ISO)</option>
            </select>
          </label>

          <div className="flex flex-col justify-end">
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="w-full min-h-[44px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-2"
            >
              {darkMode ? (
                <Moon className="w-4 h-4 text-amber-500" />
              ) : (
                <Sun className="w-4 h-4 text-amber-600" />
              )}
              <span>{darkMode ? 'Obsidian Dark' : 'Pearl Daylight'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Accessibility, Reading Size & Data-Saving Mode */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
          <Type className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <span>{t.accessibilityTitle}</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="koraa-inset rounded-xl p-3.5 space-y-2">
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {t.fontSizeLabel}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'standard' as const, label: 'Standard' },
                  { id: 'large' as const, label: 'Large' },
                  { id: 'xlarge' as const, label: 'XL' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void onUpdateGlobalPreferences({ textScale: opt.id })}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    textScale === opt.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-white dark:bg-[#11151E] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="koraa-inset rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{t.dataSaverLabel}</span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                Defers video preloads &amp; autoplay until tapped on low-bandwidth connections.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onUpdateGlobalPreferences({ dataSaver: !dataSaver })}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold shrink-0 ${
                dataSaver
                  ? 'bg-emerald-700 text-white'
                  : 'border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {dataSaver ? 'On' : 'Off'}
            </button>
          </div>

          <div className="koraa-inset rounded-xl p-3.5 space-y-2">
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Default Content Discovery
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  void onUpdateGlobalPreferences({ contentDiscoveryScope: 'global' })
                }
                className={`min-h-[36px] rounded-lg text-xs font-semibold ${
                  contentScope === 'global'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white dark:bg-[#11151E] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10'
                }`}
              >
                {t.discoveryGlobal}
              </button>
              <button
                type="button"
                onClick={() =>
                  void onUpdateGlobalPreferences({ contentDiscoveryScope: 'local' })
                }
                className={`min-h-[36px] rounded-lg text-xs font-semibold ${
                  contentScope === 'local'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white dark:bg-[#11151E] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-white/10'
                }`}
              >
                {t.discoveryLocal}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Calls & Livestream Privacy + Notification Category Preferences */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <div>
                <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                  Who Can Call Me (Voice &amp; Video)
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Protects your account from unwanted call rings
                </div>
              </div>
            </div>
            <select
              aria-label="Who can call me"
              value={callPrivacy}
              onChange={(e) =>
                void onUpdateCallPrivacy({ callPrivacy: e.target.value as CallPrivacyLevel })
              }
              className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-semibold text-zinc-950 dark:text-zinc-100"
            >
              {CALL_PRIVACY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {CALL_PRIVACY_OPTIONS.find((o) => o.value === callPrivacy)?.description}
            </p>
          </div>

          <div className="flex flex-col justify-between gap-3 koraa-inset rounded-xl p-4">
            <div className="flex items-start gap-2.5">
              <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                  Followed Creator Live Alerts
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Receive automatic notifications when creators you follow start a live broadcast.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onUpdateCallPrivacy({ notifyFollowedLive: !notifyFollowedLive })}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold self-start transition-colors ${
                notifyFollowedLive
                  ? 'bg-emerald-700 text-white'
                  : 'border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {notifyFollowedLive ? 'Live Alerts Enabled' : 'Live Alerts Muted'}
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-200/70 dark:border-white/10 space-y-2.5">
          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {t.notifPrefsTitle}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(
              [
                { key: 'followsAndFriends' as const, label: `${t.notifLabels.follow} & ${t.notifLabels.friend_request}` },
                { key: 'messagesAndCalls' as const, label: `${t.notifLabels.message} & ${t.notifLabels.call}` },
                { key: 'likesAndComments' as const, label: `${t.notifLabels.like} & ${t.notifLabels.comment}` },
                { key: 'liveStreams' as const, label: t.notifLabels.live },
                { key: 'businessAndOrders' as const, label: `${t.notifLabels.business} & ${t.notifLabels.order}` },
                { key: 'gamesAndCommunity' as const, label: `${t.notifLabels.game} & ${t.notifLabels.community}` },
              ] as const
            ).map((item) => {
              const enabled = notificationPrefs[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    void onUpdateGlobalPreferences({
                      notificationPrefs: {
                        ...notificationPrefs,
                        [item.key]: !enabled,
                      },
                    })
                  }
                  className="min-h-[40px] px-3 rounded-xl koraa-inset flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                    {item.label}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                      enabled
                        ? 'bg-emerald-700 text-white'
                        : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {enabled ? 'On' : 'Off'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* International Legal, Privacy, Age Protections & Data Export */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>{t.privacyTitle}</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {getCountryMeta(profile?.country || country)?.privacyNote ||
                'User-managed privacy, visibility, age protection, and JSON data export preferences.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              const payload = {
                exportedAtUtc: new Date().toISOString(),
                accountEmail: currentUserEmail || null,
                phoneNumberPrivate: phoneNumber || null,
                profile: profile || null,
                preferences: {
                  language,
                  preferredCurrency,
                  dateFormat,
                  textScale,
                  dataSaver,
                  contentScope,
                  ageGroup,
                  notificationPrefs,
                  privacyPrefs,
                },
                savedPostIds: Array.from(savedPostIds),
                followedUserIds: Array.from(followedUserIds),
                myPosts: allPosts.filter((p) => p.authorId === currentUserId),
                myGameScores: allScores.filter((s) => s.userId === currentUserId),
                myReports: reports,
              };
              const blob = new Blob([JSON.stringify(payload, null, 2)], {
                type: 'application/json',
              });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `koraa-personal-data-${currentUserId || 'guest'}.json`;
              document.body.appendChild(link);
              link.click();
              link.remove();
              URL.revokeObjectURL(url);
              setExportNotice('Downloaded JSON archive of your account profile, preferences, and posts.');
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.exportDataCta}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <label className="koraa-inset rounded-xl p-3 space-y-1 text-xs block">
            <span className="font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t.ageEligibilityLabel}</span>
            </span>
            <select
              aria-label={t.ageEligibilityLabel}
              value={ageGroup}
              onChange={(e) => {
                const nextAge = e.target.value as AgeEligibilityGroup;
                void onUpdateGlobalPreferences({
                  ageGroup: nextAge,
                  privacyPrefs: {
                    ...privacyPrefs,
                    restrictedMinorProtections:
                      nextAge === '13_17' ? true : privacyPrefs.restrictedMinorProtections,
                  },
                });
              }}
              className="w-full min-h-[38px] rounded-lg bg-white dark:bg-[#11151E] border border-zinc-200 dark:border-white/10 px-2.5 text-xs font-medium text-zinc-950 dark:text-zinc-100"
            >
              <option value="18_plus">18+ Adult Account</option>
              <option value="13_17">13–17 Youth Protected Mode</option>
              <option value="unspecified">Prefer Not to Say (Restricted 18+ Ads)</option>
            </select>
          </label>

          {(
            [
              { key: 'searchableByCountries' as const, label: 'Discoverable in Global Country Search' },
              { key: 'personalizedDiscovery' as const, label: 'Regional & Language Feed Ranking' },
              { key: 'analyticsOptIn' as const, label: 'Platform Usage & Performance Analytics' },
              { key: 'marketingEmailsOptIn' as const, label: 'Product & Creator Updates Emails' },
              { key: 'restrictedMinorProtections' as const, label: 'Filter 18+ Sponsored Ad Campaigns' },
            ] as const
          ).map((toggle) => {
            const active = privacyPrefs[toggle.key];
            return (
              <button
                key={toggle.key}
                type="button"
                onClick={() =>
                  void onUpdateGlobalPreferences({
                    privacyPrefs: {
                      ...privacyPrefs,
                      [toggle.key]: !active,
                    },
                  })
                }
                className="min-h-[48px] px-3 py-2 rounded-xl koraa-inset flex items-center justify-between gap-2 text-xs text-start"
              >
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {toggle.label}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                    active
                      ? 'bg-emerald-700 text-white'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {active ? 'Enabled' : 'Disabled'}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Note: These privacy and consent switches update your stored preferences in Koraa. Full statutory compliance (GDPR/NDPR/COPPA) requires independent legal review before commercial public launch.
        </p>
        {exportNotice && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {exportNotice}
          </p>
        )}
      </section>

      {/* Edit Profile Form */}
      {currentUserId && emailVerified && (
        <section className="koraa-surface rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
            Edit Personal Profile, Photos &amp; Location
          </h2>

          {/* Avatar & Cover Upload Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="koraa-inset rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Profile Picture
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-12 h-12 rounded-full overflow-hidden border border-zinc-200 dark:border-white/10 shrink-0">
                  <SafeImage
                    src={avatarUrl}
                    alt="Profile preview"
                    className="w-full h-full object-cover"
                    fallbackLabel={(displayName || 'K').slice(0, 2).toUpperCase()}
                  />
                </div>
                <label className="min-h-[38px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Upload Avatar</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setAvatarUrl(preset.url)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium border ${
                      avatarUrl === preset.url
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="koraa-inset rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Cover Photo
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-20 h-12 rounded-lg overflow-hidden border border-zinc-200 dark:border-white/10 bg-zinc-800 shrink-0">
                  {coverUrl && (
                    <SafeImage
                      src={coverUrl}
                      alt="Cover preview"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <label className="min-h-[38px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Upload Cover</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COVER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setCoverUrl(preset.url)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium border ${
                      coverUrl === preset.url
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {uploadErr && <p className="text-xs text-rose-600">{uploadErr}</p>}

          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">Display Name</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-sm text-zinc-950 dark:text-zinc-100"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">Handle</span>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-sm text-zinc-950 dark:text-zinc-100"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">Biography</span>
              <textarea
                rows={2}
                maxLength={280}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl koraa-inset p-3 text-sm text-zinc-950 dark:text-zinc-100"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">Country</span>
                <select
                  value={country}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    setCountry(nextCountry);
                    const meta = getCountryMeta(nextCountry);
                    if (meta) setTimezone(meta.defaultTimezone);
                  }}
                  className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                >
                  {COUNTRIES_CATALOG.map((c) => (
                    <option key={c.iso2} value={c.name}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                  <option value="Global">🌍 Global</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  City / Location
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Victoria Island, Lagos"
                  className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Time Zone
                </span>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  Phone (E.164 · Private)
                </span>
                <input
                  type="tel"
                  maxLength={24}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder={`${getCountryMeta(country)?.dialCode || '+234'} 801 234 5678`}
                  className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-mono-tabular text-zinc-950 dark:text-zinc-100"
                />
              </label>
            </div>
            {phoneErr && <p className="text-xs text-rose-600">{phoneErr}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">Account Mode</span>
                <select
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as AccountType)}
                  className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                >
                  <option value="personal">Personal</option>
                  <option value="creator">Creator</option>
                  <option value="business">Business</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">Profile Privacy</span>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                  className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-medium text-zinc-950 dark:text-zinc-100"
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between pt-1">
              {savedMsg ? (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                  <Check className="w-4 h-4" />
                  <span>Profile saved to Firestore</span>
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Friends, Requests, Followers, Following & People Suggestions */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Friends, Followers &amp; Suggestions</span>
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: 'friends' as const, label: `Friends (${acceptedFriendPairs.length})` },
              {
                id: 'requests' as const,
                label: `Requests (${incomingRequests.length + outgoingRequests.length})`,
              },
              { id: 'following' as const, label: `Following (${followedProfiles.length})` },
              { id: 'followers' as const, label: `Followers (${followerProfiles.length})` },
              { id: 'discover' as const, label: `Suggested (${suggestedProfiles.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setNetworkTab(t.id)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  networkTab === t.id
                    ? 'bg-emerald-700 text-white'
                    : 'koraa-inset text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {networkTab === 'friends' && (
          <div className="space-y-2.5">
            {acceptedFriendPairs.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                You have not added mutual friends yet. Open &ldquo;Suggested&rdquo; or any member profile to send a friend request.
              </p>
            ) : (
              acceptedFriendPairs.map(({ req, peerProfile }) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-3 rounded-xl koraa-inset p-3"
                >
                  <button
                    type="button"
                    onClick={() => onViewProfile(peerProfile.uid)}
                    className="flex items-center gap-3 min-w-0 text-start"
                  >
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-full overflow-hidden border border-zinc-200 dark:border-white/10">
                        <SafeImage
                          src={peerProfile.avatarUrl}
                          alt={peerProfile.displayName}
                          className="w-full h-full object-cover"
                          fallbackLabel={peerProfile.displayName.slice(0, 2).toUpperCase()}
                        />
                      </div>
                      {isProfileOnline(peerProfile) && (
                        <span className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#0E1218]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                        {peerProfile.displayName}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        @{peerProfile.handle} · {formatLastSeenLabel(peerProfile)}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onStartDirectMessage(peerProfile)}
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Chat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onCancelOrRemoveFriend(req)}
                      className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/10 text-xs text-zinc-600 dark:text-zinc-300"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {networkTab === 'requests' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                Incoming Requests ({incomingRequests.length})
              </h3>
              {incomingRequests.length === 0 ? (
                <p className="text-xs text-zinc-500">No pending incoming friend requests.</p>
              ) : (
                incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-2 rounded-xl koraa-inset p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                        {req.fromName}
                      </div>
                      <div className="text-[11px] text-zinc-500">@{req.fromHandle}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onRespondFriendRequest(req, 'accepted')}
                        className="min-h-[36px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onRespondFriendRequest(req, 'declined')}
                        className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {outgoingRequests.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Sent Requests ({outgoingRequests.length})
                </h3>
                {outgoingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-2 rounded-xl koraa-inset p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                        {req.toName}
                      </div>
                      <div className="text-[11px] text-zinc-500">@{req.toHandle} · Pending</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onCancelOrRemoveFriend(req)}
                      className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-600 dark:text-zinc-300"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {networkTab === 'following' && (
          <div className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
            {followedProfiles.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Creators you follow from the feed or videos appear here.
              </p>
            ) : (
              followedProfiles.map((fp) => (
                <div key={fp.uid} className="py-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onViewProfile(fp.uid)}
                    className="min-w-0 text-left flex items-center gap-2.5"
                  >
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 rounded-full overflow-hidden border border-zinc-200 dark:border-white/10">
                        <SafeImage
                          src={fp.avatarUrl}
                          alt={fp.displayName}
                          className="w-full h-full object-cover"
                          fallbackLabel={fp.displayName.slice(0, 2).toUpperCase()}
                        />
                      </div>
                      {isProfileOnline(fp) && (
                        <span className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#0E1218]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                        {fp.displayName}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        @{fp.handle} · {fp.country} · {formatLastSeenLabel(fp)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onToggleFollow(fp.uid, fp.displayName)}
                    className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300 shrink-0"
                  >
                    Unfollow
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {networkTab === 'followers' && (
          <div className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
            {followerProfiles.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Members who follow your account appear here in real time.
              </p>
            ) : (
              followerProfiles.map((fp) => {
                const followingBack = followedUserIds.has(fp.uid);
                return (
                  <div key={fp.uid} className="py-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewProfile(fp.uid)}
                      className="min-w-0 text-left flex items-center gap-2.5"
                    >
                      <div className="w-9 h-9 rounded-full overflow-hidden border border-zinc-200 dark:border-white/10 shrink-0">
                        <SafeImage
                          src={fp.avatarUrl}
                          alt={fp.displayName}
                          className="w-full h-full object-cover"
                          fallbackLabel={fp.displayName.slice(0, 2).toUpperCase()}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                          {fp.displayName}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          @{fp.handle} · {fp.country}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onToggleFollow(fp.uid, fp.displayName)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold shrink-0 ${
                        followingBack
                          ? 'border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                          : 'bg-emerald-700 text-white'
                      }`}
                    >
                      {followingBack ? 'Following' : 'Follow Back'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {networkTab === 'discover' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {suggestedProfiles.length === 0 ? (
              <p className="text-xs text-zinc-500">
                You are already following everyone currently visible.
              </p>
            ) : (
              suggestedProfiles.slice(0, 8).map((sp) => {
                const existingReq = findReqForUser(sp.uid);
                const isReal = !sp.uid.startsWith('showcase_');
                return (
                  <div
                    key={sp.uid}
                    className="rounded-xl koraa-inset p-3.5 flex flex-col justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onViewProfile(sp.uid)}
                      className="flex items-start gap-3 text-left min-w-0"
                    >
                      <div className="relative shrink-0">
                        <div className="w-10 h-10 rounded-full overflow-hidden border border-zinc-200 dark:border-white/10">
                          <SafeImage
                            src={sp.avatarUrl}
                            alt={sp.displayName}
                            className="w-full h-full object-cover"
                            fallbackLabel={sp.displayName.slice(0, 2).toUpperCase()}
                          />
                        </div>
                        {isProfileOnline(sp) && (
                          <span className="absolute bottom-0 end-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#0E1218]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                          {sp.displayName}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          @{sp.handle} · {sp.location ? `${sp.location}, ` : ''}
                          {sp.country}
                        </div>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-2 mt-1">
                          {sp.bio}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void onToggleFollow(sp.uid, sp.displayName)}
                        className="flex-1 min-h-[36px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Follow</span>
                      </button>
                      {isReal && !existingReq && (
                        <button
                          type="button"
                          onClick={() => void onSendFriendRequest(sp)}
                          className="flex-1 min-h-[36px] rounded-lg border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                        >
                          Add Friend
                        </button>
                      )}
                      {existingReq?.status === 'pending' && (
                        <span className="px-2.5 text-[11px] text-zinc-500 font-medium">
                          Pending
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* Personal Posts & Videos + Saved Bookmarks */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPostsTab('mine')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                postsTab === 'mine'
                  ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                  : 'koraa-inset text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>My Posts &amp; Videos ({myPosts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setPostsTab('saved')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                postsTab === 'saved'
                  ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                  : 'koraa-inset text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Saved Posts ({savedPosts.length})</span>
            </button>
          </div>
        </div>

        {postsTab === 'mine' ? (
          myPosts.length === 0 ? (
            <p className="text-xs text-zinc-500">
              You have not published any posts or short videos yet. Use the + Create button to share with the network.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {myPosts.map((p) => (
                <div key={p.id} className="rounded-xl koraa-inset p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>
                      {p.category} · {p.kind === 'short' ? 'Short Video' : 'Post'}
                    </span>
                    <span>
                      {p.likesCount} likes · {p.commentsCount} comments
                    </span>
                  </div>
                  <p className="text-zinc-800 dark:text-zinc-200 line-clamp-3">{p.caption}</p>
                  {p.mediaUrl && (
                    <div className="rounded-lg overflow-hidden max-h-36 bg-zinc-200 dark:bg-black">
                      {isVideoMediaUrl(p.mediaUrl) ? (
                        <div className="p-3 flex items-center gap-2 text-zinc-400">
                          <Film className="w-4 h-4 text-emerald-500" />
                          <span>Video attached</span>
                        </div>
                      ) : (
                        <SafeImage
                          src={p.mediaUrl}
                          alt={p.caption.slice(0, 60)}
                          className="w-full h-32 object-cover"
                        />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : savedPosts.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Bookmark any post from the Home feed to save it here for quick reading later.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedPosts.map((p) => (
              <div key={p.id} className="rounded-xl koraa-inset p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onViewProfile(p.authorId)}
                    className="font-semibold text-zinc-950 dark:text-zinc-100 hover:underline truncate"
                  >
                    {p.authorName} (@{p.authorHandle})
                  </button>
                  <button
                    type="button"
                    onClick={() => void onToggleSavePost(p)}
                    className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 shrink-0"
                  >
                    Unsave
                  </button>
                </div>
                <p className="text-zinc-700 dark:text-zinc-300 line-clamp-3">{p.caption}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Gaming Points, Level, Badges & Match History */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Gaming Points, Level &amp; Badges</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Non-monetary skill points (KP) and achievements earned in Koraa Play Arena.
            </p>
          </div>
          {onOpenPlayArena && (
            <button
              type="button"
              onClick={onOpenPlayArena}
              className="min-h-[36px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
            >
              Open Play Arena
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 text-center koraa-inset rounded-xl p-3">
          <div>
            <div className="text-base font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
              {gamingStats.kp.toLocaleString()} KP
            </div>
            <div className="text-[11px] text-zinc-500">Skill Points</div>
          </div>
          <div>
            <div className="text-base font-bold text-zinc-950 dark:text-zinc-100">
              Lv.{gamingStats.level} · {gamingStats.levelTitle}
            </div>
            <div className="text-[11px] text-zinc-500">Player Rank</div>
          </div>
          <div>
            <div className="text-base font-bold font-mono-tabular text-amber-600 dark:text-amber-400">
              {gamingStats.badges.filter((b) => b.earned).length}/{gamingStats.badges.length}
            </div>
            <div className="text-[11px] text-zinc-500">Badges</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {gamingStats.badges.map((b) => (
            <span
              key={b.id}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                b.earned
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                  : 'koraa-inset text-zinc-400 border-transparent'
              }`}
            >
              {b.title}
            </span>
          ))}
        </div>

        {gamingStats.recentHistory.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No game matches recorded yet. Play any game in the Play tab to build your history!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {gamingStats.recentHistory.slice(0, 4).map((sc) => (
              <div
                key={sc.id}
                className="rounded-xl koraa-inset px-3 py-2 flex items-center justify-between text-xs"
              >
                <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                  {getGameTitle(sc.gameId)}
                </span>
                <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                  {sc.score.toLocaleString()} pts
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Safety Controls */}
      <section className="koraa-surface rounded-2xl p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
          <ShieldBan className="w-4 h-4 text-rose-600" />
          <span>Safety, Blocking &amp; Reports</span>
        </h2>
        {blockedUsers.length === 0 && reports.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Blocked accounts and submitted safety reports appear here for quick review.
          </p>
        ) : (
          <div className="space-y-3">
            {blockedUsers.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-zinc-100 dark:border-white/[0.06]"
              >
                <span className="text-zinc-700 dark:text-zinc-300 truncate">
                  Blocked ID: {b.blockedUserId}
                </span>
                <button
                  type="button"
                  onClick={() => void onUnblockUser(b.id)}
                  className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/10 font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Unblock
                </button>
              </div>
            ))}

            {reports.slice(0, 4).map((r) => (
              <div key={r.id} className="text-xs flex items-start gap-2">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                    {r.targetType} report ({r.status}):
                  </span>{' '}
                  <span className="text-zinc-600 dark:text-zinc-400">{r.reason}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {onOpenPlatformHub && (
        <section className="koraa-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Koraa Platform Directory &amp; External Integrations</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Browse every screen across Koraa and review which payment, live streaming, and storage integrations are needed for full production launch.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPlatformHub}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shrink-0 transition-colors"
          >
            Open Platform &amp; Roadmap
          </button>
        </section>
      )}
    </div>
  );
};
