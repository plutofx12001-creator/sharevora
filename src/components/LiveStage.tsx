import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Camera,
  Clapperboard,
  Crown,
  Flame,
  FlipHorizontal2,
  Gem,
  Gift,
  Heart,
  MessageCircle,
  Mic,
  MicOff,
  Music,
  Radio,
  Search,
  Send,
  Server,
  Share2,
  ShieldAlert,
  ShieldBan,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  VideoOff,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ConversationItem,
  LivestreamCommentItem,
  LivestreamGiftItem,
  LivestreamGuestRequestItem,
  LivestreamItem,
  LivestreamViewerItem,
  PublicProfile,
} from '../types';
import {
  LIVESTREAM_CATEGORIES,
  LIVESTREAM_FORM_CATEGORIES,
  VIRTUAL_GIFTS,
  VirtualGiftDefinition,
  VirtualGiftIconKey,
  requestUserMediaStream,
} from '../lib/liveAndCalls';
import { formatTimeInTimezone } from '../lib/firebase';
import { SafeImage } from './SafeImage';

interface LiveStageProps {
  currentUserId: string | null;
  emailVerified: boolean;
  currentUserName: string;
  userTimezone?: string;
  notifyFollowedLive: boolean;
  livestreams: LivestreamItem[];
  activeStreamId: string | null;
  streamComments: LivestreamCommentItem[];
  streamViewers: LivestreamViewerItem[];
  streamGuestRequests: LivestreamGuestRequestItem[];
  streamGifts: LivestreamGiftItem[];
  followedUserIds: Set<string>;
  blockedUserIds: Set<string>;
  conversations: ConversationItem[];
  allProfiles: PublicProfile[];
  onRequireSignIn: () => void;
  onOpenVideos: () => void;
  onToggleNotifyFollowedLive: (next: boolean) => Promise<void>;
  onSelectStream: (streamId: string | null) => Promise<void>;
  onStartLivestream: (input: {
    title: string;
    category: string;
    region: string;
    allowGuestRequests: boolean;
  }) => Promise<string | null>;
  onEndLivestream: (stream: LivestreamItem) => Promise<void>;
  onToggleGuestRequestsAllowed: (stream: LivestreamItem) => Promise<void>;
  onSendLiveComment: (stream: LivestreamItem, text: string, kind?: 'chat' | 'reaction') => Promise<void>;
  onSendLiveReaction: (stream: LivestreamItem, emoji: string) => Promise<void>;
  onSendVirtualGift: (stream: LivestreamItem, gift: VirtualGiftDefinition) => Promise<void>;
  onShareLivestreamToConv: (stream: LivestreamItem, conv: ConversationItem) => Promise<void>;
  onShareLivestreamToFeed: (stream: LivestreamItem) => Promise<void>;
  onToggleFollowHost: (hostUid: string, hostName: string) => Promise<void>;
  onRequestJoinAsGuest: (stream: LivestreamItem) => Promise<void>;
  onRespondGuestRequest: (
    stream: LivestreamItem,
    req: LivestreamGuestRequestItem,
    decision: 'approved' | 'rejected' | 'ended'
  ) => Promise<void>;
  onModerateViewer: (
    stream: LivestreamItem,
    targetUid: string,
    action: 'mute' | 'unmute' | 'kick'
  ) => Promise<void>;
  onReportLivestream: (stream: LivestreamItem, reason: string) => Promise<void>;
  onBlockUser: (targetUid: string) => Promise<void>;
  onViewProfile: (uid: string) => void;
}

function renderGiftIcon(key: VirtualGiftIconKey, className = 'w-4 h-4') {
  switch (key) {
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
  }
}

