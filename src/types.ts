export type AppTab =
  | 'feed'
  | 'videos'
  | 'live'
  | 'messages'
  | 'play'
  | 'communities'
  | 'creator'
  | 'business'
  | 'wallet'
  | 'profile'
  | 'platform'
  | 'admin';

export type CurrencyCode =
  | 'NGN'
  | 'USD'
  | 'GBP'
  | 'EUR'
  | 'CAD'
  | 'AUD'
  | 'KES'
  | 'GHS'
  | 'ZAR'
  | 'JPY'
  | 'INR'
  | 'AED';

export type LanguageCode =
  | 'en'
  | 'fr'
  | 'pt'
  | 'es'
  | 'ar'
  | 'sw'
  | 'de'
  | 'zh'
  | 'pcm'
  | 'yo'
  | 'ig'
  | 'ha';

export type AccountType = 'personal' | 'creator' | 'business';

export type DateFormatPreference = 'auto' | 'DMY' | 'MDY' | 'YMD';
export type TextScaleOption = 'standard' | 'large' | 'xlarge';
export type ContentDiscoveryScope = 'global' | 'local';
export type AgeEligibilityGroup = '13_17' | '18_plus' | 'unspecified';

export interface NotificationPreferences {
  followsAndFriends: boolean;
  messagesAndCalls: boolean;
  likesAndComments: boolean;
  liveStreams: boolean;
  businessAndOrders: boolean;
  gamesAndCommunity: boolean;
}

export interface PrivacyPreferences {
  searchableByCountries: boolean;
  analyticsOptIn: boolean;
  personalizedDiscovery: boolean;
  marketingEmailsOptIn: boolean;
  restrictedMinorProtections: boolean;
}

export interface PublicProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  coverUrl?: string;
  country: string;
  location?: string;
  timezone?: string;
  language: string;
  accountType: AccountType;
  visibility: 'public' | 'private';
  followersCount: number;
  followingCount: number;
  isVerifiedCreator: boolean;
  callPrivacy?: CallPrivacyLevel;
  lastSeenAt?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CallPrivacyLevel =
  | 'everyone'
  | 'followers_and_friends'
  | 'friends_only'
  | 'nobody';

export interface PrivateUser {
  uid: string;
  email: string;
  phoneNumber?: string;
  preferredCountry?: string;
  preferredLanguage?: LanguageCode;
  preferredCurrency: CurrencyCode;
  dateFormatPreference?: DateFormatPreference;
  textScale?: TextScaleOption;
  dataSaver?: boolean;
  contentDiscoveryScope?: ContentDiscoveryScope;
  ageGroup?: AgeEligibilityGroup;
  notificationPrefs?: NotificationPreferences;
  privacyPrefs?: PrivacyPreferences;
  payoutProvider: 'none' | 'paystack' | 'flutterwave' | 'stripe' | 'wise';
  payoutConnected: boolean;
  role: 'member' | 'admin';
  callPrivacy?: CallPrivacyLevel;
  notifyFollowedLive?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  kind: 'post' | 'short' | 'live' | 'event';
  caption: string;
  mediaUrl: string;
  category: string;
  region: string;
  visibility: 'public' | 'followers';
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcase?: boolean;
  timeLabel?: string;
  durationSec?: number;
  audioTitle?: string;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  text: string;
  parentCommentId?: string;
  replyToName?: string;
  createdAt?: unknown;
}

