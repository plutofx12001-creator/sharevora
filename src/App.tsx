import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Compass,
  Gamepad2,
  Globe,
  Layers,
  LogIn,
  Megaphone,
  MessageSquare,
  Moon,
  Radio,
  Search,
  ShieldCheck,
  Sun,
  User,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OWNER_ADMIN_EMAIL,
  OperationType,
  auth,
  clampString,
  db,
  extractMentionHandles,
  handleFirestoreError,
  resendVerificationEmail,
  sanitizeHandle,
  sanitizeId,
  signOutUser,
} from './lib/firebase';
import {
  AccountType,
  AdAgeRange,
  AdCampaignItem,
  AdMediaKind,
  AgeEligibilityGroup,
  AppTab,
  BrandPartnershipCategory,
  BrandPartnershipItem,
  BusinessAccountItem,
  BusinessReviewItem,
  BusinessVerificationStatus,
  CallCandidateItem,
  CallPrivacyLevel,
  CallSessionItem,
  CommentItem,
  CommunityItem,
  ContentDiscoveryScope,
  ConversationItem,
  CurrencyCode,
  DateFormatPreference,
  EarningOpportunityItem,
  FriendRequestItem,
  GameId,
  GameMatchItem,
  GameScoreItem,
  LanguageCode,
  LivestreamCommentItem,
  LivestreamGiftItem,
  LivestreamGuestRequestItem,
  LivestreamItem,
  LivestreamViewerItem,
  MarketplaceListingItem,
  MarketplaceOrderItem,
  MarketplaceOrderStatus,
  MarketplacePaymentStatus,
  MarketplaceShippingType,
  MessageItem,
  MessageKind,
  MonetizationApplicationItem,
  MonetizationStream,
  NotificationItem,
  NotificationPreferences,
  OpportunityApplicationItem,
  OpportunityCategory,
  PartnershipApplicationItem,
  PayoutMethodItem,
  PayoutProviderKind,
  PostItem,
  PrivacyPreferences,
  PrivateUser,
  PublicProfile,
  ReportItem,
  SavedPostItem,
  TextScaleOption,
  WalletAccountItem,
  WalletTransactionItem,
} from './types';
import { evaluateBoard3x3 } from './lib/gaming';
import {
  computeSegregatedLedgerTotals,
  createTxReference,
  evaluateWithdrawalRisk,
} from './lib/wallet';
import {
  VirtualGiftDefinition,
  canUserCallTarget,
  createWebRtcPeerConnection,
  formatCallDuration,
  requestUserMediaStream,
} from './lib/liveAndCalls';
import { sanitizeHttpUrl } from './lib/business';
import {
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PRIVACY_PREFS,
  dedupeNotifications,
  getCountryFlag,
  isNotificationKindEnabled,
  isValidInternationalPhone,
  loadStoredGlobalPreferences,
  saveStoredGlobalPreferences,
} from './lib/global';
import {
  SHOWCASE_BUSINESSES,
  SHOWCASE_COMMUNITIES,
  SHOWCASE_CONVERSATIONS,
  SHOWCASE_CREATORS,
  SHOWCASE_MARKETPLACE_LISTINGS,
  SHOWCASE_MESSAGES,
  SHOWCASE_NOTIFICATIONS,
  SHOWCASE_POSTS,
  SHOWCASE_SCORES,
} from './data/showcase';
import {
  CURRENCIES,
  LANGUAGE_OPTIONS,
  createZeroCurrencyMap,
  formatMoney,
  getLanguageOption,
  getTranslations,
  isRtlLanguage,
} from './data/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { SocialFeed } from './components/SocialFeed';
import { ShortsAndLive } from './components/ShortsAndLive';
import { LiveStage } from './components/LiveStage';
import { MessagingAndCalls } from './components/MessagingAndCalls';
import { GamingArena } from './components/GamingArena';
import { WalletAndCreator } from './components/WalletAndCreator';
import { CommunitiesAndBusiness } from './components/CommunitiesAndBusiness';
import { CreatorDashboard } from './components/CreatorDashboard';
import { BusinessAds, BusinessCentreTab } from './components/BusinessAds';
import { GlobalPrefsUpdatePayload, ProfileAndSafety } from './components/ProfileAndSafety';
import { PlatformHub } from './components/PlatformHub';
import { AdminDashboard } from './components/AdminDashboard';
import { CreateStudioModal } from './components/CreateStudioModal';
import { GlobalSearchModal, NotificationsModal } from './components/SearchAndNotifs';
import {
  AuthModal,
  PENDING_ONBOARDING_STORAGE_KEY,
  PendingOnboardingPrefs,
} from './components/AuthModal';
import { UserProfileModal } from './components/UserProfileModal';
import { CallSessionOverlay } from './components/CallSessionOverlay';
import { SafeImage } from './components/SafeImage';