export const LiveStage: React.FC<LiveStageProps> = ({
  currentUserId,
  emailVerified,
  currentUserName,
  userTimezone,
  notifyFollowedLive,
  livestreams,
  activeStreamId,
  streamComments,
  streamViewers,
  streamGuestRequests,
  streamGifts,
  followedUserIds,
  blockedUserIds,
  conversations,
  allProfiles,
  onRequireSignIn,
  onOpenVideos,
  onToggleNotifyFollowedLive,
  onSelectStream,
  onStartLivestream,
  onEndLivestream,
  onToggleGuestRequestsAllowed,
  onSendLiveComment,
  onSendLiveReaction,
  onSendVirtualGift,
  onShareLivestreamToConv,
  onShareLivestreamToFeed,
  onToggleFollowHost,
  onRequestJoinAsGuest,
  onRespondGuestRequest,
  onModerateViewer,
  onReportLivestream,
  onBlockUser,
  onViewProfile,
}) => {
  // Discovery filters
  const [discoveryScope, setDiscoveryScope] = useState<'live' | 'followed' | 'ended'>('live');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Go Live composer
  const [streamTitle, setStreamTitle] = useState('');
  const [streamCategory, setStreamCategory] = useState<string>(LIVESTREAM_FORM_CATEGORIES[0]);
  const [streamRegion, setStreamRegion] = useState('Nigeria');
  const [allowGuestRequests, setAllowGuestRequests] = useState(true);
  const [creatingStream, setCreatingStream] = useState(false);

  // Host device camera/mic state
  const [hostStream, setHostStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mediaErr, setMediaErr] = useState<string | null>(null);
  const hostVideoRef = useRef<HTMLVideoElement | null>(null);
  const hostStreamRef = useRef<MediaStream | null>(null);

  // Room interaction state
  const [roomTab, setRoomTab] = useState<'chat' | 'gifts' | 'viewers' | 'guests'>('chat');
  const [chatDraft, setChatDraft] = useState('');
  const [giftPickerOpen, setGiftPickerOpen] = useState(false);
  const [giftNotice, setGiftNotice] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSent, setReportSent] = useState(false);

  const activeStream = useMemo(
    () => livestreams.find((s) => s.id === activeStreamId) || null,
    [livestreams, activeStreamId]
  );

  const isHost = Boolean(activeStream && currentUserId && activeStream.hostId === currentUserId);

  const stopHostMedia = () => {
    hostStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    hostStreamRef.current = null;
    setHostStream(null);
  };

  useEffect(() => {
    return () => {
      stopHostMedia();
    };
  }, []);

  useEffect(() => {
    if (!activeStream || activeStream.status !== 'live' || !isHost) {
      if (hostStreamRef.current) {
        stopHostMedia();
      }
    }
  }, [activeStream?.id, activeStream?.status, isHost]);

  useEffect(() => {
    if (hostVideoRef.current) {
      hostVideoRef.current.srcObject = hostStream;
    }
  }, [hostStream, activeStream?.id]);

  const startHostHardware = async (targetFacing = facingMode) => {
    stopHostMedia();
    setMediaErr(null);
    const { stream, error } = await requestUserMediaStream({
      audio: true,
      video: true,
      facingMode: targetFacing,
    });
    if (error || !stream) {
      setMediaErr(error || 'Camera/microphone permission unavailable.');
      return;
    }
    hostStreamRef.current = stream;
    setHostStream(stream);
    setMicOn(true);
    setCamOn(true);
  };

  const handleToggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    hostStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleToggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    hostStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleSwitchCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (hostStreamRef.current) {
      await startHostHardware(nextFacing);
    }
  };

  const handleStartLiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId || !emailVerified) {
      onRequireSignIn();
      return;
    }
    const cleanTitle = streamTitle.trim() || `${currentUserName}'s Live Broadcast`;
    setCreatingStream(true);
    setMediaErr(null);
    try {
      await startHostHardware(facingMode);
      const createdId = await onStartLivestream({
        title: cleanTitle,
        category: streamCategory,
        region: streamRegion,
        allowGuestRequests,
      });
      if (createdId) {
        setStreamTitle('');
        setRoomTab('chat');
      }
    } finally {
      setCreatingStream(false);
    }
  };

  const handleLeaveOrEndRoom = async () => {
    if (!activeStream) return;
    if (isHost && activeStream.status === 'live') {
      stopHostMedia();
      await onEndLivestream(activeStream);
    } else {
      await onSelectStream(null);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStream || !chatDraft.trim()) return;
    const text = chatDraft.trim();
    setChatDraft('');
    await onSendLiveComment(activeStream, text, 'chat');
  };

  const filteredStreams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return livestreams
      .filter((s) => !blockedUserIds.has(s.hostId))
      .filter((s) => {
        if (discoveryScope === 'live') return s.status === 'live';
        if (discoveryScope === 'followed') {
          return s.status === 'live' && followedUserIds.has(s.hostId);
        }
        return s.status === 'ended';
      })
      .filter((s) => selectedCategory === 'All' || s.category === selectedCategory)
      .filter((s) => {
        if (!q) return true;
        return (
          s.title.toLowerCase().includes(q) ||
          s.hostName.toLowerCase().includes(q) ||
          s.hostHandle.toLowerCase().includes(q) ||
          s.region.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const scoreA = a.viewerCount * 3 + a.likesCount + a.giftsCount * 2;
        const scoreB = b.viewerCount * 3 + b.likesCount + b.giftsCount * 2;
        return scoreB - scoreA;
      });
  }, [livestreams, blockedUserIds, discoveryScope, followedUserIds, selectedCategory, searchQuery]);

  const liveCount = useMemo(
    () => livestreams.filter((s) => s.status === 'live' && !blockedUserIds.has(s.hostId)).length,
    [livestreams, blockedUserIds]
  );

  // =========================================================================
  // VIEW 1: ACTIVE LIVESTREAM ROOM (HOST OR VIEWER)
  // =========================================================================
  if (activeStream) {
    const hostProfile = allProfiles.find((p) => p.uid === activeStream.hostId);
    const isMuted = Boolean(currentUserId && activeStream.mutedUserIds.includes(currentUserId));
    const isKicked = Boolean(currentUserId && activeStream.kickedUserIds.includes(currentUserId));
    const isFollowingHost = followedUserIds.has(activeStream.hostId);
    const myGuestReq = currentUserId
      ? streamGuestRequests.find((g) => g.userId === currentUserId) || null
      : null;
    const pendingGuestReqs = streamGuestRequests.filter((g) => g.status === 'pending');

    return (
      <div className="space-y-4">
        {/* Room Header */}
        <div className="koraa-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => void onSelectStream(null)}
              aria-label="Back to Live Discovery"
              className="min-h-[42px] min-w-[42px] rounded-xl koraa-inset flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:border-emerald-600"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider ${
                    activeStream.status === 'live'
                      ? 'bg-rose-600 text-white'
                      : 'bg-zinc-200 dark:bg-white/10 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <Radio className="w-3 h-3" />
                  <span>{activeStream.status === 'live' ? 'LIVE' : 'ENDED'}</span>
                </span>
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {activeStream.category} · {activeStream.region}
                </span>
              </div>
              <h1 className="font-display text-base sm:text-lg font-bold text-zinc-950 dark:text-zinc-50 truncate mt-0.5">
                {activeStream.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="min-h-[38px] px-3 rounded-xl koraa-inset text-xs font-semibold inline-flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-mono-tabular">{activeStream.viewerCount}</span>
            </span>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>

            {isHost && activeStream.status === 'live' ? (
              <button
                type="button"
                onClick={() => void handleLeaveOrEndRoom()}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                End Broadcast
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSelectStream(null)}
                className="min-h-[40px] px-3.5 rounded-xl bg-zinc-900 dark:bg-white/10 text-white text-xs font-semibold"
              >
                Leave Room
              </button>
            )}
          </div>
        </div>

        {isKicked ? (
          <div className="koraa-surface rounded-2xl p-8 text-center space-y-3">
            <ShieldBan className="w-8 h-8 text-rose-500 mx-auto" />
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Removed from Broadcast
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
              The host removed your account from this livestream session. Return to Live Discovery to watch other creators.
            </p>
            <button
              type="button"
              onClick={() => void onSelectStream(null)}
              className="min-h-[42px] px-5 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
            >
              Back to Live Discovery
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Stage Video & Host Info */}
            <div className="lg:col-span-7 space-y-3">
              <div className="rounded-2xl overflow-hidden border border-zinc-200/80 dark:border-white/10 bg-[#0A0D12] relative min-h-[360px] sm:min-h-[420px] flex flex-col justify-between">
                {isHost && hostStream && camOn ? (
                  <video
                    ref={hostVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`absolute inset-0 w-full h-full object-cover ${
                      facingMode === 'user' ? 'scale-x-[-1]' : ''
                    }`}
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/90 via-[#0E131B] to-black flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
                    <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-emerald-400/60 bg-zinc-900">
                      <SafeImage
                        src={hostProfile?.avatarUrl || activeStream.hostAvatar || ''}
                        alt={activeStream.hostName}
                        className="w-full h-full object-cover"
                        fallbackLabel={activeStream.hostName.slice(0, 2).toUpperCase()}
                      />
                    </div>
                    <div className="space-y-1 max-w-md">
                      <p className="text-sm font-bold">
                        {isHost
                          ? activeStream.status === 'ended'
                            ? 'Broadcast Ended'
                            : 'Camera Paused or Permission Required'
                          : activeStream.status === 'live'
                          ? `${activeStream.hostName} is Live in Studio`
                          : `Past Broadcast by ${activeStream.hostName}`}
                      </p>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        {isHost
                          ? mediaErr || 'Tap Enable Camera below to publish your device camera preview.'
                          : 'Live chat, reactions, virtual gifts, viewer count, and guest requests are synced in real time via Firestore. Multi-viewer remote video delivery requires an external Media SFU (LiveKit / Agora / Cloudflare Stream).'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/45" />

                {/* Top Controls inside stage */}
                <div className="relative z-10 p-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-rose-400" />
                      <span className="font-mono-tabular">{activeStream.likesCount}</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-mono-tabular">{activeStream.giftsCount}</span>
                    </span>
                  </div>

                  {isHost && activeStream.status === 'live' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!hostStream ? (
                        <button
                          type="button"
                          onClick={() => void startHostHardware(facingMode)}
                          className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Enable Camera &amp; Mic</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={handleToggleMic}
                            className="min-h-[38px] px-3 rounded-xl bg-black/65 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            {micOn ? (
                              <Mic className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <MicOff className="w-3.5 h-3.5 text-amber-400" />
                            )}
                            <span>{micOn ? 'Mic On' : 'Muted'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleToggleCam}
                            className="min-h-[38px] px-3 rounded-xl bg-black/65 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            {camOn ? (
                              <Camera className="w-3.5 h-3.5" />
                            ) : (
                              <VideoOff className="w-3.5 h-3.5 text-amber-400" />
                            )}
                            <span>{camOn ? 'Cam On' : 'Cam Off'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSwitchCamera()}
                            aria-label="Switch camera"
                            className="min-h-[38px] px-3 rounded-xl bg-black/65 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <FlipHorizontal2 className="w-3.5 h-3.5" />
                            <span>Flip</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Host Profile & Quick Actions */}
                <div className="relative z-10 p-4 flex flex-wrap items-end justify-between gap-3 text-white">
                  <button
                    type="button"
                    onClick={() => onViewProfile(activeStream.hostId)}
                    className="flex items-center gap-3 text-left min-w-0"
                  >
                    <div className="w-11 h-11 rounded-full overflow-hidden border border-white/25 shrink-0 bg-zinc-800">
                      <SafeImage
                        src={hostProfile?.avatarUrl || activeStream.hostAvatar || ''}
                        alt={activeStream.hostName}
                        className="w-full h-full object-cover"
                        fallbackLabel={activeStream.hostName.slice(0, 2).toUpperCase()}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{activeStream.hostName}</div>
                      <div className="text-xs text-white/75 truncate">
                        @{activeStream.hostHandle} · {activeStream.region}
                      </div>
                    </div>
                  </button>

                  {!isHost && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void onToggleFollowHost(activeStream.hostId, activeStream.hostName)
                        }
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                          isFollowingHost
                            ? 'bg-white/15 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {isFollowingHost ? (
                          <UserCheck className="w-3.5 h-3.5" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                        <span>{isFollowingHost ? 'Following' : 'Follow'}</span>
                      </button>

                      {activeStream.status === 'live' && activeStream.allowGuestRequests && (
                        <button
                          type="button"
                          disabled={myGuestReq?.status === 'pending' || myGuestReq?.status === 'approved'}
                          onClick={() => void onRequestJoinAsGuest(activeStream)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold"
                        >
                          {myGuestReq?.status === 'approved'
                            ? 'Approved as Guest'
                            : myGuestReq?.status === 'pending'
                            ? 'Guest Request Sent'
                            : 'Request Guest Spot'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setReportOpen((v) => !v)}
                        aria-label="Report livestream"
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-black/60 hover:bg-black/80 text-amber-300 flex items-center justify-center"
                      >
                        <ShieldAlert className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onBlockUser(activeStream.hostId);
                          await onSelectStream(null);
                        }}
                        aria-label="Block host"
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-black/60 hover:bg-rose-950 text-rose-400 flex items-center justify-center"
                      >
                        <ShieldBan className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Active Guest Co-Host Bar */}
              {activeStream.activeGuestId && (
                <div className="koraa-surface rounded-xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold">
                    <Users className="w-4 h-4" />
                    <span>
                      Co-Host Guest on Stage: {activeStream.activeGuestName || activeStream.activeGuestId}
                    </span>
                  </div>
                  {isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        const req = streamGuestRequests.find(
                          (g) => g.userId === activeStream.activeGuestId
                        );
                        if (req) void onRespondGuestRequest(activeStream, req, 'ended');
                      }}
                      className="text-rose-600 dark:text-rose-400 font-semibold hover:underline"
                    >
                      Remove Guest
                    </button>
                  )}
                </div>
              )}

              {/* Safety Report Drawer */}
              {reportOpen && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!reportReason.trim()) return;
                    await onReportLivestream(activeStream, reportReason.trim());
                    setReportReason('');
                    setReportOpen(false);
                    setReportSent(true);
                  }}
                  className="koraa-surface rounded-xl p-3.5 space-y-2 text-xs"
                >
                  <div className="font-semibold text-amber-700 dark:text-amber-400">
                    Report Livestream Safety Issue
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={350}
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="Explain reason for reporting this broadcast..."
                      className="flex-1 min-h-[40px] rounded-xl koraa-inset px-3"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 rounded-xl bg-amber-600 text-white font-semibold"
                    >
                      Send
                    </button>
                  </div>
                </form>
              )}
              {reportSent && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  Safety report submitted for administrator review.
                </p>
              )}
              {mediaErr && <p className="text-xs text-amber-700 dark:text-amber-300">{mediaErr}</p>}
            </div>

            {/* Interactive Live Panel: Chat / Gifts / Viewers & Moderation / Guest Queue */}
            <div className="lg:col-span-5 koraa-surface rounded-2xl flex flex-col h-[500px] overflow-hidden">
              <div className="p-2.5 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center gap-1 overflow-x-auto no-scrollbar">
                {[
                  { id: 'chat' as const, label: 'Chat' },
                  { id: 'gifts' as const, label: `Gifts (${streamGifts.length})` },
                  { id: 'viewers' as const, label: `Viewers (${streamViewers.length})` },
                  {
                    id: 'guests' as const,
                    label: `Guests${pendingGuestReqs.length ? ` (${pendingGuestReqs.length})` : ''}`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRoomTab(tab.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      roomTab === tab.id
                        ? 'bg-emerald-700 text-white'
                        : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: LIVE CHAT & REACTIONS */}
              {roomTab === 'chat' && (
                <>
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                    {streamComments.length === 0 ? (
                      <p className="text-xs text-zinc-500 text-center py-6">
                        No live chat messages yet. Say hello or send a quick reaction below.
                      </p>
                    ) : (
                      streamComments.map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                            msg.kind === 'gift'
                              ? 'bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60'
                              : msg.kind === 'system'
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50'
                              : 'koraa-inset'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              {msg.authorName}
                            </span>
                            <span className="text-[10px] text-zinc-400">
                              {formatTimeInTimezone(msg.createdAt, userTimezone, 'Now')}
                            </span>
                          </div>
                          <p className="text-zinc-800 dark:text-zinc-200 mt-0.5">{msg.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Quick Reaction & Gift Bar */}
                  <div className="px-3 py-2 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {['❤️', '🔥', '👏', '⭐'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => void onSendLiveReaction(activeStream, emoji)}
                          className="min-h-[34px] min-w-[34px] rounded-lg koraa-inset hover:scale-105 text-sm flex items-center justify-center transition-transform"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setGiftPickerOpen(true)}
                      className="min-h-[36px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>Send Gift</span>
                    </button>
                  </div>

                  {isMuted ? (
                    <div className="p-3 border-t border-zinc-200/80 dark:border-white/[0.08] text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                      <VolumeX className="w-4 h-4 shrink-0" />
                      <span>The host muted your chat access in this broadcast.</span>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSendChat}
                      className="p-3 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={300}
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value)}
                        placeholder={
                          currentUserId ? 'Write a live comment...' : 'Sign in to join live chat...'
                        }
                        className="flex-1 min-h-[42px] rounded-xl koraa-inset px-3 text-xs text-zinc-950 dark:text-zinc-100"
                      />
                      <button
                        type="submit"
                        aria-label="Send live comment"
                        className="min-h-[42px] min-w-[42px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  )}
                </>
              )}

              {/* TAB 2: VIRTUAL GIFTS & HISTORY */}
              {roomTab === 'gifts' && (
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 p-3 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                    <strong>Demo Virtual Gifts (Non-Cash):</strong> Sending virtual gifts shows appreciation during broadcasts using non-cash celebration points. They do not deduct or credit real money until Paystack/Flutterwave/Stripe settlement webhooks are connected.
                  </div>

                  <button
                    type="button"
                    onClick={() => setGiftPickerOpen(true)}
                    className="w-full min-h-[42px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Gift className="w-4 h-4" />
                    <span>Open Gift Collection (6 Tiers)</span>
                  </button>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                      Gift History ({streamGifts.length})
                    </h3>
                    {streamGifts.length === 0 ? (
                      <p className="text-xs text-zinc-500 py-3">
                        No virtual gifts sent in this livestream yet.
                      </p>
                    ) : (
                      streamGifts.map((g) => (
                        <div
                          key={g.id}
                          className="rounded-xl koraa-inset p-3 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                              {g.senderName} sent {g.giftName}
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              Demo Virtual Gift (Non-Cash) · {formatTimeInTimezone(g.createdAt, userTimezone, 'Now')}
                            </div>
                          </div>
                          <span className="font-mono-tabular font-bold text-amber-600 dark:text-amber-400 shrink-0">
                            +{g.displayPoints} pts
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: VIEWERS & MODERATION */}
              {roomTab === 'viewers' && (
                <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                  {isHost && (
                    <div className="flex items-center justify-between gap-2 rounded-xl koraa-inset p-3 text-xs">
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        Allow viewer guest requests
                      </span>
                      <button
                        type="button"
                        onClick={() => void onToggleGuestRequestsAllowed(activeStream)}
                        className={`min-h-[34px] px-3 rounded-lg font-semibold ${
                          activeStream.allowGuestRequests
                            ? 'bg-emerald-700 text-white'
                            : 'bg-zinc-200 dark:bg-white/10 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {activeStream.allowGuestRequests ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  )}

                  {streamViewers.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-4 text-center">
                      No viewers currently listed in the room.
                    </p>
                  ) : (
                    streamViewers.map((v) => {
                      const viewerMuted = activeStream.mutedUserIds.includes(v.userId);
                      const viewerIsHost = v.userId === activeStream.hostId;
                      return (
                        <div
                          key={v.userId}
                          className="rounded-xl koraa-inset p-3 flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onViewProfile(v.userId)}
                            className="min-w-0 text-left"
                          >
                            <div className="font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                              {v.displayName} {viewerIsHost ? '(Host)' : ''}
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate">
                              @{v.handle} {viewerMuted ? '· Muted' : ''}
                            </div>
                          </button>

                          {isHost && !viewerIsHost && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void onModerateViewer(
                                    activeStream,
                                    v.userId,
                                    viewerMuted ? 'unmute' : 'mute'
                                  )
                                }
                                className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                              >
                                {viewerMuted ? 'Unmute' : 'Mute'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void onModerateViewer(activeStream, v.userId, 'kick')
                                }
                                className="min-h-[34px] px-2.5 rounded-lg bg-rose-600 text-white font-semibold"
                              >
                                Kick
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 4: GUEST CO-HOST REQUESTS */}
              {roomTab === 'guests' && (
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
                  {!isHost && activeStream.status === 'live' && activeStream.allowGuestRequests && (
                    <button
                      type="button"
                      disabled={myGuestReq?.status === 'pending' || myGuestReq?.status === 'approved'}
                      onClick={() => void onRequestJoinAsGuest(activeStream)}
                      className="w-full min-h-[42px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold"
                    >
                      {myGuestReq?.status === 'approved'
                        ? 'Approved on Stage'
                        : myGuestReq?.status === 'pending'
                        ? 'Waiting for Host Approval...'
                        : 'Request to Join as Live Guest'}
                    </button>
                  )}

                  {streamGuestRequests.length === 0 ? (
                    <p className="text-zinc-500 py-4 text-center">
                      No guest join requests for this broadcast yet.
                    </p>
                  ) : (
                    streamGuestRequests.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-xl koraa-inset p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                            {req.displayName}
                          </div>
                          <div className="text-[11px] text-zinc-500 capitalize">
                            @{req.handle} · {req.status}
                          </div>
                        </div>

                        {isHost && req.status === 'pending' && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                void onRespondGuestRequest(activeStream, req, 'approved')
                              }
                              className="min-h-[34px] px-2.5 rounded-lg bg-emerald-700 text-white font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onRespondGuestRequest(activeStream, req, 'rejected')
                              }
                              className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Virtual Gift Modal */}
        {giftPickerOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
            <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                  Live Virtual Gifts
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setGiftPickerOpen(false);
                    setGiftNotice(null);
                  }}
                  aria-label="Close gifts modal"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-zinc-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Marked as <strong>Demo Virtual Gifts (Non-Cash)</strong>. Real paid coins require Paystack, Flutterwave, or Stripe integration before converting into creator wallet payouts.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                {VIRTUAL_GIFTS.map((gift) => (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={async () => {
                      await onSendVirtualGift(activeStream, gift);
                      setGiftNotice(
                        `Sent ${gift.name} (+${gift.displayPoints} Demo Non-Cash pts) to ${activeStream.hostName}!`
                      );
                    }}
                    className={`p-3 rounded-xl border text-left space-y-1.5 transition-transform active:scale-[0.98] ${gift.accentClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {renderGiftIcon(gift.iconKey, 'w-4 h-4')}
                      <span className="font-mono-tabular text-[11px] font-bold">
                        {gift.displayPoints} pts
                      </span>
                    </div>
                    <div className="text-xs font-bold">{gift.name}</div>
                    <div className="text-[10px] opacity-85 line-clamp-2">{gift.description}</div>
                  </button>
                ))}
              </div>

              {giftNotice && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                  {giftNotice}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Share Livestream Modal */}
        {shareOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
            <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                  Share Livestream
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShareOpen(false);
                    setShareNotice(null);
                  }}
                  aria-label="Close share modal"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-zinc-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onShareLivestreamToFeed(activeStream);
                    setShareNotice('Shared livestream invite to the Social Feed!');
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Post Livestream Invite to Social Feed</span>
                </button>

                {navigator.clipboard && (
                  <button
                    type="button"
                    onClick={async () => {
                      const url = `${window.location.origin}/?live=${activeStream.id}`;
                      await navigator.clipboard.writeText(url);
                      setShareNotice('Livestream link copied to clipboard.');
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                  >
                    Copy Share Link
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto">
                <div className="text-xs font-semibold text-zinc-500">
                  Send to a Friend or Group Conversation:
                </div>
                {conversations.filter((c) => !c.isShowcase).length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    Start a conversation in Messages first to invite friends directly.
                  </p>
                ) : (
                  conversations
                    .filter((c) => !c.isShowcase)
                    .map((conv) => (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={async () => {
                          await onShareLivestreamToConv(activeStream, conv);
                          setShareNotice(`Sent livestream invite to ${conv.title}!`);
                        }}
                        className="w-full min-h-[42px] px-3 rounded-xl koraa-inset text-left text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center justify-between"
                      >
                        <span className="truncate">{conv.title}</span>
                        <span className="text-emerald-700 dark:text-emerald-400">Send</span>
                      </button>
                    ))
                )}
              </div>

              {shareNotice && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                  {shareNotice}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: LIVE DISCOVERY & GO LIVE HUB
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="koraa-surface rounded-2xl p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
            <Radio className="w-3.5 h-3.5" />
            <span>{liveCount} Active Broadcast{liveCount === 1 ? '' : 's'} on Koraa</span>
          </div>
          <h1 className="font-display text-2xl md:text-[26px] font-bold text-zinc-950 dark:text-zinc-50">
            Live Discovery &amp; Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
            Start a live room, discover creators by category, send non-cash virtual gifts, invite co-host guests, and moderate your stage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void onToggleNotifyFollowedLive(!notifyFollowedLive)}
            className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              notifyFollowedLive
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                : 'border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
            }`}
          >
            {notifyFollowedLive ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            <span>Followed Live Alerts: {notifyFollowedLive ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenVideos}
            className="min-h-[42px] px-3.5 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
          >
            <Clapperboard className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Vertical Videos</span>
          </button>
        </div>
      </section>

      {/* Go Live Setup Form */}
      <form
        onSubmit={handleStartLiveSubmit}
        className="koraa-surface rounded-2xl p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
            Start a Livestream
          </h2>
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            {currentUserId && emailVerified
              ? 'Verified host access ready'
              : 'Sign in with a verified email to go live'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            maxLength={120}
            value={streamTitle}
            onChange={(e) => setStreamTitle(e.target.value)}
            placeholder="Title your live broadcast (e.g. Lagos Friday Acoustic Set)"
            className="sm:col-span-6 min-h-[44px] rounded-xl koraa-inset px-3.5 text-xs text-zinc-950 dark:text-zinc-100"
          />
          <select
            aria-label="Stream category"
            value={streamCategory}
            onChange={(e) => setStreamCategory(e.target.value)}
            className="sm:col-span-3 min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-medium"
          >
            {LIVESTREAM_FORM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            aria-label="Stream region"
            value={streamRegion}
            onChange={(e) => setStreamRegion(e.target.value)}
            className="sm:col-span-3 min-h-[44px] rounded-xl koraa-inset px-3 text-xs font-medium"
          >
            <option value="Nigeria">Nigeria</option>
            <option value="Ghana">Ghana</option>
            <option value="Kenya">Kenya</option>
            <option value="South Africa">South Africa</option>
            <option value="United Kingdom">United Kingdom</option>
            <option value="Global">Global</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allowGuestRequests}
              onChange={(e) => setAllowGuestRequests(e.target.checked)}
              className="rounded border-zinc-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>Allow viewers to request joining as live guests</span>
          </label>

          <button
            type="submit"
            disabled={creatingStream}
            className="min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
          >
            <Radio className="w-4 h-4" />
            <span>{creatingStream ? 'Starting Broadcast...' : 'Go Live Now'}</span>
          </button>
        </div>

        {mediaErr && <p className="text-xs text-amber-700 dark:text-amber-300">{mediaErr}</p>}
      </form>

      {/* Discovery Filter Bar */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'live' as const, label: 'Live Now' },
              { id: 'followed' as const, label: 'Followed Creators' },
              { id: 'ended' as const, label: 'Past Broadcasts' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDiscoveryScope(tab.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                  discoveryScope === tab.id
                    ? 'bg-emerald-700 text-white'
                    : 'koraa-surface text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64 flex items-center">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search live rooms or hosts..."
              className="w-full min-h-[40px] rounded-xl koraa-surface pl-9 pr-3 text-xs text-zinc-950 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {LIVESTREAM_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === cat
                  ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                  : 'koraa-surface text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Streams Grid (Honest Real State Only) */}
        {filteredStreams.length === 0 ? (
          <div className="koraa-surface rounded-2xl p-8 text-center space-y-2">
            <Radio className="w-7 h-7 text-zinc-400 mx-auto" />
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50">
              {discoveryScope === 'followed'
                ? 'No followed creators are live right now'
                : discoveryScope === 'ended'
                ? 'No past broadcasts recorded yet'
                : 'No live broadcasts active right now'}
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
              Koraa only shows real active or completed broadcasts created by verified users—no fake streams are simulated. Use &ldquo;Go Live Now&rdquo; above to start one.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredStreams.map((stream) => {
              const hostProf = allProfiles.find((p) => p.uid === stream.hostId);
              return (
                <div
                  key={stream.id}
                  className="koraa-surface rounded-2xl p-4 flex flex-col justify-between gap-4 hover:border-emerald-600/60 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          stream.status === 'live'
                            ? 'bg-rose-600 text-white'
                            : 'bg-zinc-200 dark:bg-white/10 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <Radio className="w-3 h-3" />
                        <span>{stream.status === 'live' ? 'LIVE' : 'ENDED'}</span>
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {stream.category} · {stream.region}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-50 line-clamp-2">
                      {stream.title}
                    </h3>

                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full overflow-hidden border border-zinc-200 dark:border-white/10 shrink-0">
                        <SafeImage
                          src={hostProf?.avatarUrl || stream.hostAvatar || ''}
                          alt={stream.hostName}
                          className="w-full h-full object-cover"
                          fallbackLabel={stream.hostName.slice(0, 2).toUpperCase()}
                        />
                      </div>
                      <div className="min-w-0 text-xs">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {stream.hostName}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          @{stream.hostHandle}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-white/[0.06]">
                    <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 font-mono-tabular">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {stream.viewerCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-rose-500" />
                        {stream.likesCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Gift className="w-3.5 h-3.5 text-amber-500" />
                        {stream.giftsCount}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => void onSelectStream(stream.id)}
                      className="min-h-[38px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                    >
                      {stream.status === 'live' ? 'Join Live' : 'View Log'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* External Production Infrastructure Notice */}
      <section className="koraa-surface rounded-2xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl koraa-inset flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Production Broadcast Infrastructure Requirements
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
              Live room creation, chat, reactions, viewer rosters, guest queues, moderation, and non-cash virtual gifts operate live in Firestore today. Worldwide multi-viewer video streaming and paid gifts require these external services:
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="koraa-inset rounded-xl p-3.5 space-y-1">
            <div className="font-bold text-zinc-950 dark:text-zinc-100">
              1. Media SFU Server (LiveKit, Agora, or Cloudflare Calls)
            </div>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Relays host and approved guest video/audio streams globally to thousands of viewers without exhausting the host phone&apos;s upload bandwidth.
            </p>
          </div>
          <div className="koraa-inset rounded-xl p-3.5 space-y-1">
            <div className="font-bold text-zinc-950 dark:text-zinc-100">
              2. Room Token &amp; Signaling Backend (Node.js / Cloud Functions)
            </div>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Verifies Firebase ID tokens and issues scoped host, co-host guest, or viewer tokens for the media SFU.
            </p>
          </div>
          <div className="koraa-inset rounded-xl p-3.5 space-y-1">
            <div className="font-bold text-zinc-950 dark:text-zinc-100">
              3. Adaptive HLS CDN &amp; Replay Storage (Mux / Cloudflare Stream)
            </div>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Transcodes broadcasts for slower mobile connections and archives ended streams for on-demand replay.
            </p>
          </div>
          <div className="koraa-inset rounded-xl p-3.5 space-y-1">
            <div className="font-bold text-zinc-950 dark:text-zinc-100">
              4. Payment Checkout &amp; Gift Settlement Webhooks (Paystack / Stripe)
            </div>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Replaces Demo Non-Cash virtual gifts with verified real-currency gift coin purchases and automated creator wallet credits.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