export interface FriendRequestItem {
  id: string;
  fromId: string;
  fromName: string;
  fromHandle: string;
  toId: string;
  toName: string;
  toHandle: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedPostItem {
  userId: string;
  postId: string;
  createdAt?: unknown;
}

export interface ConversationItem {
  id: string;
  title: string;
  isGroup: boolean;
  participantIds: string[];
  lastMessageText: string;
  typingBy?: Record<string, number>;
  readBy?: Record<string, number>;
  createdBy: string;
  businessId?: string;
  businessName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcase?: boolean;
  peerHandle?: string;
  peerCountry?: string;
}

export type MessageKind = 'text' | 'call_log' | 'voice_note' | 'photo' | 'video' | 'document';

export interface MessageItem {
  id: string;
  convId: string;
  senderId: string;
  senderName: string;
  participantIds: string[];
  text: string;
  kind: MessageKind;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt?: unknown;
  timeLabel?: string;
}

export interface CommunityItem {
  id: string;
  name: string;
  description: string;
  category: string;
  region: string;
  ownerId: string;
  membersCount: number;
  visibility: 'public' | 'private';
  nextEventTitle: string;
  nextEventDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcase?: boolean;
}

export type GameId =
  | 'trivia-quiz'
  | 'word-puzzle'
  | 'number-puzzle'
  | 'memory-match'
  | 'memory-pattern'
  | 'tic-tac-arena'
  | 'grid-blitz'
  | 'pulse-reflex';

export interface GameScoreItem {
  id: string;
  userId: string;
  playerName: string;
  playerCountry: string;
  gameId: GameId;
  score: number;
  visibility: 'public' | 'private';
  createdAt?: unknown;
}

export interface GameMatchItem {
  id: string;
  gameId: 'tic-tac-arena';
  challengerId: string;
  challengerName: string;
  opponentId: string;
  opponentName: string;
  participantIds: string[];
  board: string;
  turnUid: string;
  status: 'active' | 'finished';
  winnerId: string;
  movesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AdMediaKind = 'image' | 'video' | 'sponsored_post';
export type AdAgeRange = 'all_ages' | '18_plus' | '18_24' | '25_34' | '35_44' | '45_plus';
export type AdApprovalStatus = 'pending_admin_review' | 'approved' | 'rejected';

export interface AdCampaignItem {
  id: string;
  ownerId: string;
  businessId?: string;
  businessName: string;
  headline: string;
  objective?: 'reach' | 'traffic' | 'conversions' | 'community';
  mediaKind?: AdMediaKind;
  mediaUrl?: string;
  targetAudience?: string;
  targetRegion: string;
  targetCountries?: string;
  targetLanguage?: string;
  targetInterests?: string;
  targetAgeRange?: AdAgeRange;
  budgetCurrency: CurrencyCode;
  dailyBudget: number;
  durationDays?: number;
  totalBudget?: number;
  status: 'draft_integration_required' | 'active_approved' | 'paused' | 'archived';
  approvalStatus?: AdApprovalStatus;
  approvalNote?: string;
  impressionsCount?: number;
  clicksCount?: number;
  engagementsCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorName: string;
  message: string;
  kind:
    | 'follow'
    | 'friend_request'
    | 'message'
    | 'like'
    | 'comment'
    | 'mention'
    | 'community'
    | 'game'
    | 'live'
    | 'call'
    | 'business'
    | 'order'
    | 'system';
  read: boolean;
  createdAt?: unknown;
  timeLabel?: string;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType:
    | 'post'
    | 'user'
    | 'comment'
    | 'community'
    | 'livestream'
    | 'call'
    | 'business'
    | 'listing'
    | 'ad_campaign'
    | 'support';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CurrencyBalanceMap = Record<CurrencyCode, number>;

export interface WalletAccountItem {
  userId: string;
  availableByCurrency: CurrencyBalanceMap;
  pendingByCurrency: CurrencyBalanceMap;
  earningsByCurrency: CurrencyBalanceMap;
  frozen: boolean;
  fraudRiskScore: number;
  freezeReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PayoutProviderKind =
  | 'paystack'
  | 'flutterwave'
  | 'stripe'
  | 'wise'
  | 'bank_transfer'
  | 'mobile_money';

export interface PayoutMethodItem {
  id: string;
  userId: string;
  provider: PayoutProviderKind;
  currency: CurrencyCode;
  country: string;
  label: string;
  accountHolderName: string;
  bankOrNetwork: string;
  maskedDestination: string;
  isDefault: boolean;
  verificationStatus: 'pending_provider_verification' | 'verified';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WalletTxKind =
  | 'sandbox_deposit'
  | 'sandbox_tip_sent'
  | 'payout_request_draft'
  | 'withdrawal_request'
  | 'creator_earning'
  | 'admin_adjustment';

export type WalletTxStatus =
  | 'sandbox_test'
  | 'awaiting_gateway_integration'
  | 'pending_review'
  | 'approved_awaiting_settlement'
  | 'flagged_suspicious'
  | 'rejected'
  | 'settled_via_provider';

export interface WalletTransactionItem {
  id: string;
  userId: string;
  reference?: string;
  kind: WalletTxKind;
  currency: CurrencyCode;
  amount: number;
  provider: 'none' | PayoutProviderKind;
  destinationLabel?: string;
  payoutMethodId?: string;
  note: string;
  status: WalletTxStatus;
  isDemo?: boolean;
  fraudFlag?: boolean;
  fraudReason?: string;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MonetizationStream =
  | 'video_content'
  | 'live_gifts'
  | 'brand_sponsorships'
  | 'platform_rewards';

export interface MonetizationApplicationItem {
  userId: string;
  displayName: string;
  handle: string;
  country: string;
  preferredCurrency: CurrencyCode;
  followersSnapshot: number;
  postsSnapshot: number;
  requestedStreams: MonetizationStream[];
  portfolioNote: string;
  status:
    | 'submitted_pending_review'
    | 'approved_awaiting_gateway'
    | 'needs_requirements';
  reviewNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OpportunityCategory =
  | 'creator_campaign'
  | 'sponsored_challenge'
  | 'business_promotion'
  | 'freelance'
  | 'funded_competition'
  | 'referral';

export interface EarningOpportunityItem {
  id: string;
  title: string;
  category: OpportunityCategory;
  sponsorName: string;
  description: string;
  requirements: string;
  eligibility: string;
  currency: CurrencyCode;
  rewardAmount: number;
  fundingStatus: 'escrow_required' | 'funded_active' | 'closed';
  paymentStatus: 'awaiting_sponsor_funding' | 'open_for_applications' | 'completed';
  visibility: 'public' | 'archived';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OpportunityApplicationItem {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  userId: string;
  applicantName: string;
  applicantHandle: string;
  pitch: string;
  status: 'applied_pending_review' | 'shortlisted' | 'approved_awaiting_payout' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LivestreamItem {
  id: string;
  hostId: string;
  hostName: string;
  hostHandle: string;
  hostAvatar?: string;
  title: string;
  category: string;
  region: string;
  status: 'live' | 'ended';
  viewerCount: number;
  likesCount: number;
  sharesCount: number;
  giftsCount: number;
  allowGuestRequests: boolean;
  mutedUserIds: string[];
  kickedUserIds: string[];
  activeGuestId?: string;
  activeGuestName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  endedAt?: unknown;
}

export interface LivestreamCommentItem {
  id: string;
  streamId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  text: string;
  kind: 'chat' | 'reaction' | 'system' | 'gift';
  createdAt?: unknown;
}

export interface LivestreamViewerItem {
  streamId: string;
  userId: string;
  displayName: string;
  handle: string;
  joinedAt?: unknown;
}

export interface LivestreamGuestRequestItem {
  id: string;
  streamId: string;
  userId: string;
  displayName: string;
  handle: string;
  status: 'pending' | 'approved' | 'rejected' | 'ended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LivestreamGiftItem {
  id: string;
  streamId: string;
  senderId: string;
  senderName: string;
  hostId: string;
  giftId: string;
  giftName: string;
  displayPoints: number;
  isDemo: boolean;
  note: string;
  createdAt?: unknown;
}

export interface CallSessionItem {
  id: string;
  callerId: string;
  callerName: string;
  callerHandle: string;
  calleeId: string;
  calleeName: string;
  calleeHandle: string;
  participantIds: string[];
  mode: 'voice' | 'video';
  status: 'ringing' | 'accepted' | 'declined' | 'ended' | 'missed';
  offerSdp: string;
  answerSdp: string;
  durationSec: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  endedAt?: unknown;
}

export interface CallCandidateItem {
  id: string;
  callId: string;
  senderId: string;
  candidateJson: string;
  createdAt?: unknown;
}

// Stage 7: Koraa Global Business Centre
export type BusinessVerificationStatus = 'unverified' | 'pending_review' | 'verified' | 'suspended';

export interface BusinessAccountItem {
  id: string;
  ownerId: string;
  name: string;
  handle: string;
  industry: string;
  description: string;
  logoUrl?: string;
  coverUrl?: string;
  country: string;
  city: string;
  address?: string;
  timezone: string;
  currency: CurrencyCode;
  contactInfo: string;
  websiteUrl?: string;
  openingHours?: string;
  autoReplyEnabled: boolean;
  autoReplyMessage?: string;
  verificationStatus: BusinessVerificationStatus;
  verificationNote?: string;
  followersCount: number;
  visitsCount: number;
  ratingSum: number;
  ratingCount: number;
  visibility: 'public' | 'paused';
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcase?: boolean;
}

export interface BusinessFollowerItem {
  businessId: string;
  userId: string;
  createdAt?: unknown;
}

export interface BusinessReviewItem {
  id: string;
  businessId: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export type MarketplaceShippingType =
  | 'local_pickup'
  | 'domestic_courier'
  | 'international_shipping'
  | 'digital_delivery';

export interface MarketplaceListingItem {
  id: string;
  businessId: string;
  ownerId: string;
  businessName: string;
  title: string;
  description: string;
  category: string;
  listingType: 'product' | 'service';
  price: number;
  currency: CurrencyCode;
  imageUrl?: string;
  stockCount: number;
  shippingType: MarketplaceShippingType;
  shippingInfo: string;
  paymentDisclosure: string;
  country: string;
  status: 'active' | 'paused' | 'sold_out';
  visibility: 'public' | 'archived';
  ordersCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  isShowcase?: boolean;
}

export type MarketplaceOrderStatus =
  | 'pending_seller_confirmation'
  | 'confirmed_preparing'
  | 'dispatched'
  | 'completed'
  | 'cancelled';

export type MarketplacePaymentStatus =
  | 'awaiting_payment_confirmation'
  | 'payment_confirmed_external'
  | 'cancelled';

export interface MarketplaceCartItem {
  listing: MarketplaceListingItem;
  quantity: number;
}

export interface MarketplaceOrderItem {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerHandle: string;
  sellerId: string;
  businessId: string;
  businessName: string;
  primaryListingId: string;
  itemsSummary: string;
  itemsJson: string;
  itemsCount: number;
  currency: CurrencyCode;
  subtotalAmount: number;
  shippingMethod: MarketplaceShippingType;
  deliveryCountry: string;
  deliveryAddress: string;
  buyerTimezone?: string;
  deliveryNote?: string;
  orderStatus: MarketplaceOrderStatus;
  paymentStatus: MarketplacePaymentStatus;
  sellerNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BrandPartnershipCategory =
  | 'sponsored_post'
  | 'product_review'
  | 'video_reel'
  | 'livestream_mention'
  | 'brand_ambassador';

export interface BrandPartnershipItem {
  id: string;
  businessId: string;
  businessName: string;
  ownerId: string;
  title: string;
  category: BrandPartnershipCategory;
  description: string;
  deliverables: string;
  requirements: string;
  targetCountries: string;
  deadlineLabel: string;
  currency: CurrencyCode;
  compensationAmount: number;
  fundingStatus: 'awaiting_funding_escrow' | 'funded_by_brand_admin_verified' | 'closed';
  agreementSummary: string;
  visibility: 'public' | 'archived';
  applicantsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PartnershipApplicationItem {
  id: string;
  campaignId: string;
  campaignTitle: string;
  businessId: string;
  businessName: string;
  brandOwnerId: string;
  creatorId: string;
  creatorName: string;
  creatorHandle: string;
  pitch: string;
  portfolioLink?: string;
  agreedToTerms: boolean;
  status:
    | 'applied'
    | 'shortlisted'
    | 'agreement_accepted'
    | 'deliverable_submitted'
    | 'completed'
    | 'declined';
  paymentStatus: 'not_funded_yet' | 'awaiting_escrow_release' | 'paid_via_external_settlement';
  deliverableUrl?: string;
  brandReviewNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}


