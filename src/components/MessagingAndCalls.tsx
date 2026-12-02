import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  Check,
  CheckCheck,
  Clock,
  Download,
  FileText,
  Film,
  History,
  Image as ImageIcon,
  Info,
  Mic,
  Paperclip,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  BusinessAccountItem,
  CallSessionItem,
  ConversationItem,
  FriendRequestItem,
  MessageItem,
  MessageKind,
  PublicProfile,
} from '../types';
import {
  compressImageToDataUrl,
  formatTimeInTimezone,
  isProfileOnline,
  readAudioBlobToDataUrl,
  readDocumentToDataUrl,
  readShortVideoToDataUrl,
} from '../lib/firebase';
import { canUserCallTarget, formatCallDuration } from '../lib/liveAndCalls';

interface MessagingAndCallsProps {
  conversations: ConversationItem[];
  messagesByConv: Record<string, MessageItem[]>;
  creators: PublicProfile[];
  callHistory: CallSessionItem[];
  followedUserIds: Set<string>;
  followerUserIds: Set<string>;
  blockedUserIds: Set<string>;
  friendRequests: FriendRequestItem[];
  currentUserId: string | null;
  userTimezone?: string;
  externalActiveConvId?: string | null;
  onRequireSignIn: () => void;
  onSelectConversation: (convId: string) => void;
  onSendMessage: (
    conv: ConversationItem,
    text: string,
    kind?: MessageKind,
    attachment?: { url: string; name: string }
  ) => Promise<void>;
  onDeleteMessage: (conv: ConversationItem, msg: MessageItem) => Promise<void>;
  onSetTyping: (conv: ConversationItem, isTyping: boolean) => Promise<void>;
  onMarkConvRead: (conv: ConversationItem) => Promise<void>;
  onCreateConversation: (input: {
    title: string;
    isGroup: boolean;
    participantIds: string[];
  }) => Promise<string | null>;
  onStartCall: (target: PublicProfile, mode: 'voice' | 'video') => Promise<void>;
  businessAccounts?: BusinessAccountItem[];
}