function KoraaPlatform() {
  const initialGlobalPrefs = useMemo(() => loadStoredGlobalPreferences(), []);
  const [activeTab, setActiveTab] = useState<AppTab>('feed');
  const [darkMode, setDarkMode] = useState<boolean>(initialGlobalPrefs.darkMode ?? false);
  const [language, setLanguage] = useState<LanguageCode>(initialGlobalPrefs.language || 'en');
  const [currency, setCurrency] = useState<CurrencyCode>(initialGlobalPrefs.currency || 'NGN');
  const [dateFormat, setDateFormat] = useState<DateFormatPreference>(
    initialGlobalPrefs.dateFormat || 'auto'
  );
  const [textScale, setTextScale] = useState<TextScaleOption>(
    initialGlobalPrefs.textScale || 'standard'
  );
  const [dataSaver, setDataSaver] = useState<boolean>(initialGlobalPrefs.dataSaver ?? false);
  const [contentScope, setContentScope] = useState<ContentDiscoveryScope>(
    initialGlobalPrefs.contentScope || 'global'
  );
  const [preferredCountry, setPreferredCountry] = useState<string>(
    initialGlobalPrefs.preferredCountry || 'Nigeria'
  );
  const [ageGroup, setAgeGroup] = useState<AgeEligibilityGroup>('18_plus');
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>({
    ...DEFAULT_NOTIFICATION_PREFS,
    ...(initialGlobalPrefs.notificationPrefs || {}),
  });
  const [privacyPrefs, setPrivacyPrefs] = useState<PrivacyPreferences>({
    ...DEFAULT_PRIVACY_PREFS,
    ...(initialGlobalPrefs.privacyPrefs || {}),
  });
  const [pendingOnboardingPrefs, setPendingOnboardingPrefs] =
    useState<PendingOnboardingPrefs | null>(() => {
      try {
        const raw = window.localStorage.getItem(PENDING_ONBOARDING_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as PendingOnboardingPrefs) : null;
      } catch {
        return null;
      }
    });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [myProfile, setMyProfile] = useState<PublicProfile | null>(null);
  const [myPrivateUser, setMyPrivateUser] = useState<PrivateUser | null>(null);

  // Live Firestore collections
  const [dbProfiles, setDbProfiles] = useState<PublicProfile[]>([]);
  const [dbPosts, setDbPosts] = useState<PostItem[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentItem[]>>({});
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());
  const [followedUserIds, setFollowedUserIds] = useState<Set<string>>(new Set());
  const [followerUserIds, setFollowerUserIds] = useState<Set<string>>(new Set());
  const [followDocIds, setFollowDocIds] = useState<Record<string, string>>({});
  const [incomingFriendReqs, setIncomingFriendReqs] = useState<FriendRequestItem[]>([]);
  const [outgoingFriendReqs, setOutgoingFriendReqs] = useState<FriendRequestItem[]>([]);
  const [dbConversations, setDbConversations] = useState<ConversationItem[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, MessageItem[]>>(
    SHOWCASE_MESSAGES
  );
  const [activeDmConvId, setActiveDmConvId] = useState<string | null>(null);
  const [dbCommunities, setDbCommunities] = useState<CommunityItem[]>([]);
  const [joinedCommunityIds, setJoinedCommunityIds] = useState<Set<string>>(new Set());
  const [dbScores, setDbScores] = useState<GameScoreItem[]>([]);
  const [dbGameMatches, setDbGameMatches] = useState<GameMatchItem[]>([]);
  const [adCampaigns, setAdCampaigns] = useState<AdCampaignItem[]>([]);
  const [walletAccount, setWalletAccount] = useState<WalletAccountItem | null>(null);
  const [payoutMethods, setPayoutMethods] = useState<PayoutMethodItem[]>([]);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransactionItem[]>([]);
  const [monetizationApp, setMonetizationApp] = useState<MonetizationApplicationItem | null>(null);
  const [opportunities, setOpportunities] = useState<EarningOpportunityItem[]>([]);
  const [opportunityApplications, setOpportunityApplications] = useState<OpportunityApplicationItem[]>([]);
  const [adminTransactions, setAdminTransactions] = useState<WalletTransactionItem[]>([]);
  const [adminWalletAccounts, setAdminWalletAccounts] = useState<WalletAccountItem[]>([]);
  const [adminMonetizationApps, setAdminMonetizationApps] = useState<MonetizationApplicationItem[]>([]);
  const [adminOpportunityApps, setAdminOpportunityApps] = useState<OpportunityApplicationItem[]>([]);
  const [dbNotifications, setDbNotifications] = useState<NotificationItem[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<{ id: string; blockedUserId: string }[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);

  // Stage 5: Live broadcasts & 1-to-1 WebRTC calls
  const [dbLivestreams, setDbLivestreams] = useState<LivestreamItem[]>([]);
  const [activeLivestreamId, setActiveLivestreamId] = useState<string | null>(null);
  const [streamComments, setStreamComments] = useState<LivestreamCommentItem[]>([]);
  const [streamViewers, setStreamViewers] = useState<LivestreamViewerItem[]>([]);
  const [streamGuestRequests, setStreamGuestRequests] = useState<LivestreamGuestRequestItem[]>([]);
  const [streamGifts, setStreamGifts] = useState<LivestreamGiftItem[]>([]);

  const [dbCalls, setDbCalls] = useState<CallSessionItem[]>([]);
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [localCallStream, setLocalCallStream] = useState<MediaStream | null>(null);
  const [remoteCallStream, setRemoteCallStream] = useState<MediaStream | null>(null);
  const [rtcState, setRtcState] = useState<RTCPeerConnectionState | 'idle'>('idle');
  const [callPermissionError, setCallPermissionError] = useState<string | null>(null);
  const [callMicMuted, setCallMicMuted] = useState(false);
  const [callCamEnabled, setCallCamEnabled] = useState(true);
  const [callFacingMode, setCallFacingMode] = useState<'user' | 'environment'>('user');

  // Stage 7: Global Business Centre
  const [publicBusinesses, setPublicBusinesses] = useState<BusinessAccountItem[]>([]);
  const [ownedBusinesses, setOwnedBusinesses] = useState<BusinessAccountItem[]>([]);
  const [followedBusinessIds, setFollowedBusinessIds] = useState<Set<string>>(new Set());
  const [reviewsByBusiness, setReviewsByBusiness] = useState<Record<string, BusinessReviewItem[]>>({});
  const [publicListings, setPublicListings] = useState<MarketplaceListingItem[]>([]);
  const [ownedListings, setOwnedListings] = useState<MarketplaceListingItem[]>([]);
  const [buyerOrders, setBuyerOrders] = useState<MarketplaceOrderItem[]>([]);
  const [sellerOrders, setSellerOrders] = useState<MarketplaceOrderItem[]>([]);
  const [adminOrders, setAdminOrders] = useState<MarketplaceOrderItem[]>([]);
  const [publicPartnerships, setPublicPartnerships] = useState<BrandPartnershipItem[]>([]);
  const [ownedPartnerships, setOwnedPartnerships] = useState<BrandPartnershipItem[]>([]);
  const [creatorPartnershipApps, setCreatorPartnershipApps] = useState<PartnershipApplicationItem[]>([]);
  const [brandPartnershipApps, setBrandPartnershipApps] = useState<PartnershipApplicationItem[]>([]);
  const [adminPartnershipApps, setAdminPartnershipApps] = useState<PartnershipApplicationItem[]>([]);
  const [publicApprovedAds, setPublicApprovedAds] = useState<AdCampaignItem[]>([]);
  const [businessCentreTab, setBusinessCentreTab] = useState<BusinessCentreTab | null>(null);
  const [businessCentreBizId, setBusinessCentreBizId] = useState<string | null>(null);

  // Local interactive fallbacks for guest preview mode
  const [guestLikes, setGuestLikes] = useState<Record<string, number>>({});
  const [guestSavedPosts, setGuestSavedPosts] = useState<Set<string>>(new Set());
  const [guestFollowed, setGuestFollowed] = useState<Set<string>>(new Set());
  const [guestJoinedComm, setGuestJoinedComm] = useState<Set<string>>(new Set());
  const [guestScores, setGuestScores] = useState<GameScoreItem[]>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [authBanner, setAuthBanner] = useState<string | null>(null);

  const commentUnsubsRef = useRef<Record<string, () => void>>({});
  const convUnsubsRef = useRef<Record<string, () => void>>({});
  const reviewUnsubsRef = useRef<Record<string, () => void>>({});
  const visitedBizIdsRef = useRef<Set<string>>(new Set());
  const trackedAdIdsRef = useRef<Set<string>>(new Set());
  const joinedViewerStreamIdRef = useRef<string | null>(null);
  const dbLivestreamsRef = useRef<LivestreamItem[]>([]);
  dbLivestreamsRef.current = dbLivestreams;

  const recentNotifRef = useRef<Map<string, number>>(new Map());
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localCallStreamRef = useRef<MediaStream | null>(null);
  const pendingRemoteCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const callCandUnsubRef = useRef<(() => void) | null>(null);
  const seenCandidateIdsRef = useRef<Set<string>>(new Set());

  const isOwnerAdmin = Boolean(
    user && user.email === OWNER_ADMIN_EMAIL && emailVerified
  );

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  useEffect(() => {
    const root = document.documentElement;
    const opt = getLanguageOption(language);
    root.lang = opt.bcp47;
    root.dir = isRtlLanguage(language) ? 'rtl' : 'ltr';
    root.style.fontSize =
      textScale === 'xlarge' ? '19.5px' : textScale === 'large' ? '18px' : '16px';
  }, [language, textScale]);

  useEffect(() => {
    saveStoredGlobalPreferences({
      language,
      currency,
      darkMode,
      dateFormat,
      textScale,
      dataSaver,
      contentScope,
      preferredCountry,
      preferredTimezone:
        myProfile?.timezone ||
        (() => {
          try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos';
          } catch {
            return 'Africa/Lagos';
          }
        })(),
      notificationPrefs,
      privacyPrefs,
    });
  }, [
    language,
    currency,
    darkMode,
    dateFormat,
    textScale,
    dataSaver,
    contentScope,
    preferredCountry,
    myProfile?.timezone,
    notificationPrefs,
    privacyPrefs,
  ]);

  const bootstrapUserDocs = useCallback(async (fbUser: FirebaseUser) => {
    if (!fbUser.emailVerified) return;
    let staged: PendingOnboardingPrefs | null = pendingOnboardingPrefs;
    if (!staged) {
      try {
        const raw = window.localStorage.getItem(PENDING_ONBOARDING_STORAGE_KEY);
        if (raw) staged = JSON.parse(raw) as PendingOnboardingPrefs;
      } catch {
        staged = null;
      }
    }

    const chosenCountry = clampString(staged?.country || preferredCountry || 'Nigeria', 64);
    const chosenLanguageCode = staged?.language || language || 'en';
    const chosenLanguageLabel = getLanguageOption(chosenLanguageCode).label;
    const chosenCurrency: CurrencyCode = staged?.currency || currency || 'NGN';
    const chosenTimezone = clampString(
      staged?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      64
    );
    const chosenPhone =
      staged?.phoneNumber && isValidInternationalPhone(staged.phoneNumber)
        ? staged.phoneNumber
        : '';
    const chosenAgeGroup: AgeEligibilityGroup = staged?.ageGroup || '18_plus';
    const initialPrivacyPrefs: PrivacyPreferences = {
      ...DEFAULT_PRIVACY_PREFS,
      restrictedMinorProtections: chosenAgeGroup === '13_17',
    };

    try {
      const pubRef = doc(db, 'public_profiles', fbUser.uid);
      const pubSnap = await getDoc(pubRef);
      if (!pubSnap.exists()) {
        const baseName = clampString(fbUser.displayName || 'Koraa Creator', 80);
        const baseHandle = sanitizeHandle(
          (fbUser.email || fbUser.uid).split('@')[0],
          'koraa.user'
        );
        await setDoc(pubRef, {
          uid: fbUser.uid,
          displayName: baseName,
          handle: baseHandle,
          bio: `Connecting on Koraa from ${chosenCountry} to the world.`,
          avatarUrl: fbUser.photoURL || '',
          coverUrl: '',
          country: chosenCountry,
          location: '',
          timezone: chosenTimezone,
          language: chosenLanguageLabel,
          accountType: 'creator',
          visibility: 'public',
          callPrivacy: 'everyone',
          followersCount: 0,
          followingCount: 0,
          isVerifiedCreator: false,
          lastSeenAt: Date.now(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const privRef = doc(db, 'users_private', fbUser.uid);
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid: fbUser.uid,
          email: clampString(fbUser.email || 'user@koraa.app', 160),
          preferredCurrency: chosenCurrency,
          preferredLanguage: chosenLanguageCode,
          preferredCountry: chosenCountry,
          phoneNumber: chosenPhone,
          dateFormatPreference: dateFormat,
          textScale,
          dataSaver,
          contentDiscoveryScope: contentScope,
          ageGroup: chosenAgeGroup,
          notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS, ...notificationPrefs },
          privacyPrefs: initialPrivacyPrefs,
          payoutProvider: 'none',
          payoutConnected: false,
          callPrivacy: 'everyone',
          notifyFollowedLive: true,
          role: 'member',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const walletRef = doc(db, 'wallet_accounts', fbUser.uid);
      const walletSnap = await getDoc(walletRef);
      if (!walletSnap.exists()) {
        await setDoc(walletRef, {
          userId: fbUser.uid,
          availableByCurrency: createZeroCurrencyMap(),
          pendingByCurrency: createZeroCurrencyMap(),
          earningsByCurrency: createZeroCurrencyMap(),
          frozen: false,
          fraudRiskScore: 0,
          freezeReason: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (staged) {
        setLanguage(chosenLanguageCode);
        setCurrency(chosenCurrency);
        setPreferredCountry(chosenCountry);
        setAgeGroup(chosenAgeGroup);
        setPrivacyPrefs(initialPrivacyPrefs);
        setPendingOnboardingPrefs(null);
        try {
          window.localStorage.removeItem(PENDING_ONBOARDING_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
      }
    } catch (err) {
      console.error('Profile bootstrap warning:', err);
    }
  }, [
    pendingOnboardingPrefs,
    preferredCountry,
    language,
    currency,
    dateFormat,
    textScale,
    dataSaver,
    contentScope,
    notificationPrefs,
  ]);

  const cleanupCallMedia = useCallback(() => {
    if (callCandUnsubRef.current) {
      callCandUnsubRef.current();
      callCandUnsubRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.ontrack = null;
        pcRef.current.onicecandidate = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // Ignore peer cleanup error
      }
      pcRef.current = null;
    }
    if (localCallStreamRef.current) {
      localCallStreamRef.current.getTracks().forEach((track) => track.stop());
      localCallStreamRef.current = null;
    }
    pendingRemoteCandidatesRef.current = [];
    seenCandidateIdsRef.current.clear();
    setLocalCallStream(null);
    setRemoteCallStream(null);
    setRtcState('idle');
    setCallMicMuted(false);
    setCallCamEnabled(true);
    setCallFacingMode('user');
  }, []);

  // Auth listener & profile bootstrapping
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setEmailVerified(Boolean(fbUser?.emailVerified));
      setAuthReady(true);
      if (!fbUser) {
        setMyProfile(null);
        setMyPrivateUser(null);
        setWalletAccount(null);
        setPayoutMethods([]);
        setWalletTransactions([]);
        setMonetizationApp(null);
        setOpportunityApplications([]);
        setAdminTransactions([]);
        setAdminWalletAccounts([]);
        setAdminMonetizationApps([]);
        setAdminOpportunityApps([]);
        setDbCalls([]);
        setActiveCallId(null);
        setStreamGuestRequests([]);
        setCallPermissionError(null);
        setOwnedBusinesses([]);
        setFollowedBusinessIds(new Set());
        setReviewsByBusiness({});
        setOwnedListings([]);
        setBuyerOrders([]);
        setSellerOrders([]);
        setAdminOrders([]);
        setOwnedPartnerships([]);
        setCreatorPartnershipApps([]);
        setBrandPartnershipApps([]);
        setAdminPartnershipApps([]);
        visitedBizIdsRef.current.clear();
        trackedAdIdsRef.current.clear();
        cleanupCallMedia();
        return;
      }
      await bootstrapUserDocs(fbUser);
    });
    return () => unsub();
  }, [bootstrapUserDocs, cleanupCallMedia]);

  useEffect(() => {
    const commentMap = commentUnsubsRef.current;
    const convMap = convUnsubsRef.current;
    const reviewMap = reviewUnsubsRef.current;
    return () => {
      Object.values(commentMap).forEach((fn) => fn());
      Object.values(convMap).forEach((fn) => fn());
      Object.values(reviewMap).forEach((fn) => fn());
      commentUnsubsRef.current = {};
      convUnsubsRef.current = {};
      reviewUnsubsRef.current = {};
    };
  }, [user]);

  // Public collections listeners
  useEffect(() => {
    if (!authReady) return;

    const unsubProfiles = onSnapshot(
      query(collection(db, 'public_profiles'), where('visibility', '==', 'public')),
      (snap) => {
        setDbProfiles(snap.docs.map((d) => d.data() as PublicProfile));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'public_profiles');
      }
    );

    const unsubPosts = onSnapshot(
      query(collection(db, 'posts'), where('visibility', '==', 'public')),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as PostItem);
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setDbPosts(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'posts');
      }
    );

    const unsubComms = onSnapshot(
      query(collection(db, 'communities'), where('visibility', '==', 'public')),
      (snap) => {
        setDbCommunities(snap.docs.map((d) => d.data() as CommunityItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'communities');
      }
    );

    const unsubScores = onSnapshot(
      query(collection(db, 'game_scores'), where('visibility', '==', 'public')),
      (snap) => {
        setDbScores(snap.docs.map((d) => d.data() as GameScoreItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'game_scores');
      }
    );

    const unsubOpps = onSnapshot(
      isOwnerAdmin
        ? collection(db, 'earning_opportunities')
        : query(collection(db, 'earning_opportunities'), where('visibility', '==', 'public')),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as EarningOpportunityItem);
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setOpportunities(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'earning_opportunities');
      }
    );

    const unsubLivestreams = onSnapshot(
      collection(db, 'livestreams'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as LivestreamItem);
        list.sort((a, b) => {
          if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setDbLivestreams(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'livestreams');
      }
    );

    const unsubBusinesses = onSnapshot(
      query(collection(db, 'business_accounts'), where('visibility', '==', 'public')),
      (snap) => {
        setPublicBusinesses(snap.docs.map((d) => d.data() as BusinessAccountItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'business_accounts');
      }
    );

    const unsubListings = onSnapshot(
      query(collection(db, 'marketplace_listings'), where('visibility', '==', 'public')),
      (snap) => {
        setPublicListings(snap.docs.map((d) => d.data() as MarketplaceListingItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'marketplace_listings');
      }
    );

    const unsubPartnerships = onSnapshot(
      query(collection(db, 'brand_partnerships'), where('visibility', '==', 'public')),
      (snap) => {
        setPublicPartnerships(snap.docs.map((d) => d.data() as BrandPartnershipItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'brand_partnerships');
      }
    );

    const unsubApprovedAds = onSnapshot(
      query(
        collection(db, 'ad_campaigns'),
        where('status', '==', 'active_approved'),
        where('approvalStatus', '==', 'approved')
      ),
      (snap) => {
        setPublicApprovedAds(snap.docs.map((d) => d.data() as AdCampaignItem));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'ad_campaigns');
      }
    );

    return () => {
      unsubProfiles();
      unsubPosts();
      unsubComms();
      unsubScores();
      unsubOpps();
      unsubLivestreams();
      unsubBusinesses();
      unsubListings();
      unsubPartnerships();
      unsubApprovedAds();
    };
  }, [authReady, isOwnerAdmin]);

  // Hydrate likedPostIds for real Firestore posts on load
  useEffect(() => {
    if (!user || dbPosts.length === 0) return;
    let cancelled = false;
    const hydrateLikes = async () => {
      const checks = await Promise.all(
        dbPosts.slice(0, 30).map(async (p) => {
          try {
            const snap = await getDoc(doc(db, 'posts', p.id, 'likes', user.uid));
            return snap.exists() ? p.id : null;
          } catch {
            return null;
          }
        })
      );
      if (cancelled) return;
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        checks.forEach((id) => {
          if (id) next.add(id);
        });
        return next;
      });
    };
    void hydrateLikes();
    return () => {
      cancelled = true;
    };
  }, [user, dbPosts]);

  // Hydrate followedBusinessIds for real Firestore storefronts on load
  useEffect(() => {
    if (!user || publicBusinesses.length === 0) return;
    let cancelled = false;
    const hydrateBizFollows = async () => {
      const checks = await Promise.all(
        publicBusinesses.slice(0, 40).map(async (b) => {
          try {
            const snap = await getDoc(doc(db, 'business_accounts', b.id, 'followers', user.uid));
            return snap.exists() ? b.id : null;
          } catch {
            return null;
          }
        })
      );
      if (cancelled) return;
      setFollowedBusinessIds((prev) => {
        const next = new Set(prev);
        checks.forEach((id) => {
          if (id) next.add(id);
        });
        return next;
      });
    };
    void hydrateBizFollows();
    return () => {
      cancelled = true;
    };
  }, [user, publicBusinesses]);

  // Authenticated private/relational listeners
  useEffect(() => {
    if (!authReady || !user) return;

    const unsubMyPub = onSnapshot(
      doc(db, 'public_profiles', user.uid),
      (snap) => {
        if (snap.exists()) setMyProfile(snap.data() as PublicProfile);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `public_profiles/${user.uid}`)
    );

    const unsubMyPriv = onSnapshot(
      doc(db, 'users_private', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as PrivateUser;
          setMyPrivateUser(data);
          setCurrency(data.preferredCurrency || 'NGN');
          if (data.preferredLanguage) setLanguage(data.preferredLanguage);
          if (data.preferredCountry) setPreferredCountry(data.preferredCountry);
          if (data.dateFormatPreference) setDateFormat(data.dateFormatPreference);
          if (data.textScale) setTextScale(data.textScale);
          if (typeof data.dataSaver === 'boolean') setDataSaver(data.dataSaver);
          if (data.contentDiscoveryScope) setContentScope(data.contentDiscoveryScope);
          if (data.ageGroup) setAgeGroup(data.ageGroup);
          if (data.notificationPrefs) {
            setNotificationPrefs({ ...DEFAULT_NOTIFICATION_PREFS, ...data.notificationPrefs });
          }
          if (data.privacyPrefs) {
            setPrivacyPrefs({ ...DEFAULT_PRIVACY_PREFS, ...data.privacyPrefs });
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users_private/${user.uid}`)
    );

    const unsubFollows = onSnapshot(
      query(collection(db, 'follows'), where('followerId', '==', user.uid)),
      (snap) => {
        const targets = new Set<string>();
        const mapping: Record<string, string> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as { id: string; targetId: string };
          targets.add(data.targetId);
          mapping[data.targetId] = d.id;
        });
        setFollowedUserIds(targets);
        setFollowDocIds(mapping);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'follows')
    );

    const unsubFollowers = onSnapshot(
      query(collection(db, 'follows'), where('targetId', '==', user.uid)),
      (snap) => {
        const followers = new Set<string>();
        snap.docs.forEach((d) => {
          const data = d.data() as { followerId: string };
          followers.add(data.followerId);
        });
        setFollowerUserIds(followers);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'follows')
    );

    const unsubIncomingReqs = onSnapshot(
      query(collection(db, 'friend_requests'), where('toId', '==', user.uid)),
      (snap) => {
        setIncomingFriendReqs(snap.docs.map((d) => d.data() as FriendRequestItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friend_requests')
    );

    const unsubOutgoingReqs = onSnapshot(
      query(collection(db, 'friend_requests'), where('fromId', '==', user.uid)),
      (snap) => {
        setOutgoingFriendReqs(snap.docs.map((d) => d.data() as FriendRequestItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friend_requests')
    );

    const unsubSavedPosts = onSnapshot(
      query(collection(db, 'users_private', user.uid, 'saved_posts'), where('userId', '==', user.uid)),
      (snap) => {
        const ids = new Set<string>();
        snap.docs.forEach((d) => {
          const data = d.data() as SavedPostItem;
          ids.add(data.postId);
        });
        setSavedPostIds(ids);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `users_private/${user.uid}/saved_posts`)
    );

    const unsubConvs = onSnapshot(
      query(collection(db, 'conversations'), where('participantIds', 'array-contains', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ConversationItem);
        list.sort((a, b) => {
          const ta = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setDbConversations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );

    const unsubAds = onSnapshot(
      isOwnerAdmin
        ? collection(db, 'ad_campaigns')
        : query(collection(db, 'ad_campaigns'), where('ownerId', '==', user.uid)),
      (snap) => {
        setAdCampaigns(snap.docs.map((d) => d.data() as AdCampaignItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'ad_campaigns')
    );

    const unsubWalletTx = onSnapshot(
      query(collection(db, 'wallet_transactions'), where('userId', '==', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as WalletTransactionItem);
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setWalletTransactions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'wallet_transactions')
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('recipientId', '==', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as NotificationItem);
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setDbNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    const unsubBlocks = onSnapshot(
      query(collection(db, 'blocked_users'), where('blockerId', '==', user.uid)),
      (snap) => {
        setBlockedUsers(
          snap.docs.map((d) => ({
            id: d.id,
            blockedUserId: (d.data() as { blockedUserId: string }).blockedUserId,
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'blocked_users')
    );

    const unsubReports = onSnapshot(
      isOwnerAdmin
        ? collection(db, 'reports')
        : query(collection(db, 'reports'), where('reporterId', '==', user.uid)),
      (snap) => {
        setReports(snap.docs.map((d) => d.data() as ReportItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports')
    );

    const unsubGameMatches = onSnapshot(
      query(collection(db, 'game_matches'), where('participantIds', 'array-contains', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as GameMatchItem);
        list.sort((a, b) => {
          const ta = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setDbGameMatches(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'game_matches')
    );

    const unsubWalletAccount = onSnapshot(
      doc(db, 'wallet_accounts', user.uid),
      (snap) => {
        if (snap.exists()) setWalletAccount(snap.data() as WalletAccountItem);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `wallet_accounts/${user.uid}`)
    );

    const unsubPayoutMethods = onSnapshot(
      query(collection(db, 'payout_methods'), where('userId', '==', user.uid)),
      (snap) => {
        setPayoutMethods(snap.docs.map((d) => d.data() as PayoutMethodItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payout_methods')
    );

    const unsubMonetizationApp = onSnapshot(
      doc(db, 'monetization_applications', user.uid),
      (snap) => {
        setMonetizationApp(snap.exists() ? (snap.data() as MonetizationApplicationItem) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `monetization_applications/${user.uid}`)
    );

    const unsubOppApps = onSnapshot(
      query(collection(db, 'opportunity_applications'), where('userId', '==', user.uid)),
      (snap) => {
        setOpportunityApplications(snap.docs.map((d) => d.data() as OpportunityApplicationItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'opportunity_applications')
    );

    const unsubCalls = onSnapshot(
      query(collection(db, 'calls'), where('participantIds', 'array-contains', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CallSessionItem);
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setDbCalls(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'calls')
    );

    const unsubOwnedBiz = onSnapshot(
      isOwnerAdmin
        ? collection(db, 'business_accounts')
        : query(collection(db, 'business_accounts'), where('ownerId', '==', user.uid)),
      (snap) => {
        setOwnedBusinesses(snap.docs.map((d) => d.data() as BusinessAccountItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'business_accounts')
    );

    const unsubOwnedListings = onSnapshot(
      isOwnerAdmin
        ? collection(db, 'marketplace_listings')
        : query(collection(db, 'marketplace_listings'), where('ownerId', '==', user.uid)),
      (snap) => {
        setOwnedListings(snap.docs.map((d) => d.data() as MarketplaceListingItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'marketplace_listings')
    );

    const unsubOwnedPartnerships = onSnapshot(
      isOwnerAdmin
        ? collection(db, 'brand_partnerships')
        : query(collection(db, 'brand_partnerships'), where('ownerId', '==', user.uid)),
      (snap) => {
        setOwnedPartnerships(snap.docs.map((d) => d.data() as BrandPartnershipItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'brand_partnerships')
    );

    const unsubBuyerOrders = onSnapshot(
      query(collection(db, 'marketplace_orders'), where('buyerId', '==', user.uid)),
      (snap) => {
        setBuyerOrders(snap.docs.map((d) => d.data() as MarketplaceOrderItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'marketplace_orders')
    );

    const unsubSellerOrders = onSnapshot(
      query(collection(db, 'marketplace_orders'), where('sellerId', '==', user.uid)),
      (snap) => {
        setSellerOrders(snap.docs.map((d) => d.data() as MarketplaceOrderItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'marketplace_orders')
    );

    const unsubCreatorApps = onSnapshot(
      query(collection(db, 'partnership_applications'), where('creatorId', '==', user.uid)),
      (snap) => {
        setCreatorPartnershipApps(snap.docs.map((d) => d.data() as PartnershipApplicationItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'partnership_applications')
    );

    const unsubBrandApps = onSnapshot(
      query(collection(db, 'partnership_applications'), where('brandOwnerId', '==', user.uid)),
      (snap) => {
        setBrandPartnershipApps(snap.docs.map((d) => d.data() as PartnershipApplicationItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'partnership_applications')
    );

    let unsubAdminTx = () => {};
    let unsubAdminWallets = () => {};
    let unsubAdminMonApps = () => {};
    let unsubAdminOppApps = () => {};
    let unsubAdminOrders = () => {};
    let unsubAdminPartnerApps = () => {};

    if (isOwnerAdmin) {
      unsubAdminTx = onSnapshot(
        collection(db, 'wallet_transactions'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as WalletTransactionItem);
          list.sort((a, b) => {
            const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
            const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
            return tb - ta;
          });
          setAdminTransactions(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'wallet_transactions')
      );

      unsubAdminWallets = onSnapshot(
        collection(db, 'wallet_accounts'),
        (snap) => {
          setAdminWalletAccounts(snap.docs.map((d) => d.data() as WalletAccountItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'wallet_accounts')
      );

      unsubAdminMonApps = onSnapshot(
        collection(db, 'monetization_applications'),
        (snap) => {
          setAdminMonetizationApps(snap.docs.map((d) => d.data() as MonetizationApplicationItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'monetization_applications')
      );

      unsubAdminOppApps = onSnapshot(
        collection(db, 'opportunity_applications'),
        (snap) => {
          setAdminOpportunityApps(snap.docs.map((d) => d.data() as OpportunityApplicationItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'opportunity_applications')
      );

      unsubAdminOrders = onSnapshot(
        collection(db, 'marketplace_orders'),
        (snap) => {
          setAdminOrders(snap.docs.map((d) => d.data() as MarketplaceOrderItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'marketplace_orders')
      );

      unsubAdminPartnerApps = onSnapshot(
        collection(db, 'partnership_applications'),
        (snap) => {
          setAdminPartnershipApps(snap.docs.map((d) => d.data() as PartnershipApplicationItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'partnership_applications')
      );
    }

    return () => {
      unsubMyPub();
      unsubMyPriv();
      unsubFollows();
      unsubFollowers();
      unsubIncomingReqs();
      unsubOutgoingReqs();
      unsubSavedPosts();
      unsubConvs();
      unsubAds();
      unsubWalletTx();
      unsubNotifs();
      unsubBlocks();
      unsubReports();
      unsubGameMatches();
      unsubWalletAccount();
      unsubPayoutMethods();
      unsubMonetizationApp();
      unsubOppApps();
      unsubCalls();
      unsubOwnedBiz();
      unsubOwnedListings();
      unsubOwnedPartnerships();
      unsubBuyerOrders();
      unsubSellerOrders();
      unsubCreatorApps();
      unsubBrandApps();
      unsubAdminTx();
      unsubAdminWallets();
      unsubAdminMonApps();
      unsubAdminOppApps();
      unsubAdminOrders();
      unsubAdminPartnerApps();
    };
  }, [authReady, user, isOwnerAdmin]);

  // Active livestream room listeners (chat, viewers, guest_requests, gifts)
  const activeLivestream = useMemo(
    () => dbLivestreams.find((s) => s.id === activeLivestreamId) || null,
    [dbLivestreams, activeLivestreamId]
  );

  useEffect(() => {
    if (!activeLivestreamId) {
      setStreamComments([]);
      setStreamViewers([]);
      setStreamGuestRequests([]);
      setStreamGifts([]);
      return;
    }

    const unsubComments = onSnapshot(
      query(
        collection(db, 'livestreams', activeLivestreamId, 'comments'),
        where('streamId', '==', activeLivestreamId)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as LivestreamCommentItem);
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return ta - tb;
        });
        setStreamComments(list);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `livestreams/${activeLivestreamId}/comments`)
    );

    const unsubViewers = onSnapshot(
      query(
        collection(db, 'livestreams', activeLivestreamId, 'viewers'),
        where('streamId', '==', activeLivestreamId)
      ),
      (snap) => {
        setStreamViewers(snap.docs.map((d) => d.data() as LivestreamViewerItem));
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `livestreams/${activeLivestreamId}/viewers`)
    );

    const unsubGifts = onSnapshot(
      query(
        collection(db, 'livestreams', activeLivestreamId, 'gifts'),
        where('streamId', '==', activeLivestreamId)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as LivestreamGiftItem);
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return tb - ta;
        });
        setStreamGifts(list);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `livestreams/${activeLivestreamId}/gifts`)
    );

    let unsubGuestReqs = () => {};
    if (user && activeLivestream) {
      const canListAll = activeLivestream.hostId === user.uid || isOwnerAdmin;
      const guestQuery = canListAll
        ? collection(db, 'livestreams', activeLivestreamId, 'guest_requests')
        : query(
            collection(db, 'livestreams', activeLivestreamId, 'guest_requests'),
            where('userId', '==', user.uid)
          );
      unsubGuestReqs = onSnapshot(
        guestQuery,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as LivestreamGuestRequestItem);
          list.sort((a, b) => {
            const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
            const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
            return tb - ta;
          });
          setStreamGuestRequests(list);
        },
        (err) =>
          handleFirestoreError(
            err,
            OperationType.LIST,
            `livestreams/${activeLivestreamId}/guest_requests`
          )
      );
    } else {
      setStreamGuestRequests([]);
    }

    return () => {
      unsubComments();
      unsubViewers();
      unsubGifts();
      unsubGuestReqs();
    };
  }, [activeLivestreamId, activeLivestream?.hostId, user, isOwnerAdmin]);

  // WebRTC incoming call auto-detection & signaling sync
  const activeCall = useMemo(
    () => dbCalls.find((c) => c.id === activeCallId) || null,
    [dbCalls, activeCallId]
  );

  useEffect(() => {
    if (!user || activeCallId) return;
    const incoming = dbCalls.find(
      (c) => c.calleeId === user.uid && c.status === 'ringing'
    );
    if (incoming) {
      setCallPermissionError(null);
      setActiveCallId(incoming.id);
    }
  }, [dbCalls, user, activeCallId]);

  useEffect(() => {
    if (!activeCall || !user) return;

    if (
      activeCall.status === 'ended' ||
      activeCall.status === 'declined' ||
      activeCall.status === 'missed'
    ) {
      cleanupCallMedia();
      setCallPermissionError(null);
      setActiveCallId(null);
      return;
    }

    const pc = pcRef.current;
    if (
      activeCall.callerId === user.uid &&
      activeCall.status === 'accepted' &&
      activeCall.answerSdp &&
      pc &&
      !pc.currentRemoteDescription
    ) {
      void (async () => {
        try {
          const answerInit = JSON.parse(activeCall.answerSdp) as RTCSessionDescriptionInit;
          await pc.setRemoteDescription(new RTCSessionDescription(answerInit));
          const queued = [...pendingRemoteCandidatesRef.current];
          pendingRemoteCandidatesRef.current = [];
          for (const cand of queued) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {
              // Ignore stale ICE candidate
            }
          }
        } catch {
          // Ignore duplicate remote answer set
        }
      })();
    }

    if (callCandUnsubRef.current) {
      callCandUnsubRef.current();
      callCandUnsubRef.current = null;
    }

    callCandUnsubRef.current = onSnapshot(
      collection(db, 'calls', activeCall.id, 'candidates'),
      (snap) => {
        snap.docs.forEach((d) => {
          const candDoc = d.data() as CallCandidateItem;
          if (candDoc.senderId === user.uid || seenCandidateIdsRef.current.has(candDoc.id)) {
            return;
          }
          seenCandidateIdsRef.current.add(candDoc.id);
          try {
            const candInit = JSON.parse(candDoc.candidateJson) as RTCIceCandidateInit;
            const currentPc = pcRef.current;
            if (currentPc && currentPc.remoteDescription) {
              void currentPc.addIceCandidate(new RTCIceCandidate(candInit)).catch(() => {});
            } else {
              pendingRemoteCandidatesRef.current.push(candInit);
            }
          } catch {
            // Ignore malformed ICE candidate JSON
          }
        });
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `calls/${activeCall.id}/candidates`)
    );

    return () => {
      if (callCandUnsubRef.current) {
        callCandUnsubRef.current();
        callCandUnsubRef.current = null;
      }
    };
  }, [activeCall, user, cleanupCallMedia]);

  useEffect(() => {
    return () => {
      cleanupCallMedia();
    };
  }, [cleanupCallMedia]);

  // Online presence heartbeat (every 60s while verified & active)
  useEffect(() => {
    if (!user || !emailVerified || !myProfile) return;
    const pingPresence = async () => {
      try {
        await updateDoc(doc(db, 'public_profiles', user.uid), {
          lastSeenAt: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking presence update
      }
    };
    void pingPresence();
    const timer = window.setInterval(() => void pingPresence(), 60000);
    return () => window.clearInterval(timer);
  }, [user, emailVerified, myProfile?.uid]);

  // Merged datasets (Live Firestore + Curated Editorial Showcase)
  const allProfiles = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    SHOWCASE_CREATORS.forEach((c) => map.set(c.uid, c));
    dbProfiles.forEach((p) => map.set(p.uid, p));
    return Array.from(map.values());
  }, [dbProfiles]);

  const allPosts = useMemo(() => {
    const profileMap = new Map<string, PublicProfile>();
    allProfiles.forEach((p) => profileMap.set(p.uid, p));
    const merged = [...dbPosts, ...SHOWCASE_POSTS];
    return merged.map((p) => ({
      ...p,
      authorAvatar: p.authorAvatar || profileMap.get(p.authorId)?.avatarUrl || '',
      likesCount: p.likesCount + (guestLikes[p.id] ? 1 : 0),
    }));
  }, [dbPosts, allProfiles, guestLikes]);

  const shortVideos = useMemo(
    () => allPosts.filter((p) => p.kind === 'short'),
    [allPosts]
  );

  const allCommunities = useMemo(() => {
    const map = new Map<string, CommunityItem>();
    SHOWCASE_COMMUNITIES.forEach((c) => map.set(c.id, c));
    dbCommunities.forEach((c) => map.set(c.id, c));
    return Array.from(map.values());
  }, [dbCommunities]);

  const allConversations = useMemo(
    () => [...dbConversations, ...SHOWCASE_CONVERSATIONS],
    [dbConversations]
  );

  const allScores = useMemo(
    () => [...dbScores, ...guestScores, ...SHOWCASE_SCORES],
    [dbScores, guestScores]
  );

  const allNotifications = useMemo(() => {
    const raw = user ? [...dbNotifications, ...SHOWCASE_NOTIFICATIONS] : SHOWCASE_NOTIFICATIONS;
    return dedupeNotifications(raw).filter((n) =>
      isNotificationKindEnabled(n.kind, notificationPrefs)
    );
  }, [user, dbNotifications, notificationPrefs]);

  const effectiveFollowed = useMemo(() => {
    const combined = new Set<string>(followedUserIds);
    guestFollowed.forEach((id) => combined.add(id));
    return combined;
  }, [followedUserIds, guestFollowed]);

  const effectiveSavedPosts = useMemo(() => {
    const combined = new Set<string>(savedPostIds);
    guestSavedPosts.forEach((id) => combined.add(id));
    return combined;
  }, [savedPostIds, guestSavedPosts]);

  const allFriendRequests = useMemo(() => {
    const map = new Map<string, FriendRequestItem>();
    [...incomingFriendReqs, ...outgoingFriendReqs].forEach((r) => map.set(r.id, r));
    return Array.from(map.values());
  }, [incomingFriendReqs, outgoingFriendReqs]);

  const friendAndFollowIds = useMemo(() => {
    const set = new Set<string>(effectiveFollowed);
    if (user) {
      allFriendRequests
        .filter((r) => r.status === 'accepted')
        .forEach((r) => {
          set.add(r.fromId === user.uid ? r.toId : r.fromId);
        });
    }
    return set;
  }, [effectiveFollowed, allFriendRequests, user]);

  const effectiveJoinedComms = useMemo(() => {
    const combined = new Set<string>(joinedCommunityIds);
    guestJoinedComm.forEach((id) => combined.add(id));
    return combined;
  }, [joinedCommunityIds, guestJoinedComm]);

  const blockedUserIds = useMemo(
    () => new Set(blockedUsers.map((b) => b.blockedUserId)),
    [blockedUsers]
  );

  // Stage 7 merged datasets
  const allBusinesses = useMemo(() => {
    const map = new Map<string, BusinessAccountItem>();
    SHOWCASE_BUSINESSES.forEach((b) => map.set(b.id, b));
    publicBusinesses.forEach((b) => map.set(b.id, b));
    ownedBusinesses.forEach((b) => map.set(b.id, b));
    return Array.from(map.values());
  }, [publicBusinesses, ownedBusinesses]);

  const allListings = useMemo(() => {
    const map = new Map<string, MarketplaceListingItem>();
    SHOWCASE_MARKETPLACE_LISTINGS.forEach((l) => map.set(l.id, l));
    publicListings.forEach((l) => map.set(l.id, l));
    ownedListings.forEach((l) => map.set(l.id, l));
    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (Boolean(a.isShowcase) !== Boolean(b.isShowcase)) return a.isShowcase ? 1 : -1;
      const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      return tb - ta;
    });
    return list;
  }, [publicListings, ownedListings]);

  const dbOrders = useMemo(() => {
    const map = new Map<string, MarketplaceOrderItem>();
    buyerOrders.forEach((o) => map.set(o.id, o));
    sellerOrders.forEach((o) => map.set(o.id, o));
    if (isOwnerAdmin) {
      adminOrders.forEach((o) => map.set(o.id, o));
    }
    const list = Array.from(map.values());
    list.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      return tb - ta;
    });
    return list;
  }, [buyerOrders, sellerOrders, adminOrders, isOwnerAdmin]);

  const allPartnerships = useMemo(() => {
    const map = new Map<string, BrandPartnershipItem>();
    publicPartnerships.forEach((p) => map.set(p.id, p));
    ownedPartnerships.forEach((p) => map.set(p.id, p));
    const list = Array.from(map.values());
    list.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      return tb - ta;
    });
    return list;
  }, [publicPartnerships, ownedPartnerships]);

  const dbPartnershipApps = useMemo(() => {
    const map = new Map<string, PartnershipApplicationItem>();
    creatorPartnershipApps.forEach((a) => map.set(a.id, a));
    brandPartnershipApps.forEach((a) => map.set(a.id, a));
    if (isOwnerAdmin) {
      adminPartnershipApps.forEach((a) => map.set(a.id, a));
    }
    const list = Array.from(map.values());
    list.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      return tb - ta;
    });
    return list;
  }, [creatorPartnershipApps, brandPartnershipApps, adminPartnershipApps, isOwnerAdmin]);

  const allAdCampaigns = useMemo(() => {
    const map = new Map<string, AdCampaignItem>();
    publicApprovedAds.forEach((a) => map.set(a.id, a));
    adCampaigns.forEach((a) => map.set(a.id, a));
    return Array.from(map.values());
  }, [publicApprovedAds, adCampaigns]);

  const sponsoredFeedAds = useMemo(() => {
    const minorRestricted =
      privacyPrefs.restrictedMinorProtections ||
      myPrivateUser?.ageGroup === '13_17' ||
      ageGroup === '13_17';
    return allAdCampaigns.filter((a) => {
      if (a.status !== 'active_approved' || a.approvalStatus !== 'approved') return false;
      if (minorRestricted && a.targetAgeRange === '18_plus') return false;
      return true;
    });
  }, [allAdCampaigns, privacyPrefs.restrictedMinorProtections, myPrivateUser?.ageGroup, ageGroup]);

  const requireVerifiedUser = useCallback(() => {
    if (!user) {
      setAuthModalOpen(true);
      return false;
    }
    if (!emailVerified) {
      setAuthBanner(getTranslations(language).verifyEmailBanner);
      setActiveTab('profile');
      return false;
    }
    return true;
  }, [user, emailVerified, language]);

  const createNotificationFor = async (
    recipientId: string,
    message: string,
    kind: NotificationItem['kind']
  ) => {
    if (!user || !emailVerified || recipientId === user.uid || recipientId.startsWith('showcase_')) {
      return;
    }
    const dedupeKey = `${recipientId}:${kind}:${message.slice(0, 120)}`;
    const now = Date.now();
    const lastSent = recentNotifRef.current.get(dedupeKey) || 0;
    if (now - lastSent < 120000) return;
    recentNotifRef.current.set(dedupeKey, now);

    const notifId = sanitizeId(`ntf_${Date.now()}_${user.uid.slice(0, 6)}_${recipientId.slice(0, 4)}`);
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientId,
        actorName: clampString(myProfile?.displayName || user.displayName || 'Someone', 80),
        message: clampString(message, 240),
        kind,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking notification failure
    }
  };

  const notifyMentions = async (text: string, contextMessage: string) => {
    if (!user || !emailVerified) return;
    const handles = extractMentionHandles(text);
    if (handles.length === 0) return;
    handles.forEach((h) => {
      const target = allProfiles.find(
        (p) => p.handle.toLowerCase() === h && !p.uid.startsWith('showcase_')
      );
      if (target && target.uid !== user.uid) {
        void createNotificationFor(target.uid, contextMessage, 'mention');
      }
    });
  };

  // Handlers
  const handleCreatePost = async (input: {
    caption: string;
    category: string;
    region: string;
    kind: 'post' | 'short' | 'event';
    mediaUrl: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const postId = sanitizeId(`post_${Date.now()}_${user.uid.slice(0, 6)}`);
    const ref = doc(db, 'posts', postId);
    try {
      await setDoc(ref, {
        id: postId,
        authorId: user.uid,
        authorName: clampString(myProfile?.displayName || user.displayName || 'Koraa Member', 80),
        authorHandle: myProfile?.handle || sanitizeHandle((user.email || 'user').split('@')[0]),
        kind: input.kind,
        caption: clampString(input.caption, 1200),
        mediaUrl: input.mediaUrl.trim().slice(0, 800000),
        category: clampString(input.category, 48),
        region: clampString(input.region, 64),
        visibility: 'public',
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void notifyMentions(input.caption, 'mentioned you in a post.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `posts/${postId}`);
    }
  };

  const handleUpdatePost = async (post: PostItem, newCaption: string) => {
    if (!requireVerifiedUser() || !user || post.isShowcase) return;
    try {
      await updateDoc(doc(db, 'posts', post.id), {
        caption: clampString(newCaption, 1200),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `posts/${post.id}`);
    }
  };

  const handleDeletePost = async (post: PostItem) => {
    if (!requireVerifiedUser() || !user || post.isShowcase) return;
    try {
      await deleteDoc(doc(db, 'posts', post.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `posts/${post.id}`);
    }
  };

  const handleToggleLike = async (post: PostItem) => {
    if (post.isShowcase || !user || !emailVerified) {
      setGuestLikes((prev) => ({ ...prev, [post.id]: prev[post.id] ? 0 : 1 }));
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (next.has(post.id)) next.delete(post.id);
        else next.add(post.id);
        return next;
      });
      return;
    }

    const likeRef = doc(db, 'posts', post.id, 'likes', user.uid);
    const postRef = doc(db, 'posts', post.id);
    const alreadyLiked = likedPostIds.has(post.id);
    const batch = writeBatch(db);

    try {
      if (alreadyLiked) {
        batch.delete(likeRef);
        batch.update(postRef, {
          likesCount: Math.max(0, post.likesCount - 1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(likeRef, {
          userId: user.uid,
          postId: post.id,
          createdAt: serverTimestamp(),
        });
        batch.update(postRef, {
          likesCount: post.likesCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (alreadyLiked) next.delete(post.id);
        else next.add(post.id);
        return next;
      });
      if (!alreadyLiked) {
        void createNotificationFor(post.authorId, 'liked your post.', 'like');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}/likes/${user.uid}`);
    }
  };

  const handleToggleSavePost = async (post: PostItem) => {
    if (post.isShowcase || !user || !emailVerified) {
      setGuestSavedPosts((prev) => {
        const next = new Set(prev);
        if (next.has(post.id)) next.delete(post.id);
        else next.add(post.id);
        return next;
      });
      return;
    }

    const saveRef = doc(db, 'users_private', user.uid, 'saved_posts', post.id);
    const alreadySaved = savedPostIds.has(post.id);
    try {
      if (alreadySaved) {
        await deleteDoc(saveRef);
      } else {
        await setDoc(saveRef, {
          userId: user.uid,
          postId: post.id,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(
        err,
        alreadySaved ? OperationType.DELETE : OperationType.CREATE,
        `users_private/${user.uid}/saved_posts/${post.id}`
      );
    }
  };

  const handleLoadComments = useCallback((postId: string) => {
    if (postId.startsWith('showcase_') || commentUnsubsRef.current[postId]) return;
    commentUnsubsRef.current[postId] = onSnapshot(
      query(collection(db, 'posts', postId, 'comments'), where('postId', '==', postId)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CommentItem);
        list.sort((a, b) => {
          const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return ta - tb;
        });
        setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `posts/${postId}/comments`)
    );
  }, []);

  const handleAddComment = async (
    post: PostItem,
    text: string,
    replyTo?: { parentCommentId: string; replyToName: string }
  ) => {
    if (!requireVerifiedUser() || !user) return;
    const cleanText = clampString(text, 500);
    if (!cleanText) return;

    if (post.isShowcase) {
      const localComment: CommentItem = {
        id: `c_${Date.now()}`,
        postId: post.id,
        authorId: user.uid,
        authorName: myProfile?.displayName || user.displayName || 'Member',
        authorHandle: myProfile?.handle || 'member',
        text: cleanText,
        ...(replyTo ? { parentCommentId: replyTo.parentCommentId, replyToName: replyTo.replyToName } : {}),
      };
      setCommentsByPost((prev) => ({
        ...prev,
        [post.id]: [...(prev[post.id] || []), localComment],
      }));
      return;
    }

    const commentId = sanitizeId(`cmt_${Date.now()}_${user.uid.slice(0, 6)}`);
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', post.id, 'comments', commentId), {
      id: commentId,
      postId: post.id,
      authorId: user.uid,
      authorName: clampString(myProfile?.displayName || user.displayName || 'Member', 80),
      authorHandle: myProfile?.handle || 'member',
      text: cleanText,
      ...(replyTo
        ? {
            parentCommentId: clampString(replyTo.parentCommentId, 128),
            replyToName: clampString(replyTo.replyToName, 80),
          }
        : {}),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', post.id), {
      commentsCount: post.commentsCount + 1,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      void createNotificationFor(
        post.authorId,
        `${replyTo ? 'replied on' : 'commented on'} your post: "${cleanText.slice(0, 60)}"`,
        'comment'
      );
      void notifyMentions(cleanText, `mentioned you in a comment: "${cleanText.slice(0, 60)}"`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}/comments/${commentId}`);
    }
  };

  const handleSharePost = async (post: PostItem) => {
    const shareUrl = `${window.location.origin}/?post=${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Koraa post by ${post.authorName}`,
          text: post.caption.slice(0, 120),
          url: shareUrl,
        });
      } catch {
        // Native share dismissed
      }
    } else if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
      } catch {
        // Clipboard permission ignored
      }
    }
    if (!post.isShowcase && user && emailVerified) {
      try {
        await updateDoc(doc(db, 'posts', post.id), {
          sharesCount: post.sharesCount + 1,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `posts/${post.id}`);
      }
    }
  };

  const handleToggleFollow = async (targetUid: string, _targetName: string) => {
    if (!user || !emailVerified || targetUid.startsWith('showcase_')) {
      setGuestFollowed((prev) => {
        const next = new Set(prev);
        if (next.has(targetUid)) next.delete(targetUid);
        else next.add(targetUid);
        return next;
      });
      return;
    }

    const existingFollowId = followDocIds[targetUid];
    const targetProfile = allProfiles.find((p) => p.uid === targetUid);
    const batch = writeBatch(db);

    if (existingFollowId) {
      batch.delete(doc(db, 'follows', existingFollowId));
      if (targetProfile) {
        batch.update(doc(db, 'public_profiles', targetUid), {
          followersCount: Math.max(0, targetProfile.followersCount - 1),
          updatedAt: serverTimestamp(),
        });
      }
      if (myProfile) {
        batch.update(doc(db, 'public_profiles', user.uid), {
          followingCount: Math.max(0, myProfile.followingCount - 1),
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `follows/${existingFollowId}`);
      }
    } else {
      const followId = sanitizeId(`flw_${user.uid.slice(0, 12)}_${targetUid.slice(0, 12)}`);
      batch.set(doc(db, 'follows', followId), {
        id: followId,
        followerId: user.uid,
        targetId: targetUid,
        createdAt: serverTimestamp(),
      });
      if (targetProfile) {
        batch.update(doc(db, 'public_profiles', targetUid), {
          followersCount: targetProfile.followersCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
      if (myProfile) {
        batch.update(doc(db, 'public_profiles', user.uid), {
          followingCount: myProfile.followingCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
        void createNotificationFor(targetUid, 'started following you.', 'follow');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `follows/${followId}`);
      }
    }
  };

  const handleSendFriendRequest = async (target: PublicProfile) => {
    if (!requireVerifiedUser() || !user || target.uid.startsWith('showcase_')) return;
    const reqId = sanitizeId(`frq_${user.uid.slice(0, 12)}_${target.uid.slice(0, 12)}`);
    try {
      await setDoc(doc(db, 'friend_requests', reqId), {
        id: reqId,
        fromId: user.uid,
        fromName: clampString(myProfile?.displayName || user.displayName || 'Member', 80),
        fromHandle: myProfile?.handle || 'member',
        toId: target.uid,
        toName: clampString(target.displayName, 80),
        toHandle: target.handle,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void createNotificationFor(target.uid, 'sent you a friend request.', 'friend_request');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `friend_requests/${reqId}`);
    }
  };

  const handleRespondFriendRequest = async (
    req: FriendRequestItem,
    status: 'accepted' | 'declined'
  ) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await updateDoc(doc(db, 'friend_requests', req.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      if (status === 'accepted') {
        void createNotificationFor(
          req.fromId,
          'accepted your friend request.',
          'friend_request'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `friend_requests/${req.id}`);
    }
  };

  const handleCancelOrRemoveFriend = async (req: FriendRequestItem) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await deleteDoc(doc(db, 'friend_requests', req.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `friend_requests/${req.id}`);
    }
  };

  const handleSelectConversation = useCallback(
    (convId: string) => {
      if (convId.startsWith('demo_') || !user || convUnsubsRef.current[convId]) return;
      convUnsubsRef.current[convId] = onSnapshot(
        query(
          collection(db, 'conversations', convId, 'messages'),
          where('participantIds', 'array-contains', user.uid)
        ),
        (snap) => {
          const msgs = snap.docs.map((d) => d.data() as MessageItem);
          msgs.sort((a, b) => {
            const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
            const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
            return ta - tb;
          });
          setMessagesByConv((prev) => ({ ...prev, [convId]: msgs }));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `conversations/${convId}/messages`)
      );
    },
    [user]
  );

  const handleSendMessage = async (
    conv: ConversationItem,
    text: string,
    kind: MessageKind = 'text',
    attachment?: { url: string; name: string }
  ) => {
    const clean = clampString(text, 1000);
    if (!clean) return;
    if (conv.isShowcase || !user || !emailVerified) {
      const newMsg: MessageItem = {
        id: `local_${Date.now()}`,
        convId: conv.id,
        senderId: user?.uid || 'guest',
        senderName: myProfile?.displayName || user?.displayName || 'You',
        participantIds: conv.participantIds,
        text: clean,
        kind,
        ...(attachment ? { attachmentUrl: attachment.url, attachmentName: attachment.name } : {}),
        timeLabel: 'Now',
      };
      setMessagesByConv((prev) => ({
        ...prev,
        [conv.id]: [...(prev[conv.id] || []), newMsg],
      }));
      return;
    }

    const msgId = sanitizeId(`msg_${Date.now()}_${user.uid.slice(0, 6)}`);
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', conv.id, 'messages', msgId), {
      id: msgId,
      convId: conv.id,
      senderId: user.uid,
      senderName: clampString(myProfile?.displayName || user.displayName || 'Member', 80),
      participantIds: conv.participantIds,
      text: clean,
      kind,
      ...(attachment
        ? {
            attachmentUrl: attachment.url.slice(0, 800000),
            attachmentName: clampString(attachment.name, 120),
          }
        : {}),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'conversations', conv.id), {
      lastMessageText: clampString(clean, 400),
      [`typingBy.${user.uid}`]: 0,
      [`readBy.${user.uid}`]: Date.now(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      conv.participantIds
        .filter((pid) => pid !== user.uid && !pid.startsWith('showcase_'))
        .forEach((pid) => {
          void createNotificationFor(
            pid,
            `sent you a message${conv.isGroup ? ` in ${conv.title}` : ''}: "${clean.slice(0, 50)}"`,
            'message'
          );
        });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `conversations/${conv.id}/messages/${msgId}`);
    }
  };

  const handleDeleteMessage = async (conv: ConversationItem, msg: MessageItem) => {
    if (conv.isShowcase || !user || !emailVerified) return;
    try {
      await deleteDoc(doc(db, 'conversations', conv.id, 'messages', msg.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `conversations/${conv.id}/messages/${msg.id}`);
    }
  };

  const handleSetTyping = async (conv: ConversationItem, isTyping: boolean) => {
    if (conv.isShowcase || !user || !emailVerified) return;
    try {
      await updateDoc(doc(db, 'conversations', conv.id), {
        [`typingBy.${user.uid}`]: isTyping ? Date.now() : 0,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking typing indicator update
    }
  };

  const handleMarkConvRead = useCallback(
    async (conv: ConversationItem) => {
      if (conv.isShowcase || !user || !emailVerified) return;
      try {
        await updateDoc(doc(db, 'conversations', conv.id), {
          [`readBy.${user.uid}`]: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking read receipt update
      }
    },
    [user, emailVerified]
  );

  const handleCreateConversation = async (input: {
    title: string;
    isGroup: boolean;
    participantIds: string[];
  }): Promise<string | null> => {
    if (!requireVerifiedUser() || !user) return null;
    const convId = sanitizeId(`conv_${Date.now()}_${user.uid.slice(0, 6)}`);
    const participants = Array.from(new Set([user.uid, ...input.participantIds])).slice(0, 20);
    try {
      await setDoc(doc(db, 'conversations', convId), {
        id: convId,
        title: clampString(input.title, 100),
        isGroup: input.isGroup,
        participantIds: participants,
        lastMessageText: '',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return convId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}`);
    }
  };

  const handleStartDirectMessage = async (target: PublicProfile) => {
    if (target.uid.startsWith('showcase_')) {
      setActiveDmConvId('demo_conv_1');
      setActiveTab('messages');
      return;
    }
    if (!requireVerifiedUser() || !user) return;
    const existing = dbConversations.find(
      (c) => !c.isGroup && c.participantIds.includes(target.uid)
    );
    if (existing) {
      setActiveDmConvId(existing.id);
      setActiveTab('messages');
      return;
    }
    const createdId = await handleCreateConversation({
      title: target.displayName,
      isGroup: false,
      participantIds: [target.uid],
    });
    if (createdId) {
      setActiveDmConvId(createdId);
      setActiveTab('messages');
    }
  };

  const handleSaveScore = async (gameId: GameId, score: number) => {
    if (!user || !emailVerified) {
      setGuestScores((prev) => [
        ...prev,
        {
          id: `gscore_${Date.now()}`,
          userId: 'guest',
          playerName: 'Guest Player',
          playerCountry: 'Nigeria',
          gameId,
          score,
          visibility: 'public',
        },
      ]);
      return;
    }
    const scoreId = sanitizeId(`sc_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'game_scores', scoreId), {
        id: scoreId,
        userId: user.uid,
        playerName: clampString(myProfile?.displayName || user.displayName || 'Player', 80),
        playerCountry: myProfile?.country || 'Nigeria',
        gameId,
        score: Math.max(0, Math.min(1000000, Math.round(score))),
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `game_scores/${scoreId}`);
    }
  };

  const handleShareGameResult = async (summary: string) => {
    await handleCreatePost({
      caption: summary,
      category: 'Gaming',
      region: myProfile?.country || 'Global',
      kind: 'post',
      mediaUrl: '',
    });
  };

  const handleCreateGameMatch = async (opponent: PublicProfile): Promise<string | null> => {
    if (!requireVerifiedUser() || !user) return null;
    if (opponent.uid === user.uid || opponent.uid.startsWith('showcase_')) return null;
    const matchId = sanitizeId(`gm_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'game_matches', matchId), {
        id: matchId,
        gameId: 'tic-tac-arena',
        challengerId: user.uid,
        challengerName: clampString(myProfile?.displayName || user.displayName || 'Challenger', 80),
        opponentId: opponent.uid,
        opponentName: clampString(opponent.displayName, 80),
        participantIds: [user.uid, opponent.uid],
        board: '.........',
        turnUid: user.uid,
        status: 'active',
        winnerId: '',
        movesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void createNotificationFor(
        opponent.uid,
        'challenged you to a live Strategy Duel 3×3 match! Open Play Arena to make your move.',
        'game'
      );
      return matchId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `game_matches/${matchId}`);
      return null;
    }
  };

  const handlePlayGameMove = async (match: GameMatchItem, cellIndex: number) => {
    if (!requireVerifiedUser() || !user) return;
    if (match.status !== 'active' || match.turnUid !== user.uid) return;
    if (cellIndex < 0 || cellIndex > 8 || match.board[cellIndex] !== '.') return;

    const mark = match.challengerId === user.uid ? 'X' : 'O';
    const nextBoard =
      match.board.slice(0, cellIndex) + mark + match.board.slice(cellIndex + 1);
    const ev = evaluateBoard3x3(nextBoard);
    const nextTurnUid =
      user.uid === match.challengerId ? match.opponentId : match.challengerId;

    const status = ev.winnerMark ? 'finished' : 'active';
    const winnerId =
      ev.winnerMark === 'draw'
        ? 'draw'
        : ev.winnerMark === 'X'
        ? match.challengerId
        : ev.winnerMark === 'O'
        ? match.opponentId
        : '';

    try {
      await updateDoc(doc(db, 'game_matches', match.id), {
        board: nextBoard,
        turnUid: nextTurnUid,
        status,
        winnerId,
        movesCount: match.movesCount + 1,
        updatedAt: serverTimestamp(),
      });
      if (status === 'active') {
        void createNotificationFor(
          nextTurnUid,
          'made a move in your live Strategy Duel 3×3 match. Your turn!',
          'game'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `game_matches/${match.id}`);
    }
  };

  const handleDeleteGameMatch = async (matchId: string) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await deleteDoc(doc(db, 'game_matches', matchId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `game_matches/${matchId}`);
    }
  };

  const handleToggleJoinCommunity = async (community: CommunityItem) => {
    if (community.isShowcase || !user || !emailVerified) {
      setGuestJoinedComm((prev) => {
        const next = new Set(prev);
        if (next.has(community.id)) next.delete(community.id);
        else next.add(community.id);
        return next;
      });
      return;
    }
    const memberRef = doc(db, 'communities', community.id, 'members', user.uid);
    const commRef = doc(db, 'communities', community.id);
    const joined = joinedCommunityIds.has(community.id);
    const batch = writeBatch(db);
    if (joined) {
      batch.delete(memberRef);
      batch.update(commRef, {
        membersCount: Math.max(0, community.membersCount - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(memberRef, {
        userId: user.uid,
        communityId: community.id,
        joinedAt: serverTimestamp(),
      });
      batch.update(commRef, {
        membersCount: community.membersCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      setJoinedCommunityIds((prev) => {
        const next = new Set(prev);
        if (joined) next.delete(community.id);
        else next.add(community.id);
        return next;
      });
      if (!joined) {
        void createNotificationFor(
          community.ownerId,
          `joined your community "${community.name}".`,
          'community'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `communities/${community.id}/members/${user.uid}`);
    }
  };

  const handleCreateCommunity = async (input: {
    name: string;
    description: string;
    category: string;
    region: string;
    nextEventTitle: string;
    nextEventDate: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const commId = sanitizeId(`comm_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'communities', commId), {
        id: commId,
        name: clampString(input.name, 80),
        description: clampString(input.description, 400),
        category: clampString(input.category, 48),
        region: clampString(input.region, 64),
        ownerId: user.uid,
        membersCount: 1,
        visibility: 'public',
        nextEventTitle: clampString(input.nextEventTitle, 120),
        nextEventDate: clampString(input.nextEventDate, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setJoinedCommunityIds((prev) => new Set(prev).add(commId));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `communities/${commId}`);
    }
  };

  const handleCreateAdCampaign = async (input: {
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
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const campaignId = sanitizeId(`ad_${Date.now()}_${user.uid.slice(0, 6)}`);
    const durationDays = Math.max(1, Math.min(365, Math.round(input.durationDays || 7)));
    const dailyBudget = Math.max(1, Number(input.dailyBudget) || 1);
    try {
      await setDoc(doc(db, 'ad_campaigns', campaignId), {
        id: campaignId,
        ownerId: user.uid,
        businessId: input.businessId || '',
        businessName: clampString(input.businessName, 80),
        headline: clampString(input.headline, 160),
        objective: input.objective,
        mediaKind: input.mediaKind,
        mediaUrl: input.mediaUrl.trim().slice(0, 800000),
        targetAudience: clampString(input.targetAudience, 160),
        targetRegion: clampString(input.targetRegion, 64),
        targetCountries: clampString(input.targetCountries, 160),
        targetLanguage: clampString(input.targetLanguage, 48),
        targetInterests: clampString(input.targetInterests, 160),
        targetAgeRange: input.targetAgeRange,
        budgetCurrency: input.budgetCurrency,
        dailyBudget,
        durationDays,
        totalBudget: Math.min(500000000, dailyBudget * durationDays),
        status: 'draft_integration_required',
        approvalStatus: 'pending_admin_review',
        approvalNote: '',
        impressionsCount: 0,
        clicksCount: 0,
        engagementsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `ad_campaigns/${campaignId}`);
    }
  };

  const handleUpdateAdCampaignStatus = async (
    campaignId: string,
    status: AdCampaignItem['status']
  ) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await updateDoc(doc(db, 'ad_campaigns', campaignId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `ad_campaigns/${campaignId}`);
    }
  };

  const handleTrackAdImpression = useCallback(
    (ad: AdCampaignItem) => {
      if (!user || !emailVerified || trackedAdIdsRef.current.has(ad.id)) return;
      trackedAdIdsRef.current.add(ad.id);
      void updateDoc(doc(db, 'ad_campaigns', ad.id), {
        impressionsCount: (ad.impressionsCount || 0) + 1,
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking ad impression counter
      });
    },
    [user, emailVerified]
  );

  const handleTrackAdClick = useCallback(
    (ad: AdCampaignItem) => {
      if (!user || !emailVerified) return;
      void updateDoc(doc(db, 'ad_campaigns', ad.id), {
        clicksCount: (ad.clicksCount || 0) + 1,
        engagementsCount: (ad.engagementsCount || 0) + 1,
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking ad click counter
      });
    },
    [user, emailVerified]
  );

  const handleVisitAdBusiness = useCallback((ad: AdCampaignItem) => {
    if (ad.businessId) {
      setBusinessCentreBizId(ad.businessId);
      setBusinessCentreTab('businesses');
    } else {
      setBusinessCentreBizId(null);
      setBusinessCentreTab('marketplace');
    }
    setActiveTab('business');
  }, []);

  // Stage 7: Business Storefronts, Marketplace & Partnerships Handlers
  const handleVisitBusiness = useCallback(
    (business: BusinessAccountItem) => {
      if (business.isShowcase) return;
      if (!reviewUnsubsRef.current[business.id]) {
        reviewUnsubsRef.current[business.id] = onSnapshot(
          query(
            collection(db, 'business_accounts', business.id, 'reviews'),
            where('businessId', '==', business.id)
          ),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as BusinessReviewItem);
            list.sort((a, b) => {
              const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
              const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
              return tb - ta;
            });
            setReviewsByBusiness((prev) => ({ ...prev, [business.id]: list }));
          },
          (err) =>
            handleFirestoreError(err, OperationType.LIST, `business_accounts/${business.id}/reviews`)
        );
      }

      if (!user || !emailVerified || business.ownerId === user.uid) return;
      if (visitedBizIdsRef.current.has(business.id)) return;
      visitedBizIdsRef.current.add(business.id);
      void updateDoc(doc(db, 'business_accounts', business.id), {
        visitsCount: business.visitsCount + 1,
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking visit increment
      });
    },
    [user, emailVerified]
  );

  const handleCreateOrUpdateBusiness = async (input: {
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
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const cleanWebsite = sanitizeHttpUrl(input.websiteUrl).slice(0, 200);
    const sharedFields = {
      name: clampString(input.name, 80),
      handle: sanitizeHandle(input.handle, 'koraa.biz'),
      industry: clampString(input.industry, 64),
      description: clampString(input.description, 500),
      logoUrl: input.logoUrl.trim().slice(0, 200000),
      coverUrl: input.coverUrl.trim().slice(0, 200000),
      country: clampString(input.country, 64),
      city: clampString(input.city, 80),
      address: clampString(input.address, 160),
      timezone: clampString(input.timezone, 64),
      currency: input.currency,
      contactInfo: clampString(input.contactInfo, 140),
      websiteUrl: cleanWebsite,
      openingHours: clampString(input.openingHours, 120),
      autoReplyEnabled: input.autoReplyEnabled,
      autoReplyMessage: clampString(input.autoReplyMessage, 300),
      visibility: input.visibility,
      updatedAt: serverTimestamp(),
    };

    if (input.existingId) {
      const existingBiz = allBusinesses.find((b) => b.id === input.existingId);
      if (!existingBiz || existingBiz.isShowcase || existingBiz.ownerId !== user.uid) return;
      try {
        await updateDoc(doc(db, 'business_accounts', input.existingId), {
          ...sharedFields,
          verificationStatus: existingBiz.verificationStatus,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `business_accounts/${input.existingId}`);
      }
      return;
    }

    const bizId = sanitizeId(`biz_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'business_accounts', bizId), {
        id: bizId,
        ownerId: user.uid,
        ...sharedFields,
        verificationStatus: 'unverified',
        verificationNote: '',
        followersCount: 0,
        visitsCount: 0,
        ratingSum: 0,
        ratingCount: 0,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `business_accounts/${bizId}`);
    }
  };

  const handleRequestBusinessVerification = async (business: BusinessAccountItem) => {
    if (!requireVerifiedUser() || !user || business.isShowcase || business.ownerId !== user.uid) {
      return;
    }
    try {
      await updateDoc(doc(db, 'business_accounts', business.id), {
        verificationStatus: 'pending_review',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `business_accounts/${business.id}`);
    }
  };

  const handleToggleFollowBusiness = async (business: BusinessAccountItem) => {
    if (business.isShowcase || !user || !emailVerified) {
      setFollowedBusinessIds((prev) => {
        const next = new Set(prev);
        if (next.has(business.id)) next.delete(business.id);
        else next.add(business.id);
        return next;
      });
      return;
    }

    const followerRef = doc(db, 'business_accounts', business.id, 'followers', user.uid);
    const bizRef = doc(db, 'business_accounts', business.id);
    const alreadyFollowing = followedBusinessIds.has(business.id);
    const batch = writeBatch(db);
    if (alreadyFollowing) {
      batch.delete(followerRef);
      batch.update(bizRef, {
        followersCount: Math.max(0, business.followersCount - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(followerRef, {
        businessId: business.id,
        userId: user.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(bizRef, {
        followersCount: business.followersCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      setFollowedBusinessIds((prev) => {
        const next = new Set(prev);
        if (alreadyFollowing) next.delete(business.id);
        else next.add(business.id);
        return next;
      });
      if (!alreadyFollowing) {
        void createNotificationFor(
          business.ownerId,
          `started following your business storefront "${business.name}".`,
          'business'
        );
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `business_accounts/${business.id}/followers/${user.uid}`
      );
    }
  };

  const handleSubmitBusinessReview = async (input: {
    business: BusinessAccountItem;
    rating: number;
    comment: string;
  }) => {
    if (!requireVerifiedUser() || !user || input.business.isShowcase) return;
    if (input.business.ownerId === user.uid) {
      setAuthBanner('Storefront owners cannot review their own business.');
      return;
    }
    const cleanComment = clampString(input.comment, 400);
    if (cleanComment.length < 5) {
      setAuthBanner('Please write at least 5 characters in your review.');
      return;
    }
    const safeRating = Math.min(5, Math.max(1, Math.round(input.rating)));
    const reviewRef = doc(db, 'business_accounts', input.business.id, 'reviews', user.uid);
    const existingSnap = await getDoc(reviewRef);
    if (existingSnap.exists()) {
      setAuthBanner('You have already submitted a verified review for this business.');
      return;
    }
    const batch = writeBatch(db);
    batch.set(reviewRef, {
      id: user.uid,
      businessId: input.business.id,
      authorId: user.uid,
      authorName: clampString(myProfile?.displayName || user.displayName || 'Customer', 80),
      rating: safeRating,
      comment: cleanComment,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'business_accounts', input.business.id), {
      ratingCount: input.business.ratingCount + 1,
      ratingSum: input.business.ratingSum + safeRating,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      void createNotificationFor(
        input.business.ownerId,
        `left a ${safeRating}-star review on "${input.business.name}".`,
        'business'
      );
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `business_accounts/${input.business.id}/reviews/${user.uid}`
      );
    }
  };

  const handleContactBusiness = async (
    business: BusinessAccountItem,
    contextNote?: string
  ) => {
    if (business.isShowcase) {
      setActiveDmConvId('demo_conv_1');
      setActiveTab('messages');
      return;
    }
    if (!requireVerifiedUser() || !user) return;
    const existing = dbConversations.find(
      (c) => !c.isGroup && c.businessId === business.id
    );
    if (existing) {
      if (contextNote) {
        await handleSendMessage(existing, contextNote, 'text');
      }
      setActiveDmConvId(existing.id);
      setActiveTab('messages');
      return;
    }

    const convId = sanitizeId(`conv_${Date.now()}_${user.uid.slice(0, 6)}`);
    const participantIds = Array.from(new Set([user.uid, business.ownerId]));
    const newConv: ConversationItem = {
      id: convId,
      title: clampString(`${business.name} Inquiry`, 100),
      isGroup: false,
      participantIds,
      lastMessageText: '',
      businessId: business.id,
      businessName: clampString(business.name, 80),
      createdBy: user.uid,
    };
    try {
      await setDoc(doc(db, 'conversations', convId), {
        ...newConv,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (contextNote) {
        await handleSendMessage(newConv, contextNote, 'text');
      }
      setActiveDmConvId(convId);
      setActiveTab('messages');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}`);
    }
  };

  const handleCreateListing = async (input: {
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
  }) => {
    if (!requireVerifiedUser() || !user) return;
    if (input.business.isShowcase || input.business.ownerId !== user.uid) return;
    const listingId = sanitizeId(`lst_${Date.now()}_${user.uid.slice(0, 6)}`);
    const stock = Math.max(0, Math.min(1000000, Math.round(input.stockCount)));
    try {
      await setDoc(doc(db, 'marketplace_listings', listingId), {
        id: listingId,
        businessId: input.business.id,
        ownerId: user.uid,
        businessName: clampString(input.business.name, 80),
        title: clampString(input.title, 100),
        description: clampString(input.description, 600),
        category: clampString(input.category, 48),
        listingType: input.listingType,
        price: Math.max(0, Number(input.price) || 0),
        currency: input.currency,
        imageUrl: input.imageUrl.trim().slice(0, 250000),
        stockCount: stock,
        shippingType: input.shippingType,
        shippingInfo: clampString(input.shippingInfo, 200),
        paymentDisclosure: clampString(input.paymentDisclosure, 200),
        country: clampString(input.country, 64),
        status: stock > 0 ? 'active' : 'sold_out',
        visibility: 'public',
        ordersCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `marketplace_listings/${listingId}`);
    }
  };

  const handleUpdateListingStatus = async (
    listingId: string,
    updates: Partial<Pick<MarketplaceListingItem, 'status' | 'visibility' | 'stockCount'>>
  ) => {
    if (!requireVerifiedUser() || !user || listingId.startsWith('showcase_')) return;
    try {
      await updateDoc(doc(db, 'marketplace_listings', listingId), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `marketplace_listings/${listingId}`);
    }
  };

  const handlePlaceOrders = async (input: {
    groups: Array<{
      key: string;
      businessId: string;
      businessName: string;
      sellerId: string;
      currency: CurrencyCode;
      items: Array<{ listing: MarketplaceListingItem; quantity: number }>;
      itemsCount: number;
      subtotalAmount: number;
    }>;
    shippingMethod: MarketplaceShippingType;
    deliveryCountry: string;
    deliveryAddress: string;
    deliveryNote: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    for (const group of input.groups) {
      if (group.sellerId === user.uid) {
        setAuthBanner(`Skipped "${group.businessName}": you cannot place an order on your own listing.`);
        continue;
      }
      if (group.businessId.startsWith('showcase_')) {
        setAuthBanner(
          `Skipped showcase item from "${group.businessName}". Register or select a verified seller listing to submit a live reservation.`
        );
        continue;
      }
      const orderId = sanitizeId(
        `ord_${Date.now()}_${user.uid.slice(0, 5)}_${Math.random().toString(36).slice(2, 5)}`
      );
      const primaryListingId = sanitizeId(group.items[0]?.listing.id || 'listing');
      const itemsSummary = clampString(
        group.items.map((it) => `${it.quantity}× ${it.listing.title}`).join(', '),
        300
      );
      const itemsJson = JSON.stringify(
        group.items.map((it) => ({
          id: it.listing.id,
          title: it.listing.title.slice(0, 60),
          qty: it.quantity,
          unitPrice: it.listing.price,
        }))
      ).slice(0, 4000);

      try {
        await setDoc(doc(db, 'marketplace_orders', orderId), {
          id: orderId,
          buyerId: user.uid,
          buyerName: clampString(myProfile?.displayName || user.displayName || 'Buyer', 80),
          buyerHandle: sanitizeHandle(myProfile?.handle || 'koraa.buyer'),
          sellerId: group.sellerId,
          businessId: group.businessId,
          businessName: clampString(group.businessName, 80),
          primaryListingId,
          itemsSummary,
          itemsJson,
          itemsCount: Math.max(1, Math.min(100, group.itemsCount)),
          currency: group.currency,
          subtotalAmount: group.subtotalAmount,
          shippingMethod: input.shippingMethod,
          deliveryCountry: clampString(input.deliveryCountry, 64),
          deliveryAddress: clampString(input.deliveryAddress, 240),
          buyerTimezone: clampString(myProfile?.timezone || 'UTC', 64),
          deliveryNote: clampString(input.deliveryNote, 200),
          orderStatus: 'pending_seller_confirmation',
          paymentStatus: 'awaiting_payment_confirmation',
          sellerNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const seenListings = new Set<string>();
        for (const it of group.items) {
          if (it.listing.isShowcase || seenListings.has(it.listing.id)) continue;
          seenListings.add(it.listing.id);
          await updateDoc(doc(db, 'marketplace_listings', it.listing.id), {
            ordersCount: (it.listing.ordersCount || 0) + 1,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }

        void createNotificationFor(
          group.sellerId,
          `placed an order reservation (${itemsSummary.slice(0, 80)}) for ${group.businessName}.`,
          'order'
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `marketplace_orders/${orderId}`);
      }
    }
  };

  const handleUpdateOrderStatus = async (input: {
    order: MarketplaceOrderItem;
    orderStatus: MarketplaceOrderStatus;
    paymentStatus: MarketplacePaymentStatus;
    sellerNote: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const isSellerOrAdmin = input.order.sellerId === user.uid || isOwnerAdmin;
    const isBuyerCancelling =
      input.order.buyerId === user.uid &&
      input.order.orderStatus === 'pending_seller_confirmation' &&
      input.orderStatus === 'cancelled';

    if (!isSellerOrAdmin && !isBuyerCancelling) return;

    try {
      if (isSellerOrAdmin) {
        await updateDoc(doc(db, 'marketplace_orders', input.order.id), {
          orderStatus: input.orderStatus,
          paymentStatus: input.paymentStatus,
          sellerNote: clampString(input.sellerNote, 200),
          updatedAt: serverTimestamp(),
        });
        void createNotificationFor(
          input.order.buyerId,
          `updated order ${input.order.id.slice(0, 12)} to ${input.orderStatus.replace(/_/g, ' ')}.`,
          'order'
        );
      } else {
        await updateDoc(doc(db, 'marketplace_orders', input.order.id), {
          orderStatus: 'cancelled',
          paymentStatus: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        void createNotificationFor(
          input.order.sellerId,
          `cancelled order reservation ${input.order.id.slice(0, 12)}.`,
          'order'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `marketplace_orders/${input.order.id}`);
    }
  };

  const handleCreatePartnership = async (input: {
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
  }) => {
    if (!requireVerifiedUser() || !user) return;
    if (input.business.isShowcase || input.business.ownerId !== user.uid) return;
    const campaignId = sanitizeId(`bp_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'brand_partnerships', campaignId), {
        id: campaignId,
        businessId: input.business.id,
        businessName: clampString(input.business.name, 80),
        ownerId: user.uid,
        title: clampString(input.title, 100),
        category: input.category,
        description: clampString(input.description, 500),
        deliverables: clampString(input.deliverables, 240),
        requirements: clampString(input.requirements, 240),
        targetCountries: clampString(input.targetCountries, 120),
        deadlineLabel: clampString(input.deadlineLabel, 64),
        currency: input.currency,
        compensationAmount: Math.max(0, Number(input.compensationAmount) || 0),
        fundingStatus: isOwnerAdmin
          ? 'funded_by_brand_admin_verified'
          : 'awaiting_funding_escrow',
        agreementSummary: clampString(input.agreementSummary, 300),
        visibility: 'public',
        applicantsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `brand_partnerships/${campaignId}`);
    }
  };

  const handleUpdatePartnershipVisibility = async (
    campaignId: string,
    visibility: 'public' | 'archived'
  ) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await updateDoc(doc(db, 'brand_partnerships', campaignId), {
        visibility,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `brand_partnerships/${campaignId}`);
    }
  };

  const handleApplyPartnership = async (input: {
    campaign: BrandPartnershipItem;
    pitch: string;
    portfolioLink: string;
    agreedToTerms: boolean;
  }) => {
    if (!requireVerifiedUser() || !user || !input.agreedToTerms) return;
    if (input.campaign.ownerId === user.uid) return;
    const appId = sanitizeId(`papp_${Date.now()}_${user.uid.slice(0, 6)}`);
    const batch = writeBatch(db);
    batch.set(doc(db, 'partnership_applications', appId), {
      id: appId,
      campaignId: input.campaign.id,
      campaignTitle: clampString(input.campaign.title, 100),
      businessId: input.campaign.businessId,
      businessName: clampString(input.campaign.businessName, 80),
      brandOwnerId: input.campaign.ownerId,
      creatorId: user.uid,
      creatorName: clampString(myProfile?.displayName || user.displayName || 'Creator', 80),
      creatorHandle: sanitizeHandle(myProfile?.handle || 'koraa.creator'),
      pitch: clampString(input.pitch, 400),
      portfolioLink: sanitizeHttpUrl(input.portfolioLink).slice(0, 200),
      agreedToTerms: true,
      status: 'applied',
      paymentStatus: 'not_funded_yet',
      deliverableUrl: '',
      brandReviewNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'brand_partnerships', input.campaign.id), {
      applicantsCount: input.campaign.applicantsCount + 1,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      void createNotificationFor(
        input.campaign.ownerId,
        `applied for your brand partnership "${input.campaign.title}".`,
        'business'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `partnership_applications/${appId}`);
    }
  };

  const handleSubmitPartnershipDeliverable = async (
    app: PartnershipApplicationItem,
    deliverableUrl: string
  ) => {
    if (!requireVerifiedUser() || !user || app.creatorId !== user.uid) return;
    const cleanUrl = sanitizeHttpUrl(deliverableUrl).slice(0, 240);
    if (!cleanUrl) {
      setAuthBanner('Please provide a valid http:// or https:// deliverable URL.');
      return;
    }
    try {
      await updateDoc(doc(db, 'partnership_applications', app.id), {
        status: 'deliverable_submitted',
        deliverableUrl: cleanUrl,
        updatedAt: serverTimestamp(),
      });
      void createNotificationFor(
        app.brandOwnerId,
        `submitted a deliverable link for "${app.campaignTitle}".`,
        'business'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `partnership_applications/${app.id}`);
    }
  };

  const handleUpdatePartnershipApp = async (input: {
    app: PartnershipApplicationItem;
    status: PartnershipApplicationItem['status'];
    paymentStatus: PartnershipApplicationItem['paymentStatus'];
    brandReviewNote: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    if (input.app.brandOwnerId !== user.uid && !isOwnerAdmin) return;
    const safePaymentStatus =
      !isOwnerAdmin && input.paymentStatus === 'paid_via_external_settlement'
        ? input.app.paymentStatus
        : input.paymentStatus;
    try {
      await updateDoc(doc(db, 'partnership_applications', input.app.id), {
        status: input.status,
        paymentStatus: safePaymentStatus,
        brandReviewNote: clampString(input.brandReviewNote, 200),
        updatedAt: serverTimestamp(),
      });
      void createNotificationFor(
        input.app.creatorId,
        `updated your partnership application for "${input.app.campaignTitle}" (${input.status.replace(/_/g, ' ')}).`,
        'business'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `partnership_applications/${input.app.id}`);
    }
  };

  const handleReportStage7Entity = async (
    targetType: 'business' | 'listing' | 'ad_campaign',
    targetId: string,
    reason: string
  ) => {
    if (!requireVerifiedUser() || !user) return;
    const reportId = sanitizeId(`rep_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'reports', reportId), {
        id: reportId,
        reporterId: user.uid,
        targetType,
        targetId: sanitizeId(targetId),
        reason: clampString(reason, 400),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
    }
  };

  const handleAdminVerifyBusiness = async (input: {
    businessId: string;
    verificationStatus: BusinessVerificationStatus;
    verificationNote: string;
  }) => {
    if (!isOwnerAdmin) return;
    const targetBiz = allBusinesses.find((b) => b.id === input.businessId);
    try {
      await updateDoc(doc(db, 'business_accounts', input.businessId), {
        verificationStatus: input.verificationStatus,
        verificationNote: clampString(input.verificationNote, 200),
        updatedAt: serverTimestamp(),
      });
      if (targetBiz) {
        void createNotificationFor(
          targetBiz.ownerId,
          `updated verification for "${targetBiz.name}" to ${input.verificationStatus.replace(/_/g, ' ')}.`,
          'business'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `business_accounts/${input.businessId}`);
    }
  };

  const handleAdminReviewAdCampaign = async (input: {
    campaignId: string;
    approvalStatus: 'approved' | 'rejected';
    status: AdCampaignItem['status'];
    approvalNote: string;
  }) => {
    if (!isOwnerAdmin) return;
    const targetAd = allAdCampaigns.find((a) => a.id === input.campaignId);
    try {
      await updateDoc(doc(db, 'ad_campaigns', input.campaignId), {
        approvalStatus: input.approvalStatus,
        status: input.status,
        approvalNote: clampString(input.approvalNote, 200),
        updatedAt: serverTimestamp(),
      });
      if (targetAd) {
        void createNotificationFor(
          targetAd.ownerId,
          `reviewed your ad campaign "${targetAd.businessName}" (${input.approvalStatus}).`,
          'business'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `ad_campaigns/${input.campaignId}`);
    }
  };

  const handleAdminUpdateBrandPartnership = async (input: {
    campaignId: string;
    fundingStatus: BrandPartnershipItem['fundingStatus'];
  }) => {
    if (!isOwnerAdmin) return;
    try {
      await updateDoc(doc(db, 'brand_partnerships', input.campaignId), {
        fundingStatus: input.fundingStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `brand_partnerships/${input.campaignId}`);
    }
  };

  const handleAdminSettlePartnershipApp = async (input: {
    appId: string;
    paymentStatus: PartnershipApplicationItem['paymentStatus'];
  }) => {
    if (!isOwnerAdmin) return;
    try {
      await updateDoc(doc(db, 'partnership_applications', input.appId), {
        paymentStatus: input.paymentStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `partnership_applications/${input.appId}`);
    }
  };

  const handleChangeCurrency = async (nextCurrency: CurrencyCode) => {
    setCurrency(nextCurrency);
    if (!user || !emailVerified) return;
    try {
      await updateDoc(doc(db, 'users_private', user.uid), {
        preferredCurrency: nextCurrency,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users_private/${user.uid}`);
    }
  };

  const handleSelectPayoutProvider = async (provider: PrivateUser['payoutProvider']) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await updateDoc(doc(db, 'users_private', user.uid), {
        payoutProvider: provider,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users_private/${user.uid}`);
    }
  };

  const handleAddPayoutMethod = async (input: {
    provider: PayoutProviderKind;
    currency: CurrencyCode;
    country: string;
    label: string;
    accountHolderName: string;
    bankOrNetwork: string;
    maskedDestination: string;
    isDefault: boolean;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const methodId = sanitizeId(`pm_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      const batch = writeBatch(db);
      if (input.isDefault) {
        payoutMethods
          .filter((m) => m.isDefault)
          .forEach((m) => {
            batch.update(doc(db, 'payout_methods', m.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          });
      }
      batch.set(doc(db, 'payout_methods', methodId), {
        id: methodId,
        userId: user.uid,
        provider: input.provider,
        currency: input.currency,
        country: clampString(input.country, 64),
        label: clampString(input.label, 80),
        accountHolderName: clampString(input.accountHolderName, 80),
        bankOrNetwork: clampString(input.bankOrNetwork, 80),
        maskedDestination: clampString(input.maskedDestination, 40),
        isDefault: input.isDefault,
        verificationStatus: 'pending_provider_verification',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `payout_methods/${methodId}`);
    }
  };

  const handleSetDefaultPayoutMethod = async (methodId: string) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      const batch = writeBatch(db);
      payoutMethods.forEach((m) => {
        batch.update(doc(db, 'payout_methods', m.id), {
          isDefault: m.id === methodId,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payout_methods/${methodId}`);
    }
  };

  const handleDeletePayoutMethod = async (methodId: string) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await deleteDoc(doc(db, 'payout_methods', methodId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `payout_methods/${methodId}`);
    }
  };

  const handleSubmitWithdrawal = async (input: {
    currency: CurrencyCode;
    amount: number;
    payoutMethodId?: string;
    provider: 'none' | PayoutProviderKind;
    destinationLabel: string;
    note: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const selectedMethod = input.payoutMethodId
      ? payoutMethods.find((m) => m.id === input.payoutMethodId) || null
      : null;
    const risk = evaluateWithdrawalRisk({
      amount: input.amount,
      currency: input.currency,
      recentUserTransactions: walletTransactions,
      walletAccount,
      selectedMethod,
    });
    const txId = sanitizeId(`tx_${Date.now()}_${user.uid.slice(0, 6)}`);
    const reference = createTxReference('WD');
    const status: WalletTransactionItem['status'] = risk.flagged
      ? 'flagged_suspicious'
      : 'pending_review';
    const fraudReason = risk.reasons.join(' ');
    try {
      await setDoc(doc(db, 'wallet_transactions', txId), {
        id: txId,
        userId: user.uid,
        reference,
        kind: 'withdrawal_request',
        currency: input.currency,
        amount: input.amount,
        provider: input.provider,
        destinationLabel: clampString(input.destinationLabel, 120),
        payoutMethodId: input.payoutMethodId || '',
        note: clampString(input.note, 200),
        status,
        isDemo: false,
        fraudFlag: risk.flagged,
        fraudReason: clampString(fraudReason, 200),
        reviewedBy: '',
        reviewNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (risk.flagged) {
        const notifId = sanitizeId(`ntf_${Date.now()}_${user.uid.slice(0, 5)}`);
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientId: user.uid,
          actorName: 'Koraa Wallet Security',
          message: `Withdrawal ${reference} flagged for review: ${clampString(fraudReason, 140)}`,
          kind: 'system',
          read: false,
          createdAt: serverTimestamp(),
        });
      }
      return { reference, flagged: risk.flagged, reasons: risk.reasons };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `wallet_transactions/${txId}`);
    }
  };

  const handleCreateDemoTransaction = async (input: {
    kind: 'sandbox_deposit' | 'sandbox_tip_sent';
    currency: CurrencyCode;
    amount: number;
    note: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const txId = sanitizeId(`tx_${Date.now()}_${user.uid.slice(0, 6)}`);
    const reference = createTxReference('DEMO');
    try {
      await setDoc(doc(db, 'wallet_transactions', txId), {
        id: txId,
        userId: user.uid,
        reference,
        kind: input.kind,
        currency: input.currency,
        amount: input.amount,
        provider: myPrivateUser?.payoutProvider || 'none',
        destinationLabel: 'Demo Sandbox (Non-Cash)',
        payoutMethodId: '',
        note: clampString(input.note, 200),
        status: 'sandbox_test',
        isDemo: true,
        fraudFlag: false,
        fraudReason: '',
        reviewedBy: '',
        reviewNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `wallet_transactions/${txId}`);
    }
  };

  const handleSubmitMonetizationApp = async (input: {
    requestedStreams: MonetizationStream[];
    portfolioNote: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      const existingSnap = await getDoc(doc(db, 'monetization_applications', user.uid));
      const payload = {
        userId: user.uid,
        displayName: clampString(myProfile?.displayName || user.displayName || 'Creator', 80),
        handle: sanitizeHandle(myProfile?.handle || 'koraa.creator'),
        country: clampString(myProfile?.country || 'Nigeria', 64),
        preferredCurrency: currency,
        followersSnapshot: myProfile?.followersCount || 0,
        postsSnapshot: userDbPosts.length,
        requestedStreams: input.requestedStreams,
        portfolioNote: clampString(input.portfolioNote, 300),
        status: 'submitted_pending_review' as const,
        updatedAt: serverTimestamp(),
      };
      if (existingSnap.exists()) {
        await updateDoc(doc(db, 'monetization_applications', user.uid), payload);
      } else {
        await setDoc(doc(db, 'monetization_applications', user.uid), {
          ...payload,
          reviewNote: '',
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `monetization_applications/${user.uid}`);
    }
  };

  const handleApplyOpportunity = async (input: {
    opportunity: EarningOpportunityItem;
    pitch: string;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    const appId = sanitizeId(`oapp_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'opportunity_applications', appId), {
        id: appId,
        opportunityId: input.opportunity.id,
        opportunityTitle: clampString(input.opportunity.title, 100),
        userId: user.uid,
        applicantName: clampString(myProfile?.displayName || user.displayName || 'Creator', 80),
        applicantHandle: sanitizeHandle(myProfile?.handle || 'koraa.creator'),
        pitch: clampString(input.pitch, 300),
        status: 'applied_pending_review',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `opportunity_applications/${appId}`);
    }
  };

  const handleAdminReviewTransaction = async (input: {
    txId: string;
    status: WalletTransactionItem['status'];
    fraudFlag: boolean;
    fraudReason?: string;
    reviewNote: string;
  }) => {
    if (!isOwnerAdmin || !user) return;
    try {
      await updateDoc(doc(db, 'wallet_transactions', input.txId), {
        status: input.status,
        fraudFlag: input.fraudFlag,
        fraudReason: clampString(input.fraudReason || '', 200),
        reviewedBy: clampString(user.email || user.uid, 128),
        reviewNote: clampString(input.reviewNote, 200),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `wallet_transactions/${input.txId}`);
    }
  };

  const handleAdminToggleWalletFreeze = async (input: {
    userId: string;
    frozen: boolean;
    freezeReason: string;
  }) => {
    if (!isOwnerAdmin) return;
    try {
      await updateDoc(doc(db, 'wallet_accounts', input.userId), {
        frozen: input.frozen,
        freezeReason: clampString(input.freezeReason, 200),
        fraudRiskScore: input.frozen ? 90 : 0,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `wallet_accounts/${input.userId}`);
    }
  };

  const handleAdminCreditWallet = async (input: {
    userId: string;
    currency: CurrencyCode;
    amount: number;
    bucket: 'available' | 'creator_earning';
    note: string;
  }) => {
    if (!isOwnerAdmin || !user) return;
    try {
      const targetAcc = adminWalletAccounts.find((a) => a.userId === input.userId);
      const nextAvail = {
        ...createZeroCurrencyMap(),
        ...(targetAcc?.availableByCurrency || {}),
      };
      const nextEarn = {
        ...createZeroCurrencyMap(),
        ...(targetAcc?.earningsByCurrency || {}),
      };
      nextAvail[input.currency] = (nextAvail[input.currency] || 0) + input.amount;
      if (input.bucket === 'creator_earning') {
        nextEarn[input.currency] = (nextEarn[input.currency] || 0) + input.amount;
      }

      const txId = sanitizeId(`tx_${Date.now()}_${input.userId.slice(0, 6)}`);
      const reference = createTxReference(input.bucket === 'creator_earning' ? 'CR' : 'ADJ');

      const batch = writeBatch(db);
      batch.update(doc(db, 'wallet_accounts', input.userId), {
        availableByCurrency: nextAvail,
        earningsByCurrency: nextEarn,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'wallet_transactions', txId), {
        id: txId,
        userId: input.userId,
        reference,
        kind: input.bucket === 'creator_earning' ? 'creator_earning' : 'admin_adjustment',
        currency: input.currency,
        amount: input.amount,
        provider: 'none',
        destinationLabel: 'Verified Platform Ledger',
        payoutMethodId: '',
        note: clampString(input.note, 200),
        status: 'settled_via_provider',
        isDemo: false,
        fraudFlag: false,
        fraudReason: '',
        reviewedBy: clampString(user.email || user.uid, 128),
        reviewNote: 'Verified administrator ledger credit',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `wallet_accounts/${input.userId}`);
    }
  };

  const handleAdminReviewMonetization = async (input: {
    userId: string;
    status: MonetizationApplicationItem['status'];
    reviewNote: string;
  }) => {
    if (!isOwnerAdmin) return;
    try {
      await updateDoc(doc(db, 'monetization_applications', input.userId), {
        status: input.status,
        reviewNote: clampString(input.reviewNote, 200),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `monetization_applications/${input.userId}`);
    }
  };

  const handleAdminCreateOpportunity = async (input: {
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
  }) => {
    if (!isOwnerAdmin || !user) return;
    const oppId = sanitizeId(`opp_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'earning_opportunities', oppId), {
        id: oppId,
        title: clampString(input.title, 100),
        category: input.category,
        sponsorName: clampString(input.sponsorName, 80),
        description: clampString(input.description, 400),
        requirements: clampString(input.requirements, 240),
        eligibility: clampString(input.eligibility, 200),
        currency: input.currency,
        rewardAmount: input.rewardAmount,
        fundingStatus: input.fundingStatus,
        paymentStatus: input.paymentStatus,
        visibility: 'public',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `earning_opportunities/${oppId}`);
    }
  };

  const handleAdminArchiveOpportunity = async (
    oppId: string,
    visibility: 'public' | 'archived'
  ) => {
    if (!isOwnerAdmin) return;
    try {
      await updateDoc(doc(db, 'earning_opportunities', oppId), {
        visibility,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `earning_opportunities/${oppId}`);
    }
  };

  const handleAdminUpdateOpportunityApp = async (
    appId: string,
    status: OpportunityApplicationItem['status']
  ) => {
    if (!isOwnerAdmin) return;
    try {
      await updateDoc(doc(db, 'opportunity_applications', appId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `opportunity_applications/${appId}`);
    }
  };

  const handleSaveProfile = async (updates: {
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
  }) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await updateDoc(doc(db, 'public_profiles', user.uid), {
        displayName: clampString(updates.displayName, 80),
        handle: sanitizeHandle(updates.handle),
        bio: clampString(updates.bio, 280),
        avatarUrl: updates.avatarUrl.trim().slice(0, 200000),
        coverUrl: updates.coverUrl.trim().slice(0, 200000),
        country: clampString(updates.country, 64),
        location: clampString(updates.location, 80),
        timezone: clampString(updates.timezone, 64),
        language: clampString(updates.language, 32),
        accountType: updates.accountType,
        visibility: updates.visibility,
        lastSeenAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
      setPreferredCountry(updates.country);
      await updateDoc(doc(db, 'users_private', user.uid), {
        preferredCountry: clampString(updates.country, 64),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `public_profiles/${user.uid}`);
    }
  };

  const handleUpdateGlobalPreferences = async (updates: GlobalPrefsUpdatePayload) => {
    if (updates.preferredLanguage) setLanguage(updates.preferredLanguage);
    if (updates.preferredCurrency) setCurrency(updates.preferredCurrency);
    if (updates.dateFormatPreference) setDateFormat(updates.dateFormatPreference);
    if (updates.textScale) setTextScale(updates.textScale);
    if (typeof updates.dataSaver === 'boolean') setDataSaver(updates.dataSaver);
    if (updates.contentDiscoveryScope) setContentScope(updates.contentDiscoveryScope);
    if (updates.preferredCountry) setPreferredCountry(updates.preferredCountry);
    if (updates.ageGroup) setAgeGroup(updates.ageGroup);
    if (updates.notificationPrefs) {
      setNotificationPrefs({ ...DEFAULT_NOTIFICATION_PREFS, ...updates.notificationPrefs });
    }
    if (updates.privacyPrefs) {
      setPrivacyPrefs({ ...DEFAULT_PRIVACY_PREFS, ...updates.privacyPrefs });
    }

    if (!user || !emailVerified) return;

    const privUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.preferredCountry !== undefined) {
      privUpdates.preferredCountry = clampString(updates.preferredCountry, 64);
    }
    if (updates.preferredLanguage !== undefined) {
      privUpdates.preferredLanguage = updates.preferredLanguage;
    }
    if (updates.preferredCurrency !== undefined) {
      privUpdates.preferredCurrency = updates.preferredCurrency;
    }
    if (updates.dateFormatPreference !== undefined) {
      privUpdates.dateFormatPreference = updates.dateFormatPreference;
    }
    if (updates.textScale !== undefined) {
      privUpdates.textScale = updates.textScale;
    }
    if (updates.dataSaver !== undefined) {
      privUpdates.dataSaver = updates.dataSaver;
    }
    if (updates.contentDiscoveryScope !== undefined) {
      privUpdates.contentDiscoveryScope = updates.contentDiscoveryScope;
    }
    if (updates.ageGroup !== undefined) {
      privUpdates.ageGroup = updates.ageGroup;
    }
    if (updates.phoneNumber !== undefined && isValidInternationalPhone(updates.phoneNumber)) {
      privUpdates.phoneNumber = clampString(updates.phoneNumber, 32);
    }
    if (updates.notificationPrefs !== undefined) {
      privUpdates.notificationPrefs = {
        ...DEFAULT_NOTIFICATION_PREFS,
        ...updates.notificationPrefs,
      };
    }
    if (updates.privacyPrefs !== undefined) {
      privUpdates.privacyPrefs = {
        ...DEFAULT_PRIVACY_PREFS,
        ...updates.privacyPrefs,
      };
    }

    try {
      await updateDoc(doc(db, 'users_private', user.uid), privUpdates);
      if (updates.privacyPrefs && myProfile) {
        const nextVisibility = updates.privacyPrefs.searchableByCountries ? 'public' : 'private';
        if (myProfile.visibility !== nextVisibility) {
          await updateDoc(doc(db, 'public_profiles', user.uid), {
            visibility: nextVisibility,
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users_private/${user.uid}`);
    }
  };

  const handleBlockUser = async (targetUid: string) => {
    if (!user || !emailVerified) {
      setBlockedUsers((prev) => [
        ...prev,
        { id: `local_blk_${targetUid}`, blockedUserId: targetUid },
      ]);
      return;
    }
    const blockId = sanitizeId(`blk_${user.uid.slice(0, 12)}_${targetUid.slice(0, 12)}`);
    try {
      await setDoc(doc(db, 'blocked_users', blockId), {
        id: blockId,
        blockerId: user.uid,
        blockedUserId: targetUid,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `blocked_users/${blockId}`);
    }
  };

  const handleUnblockUser = async (blockId: string) => {
    if (blockId.startsWith('local_blk_') || !user) {
      setBlockedUsers((prev) => prev.filter((b) => b.id !== blockId));
      return;
    }
    try {
      await deleteDoc(doc(db, 'blocked_users', blockId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `blocked_users/${blockId}`);
    }
  };

  const handleReportPost = async (post: PostItem, reason: string) => {
    if (!requireVerifiedUser() || !user) return;
    const reportId = sanitizeId(`rep_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'reports', reportId), {
        id: reportId,
        reporterId: user.uid,
        targetType: 'post',
        targetId: sanitizeId(post.id),
        reason: clampString(reason, 400),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
    }
  };

  const handleUpdateReportStatus = async (reportId: string, status: 'reviewed' | 'resolved') => {
    if (!isOwnerAdmin) return;
    try {
      await updateDoc(doc(db, 'reports', reportId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
    }
  };

  const handleMarkOneNotifRead = async (notif: NotificationItem) => {
    if (!user || notif.read || notif.id.startsWith('n')) return;
    try {
      await updateDoc(doc(db, 'notifications', notif.id), { read: true });
    } catch {
      // Ignore if showcase item
    }
  };

  const handleMarkAllNotifsRead = async () => {
    if (!user) return;
    await Promise.all(
      dbNotifications
        .filter((n) => !n.read)
        .map((n) => updateDoc(doc(db, 'notifications', n.id), { read: true }))
    );
  };

  const handleNavigateFromNotif = (notif: NotificationItem) => {
    if (notif.kind === 'game') setActiveTab('play');
    else if (notif.kind === 'message' || notif.kind === 'call') setActiveTab('messages');
    else if (notif.kind === 'live') setActiveTab('live');
    else if (notif.kind === 'community') setActiveTab('communities');
    else if (notif.kind === 'business' || notif.kind === 'order') setActiveTab('business');
    else if (notif.kind === 'follow' || notif.kind === 'friend_request') setActiveTab('profile');
    else setActiveTab('feed');
  };

  // Stage 5: Privacy, Livestreaming & WebRTC Calls
  const handleUpdateCallPrivacy = async (updates: {
    callPrivacy?: CallPrivacyLevel;
    notifyFollowedLive?: boolean;
  }) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      const tasks: Promise<void>[] = [];
      if (updates.callPrivacy) {
        tasks.push(
          updateDoc(doc(db, 'public_profiles', user.uid), {
            callPrivacy: updates.callPrivacy,
            updatedAt: serverTimestamp(),
          })
        );
      }
      const privUpdates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.callPrivacy !== undefined) {
        privUpdates.callPrivacy = updates.callPrivacy;
      }
      if (updates.notifyFollowedLive !== undefined) {
        privUpdates.notifyFollowedLive = updates.notifyFollowedLive;
      }
      tasks.push(updateDoc(doc(db, 'users_private', user.uid), privUpdates));
      await Promise.all(tasks);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users_private/${user.uid}`);
    }
  };

  const handleSelectStream = async (nextStreamId: string | null) => {
    const prevJoinedId = joinedViewerStreamIdRef.current;
    if (prevJoinedId && prevJoinedId !== nextStreamId && user && emailVerified) {
      joinedViewerStreamIdRef.current = null;
      const prevStream = dbLivestreamsRef.current.find((s) => s.id === prevJoinedId);
      try {
        await deleteDoc(doc(db, 'livestreams', prevJoinedId, 'viewers', user.uid));
        if (prevStream && prevStream.viewerCount > 0) {
          await updateDoc(doc(db, 'livestreams', prevJoinedId), {
            viewerCount: Math.max(0, prevStream.viewerCount - 1),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore cleanup failure if stream already ended or user was kicked
      }
    }

    setActiveLivestreamId(nextStreamId);
    if (!nextStreamId || !user || !emailVerified) return;

    const targetStream = dbLivestreamsRef.current.find((s) => s.id === nextStreamId);
    if (!targetStream || targetStream.status !== 'live') return;
    if (targetStream.kickedUserIds.includes(user.uid)) return;

    try {
      const viewerRef = doc(db, 'livestreams', nextStreamId, 'viewers', user.uid);
      const existingViewer = await getDoc(viewerRef);
      if (!existingViewer.exists()) {
        await setDoc(viewerRef, {
          streamId: nextStreamId,
          userId: user.uid,
          displayName: clampString(myProfile?.displayName || user.displayName || 'Viewer', 80),
          handle: sanitizeHandle(myProfile?.handle || 'koraa.viewer'),
          joinedAt: serverTimestamp(),
        });
        joinedViewerStreamIdRef.current = nextStreamId;
        await updateDoc(doc(db, 'livestreams', nextStreamId), {
          viewerCount: targetStream.viewerCount + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        joinedViewerStreamIdRef.current = nextStreamId;
      }
    } catch (err) {
      console.error('Join stream viewer tracking warning:', err);
    }
  };

  const handleStartLivestream = async (input: {
    title: string;
    category: string;
    region: string;
    allowGuestRequests: boolean;
  }): Promise<string | null> => {
    if (!requireVerifiedUser() || !user) return null;
    const streamId = sanitizeId(`live_${Date.now()}_${user.uid.slice(0, 6)}`);
    const cleanTitle = clampString(input.title, 120);
    try {
      await setDoc(doc(db, 'livestreams', streamId), {
        id: streamId,
        hostId: user.uid,
        hostName: clampString(myProfile?.displayName || user.displayName || 'Creator', 80),
        hostHandle: sanitizeHandle(myProfile?.handle || (user.email || 'host').split('@')[0]),
        hostAvatar: (myProfile?.avatarUrl || user.photoURL || '').slice(0, 200000),
        title: cleanTitle,
        category: clampString(input.category, 48),
        region: clampString(input.region, 64),
        status: 'live',
        viewerCount: 0,
        likesCount: 0,
        sharesCount: 0,
        giftsCount: 0,
        allowGuestRequests: input.allowGuestRequests,
        mutedUserIds: [],
        kickedUserIds: [],
        activeGuestId: '',
        activeGuestName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      followerUserIds.forEach((fid) => {
        if (!fid.startsWith('showcase_')) {
          void createNotificationFor(
            fid,
            `started a live broadcast: "${cleanTitle.slice(0, 80)}"`,
            'live'
          );
        }
      });

      setActiveLivestreamId(streamId);
      return streamId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `livestreams/${streamId}`);
      return null;
    }
  };

  const handleEndLivestream = async (stream: LivestreamItem) => {
    if (!requireVerifiedUser() || !user || stream.hostId !== user.uid) return;
    try {
      await updateDoc(doc(db, 'livestreams', stream.id), {
        status: 'ended',
        activeGuestId: '',
        activeGuestName: '',
        endedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `livestreams/${stream.id}`);
    }
  };

  const handleToggleGuestRequestsAllowed = async (stream: LivestreamItem) => {
    if (!requireVerifiedUser() || !user || stream.hostId !== user.uid) return;
    try {
      await updateDoc(doc(db, 'livestreams', stream.id), {
        allowGuestRequests: !stream.allowGuestRequests,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `livestreams/${stream.id}`);
    }
  };

  const handleSendLiveComment = async (
    stream: LivestreamItem,
    text: string,
    kind: 'chat' | 'reaction' = 'chat'
  ) => {
    if (!requireVerifiedUser() || !user) return;
    if (stream.mutedUserIds.includes(user.uid) || stream.kickedUserIds.includes(user.uid)) {
      return;
    }
    const cleanText = clampString(text, 300);
    if (!cleanText) return;
    const commentId = sanitizeId(`lcmt_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'livestreams', stream.id, 'comments', commentId), {
        id: commentId,
        streamId: stream.id,
        authorId: user.uid,
        authorName: clampString(myProfile?.displayName || user.displayName || 'Viewer', 80),
        authorHandle: sanitizeHandle(myProfile?.handle || 'koraa.viewer'),
        text: cleanText,
        kind,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `livestreams/${stream.id}/comments/${commentId}`
      );
    }
  };

  const handleSendLiveReaction = async (stream: LivestreamItem, emoji: string) => {
    if (!requireVerifiedUser() || !user) return;
    if (stream.kickedUserIds.includes(user.uid)) return;
    try {
      await updateDoc(doc(db, 'livestreams', stream.id), {
        likesCount: stream.likesCount + 1,
        updatedAt: serverTimestamp(),
      });
      if (!stream.mutedUserIds.includes(user.uid)) {
        const commentId = sanitizeId(`lreact_${Date.now()}_${user.uid.slice(0, 6)}`);
        await setDoc(doc(db, 'livestreams', stream.id, 'comments', commentId), {
          id: commentId,
          streamId: stream.id,
          authorId: user.uid,
          authorName: clampString(myProfile?.displayName || user.displayName || 'Viewer', 80),
          authorHandle: sanitizeHandle(myProfile?.handle || 'koraa.viewer'),
          text: clampString(`Reacted ${emoji}`, 300),
          kind: 'reaction',
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `livestreams/${stream.id}`);
    }
  };

  const handleSendVirtualGift = async (stream: LivestreamItem, gift: VirtualGiftDefinition) => {
    if (!requireVerifiedUser() || !user) return;
    if (stream.kickedUserIds.includes(user.uid)) return;
    const giftDocId = sanitizeId(`lgift_${Date.now()}_${user.uid.slice(0, 6)}`);
    const senderName = clampString(myProfile?.displayName || user.displayName || 'Supporter', 80);
    const senderHandle = sanitizeHandle(myProfile?.handle || 'koraa.viewer');
    const batch = writeBatch(db);
    batch.set(doc(db, 'livestreams', stream.id, 'gifts', giftDocId), {
      id: giftDocId,
      streamId: stream.id,
      senderId: user.uid,
      senderName,
      hostId: stream.hostId,
      giftId: gift.id,
      giftName: gift.name,
      displayPoints: gift.displayPoints,
      isDemo: true,
      note: 'Demo Virtual Gift (Non-Cash)',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'livestreams', stream.id), {
      giftsCount: stream.giftsCount + 1,
      updatedAt: serverTimestamp(),
    });
    if (!stream.mutedUserIds.includes(user.uid)) {
      const commentId = sanitizeId(`lgc_${Date.now()}_${user.uid.slice(0, 6)}`);
      batch.set(doc(db, 'livestreams', stream.id, 'comments', commentId), {
        id: commentId,
        streamId: stream.id,
        authorId: user.uid,
        authorName: senderName,
        authorHandle: senderHandle,
        text: clampString(`Sent ${gift.name} (${gift.displayPoints} pts · Demo Non-Cash)`, 300),
        kind: 'gift',
        createdAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      if (stream.hostId !== user.uid) {
        void createNotificationFor(
          stream.hostId,
          `sent a ${gift.name} (Demo Non-Cash gift) in your livestream.`,
          'live'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `livestreams/${stream.id}/gifts/${giftDocId}`);
    }
  };

  const handleShareLivestreamToConv = async (stream: LivestreamItem, conv: ConversationItem) => {
    await handleSendMessage(
      conv,
      `Watch live on Koraa: "${stream.title}" hosted by ${stream.hostName} (${stream.category})`,
      'text'
    );
    if (user && emailVerified) {
      try {
        await updateDoc(doc(db, 'livestreams', stream.id), {
          sharesCount: stream.sharesCount + 1,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `livestreams/${stream.id}`);
      }
    }
  };

  const handleShareLivestreamToFeed = async (stream: LivestreamItem) => {
    await handleCreatePost({
      caption: `Live now on Koraa: "${stream.title}" hosted by @${stream.hostHandle} in ${stream.category} (${stream.region})`,
      category: stream.category,
      region: stream.region,
      kind: 'post',
      mediaUrl: '',
    });
    if (user && emailVerified) {
      try {
        await updateDoc(doc(db, 'livestreams', stream.id), {
          sharesCount: stream.sharesCount + 1,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `livestreams/${stream.id}`);
      }
    }
  };

  const handleRequestJoinAsGuest = async (stream: LivestreamItem) => {
    if (!requireVerifiedUser() || !user) return;
    if (!stream.allowGuestRequests || stream.kickedUserIds.includes(user.uid)) return;
    const reqRef = doc(db, 'livestreams', stream.id, 'guest_requests', user.uid);
    try {
      const existing = await getDoc(reqRef);
      if (existing.exists()) {
        await updateDoc(reqRef, {
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(reqRef, {
          id: user.uid,
          streamId: stream.id,
          userId: user.uid,
          displayName: clampString(myProfile?.displayName || user.displayName || 'Creator', 80),
          handle: sanitizeHandle(myProfile?.handle || 'koraa.guest'),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (stream.hostId !== user.uid) {
        void createNotificationFor(
          stream.hostId,
          `requested to join "${stream.title.slice(0, 60)}" as a live co-host guest.`,
          'live'
        );
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `livestreams/${stream.id}/guest_requests/${user.uid}`
      );
    }
  };

  const handleRespondGuestRequest = async (
    stream: LivestreamItem,
    req: LivestreamGuestRequestItem,
    decision: 'approved' | 'rejected' | 'ended'
  ) => {
    if (!requireVerifiedUser() || !user) return;
    const isHost = stream.hostId === user.uid;
    const isSelfEnd = req.userId === user.uid && decision === 'ended';
    if (!isHost && !isSelfEnd) return;

    try {
      if (isHost) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'livestreams', stream.id, 'guest_requests', req.userId), {
          status: decision,
          updatedAt: serverTimestamp(),
        });
        if (decision === 'approved') {
          batch.update(doc(db, 'livestreams', stream.id), {
            activeGuestId: req.userId,
            activeGuestName: clampString(req.displayName, 80),
            updatedAt: serverTimestamp(),
          });
        } else if (stream.activeGuestId === req.userId) {
          batch.update(doc(db, 'livestreams', stream.id), {
            activeGuestId: '',
            activeGuestName: '',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        if (decision === 'approved') {
          void createNotificationFor(
            req.userId,
            `approved your co-host guest request on "${stream.title.slice(0, 60)}".`,
            'live'
          );
        }
      } else {
        await updateDoc(doc(db, 'livestreams', stream.id, 'guest_requests', req.userId), {
          status: 'ended',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `livestreams/${stream.id}/guest_requests/${req.userId}`
      );
    }
  };

  const handleModerateViewer = async (
    stream: LivestreamItem,
    targetUid: string,
    action: 'mute' | 'unmute' | 'kick'
  ) => {
    if (!requireVerifiedUser() || !user || stream.hostId !== user.uid) return;
    try {
      if (action === 'mute') {
        const nextMuted = Array.from(new Set([...stream.mutedUserIds, targetUid])).slice(0, 100);
        await updateDoc(doc(db, 'livestreams', stream.id), {
          mutedUserIds: nextMuted,
          updatedAt: serverTimestamp(),
        });
      } else if (action === 'unmute') {
        const nextMuted = stream.mutedUserIds.filter((id) => id !== targetUid);
        await updateDoc(doc(db, 'livestreams', stream.id), {
          mutedUserIds: nextMuted,
          updatedAt: serverTimestamp(),
        });
      } else if (action === 'kick') {
        const nextKicked = Array.from(new Set([...stream.kickedUserIds, targetUid])).slice(0, 100);
        const updates: Record<string, unknown> = {
          kickedUserIds: nextKicked,
          updatedAt: serverTimestamp(),
        };
        if (stream.activeGuestId === targetUid) {
          updates.activeGuestId = '';
          updates.activeGuestName = '';
        }
        await updateDoc(doc(db, 'livestreams', stream.id), updates);
        try {
          const viewerRef = doc(db, 'livestreams', stream.id, 'viewers', targetUid);
          const vSnap = await getDoc(viewerRef);
          if (vSnap.exists()) {
            await deleteDoc(viewerRef);
            if (stream.viewerCount > 0) {
              await updateDoc(doc(db, 'livestreams', stream.id), {
                viewerCount: Math.max(0, stream.viewerCount - 1),
                updatedAt: serverTimestamp(),
              });
            }
          }
        } catch {
          // Non-blocking viewer roster removal
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `livestreams/${stream.id}`);
    }
  };

  const handleReportLivestream = async (stream: LivestreamItem, reason: string) => {
    if (!requireVerifiedUser() || !user) return;
    const reportId = sanitizeId(`rep_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'reports', reportId), {
        id: reportId,
        reporterId: user.uid,
        targetType: 'livestream',
        targetId: sanitizeId(stream.id),
        reason: clampString(reason, 400),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
    }
  };

  const handleStartCall = async (target: PublicProfile, mode: 'voice' | 'video') => {
    if (!requireVerifiedUser() || !user) return;
    const isAcceptedFriend = allFriendRequests.some(
      (r) =>
        r.status === 'accepted' &&
        ((r.fromId === user.uid && r.toId === target.uid) ||
          (r.fromId === target.uid && r.toId === user.uid))
    );
    const gate = canUserCallTarget({
      callerId: user.uid,
      targetProfile: target,
      isBlockedByMe: blockedUserIds.has(target.uid),
      isAcceptedFriend,
      isFollowingTarget: effectiveFollowed.has(target.uid),
      isTargetFollowingMe: followerUserIds.has(target.uid),
    });
    if (!gate.allowed) {
      setAuthBanner(gate.reason || 'Call is blocked by Call Privacy settings.');
      return;
    }

    setCallPermissionError(null);
    const mediaResult = await requestUserMediaStream({
      audio: true,
      video: mode === 'video',
      facingMode: 'user',
    });

    if (!mediaResult.stream) {
      const msg =
        mediaResult.error ||
        `Unable to access ${mode === 'video' ? 'camera and microphone' : 'microphone'}.`;
      setCallPermissionError(msg);
      setAuthBanner(msg);
      return;
    }

    cleanupCallMedia();
    localCallStreamRef.current = mediaResult.stream;
    setLocalCallStream(mediaResult.stream);
    setCallFacingMode('user');
    setCallMicMuted(false);
    setCallCamEnabled(mode === 'video');

    const callId = sanitizeId(`call_${Date.now()}_${user.uid.slice(0, 6)}`);
    const bufferedCandidates: RTCIceCandidate[] = [];
    let callDocCreated = false;

    const writeCandidate = async (candidate: RTCIceCandidate) => {
      const candId = sanitizeId(
        `cand_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      );
      try {
        await setDoc(doc(db, 'calls', callId, 'candidates', candId), {
          id: candId,
          callId,
          senderId: user.uid,
          candidateJson: JSON.stringify(candidate.toJSON()).slice(0, 4000),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking ICE candidate write
      }
    };

    const pc = createWebRtcPeerConnection({
      onIceCandidate: (candidate) => {
        if (!callDocCreated) {
          bufferedCandidates.push(candidate);
        } else {
          void writeCandidate(candidate);
        }
      },
      onRemoteStream: (stream) => {
        setRemoteCallStream(stream);
      },
      onConnectionStateChange: (state) => {
        setRtcState(state);
      },
    });
    pcRef.current = pc;
    mediaResult.stream.getTracks().forEach((track) => pc.addTrack(track, mediaResult.stream!));

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await setDoc(doc(db, 'calls', callId), {
        id: callId,
        callerId: user.uid,
        callerName: clampString(myProfile?.displayName || user.displayName || 'Caller', 80),
        callerHandle: sanitizeHandle(myProfile?.handle || 'koraa.caller'),
        calleeId: target.uid,
        calleeName: clampString(target.displayName, 80),
        calleeHandle: sanitizeHandle(target.handle),
        participantIds: [user.uid, target.uid],
        mode,
        status: 'ringing',
        offerSdp: JSON.stringify(offer).slice(0, 32000),
        answerSdp: '',
        durationSec: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      callDocCreated = true;
      for (const c of bufferedCandidates) {
        void writeCandidate(c);
      }

      setActiveCallId(callId);
      setRtcState(pc.connectionState);
      void createNotificationFor(
        target.uid,
        `is starting a ${mode} call with you.`,
        'call'
      );
    } catch (err) {
      cleanupCallMedia();
      handleFirestoreError(err, OperationType.CREATE, `calls/${callId}`);
    }
  };

  const handleAcceptCall = async (call: CallSessionItem) => {
    if (!requireVerifiedUser() || !user) return;
    setCallPermissionError(null);

    const mediaResult = await requestUserMediaStream({
      audio: true,
      video: call.mode === 'video',
      facingMode: 'user',
    });

    if (!mediaResult.stream) {
      setCallPermissionError(
        mediaResult.error ||
          `Please grant ${call.mode === 'video' ? 'camera & microphone' : 'microphone'} access to answer this call.`
      );
      return;
    }

    cleanupCallMedia();
    localCallStreamRef.current = mediaResult.stream;
    setLocalCallStream(mediaResult.stream);
    setCallFacingMode('user');
    setCallMicMuted(false);
    setCallCamEnabled(call.mode === 'video');

    const writeCandidate = async (candidate: RTCIceCandidate) => {
      const candId = sanitizeId(
        `cand_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      );
      try {
        await setDoc(doc(db, 'calls', call.id, 'candidates', candId), {
          id: candId,
          callId: call.id,
          senderId: user.uid,
          candidateJson: JSON.stringify(candidate.toJSON()).slice(0, 4000),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking ICE candidate write
      }
    };

    const pc = createWebRtcPeerConnection({
      onIceCandidate: (candidate) => {
        void writeCandidate(candidate);
      },
      onRemoteStream: (stream) => {
        setRemoteCallStream(stream);
      },
      onConnectionStateChange: (state) => {
        setRtcState(state);
      },
    });
    pcRef.current = pc;
    mediaResult.stream.getTracks().forEach((track) => pc.addTrack(track, mediaResult.stream!));

    try {
      if (call.offerSdp) {
        const offerInit = JSON.parse(call.offerSdp) as RTCSessionDescriptionInit;
        await pc.setRemoteDescription(new RTCSessionDescription(offerInit));
      }
      const queued = [...pendingRemoteCandidatesRef.current];
      pendingRemoteCandidatesRef.current = [];
      for (const cand of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        } catch {
          // Ignore stale ICE candidate
        }
      }

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await updateDoc(doc(db, 'calls', call.id), {
        status: 'accepted',
        answerSdp: JSON.stringify(answer).slice(0, 32000),
        updatedAt: serverTimestamp(),
      });
      setRtcState(pc.connectionState);
    } catch (err) {
      cleanupCallMedia();
      handleFirestoreError(err, OperationType.UPDATE, `calls/${call.id}`);
    }
  };

  const appendCallLogMessageIfDmExists = async (
    call: CallSessionItem,
    finalStatus: 'declined' | 'ended' | 'missed',
    durationSec: number
  ) => {
    if (!user || !emailVerified) return;
    const peerId = call.callerId === user.uid ? call.calleeId : call.callerId;
    const dmConv = dbConversations.find(
      (c) => !c.isGroup && c.participantIds.includes(peerId)
    );
    if (!dmConv) return;
    const label =
      finalStatus === 'declined'
        ? `${call.mode === 'video' ? 'Video' : 'Voice'} call declined`
        : finalStatus === 'missed'
        ? `Missed ${call.mode === 'video' ? 'video' : 'voice'} call`
        : `${call.mode === 'video' ? 'Video' : 'Voice'} call · ${formatCallDuration(durationSec)}`;
    await handleSendMessage(dmConv, label, 'call_log');
  };

  const handleDeclineCall = async (call: CallSessionItem) => {
    if (!requireVerifiedUser() || !user) return;
    try {
      await updateDoc(doc(db, 'calls', call.id), {
        status: 'declined',
        durationSec: 0,
        endedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void appendCallLogMessageIfDmExists(call, 'declined', 0);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `calls/${call.id}`);
    } finally {
      cleanupCallMedia();
      setCallPermissionError(null);
      setActiveCallId(null);
    }
  };

  const handleEndCall = async (call: CallSessionItem, durationSec: number) => {
    if (!requireVerifiedUser() || !user) return;
    const finalStatus: 'ended' | 'missed' =
      call.status === 'ringing' && call.callerId === user.uid ? 'missed' : 'ended';
    const clampedSec = Math.max(0, Math.min(86400, Math.round(durationSec)));
    try {
      await updateDoc(doc(db, 'calls', call.id), {
        status: finalStatus,
        durationSec: finalStatus === 'ended' ? clampedSec : 0,
        endedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void appendCallLogMessageIfDmExists(call, finalStatus, clampedSec);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `calls/${call.id}`);
    } finally {
      cleanupCallMedia();
      setCallPermissionError(null);
      setActiveCallId(null);
    }
  };

  const handleToggleCallMic = () => {
    const stream = localCallStreamRef.current;
    if (!stream) return;
    const nextMuted = !callMicMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setCallMicMuted(nextMuted);
  };

  const handleToggleCallCam = () => {
    const stream = localCallStreamRef.current;
    if (!stream) return;
    const nextEnabled = !callCamEnabled;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = nextEnabled;
    });
    setCallCamEnabled(nextEnabled);
  };

  const handleSwitchCallCamera = async () => {
    const nextFacing = callFacingMode === 'user' ? 'environment' : 'user';
    const res = await requestUserMediaStream({
      audio: false,
      video: true,
      facingMode: nextFacing,
    });
    if (!res.stream) {
      setCallPermissionError(res.error || 'Could not switch camera on this device.');
      return;
    }
    const newVideoTrack = res.stream.getVideoTracks()[0];
    if (!newVideoTrack) return;
    newVideoTrack.enabled = callCamEnabled;

    const currentStream = localCallStreamRef.current;
    const pc = pcRef.current;
    if (pc) {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (videoSender) {
        await videoSender.replaceTrack(newVideoTrack);
      }
    }

    const combined = new MediaStream();
    if (currentStream) {
      currentStream.getAudioTracks().forEach((t) => combined.addTrack(t));
      currentStream.getVideoTracks().forEach((t) => t.stop());
    }
    combined.addTrack(newVideoTrack);
    localCallStreamRef.current = combined;
    setLocalCallStream(combined);
    setCallFacingMode(nextFacing);
    setCallPermissionError(null);
  };

  const handleReportCall = async (call: CallSessionItem, reason: string) => {
    if (!requireVerifiedUser() || !user) return;
    const reportId = sanitizeId(`rep_${Date.now()}_${user.uid.slice(0, 6)}`);
    try {
      await setDoc(doc(db, 'reports', reportId), {
        id: reportId,
        reporterId: user.uid,
        targetType: 'call',
        targetId: sanitizeId(call.id),
        reason: clampString(reason, 400),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
    }
  };

  const t = getTranslations(language);
  const unreadNotifsCount = allNotifications.filter((n) => !n.read).length;
  const unreadMessagesCount = useMemo(() => {
    if (!user) return 0;
    return dbConversations.filter((c) => {
      const updatedMs = ((c.updatedAt as { seconds?: number } | undefined)?.seconds || 0) * 1000;
      const myReadMs = c.readBy?.[user.uid] || 0;
      return updatedMs > myReadMs && Boolean(c.lastMessageText);
    }).length;
  }, [dbConversations, user]);
  const viewedProfile = viewingProfileId
    ? allProfiles.find((p) => p.uid === viewingProfileId) || null
    : null;
  const viewedProfileFriendReq = useMemo(() => {
    if (!viewedProfile || !user) return null;
    return (
      allFriendRequests.find(
        (r) =>
          (r.fromId === user.uid && r.toId === viewedProfile.uid) ||
          (r.fromId === viewedProfile.uid && r.toId === user.uid)
      ) || null
    );
  }, [viewedProfile, user, allFriendRequests]);
  const userDbPosts = useMemo(
    () => (user ? dbPosts.filter((p) => p.authorId === user.uid) : []),
    [user, dbPosts]
  );
  const walletTotals = useMemo(
    () => computeSegregatedLedgerTotals(walletTransactions),
    [walletTransactions]
  );
  const activeAvailableWalletBalance = walletAccount?.availableByCurrency?.[currency] || 0;
  const activeDemoSandboxBalance = walletTotals.demoNetByCurrency[currency] || 0;

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#07090D] koraa-canvas-aura text-[#0B0E14] dark:text-[#F4F6FA] pb-24 md:pb-12 transition-colors">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenCreate={() => setCreateModalOpen(true)}
        isSignedIn={Boolean(user)}
        userDisplayName={myProfile?.displayName || user?.displayName || undefined}
        unreadNotifications={unreadNotifsCount}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenNotifications={() => setNotifsOpen(true)}
        onPrimaryAction={() => {
          if (user) setActiveTab('profile');
          else setAuthModalOpen(true);
        }}
        language={language}
      />

      {authBanner && (
        <div className="max-w-7xl mx-auto px-4 md:px-6 pt-3">
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
            <span>{authBanner}</span>
            <button
              type="button"
              onClick={() => setAuthBanner(null)}
              className="font-semibold underline shrink-0"
            >
              {t.dismissLabel}
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Left Rail */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4 sticky top-20">
            <div className="rounded-2xl koraa-surface p-2.5 space-y-1">
              {[
                { id: 'feed' as AppTab, label: t.navFeed, icon: Compass },
                { id: 'videos' as AppTab, label: t.navVideos, icon: Video },
                { id: 'live' as AppTab, label: t.navLive, icon: Radio },
                { id: 'messages' as AppTab, label: t.navMessages, icon: MessageSquare },
                { id: 'play' as AppTab, label: t.navPlay, icon: Gamepad2 },
                { id: 'communities' as AppTab, label: t.navCommunities, icon: Users },
                { id: 'creator' as AppTab, label: t.navCreator, icon: BarChart3 },
                { id: 'business' as AppTab, label: t.navBusiness, icon: Megaphone },
                { id: 'wallet' as AppTab, label: t.navWallet, icon: Wallet },
                { id: 'profile' as AppTab, label: t.navProfile, icon: User },
                { id: 'platform' as AppTab, label: t.navPlatform, icon: Layers },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full min-h-[42px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

              {isOwnerAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className={`w-full min-h-[42px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                    activeTab === 'admin'
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t.navAdmin}</span>
                </button>
              )}
            </div>

            <div className="rounded-2xl koraa-surface p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">{t.settingsLanguage}</span>
                </span>
                <select
                  aria-label={t.settingsLanguage}
                  value={language}
                  onChange={(e) => {
                    const nextLang = e.target.value as LanguageCode;
                    void handleUpdateGlobalPreferences({ preferredLanguage: nextLang });
                  }}
                  className="min-h-[36px] max-w-[145px] rounded-xl koraa-inset px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-zinc-200/70 dark:border-white/10">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                  {darkMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  <span>{darkMode ? t.settingsDark : t.settingsLight}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  className="min-h-[36px] px-3 rounded-xl koraa-inset text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-emerald-600 transition-colors"
                >
                  {t.switchThemeCta}
                </button>
              </div>
            </div>
          </aside>

          {/* Center Main Stage */}
          <div
            className={
              activeTab === 'feed' || activeTab === 'videos'
                ? 'lg:col-span-6 space-y-4'
                : 'lg:col-span-9 space-y-4'
            }
          >
            {/* Mobile Quick Secondary Strip */}
            <div className="flex lg:hidden items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {[
                { id: 'live' as AppTab, label: t.navLive },
                { id: 'communities' as AppTab, label: t.navCommunities },
                { id: 'creator' as AppTab, label: t.navCreator },
                { id: 'business' as AppTab, label: t.navBusiness },
                { id: 'profile' as AppTab, label: t.navProfile },
                { id: 'platform' as AppTab, label: t.navPlatform },
              ].map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'koraa-surface text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              {isOwnerAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border ${
                    activeTab === 'admin'
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300'
                  }`}
                >
                  {t.navAdmin}
                </button>
              )}
              {!user && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 bg-emerald-600 text-white inline-flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.signInCta}</span>
                </button>
              )}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
                {activeTab === 'feed' && (
                  <SocialFeed
                    posts={allPosts}
                    creators={allProfiles}
                    commentsByPost={commentsByPost}
                    likedPostIds={likedPostIds}
                    savedPostIds={effectiveSavedPosts}
                    followedUserIds={effectiveFollowed}
                    blockedUserIds={blockedUserIds}
                    currentUserId={user?.uid || null}
                    currentUserName={myProfile?.displayName || user?.displayName || 'Guest'}
                    userTimezone={myProfile?.timezone}
                    userCountry={myProfile?.country || preferredCountry}
                    dateFormat={dateFormat}
                    dataSaver={dataSaver}
                    defaultScope={contentScope}
                    language={language}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                    onCreatePost={handleCreatePost}
                    onUpdatePost={handleUpdatePost}
                    onDeletePost={handleDeletePost}
                    onToggleLike={handleToggleLike}
                    onToggleSavePost={handleToggleSavePost}
                    onAddComment={handleAddComment}
                    onLoadComments={handleLoadComments}
                    onSharePost={handleSharePost}
                    onToggleFollow={handleToggleFollow}
                    onBlockUser={(uid) => handleBlockUser(uid)}
                    onReportPost={handleReportPost}
                    onOpenVideos={() => setActiveTab('videos')}
                    onOpenLive={() => setActiveTab('live')}
                    onViewProfile={(uid) => setViewingProfileId(uid)}
                    sponsoredAds={sponsoredFeedAds}
                    onVisitAdBusiness={handleVisitAdBusiness}
                    onTrackAdImpression={handleTrackAdImpression}
                    onTrackAdClick={handleTrackAdClick}
                    onReportAd={(ad, reason) =>
                      handleReportStage7Entity('ad_campaign', ad.id, reason)
                    }
                  />
                )}

                {activeTab === 'videos' && (
                  <ShortsAndLive
                    shorts={shortVideos}
                    commentsByPost={commentsByPost}
                    likedPostIds={likedPostIds}
                    followedUserIds={effectiveFollowed}
                    currentUserId={user?.uid || null}
                    language={language}
                    dataSaver={dataSaver}
                    userCountry={myProfile?.country || preferredCountry}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                    onCreateShort={(input) =>
                      handleCreatePost({ ...input, kind: 'short' })
                    }
                    onToggleLike={handleToggleLike}
                    onAddComment={handleAddComment}
                    onLoadComments={handleLoadComments}
                    onSharePost={handleSharePost}
                    onToggleFollow={handleToggleFollow}
                    onOpenLive={() => setActiveTab('live')}
                    onViewProfile={(uid) => setViewingProfileId(uid)}
                  />
                )}

                {activeTab === 'live' && (
                  <LiveStage
                    currentUserId={user?.uid || null}
                    emailVerified={emailVerified}
                    currentUserName={myProfile?.displayName || user?.displayName || 'Guest'}
                    userTimezone={myProfile?.timezone}
                    notifyFollowedLive={myPrivateUser?.notifyFollowedLive ?? true}
                    livestreams={dbLivestreams}
                    activeStreamId={activeLivestreamId}
                    streamComments={streamComments}
                    streamViewers={streamViewers}
                    streamGuestRequests={streamGuestRequests}
                    streamGifts={streamGifts}
                    followedUserIds={effectiveFollowed}
                    blockedUserIds={blockedUserIds}
                    conversations={allConversations}
                    allProfiles={allProfiles}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                    onOpenVideos={() => setActiveTab('videos')}
                    onToggleNotifyFollowedLive={(next) =>
                      handleUpdateCallPrivacy({ notifyFollowedLive: next })
                    }
                    onSelectStream={handleSelectStream}
                    onStartLivestream={handleStartLivestream}
                    onEndLivestream={handleEndLivestream}
                    onToggleGuestRequestsAllowed={handleToggleGuestRequestsAllowed}
                    onSendLiveComment={handleSendLiveComment}
                    onSendLiveReaction={handleSendLiveReaction}
                    onSendVirtualGift={handleSendVirtualGift}
                    onShareLivestreamToConv={handleShareLivestreamToConv}
                    onShareLivestreamToFeed={handleShareLivestreamToFeed}
                    onToggleFollowHost={handleToggleFollow}
                    onRequestJoinAsGuest={handleRequestJoinAsGuest}
                    onRespondGuestRequest={handleRespondGuestRequest}
                    onModerateViewer={handleModerateViewer}
                    onReportLivestream={handleReportLivestream}
                    onBlockUser={handleBlockUser}
                    onViewProfile={(uid) => setViewingProfileId(uid)}
                  />
                )}

                {activeTab === 'messages' && (
                  <MessagingAndCalls
                    conversations={allConversations}
                    messagesByConv={messagesByConv}
                    creators={allProfiles}
                    callHistory={dbCalls}
                    followedUserIds={effectiveFollowed}
                    followerUserIds={followerUserIds}
                    blockedUserIds={blockedUserIds}
                    friendRequests={allFriendRequests}
                    currentUserId={user?.uid || null}
                    userTimezone={myProfile?.timezone}
                    externalActiveConvId={activeDmConvId}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                    onSelectConversation={handleSelectConversation}
                    onSendMessage={handleSendMessage}
                    onDeleteMessage={handleDeleteMessage}
                    onSetTyping={handleSetTyping}
                    onMarkConvRead={handleMarkConvRead}
                    onCreateConversation={handleCreateConversation}
                    onStartCall={handleStartCall}
                    businessAccounts={allBusinesses}
                  />
                )}

                {activeTab === 'play' && (
                  <GamingArena
                    scores={allScores}
                    allProfiles={allProfiles}
                    friendAndFollowIds={friendAndFollowIds}
                    shorts={shortVideos}
                    communities={allCommunities}
                    joinedCommunityIds={effectiveJoinedComms}
                    gameMatches={dbGameMatches}
                    currentUserId={user?.uid || null}
                    playerName={myProfile?.displayName || user?.displayName || 'Guest Player'}
                    playerCountry={myProfile?.country || 'Nigeria'}
                    onSaveScore={handleSaveScore}
                    onShareGameResult={handleShareGameResult}
                    onCreateGameMatch={handleCreateGameMatch}
                    onPlayGameMove={handlePlayGameMove}
                    onDeleteGameMatch={handleDeleteGameMatch}
                    onNavigateTab={setActiveTab}
                    onViewProfile={(uid) => setViewingProfileId(uid)}
                    onToggleJoinCommunity={handleToggleJoinCommunity}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                  />
                )}

                {activeTab === 'communities' && (
                  <CommunitiesAndBusiness
                    communities={allCommunities}
                    joinedCommunityIds={effectiveJoinedComms}
                    currentUserId={user?.uid || null}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                    onToggleJoinCommunity={handleToggleJoinCommunity}
                    onCreateCommunity={handleCreateCommunity}
                    onOpenBusinessAds={() => setActiveTab('business')}
                  />
                )}

                {activeTab === 'creator' && (
                  <CreatorDashboard
                    currency={currency}
                    currentUserId={user?.uid || null}
                    emailVerified={emailVerified}
                    displayName={myProfile?.displayName || user?.displayName || 'Creator'}
                    followersCount={myProfile?.followersCount || 0}
                    userPosts={userDbPosts}
                    walletAccount={walletAccount}
                    transactions={walletTransactions}
                    monetizationApp={monetizationApp}
                    partnershipApplications={dbPartnershipApps}
                    onSubmitMonetizationApp={handleSubmitMonetizationApp}
                    onOpenWallet={() => setActiveTab('wallet')}
                    onOpenFeed={() => setActiveTab('feed')}
                    onOpenPartnerships={() => {
                      setBusinessCentreTab('partnerships');
                      setActiveTab('business');
                    }}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                  />
                )}

                {activeTab === 'business' && (
                  <BusinessAds
                    businesses={allBusinesses}
                    reviewsByBusiness={reviewsByBusiness}
                    followedBusinessIds={followedBusinessIds}
                    listings={allListings}
                    orders={dbOrders}
                    adCampaigns={allAdCampaigns}
                    partnerships={allPartnerships}
                    partnershipApps={dbPartnershipApps}
                    currentUserId={user?.uid || null}
                    userCountry={myProfile?.country}
                    userTimezone={myProfile?.timezone}
                    externalSubTab={businessCentreTab}
                    externalSelectedBusinessId={businessCentreBizId}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                    onVisitBusiness={handleVisitBusiness}
                    onCreateOrUpdateBusiness={handleCreateOrUpdateBusiness}
                    onRequestBusinessVerification={handleRequestBusinessVerification}
                    onToggleFollowBusiness={handleToggleFollowBusiness}
                    onSubmitBusinessReview={handleSubmitBusinessReview}
                    onContactBusiness={handleContactBusiness}
                    onCreateListing={handleCreateListing}
                    onUpdateListingStatus={handleUpdateListingStatus}
                    onPlaceOrders={handlePlaceOrders}
                    onUpdateOrderStatus={handleUpdateOrderStatus}
                    onCreateAdCampaign={handleCreateAdCampaign}
                    onUpdateAdCampaignStatus={handleUpdateAdCampaignStatus}
                    onCreatePartnership={handleCreatePartnership}
                    onUpdatePartnershipVisibility={handleUpdatePartnershipVisibility}
                    onApplyPartnership={handleApplyPartnership}
                    onSubmitPartnershipDeliverable={handleSubmitPartnershipDeliverable}
                    onUpdatePartnershipApp={handleUpdatePartnershipApp}
                    onReportEntity={handleReportStage7Entity}
                    onOpenCommunities={() => setActiveTab('communities')}
                  />
                )}

                {activeTab === 'wallet' && (
                  <WalletAndCreator
                    currency={currency}
                    language={language}
                    privateUser={myPrivateUser}
                    currentUserId={user?.uid || null}
                    followersCount={myProfile?.followersCount || 0}
                    userPosts={userDbPosts}
                    walletAccount={walletAccount}
                    payoutMethods={payoutMethods}
                    transactions={walletTransactions}
                    opportunities={opportunities.filter((o) => o.visibility === 'public')}
                    opportunityApplications={opportunityApplications}
                    onChangeCurrency={handleChangeCurrency}
                    onSelectProvider={handleSelectPayoutProvider}
                    onAddPayoutMethod={handleAddPayoutMethod}
                    onSetDefaultPayoutMethod={handleSetDefaultPayoutMethod}
                    onDeletePayoutMethod={handleDeletePayoutMethod}
                    onSubmitWithdrawal={handleSubmitWithdrawal}
                    onCreateDemoTransaction={handleCreateDemoTransaction}
                    onApplyOpportunity={handleApplyOpportunity}
                    onOpenCreatorStudio={() => setActiveTab('creator')}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                  />
                )}

                {activeTab === 'profile' && (
                  <ProfileAndSafety
                    currentUserId={user?.uid || null}
                    currentUserEmail={user?.email || null}
                    emailVerified={emailVerified}
                    profile={myProfile}
                    callPrivacy={
                      myPrivateUser?.callPrivacy || myProfile?.callPrivacy || 'everyone'
                    }
                    notifyFollowedLive={myPrivateUser?.notifyFollowedLive ?? true}
                    preferredCurrency={currency}
                    dateFormat={dateFormat}
                    textScale={textScale}
                    dataSaver={dataSaver}
                    contentScope={contentScope}
                    ageGroup={myPrivateUser?.ageGroup || ageGroup}
                    phoneNumber={myPrivateUser?.phoneNumber || ''}
                    notificationPrefs={notificationPrefs}
                    privacyPrefs={privacyPrefs}
                    allProfiles={allProfiles}
                    allPosts={allPosts}
                    allScores={allScores}
                    savedPostIds={effectiveSavedPosts}
                    followedUserIds={effectiveFollowed}
                    followerUserIds={followerUserIds}
                    friendRequests={allFriendRequests}
                    blockedUsers={blockedUsers}
                    reports={reports}
                    language={language}
                    darkMode={darkMode}
                    onChangeLanguage={(nextLang) => {
                      void handleUpdateGlobalPreferences({ preferredLanguage: nextLang });
                    }}
                    onToggleDarkMode={() => setDarkMode((d) => !d)}
                    onUpdateCallPrivacy={handleUpdateCallPrivacy}
                    onUpdateGlobalPreferences={handleUpdateGlobalPreferences}
                    onOpenAuthModal={() => setAuthModalOpen(true)}
                    onResendVerification={async () => {
                      if (user) await resendVerificationEmail(user);
                    }}
                    onRefreshVerification={async () => {
                      if (user) {
                        await user.reload();
                        const refreshed = auth.currentUser;
                        setEmailVerified(Boolean(refreshed?.emailVerified));
                        if (refreshed?.emailVerified) {
                          await bootstrapUserDocs(refreshed);
                        }
                      }
                    }}
                    onSignOut={signOutUser}
                    onSaveProfile={handleSaveProfile}
                    onUnblockUser={handleUnblockUser}
                    onToggleFollow={handleToggleFollow}
                    onSendFriendRequest={handleSendFriendRequest}
                    onRespondFriendRequest={handleRespondFriendRequest}
                    onCancelOrRemoveFriend={handleCancelOrRemoveFriend}
                    onStartDirectMessage={handleStartDirectMessage}
                    onViewProfile={(uid) => setViewingProfileId(uid)}
                    onToggleSavePost={handleToggleSavePost}
                    onOpenAdmin={() => setActiveTab('admin')}
                    onOpenPlatformHub={() => setActiveTab('platform')}
                    onOpenPlayArena={() => setActiveTab('play')}
                    isOwnerAdmin={isOwnerAdmin}
                  />
                )}

                {activeTab === 'platform' && (
                  <PlatformHub
                    currency={currency}
                    language={language}
                    darkMode={darkMode}
                    isOwnerAdmin={isOwnerAdmin}
                    isSignedIn={Boolean(user)}
                    emailVerified={emailVerified}
                    profilesCount={allProfiles.length}
                    postsCount={allPosts.length}
                    communitiesCount={allCommunities.length}
                    onSelectTab={setActiveTab}
                    onChangeLanguage={setLanguage}
                    onToggleDarkMode={() => setDarkMode((d) => !d)}
                    onRequireSignIn={() => setAuthModalOpen(true)}
                  />
                )}

                {activeTab === 'admin' && (
                  <AdminDashboard
                    isOwnerAdmin={isOwnerAdmin}
                    profiles={allProfiles}
                    posts={allPosts}
                    communities={allCommunities}
                    reports={reports}
                    adCampaigns={allAdCampaigns}
                    adminTransactions={adminTransactions}
                    adminWalletAccounts={adminWalletAccounts}
                    adminMonetizationApps={adminMonetizationApps}
                    opportunities={opportunities}
                    adminOpportunityApps={adminOpportunityApps}
                    onUpdateReportStatus={handleUpdateReportStatus}
                    onAdminReviewTransaction={handleAdminReviewTransaction}
                    onAdminToggleWalletFreeze={handleAdminToggleWalletFreeze}
                    onAdminCreditWallet={handleAdminCreditWallet}
                    onAdminReviewMonetization={handleAdminReviewMonetization}
                    onAdminCreateOpportunity={handleAdminCreateOpportunity}
                    onAdminArchiveOpportunity={handleAdminArchiveOpportunity}
                    onAdminUpdateOpportunityApp={handleAdminUpdateOpportunityApp}
                    onOpenPlatformHub={() => setActiveTab('platform')}
                    businessAccounts={allBusinesses.filter((b) => !b.isShowcase)}
                    marketplaceOrders={dbOrders}
                    brandPartnerships={allPartnerships}
                    partnershipApplications={dbPartnershipApps}
                    onAdminVerifyBusiness={handleAdminVerifyBusiness}
                    onAdminReviewAdCampaign={handleAdminReviewAdCampaign}
                    onAdminUpdateBrandPartnership={handleAdminUpdateBrandPartnership}
                    onAdminSettlePartnershipApp={handleAdminSettlePartnershipApp}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Desktop Right Rail */}
          {(activeTab === 'feed' || activeTab === 'videos') && (
            <aside className="hidden lg:flex lg:col-span-3 flex-col gap-4 sticky top-20">
              <div className="rounded-2xl koraa-surface p-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl koraa-inset text-start text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-2 hover:border-emerald-600 transition-colors"
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t.searchPlaceholder}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setNotifsOpen(true)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl koraa-inset flex items-center justify-between text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-emerald-600 transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.notificationsTitle}</span>
                  </span>
                  <span className="font-mono-tabular text-amber-600 dark:text-amber-400">
                    {unreadNotifsCount} {t.newLabel}
                  </span>
                </button>
              </div>

              <div className="rounded-2xl koraa-surface p-4 space-y-3">
                <h2 className="font-display text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {t.recommendedCreatorsTitle}
                </h2>
                <div className="space-y-3">
                  {allProfiles.slice(0, 5).map((creator) => {
                    const following = effectiveFollowed.has(creator.uid);
                    return (
                      <div key={creator.uid} className="flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => setViewingProfileId(creator.uid)}
                          className="flex items-center gap-2.5 min-w-0 text-start hover:opacity-85"
                        >
                          <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-zinc-200 dark:border-white/10">
                            <SafeImage
                              src={creator.avatarUrl}
                              alt={creator.displayName}
                              className="w-full h-full object-cover"
                              fallbackLabel={creator.displayName.slice(0, 2).toUpperCase()}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {creator.displayName}
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate">
                              {getCountryFlag(creator.country)} {creator.country}
                            </div>
                          </div>
                        </button>

                        {user?.uid !== creator.uid && (
                          <button
                            type="button"
                            onClick={() => void handleToggleFollow(creator.uid, creator.displayName)}
                            className={`min-h-[36px] px-3 rounded-xl text-[11px] font-semibold shrink-0 transition-colors ${
                              following
                                ? 'koraa-inset text-zinc-700 dark:text-zinc-300'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            {following ? t.followingCta : t.followCta}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl koraa-surface p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    {t.navWallet} ({currency})
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('wallet')}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    {t.navWallet}
                  </button>
                </div>
                <div className="text-lg font-bold font-mono-tabular text-zinc-900 dark:text-zinc-100">
                  {formatMoney(activeAvailableWalletBalance, currency, language)}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Demo ({currency}): {formatMoney(activeDemoSandboxBalance, currency, language)} ·{' '}
                  {CURRENCIES[currency].rail}
                </p>
                <div className="pt-2 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('creator')}
                    className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                  >
                    {t.navCreator}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('platform')}
                    className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                  >
                    {t.navPlatform}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('business')}
                    className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                  >
                    {t.navBusiness}
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>
      </main>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenCreate={() => setCreateModalOpen(true)}
        language={language}
        unreadMessages={unreadMessagesCount}
      />

      <CreateStudioModal
        open={createModalOpen}
        isSignedIn={Boolean(user)}
        authorName={myProfile?.displayName || user?.displayName || 'Creator'}
        onClose={() => setCreateModalOpen(false)}
        onRequireSignIn={() => setAuthModalOpen(true)}
        onGoLive={() => setActiveTab('live')}
        onPublish={async (input) => {
          await handleCreatePost(input);
          if (input.kind === 'short') setActiveTab('videos');
          else setActiveTab('feed');
        }}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        language={language}
        onStageOnboardingPrefs={(prefs) => setPendingOnboardingPrefs(prefs)}
      />

      <UserProfileModal
        profile={viewedProfile}
        posts={allPosts}
        scores={allScores}
        allProfiles={allProfiles}
        isFollowing={viewedProfile ? effectiveFollowed.has(viewedProfile.uid) : false}
        isTargetFollowingMe={viewedProfile ? followerUserIds.has(viewedProfile.uid) : false}
        isBlockedByMe={viewedProfile ? blockedUserIds.has(viewedProfile.uid) : false}
        isOwnProfile={Boolean(viewedProfile && user && viewedProfile.uid === user.uid)}
        friendRequest={viewedProfileFriendReq}
        currentUserId={user?.uid || null}
        onClose={() => setViewingProfileId(null)}
        onToggleFollow={handleToggleFollow}
        onSendFriendRequest={handleSendFriendRequest}
        onRespondFriendRequest={handleRespondFriendRequest}
        onStartDirectMessage={handleStartDirectMessage}
        onStartCall={handleStartCall}
        onEditOwnProfile={() => setActiveTab('profile')}
      />

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        profiles={allProfiles}
        posts={allPosts}
        communities={allCommunities}
        businesses={allBusinesses}
        listings={allListings}
        followedUserIds={effectiveFollowed}
        joinedCommunityIds={effectiveJoinedComms}
        blockedUserIds={blockedUserIds}
        language={language}
        onNavigateTab={setActiveTab}
        onToggleFollow={handleToggleFollow}
        onStartDirectMessage={handleStartDirectMessage}
        onToggleJoinCommunity={handleToggleJoinCommunity}
        onViewProfile={(uid) => setViewingProfileId(uid)}
        onViewBusiness={(businessId) => {
          setBusinessCentreBizId(businessId);
          setBusinessCentreTab('businesses');
          setActiveTab('business');
        }}
      />

      <NotificationsModal
        open={notifsOpen}
        onClose={() => setNotifsOpen(false)}
        notifications={allNotifications}
        userTimezone={myProfile?.timezone}
        language={language}
        dateFormat={dateFormat}
        onMarkOneRead={handleMarkOneNotifRead}
        onMarkAllRead={handleMarkAllNotifsRead}
        onNavigateFromNotif={handleNavigateFromNotif}
      />

      <CallSessionOverlay
        activeCall={activeCall}
        currentUserId={user?.uid || null}
        localStream={localCallStream}
        remoteStream={remoteCallStream}
        rtcState={rtcState}
        permissionError={callPermissionError}
        micMuted={callMicMuted}
        camEnabled={callCamEnabled}
        facingMode={callFacingMode}
        onAcceptCall={handleAcceptCall}
        onDeclineCall={handleDeclineCall}
        onEndCall={handleEndCall}
        onToggleMic={handleToggleCallMic}
        onToggleCam={handleToggleCallCam}
        onSwitchCamera={handleSwitchCallCamera}
        onBlockUser={handleBlockUser}
        onReportCall={handleReportCall}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KoraaPlatform />
    </ErrorBoundary>
  );
}