export const MessagingAndCalls: React.FC<MessagingAndCallsProps> = ({
  conversations,
  messagesByConv,
  creators,
  callHistory,
  followedUserIds,
  followerUserIds,
  blockedUserIds,
  friendRequests,
  currentUserId,
  userTimezone,
  externalActiveConvId,
  onRequireSignIn,
  onSelectConversation,
  onSendMessage,
  onDeleteMessage,
  onSetTyping,
  onMarkConvRead,
  onCreateConversation,
  onStartCall,
  businessAccounts = [],
}) => {
  const [sidebarMode, setSidebarMode] = useState<'chats' | 'calls'>('chats');
  const [activeConvId, setActiveConvId] = useState<string>(conversations[0]?.id || '');
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [convSearch, setConvSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<{
    kind: 'photo' | 'video' | 'document' | 'voice_note';
    url: string;
    name: string;
  } | null>(null);
  const [attachErr, setAttachErr] = useState<string | null>(null);
  const [callGateNotice, setCallGateNotice] = useState<string | null>(null);
  const [groupSfuOpen, setGroupSfuOpen] = useState(false);

  // Voice note recording state
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const voiceStreamRef = useRef<MediaStream | null>(null);

  // New chat modal state
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [isGroup, setIsGroup] = useState(false);
  const [selectedPeers, setSelectedPeers] = useState<string[]>([]);

  const lastTypingPingRef = useRef<number>(0);
  const typingClearTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.peerHandle || '').toLowerCase().includes(q) ||
        (c.peerCountry || '').toLowerCase().includes(q) ||
        (c.lastMessageText || '').toLowerCase().includes(q)
    );
  }, [conversations, convSearch]);

  useEffect(() => {
    if (externalActiveConvId) {
      setActiveConvId(externalActiveConvId);
      setMobileShowThread(true);
      onSelectConversation(externalActiveConvId);
    }
  }, [externalActiveConvId, onSelectConversation]);

  useEffect(() => {
    if (!activeConvId && conversations.length > 0) {
      setActiveConvId(conversations[0].id);
    }
  }, [conversations, activeConvId]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || conversations[0];
  const messages = useMemo(
    () => (activeConv ? messagesByConv[activeConv.id] || [] : []),
    [activeConv, messagesByConv]
  );

  // Mark conversation read when opened or when new message arrives
  useEffect(() => {
    if (!activeConv || activeConv.isShowcase || !currentUserId) return;
    const myLastRead = activeConv.readBy?.[currentUserId] || 0;
    const latestMsg = messages[messages.length - 1];
    const latestMs =
      ((latestMsg?.createdAt as { seconds?: number } | undefined)?.seconds || 0) * 1000;
    if (messages.length > 0 && myLastRead < latestMs) {
      void onMarkConvRead(activeConv);
    }
  }, [activeConv, messages, currentUserId, onMarkConvRead]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConv?.id]);

  useEffect(() => {
    if (!recordingVoice) return;
    const timer = window.setInterval(() => setVoiceSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recordingVoice]);

  const stopVoiceStream = () => {
    voiceStreamRef.current?.getTracks().forEach((t) => t.stop());
    voiceStreamRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopVoiceStream();
      if (typingClearTimerRef.current) window.clearTimeout(typingClearTimerRef.current);
    };
  }, []);

  const handleOpenConv = (convId: string) => {
    setActiveConvId(convId);
    setMobileShowThread(true);
    setPendingAttachment(null);
    setAttachErr(null);
    setCallGateNotice(null);
    onSelectConversation(convId);
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!activeConv || activeConv.isShowcase || !currentUserId) return;
    const now = Date.now();
    if (value.trim() && now - lastTypingPingRef.current > 2200) {
      lastTypingPingRef.current = now;
      void onSetTyping(activeConv, true);
    }
    if (typingClearTimerRef.current) window.clearTimeout(typingClearTimerRef.current);
    typingClearTimerRef.current = window.setTimeout(() => {
      void onSetTyping(activeConv, false);
    }, 3500);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv) return;
    if (!draft.trim() && !pendingAttachment) return;

    const text =
      draft.trim() ||
      (pendingAttachment?.kind === 'voice_note'
        ? 'Sent a voice note'
        : pendingAttachment?.kind === 'photo'
        ? 'Shared a photo'
        : pendingAttachment?.kind === 'video'
        ? 'Shared a video'
        : `Shared document: ${pendingAttachment?.name || 'file'}`);

    const kind: MessageKind = pendingAttachment ? pendingAttachment.kind : 'text';
    const attachment = pendingAttachment
      ? { url: pendingAttachment.url, name: pendingAttachment.name }
      : undefined;

    setDraft('');
    setPendingAttachment(null);
    setAttachMenuOpen(false);
    setAttachErr(null);

    if (typingClearTimerRef.current) window.clearTimeout(typingClearTimerRef.current);
    if (!activeConv.isShowcase && currentUserId) {
      void onSetTyping(activeConv, false);
    }

    await onSendMessage(activeConv, text, kind, attachment);
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachErr(null);
    try {
      const url = await compressImageToDataUrl(file, 880, 180000);
      setPendingAttachment({ kind: 'photo', url, name: file.name.slice(0, 100) });
      setAttachMenuOpen(false);
    } catch (err) {
      setAttachErr(err instanceof Error ? err.message : 'Unable to attach photo.');
    }
  };

  const handlePickVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachErr(null);
    try {
      const url = await readShortVideoToDataUrl(file);
      setPendingAttachment({ kind: 'video', url, name: file.name.slice(0, 100) });
      setAttachMenuOpen(false);
    } catch (err) {
      setAttachErr(err instanceof Error ? err.message : 'Unable to attach video.');
    }
  };

  const handlePickDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachErr(null);
    try {
      const url = await readDocumentToDataUrl(file);
      setPendingAttachment({ kind: 'document', url, name: file.name.slice(0, 100) });
      setAttachMenuOpen(false);
    } catch (err) {
      setAttachErr(err instanceof Error ? err.message : 'Unable to attach document.');
    }
  };

  const startVoiceRecording = async () => {
    setAttachErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        stopVoiceStream();
        try {
          const url = await readAudioBlobToDataUrl(blob);
          setPendingAttachment({
            kind: 'voice_note',
            url,
            name: `voice-note-${voiceSeconds}s.webm`,
          });
        } catch (err) {
          setAttachErr(err instanceof Error ? err.message : 'Could not encode voice note.');
        }
      };
      mediaRecorderRef.current = recorder;
      setVoiceSeconds(0);
      setRecordingVoice(true);
      recorder.start();
    } catch {
      setAttachErr('Microphone access denied. Enable mic permissions to record voice notes.');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecordingVoice(false);
  };

  const isAcceptedFriendWith = (peerUid: string) =>
    friendRequests.some(
      (r) =>
        r.status === 'accepted' &&
        ((r.fromId === currentUserId && r.toId === peerUid) ||
          (r.fromId === peerUid && r.toId === currentUserId))
    );

  const attemptCallProfile = async (target: PublicProfile | null, mode: 'voice' | 'video') => {
    setCallGateNotice(null);
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const check = canUserCallTarget({
      callerId: currentUserId,
      targetProfile: target,
      isBlockedByMe: Boolean(target && blockedUserIds.has(target.uid)),
      isAcceptedFriend: Boolean(target && isAcceptedFriendWith(target.uid)),
      isFollowingTarget: Boolean(target && followedUserIds.has(target.uid)),
      isTargetFollowingMe: Boolean(target && followerUserIds.has(target.uid)),
    });
    if (!check.allowed || !target) {
      setCallGateNotice(check.reason || 'Unable to start call.');
      return;
    }
    await onStartCall(target, mode);
  };

  const handleConvCallButton = async (mode: 'voice' | 'video') => {
    setCallGateNotice(null);
    if (!activeConv) return;
    if (activeConv.isGroup) {
      setGroupSfuOpen(true);
      return;
    }
    if (activeConv.isShowcase) {
      setCallGateNotice(
        'Demo preview chats cannot place real calls. Tap + above to start a live chat with a registered Koraa member.'
      );
      return;
    }
    const peerId = activeConv.participantIds.find((id) => id !== currentUserId);
    const peerProfile = peerId ? creators.find((c) => c.uid === peerId) || null : null;
    await attemptCallProfile(peerProfile, mode);
  };

  const handleCreateChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const title =
      newTitle.trim() ||
      (selectedPeers.length > 0
        ? creators.find((c) => c.uid === selectedPeers[0])?.displayName || 'New Conversation'
        : 'New Group Chat');
    const createdId = await onCreateConversation({
      title,
      isGroup: isGroup || selectedPeers.length > 1,
      participantIds: selectedPeers,
    });
    setNewChatOpen(false);
    setNewTitle('');
    setSelectedPeers([]);
    if (createdId) {
      handleOpenConv(createdId);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const getPeerProfile = (conv: ConversationItem) => {
    if (conv.isGroup) return null;
    const peerId = conv.participantIds.find((id) => id !== currentUserId);
    return peerId ? creators.find((c) => c.uid === peerId) || null : null;
  };

  const activePeerProfile = activeConv ? getPeerProfile(activeConv) : null;
  const activeBusiness = activeConv?.businessId
    ? businessAccounts.find((b) => b.id === activeConv.businessId) || null
    : null;

  const activeTypingNames = useMemo(() => {
    if (!activeConv || !activeConv.typingBy) return [];
    const now = Date.now();
    return Object.entries(activeConv.typingBy)
      .filter(([uid, ts]) => uid !== currentUserId && typeof ts === 'number' && now - ts < 5500)
      .map(([uid]) => creators.find((c) => c.uid === uid)?.displayName || 'Someone');
  }, [activeConv, currentUserId, creators]);

  const realCreatorsOnly = useMemo(
    () => creators.filter((c) => c.uid !== currentUserId && !c.uid.startsWith('showcase_')),
    [creators, currentUserId]
  );

  return (
    <div className="koraa-surface rounded-2xl overflow-hidden min-h-[600px] grid grid-cols-1 md:grid-cols-12">
      {/* Conversations List */}
      <aside
        className={`md:col-span-4 border-r border-zinc-200/80 dark:border-white/[0.08] flex flex-col ${
          mobileShowThread ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-zinc-200/80 dark:border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Messages &amp; Calls
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                1-to-1 DMs, group rooms &amp; WebRTC calls
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNewChatOpen(true)}
              aria-label="New message or group"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setSidebarMode('chats')}
              className={`min-h-[36px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                sidebarMode === 'chats'
                  ? 'bg-emerald-700 text-white'
                  : 'koraa-inset text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <span>Chats ({conversations.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarMode('calls')}
              className={`min-h-[36px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                sidebarMode === 'calls'
                  ? 'bg-emerald-700 text-white'
                  : 'koraa-inset text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Calls ({callHistory.length})</span>
            </button>
          </div>

          {sidebarMode === 'chats' && (
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={convSearch}
                onChange={(e) => setConvSearch(e.target.value)}
                placeholder="Search conversations..."
                aria-label="Search conversations"
                className="w-full min-h-[40px] rounded-xl koraa-inset pl-9 pr-3 text-xs text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          )}
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-white/[0.06] overflow-y-auto flex-1">
          {sidebarMode === 'chats' ? (
            filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500">
                No conversations match &ldquo;{convSearch}&rdquo;.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const active = activeConv?.id === conv.id;
                const peer = getPeerProfile(conv);
                const online = !conv.isShowcase && isProfileOnline(peer);

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleOpenConv(conv.id)}
                    className={`w-full min-h-[68px] px-4 py-3 text-left flex items-start gap-3 transition-colors ${
                      active
                        ? 'bg-emerald-50/75 dark:bg-emerald-500/15'
                        : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-full bg-zinc-200 dark:bg-white/10 text-zinc-800 dark:text-zinc-200 flex items-center justify-center text-xs font-bold">
                        {conv.isGroup ? <Users className="w-4 h-4" /> : conv.title.slice(0, 2).toUpperCase()}
                      </div>
                      {online && (
                        <span
                          title="Online now"
                          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-[#0E1218]"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                          {conv.title}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                            conv.isShowcase
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {conv.isShowcase
                            ? 'Demo Preview'
                            : conv.isGroup
                            ? 'Live Group'
                            : 'Live DM'}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {conv.lastMessageText || 'Start messaging'}
                      </p>
                    </div>
                  </button>
                );
              })
            )
          ) : (
            <div className="p-3 space-y-3">
              {callHistory.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-500 space-y-2">
                  <Phone className="w-6 h-6 mx-auto text-zinc-400" />
                  <p>
                    No voice or video calls yet. Open a Live DM with any registered member and tap the Phone or Video button to place a real WebRTC call.
                  </p>
                </div>
              ) : (
                callHistory.map((call) => {
                  const outgoing = call.callerId === currentUserId;
                  const peerId = outgoing ? call.calleeId : call.callerId;
                  const peerName = outgoing ? call.calleeName : call.callerName;
                  const peerProf = creators.find((c) => c.uid === peerId) || null;
                  const missedOrDeclined = call.status === 'declined' || call.status === 'missed';

                  return (
                    <div
                      key={call.id}
                      className="rounded-xl koraa-inset p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            missedOrDeclined
                              ? 'bg-rose-500/15 text-rose-500'
                              : 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {missedOrDeclined ? (
                            <PhoneMissed className="w-4 h-4" />
                          ) : outgoing ? (
                            <PhoneOutgoing className="w-4 h-4" />
                          ) : (
                            <PhoneIncoming className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                            {peerName}
                          </div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {call.mode === 'video' ? 'Video' : 'Voice'} · {call.status}
                            {call.durationSec > 0 ? ` (${formatCallDuration(call.durationSec)})` : ''} ·{' '}
                            {formatTimeInTimezone(call.createdAt, userTimezone, 'Recent')}
                          </div>
                        </div>
                      </div>

                      {peerProf && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void attemptCallProfile(peerProf, 'voice')}
                            aria-label={`Voice call ${peerName}`}
                            className="min-h-[34px] min-w-[34px] rounded-lg border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-700 dark:text-zinc-300"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void attemptCallProfile(peerProf, 'video')}
                            aria-label={`Video call ${peerName}`}
                            className="min-h-[34px] min-w-[34px] rounded-lg border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-700 dark:text-zinc-300"
                          >
                            <Video className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {realCreatorsOnly.length > 0 && (
                <div className="pt-2 border-t border-zinc-200/80 dark:border-white/[0.08] space-y-2">
                  <div className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                    Quick Call Registered Members
                  </div>
                  {realCreatorsOnly.slice(0, 5).map((member) => (
                    <div
                      key={member.uid}
                      className="rounded-xl koraa-inset px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {member.displayName}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          @{member.handle} · {member.country}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void attemptCallProfile(member, 'voice')}
                          className="min-h-[34px] px-2.5 rounded-lg bg-emerald-700 text-white font-semibold"
                        >
                          Voice
                        </button>
                        <button
                          type="button"
                          onClick={() => void attemptCallProfile(member, 'video')}
                          className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                        >
                          Video
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Active Chat Thread */}
      <section
        className={`md:col-span-8 flex flex-col h-[600px] ${
          mobileShowThread ? 'flex' : 'hidden md:flex'
        }`}
      >
        {activeConv ? (
          <>
            <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  aria-label="Back to conversations"
                  className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 truncate">
                      {activeConv.title}
                    </h2>
                    {!activeConv.isShowcase && isProfileOnline(activePeerProfile) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Online
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    {activeTypingNames.length > 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        {activeTypingNames.join(', ')} {activeTypingNames.length > 1 ? 'are' : 'is'} typing...
                      </span>
                    ) : (
                      <>
                        {activeConv.isShowcase ? 'Demo Preview (Local UI) · ' : 'Live Firestore · '}
                        {activeConv.peerHandle || `${activeConv.participantIds.length} participants`} ·{' '}
                        {activePeerProfile?.country || activeConv.peerCountry || 'Global'}
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleConvCallButton('voice')}
                  aria-label="Start voice call"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleConvCallButton('video')}
                  aria-label="Start video call"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
                >
                  <Video className="w-4 h-4" />
                </button>
              </div>
            </div>

            {callGateNotice && (
              <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/35 border-b border-rose-200/80 dark:border-rose-900/50 text-[11px] text-rose-900 dark:text-rose-200 flex items-center justify-between gap-2">
                <span>{callGateNotice}</span>
                <button
                  type="button"
                  onClick={() => setCallGateNotice(null)}
                  className="font-semibold underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {activeBusiness && (
              <div className="px-4 py-2 bg-emerald-50/80 dark:bg-emerald-950/30 border-b border-emerald-200/80 dark:border-emerald-900/50 text-[11px] text-emerald-950 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span className="font-semibold truncate">{activeBusiness.name}</span>
                  {activeBusiness.verificationStatus === 'verified' && (
                    <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                  <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300">
                    <Clock className="w-3 h-3" />
                    {activeBusiness.openingHours || 'Mon–Sat 09:00–18:00'} ({activeBusiness.timezone})
                  </span>
                </div>
                {currentUserId === activeBusiness.ownerId &&
                  activeBusiness.autoReplyEnabled &&
                  activeBusiness.autoReplyMessage && (
                    <button
                      type="button"
                      onClick={() =>
                        void onSendMessage(
                          activeConv,
                          `[Auto-Reply] ${activeBusiness.autoReplyMessage}`,
                          'text'
                        )
                      }
                      className="min-h-[28px] px-2.5 rounded-lg bg-emerald-700 text-white font-semibold shrink-0"
                    >
                      Send Auto-Reply
                    </button>
                  )}
              </div>
            )}

            {activeConv.isShowcase && (
              <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200/80 dark:border-amber-900/50 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <Info className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Demo preview only — messages here are stored locally in this session and are not delivered to real people. Tap <strong>+</strong> to start a live Firestore chat with a signed-in member.
                </span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F8FA] dark:bg-[#07090D]">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                  No messages yet. Say hello or share a voice note, photo, video, or document.
                </div>
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === currentUserId || m.senderId === 'guest';
                  const msgTimeMs =
                    ((m.createdAt as { seconds?: number } | undefined)?.seconds || 0) * 1000;
                  const readBySomeoneElse =
                    !activeConv.isShowcase &&
                    mine &&
                    Boolean(
                      activeConv.readBy &&
                        Object.entries(activeConv.readBy).some(
                          ([uid, ts]) => uid !== currentUserId && ts >= msgTimeMs && msgTimeMs > 0
                        )
                    );

                  const formattedTime = formatTimeInTimezone(
                    m.createdAt,
                    userTimezone,
                    m.timeLabel
                  );

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-zinc-400 mb-1 flex items-center gap-1.5">
                        <span>
                          {m.senderName} · {formattedTime}
                        </span>
                      </span>
                      <div className="flex items-end gap-1.5 max-w-[85%]">
                        {mine && !activeConv.isShowcase && (
                          <button
                            type="button"
                            onClick={() => void onDeleteMessage(activeConv, m)}
                            aria-label="Delete message"
                            title="Delete message"
                            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-500 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <div
                          className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed space-y-2 ${
                            mine
                              ? 'bg-emerald-700 text-white'
                              : 'koraa-surface text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {m.kind === 'photo' && m.attachmentUrl && (
                            <img
                              src={m.attachmentUrl}
                              alt={m.attachmentName || 'Shared photo'}
                              className="rounded-xl max-h-56 w-auto object-cover"
                            />
                          )}

                          {m.kind === 'video' && m.attachmentUrl && (
                            <video
                              src={m.attachmentUrl}
                              controls
                              playsInline
                              className="rounded-xl max-h-56 w-full bg-black"
                            />
                          )}

                          {m.kind === 'voice_note' && m.attachmentUrl && (
                            <div className="space-y-1">
                              <audio controls src={m.attachmentUrl} className="max-w-[230px] h-9" />
                            </div>
                          )}

                          {m.kind === 'document' && m.attachmentUrl && (
                            <a
                              href={m.attachmentUrl}
                              download={m.attachmentName || 'koraa-document'}
                              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                                mine
                                  ? 'bg-white/15 hover:bg-white/25 text-white'
                                  : 'bg-zinc-100 dark:bg-white/10 text-zinc-900 dark:text-zinc-100'
                              }`}
                            >
                              <FileText className="w-4 h-4 shrink-0" />
                              <span className="truncate max-w-[160px]">
                                {m.attachmentName || 'Document'}
                              </span>
                              <Download className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          )}

                          <div>{m.text}</div>

                          {mine && !activeConv.isShowcase && (
                            <div className="flex items-center justify-end gap-1 text-[10px] opacity-80">
                              {readBySomeoneElse ? (
                                <>
                                  <CheckCheck className="w-3 h-3" />
                                  <span>Read</span>
                                </>
                              ) : (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Sent</span>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Attachment preview / error */}
            {(pendingAttachment || attachErr) && (
              <div className="px-3 py-2 border-t border-zinc-200/80 dark:border-white/[0.08] koraa-inset flex items-center justify-between gap-2 text-xs">
                {attachErr ? (
                  <span className="text-rose-600 dark:text-rose-400">{attachErr}</span>
                ) : pendingAttachment ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400 capitalize">
                      {pendingAttachment.kind.replace('_', ' ')}:
                    </span>
                    <span className="truncate text-zinc-700 dark:text-zinc-300">
                      {pendingAttachment.name}
                    </span>
                    {pendingAttachment.kind === 'voice_note' && (
                      <audio controls src={pendingAttachment.url} className="h-8 max-w-[160px]" />
                    )}
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setPendingAttachment(null);
                    setAttachErr(null);
                  }}
                  className="text-zinc-500 hover:text-zinc-800 px-2 py-1"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Attachment Tray */}
            {attachMenuOpen && (
              <div className="px-3 py-2.5 border-t border-zinc-200/80 dark:border-white/[0.08] flex flex-wrap items-center gap-2 bg-zinc-50 dark:bg-[#10141D]">
                <label className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white dark:hover:bg-white/10">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Photo</span>
                  <input type="file" accept="image/*" onChange={handlePickPhoto} className="hidden" />
                </label>

                <label className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white dark:hover:bg-white/10">
                  <Film className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Video (&le;550KB)</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={handlePickVideo}
                    className="hidden"
                  />
                </label>

                <label className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-white dark:hover:bg-white/10">
                  <FileText className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Document (&le;500KB)</span>
                  <input
                    type="file"
                    accept=".pdf,.txt,.csv,.doc,.docx,.md,.json"
                    onChange={handlePickDocument}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-zinc-200/80 dark:border-white/[0.08] flex items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => setAttachMenuOpen((v) => !v)}
                aria-label="Attach photo, video, or document"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
              >
                <Paperclip className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={recordingVoice ? stopVoiceRecording : startVoiceRecording}
                aria-label={recordingVoice ? 'Stop voice note' : 'Record voice note'}
                className={`min-h-[44px] px-2.5 flex items-center justify-center gap-1 rounded-xl border text-xs font-semibold ${
                  recordingVoice
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {recordingVoice ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span className="font-mono-tabular">{formatTimer(voiceSeconds)}</span>
                  </>
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <input
                type="text"
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                maxLength={1000}
                placeholder={
                  activeConv.isShowcase
                    ? 'Type a demo preview message...'
                    : 'Message, or attach voice/media...'
                }
                className="flex-1 min-h-[44px] rounded-xl koraa-inset px-3.5 text-sm text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-sm text-zinc-500">
            Select or create a conversation to start chatting.
          </div>
        )}
      </section>

      {/* New Chat / Group Modal */}
      {newChatOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                New Live Conversation
              </h3>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateChat} className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsGroup(false)}
                  className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold ${
                    !isGroup
                      ? 'bg-emerald-700 text-white'
                      : 'border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  Direct Message
                </button>
                <button
                  type="button"
                  onClick={() => setIsGroup(true)}
                  className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold ${
                    isGroup
                      ? 'bg-emerald-700 text-white'
                      : 'border border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  Group Chat
                </button>
              </div>

              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                maxLength={100}
                placeholder={isGroup ? 'Group name (e.g. Abuja Creators)' : 'Chat title'}
                className="w-full min-h-[44px] rounded-xl koraa-inset px-3 text-sm text-zinc-950 dark:text-zinc-100"
              />

              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Registered Koraa Members (Real Accounts):
                </p>
                {realCreatorsOnly.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-2">
                    No other registered accounts found yet. Invite another user to sign in on Koraa, or create a personal group room.
                  </p>
                ) : (
                  realCreatorsOnly.map((c) => {
                    const picked = selectedPeers.includes(c.uid);
                    const online = isProfileOnline(c);
                    return (
                      <button
                        key={c.uid}
                        type="button"
                        onClick={() =>
                          setSelectedPeers((prev) =>
                            picked ? prev.filter((id) => id !== c.uid) : [...prev, c.uid]
                          )
                        }
                        className={`w-full min-h-[44px] px-3 rounded-xl border text-left text-xs font-medium flex items-center justify-between ${
                          picked
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                            : 'border-zinc-200 dark:border-white/10 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {online && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />}
                          <span className="truncate">
                            {c.displayName} (@{c.handle})
                          </span>
                        </span>
                        <span>{picked ? 'Selected' : 'Add'}</span>
                      </button>
                    );
                  })
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                {currentUserId ? 'Create Live Chat' : 'Sign in to Create'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Group Calling External SFU Requirement Modal */}
      {groupSfuOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Group Voice &amp; Video Calls
              </h3>
              <button
                type="button"
                onClick={() => setGroupSfuOpen(false)}
                aria-label="Close group call notice"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              1-to-1 voice and video calling is active today via WebRTC + Firestore signaling. Multi-participant group video rooms require an external Media SFU server (<strong>LiveKit</strong>, <strong>Agora</strong>, or <strong>Cloudflare Calls</strong>) with token issuance so mobile phones don&apos;t upload N separate video streams.
            </p>
            <button
              type="button"
              onClick={() => setGroupSfuOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-emerald-700 text-white text-xs font-semibold"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
