import React, { useEffect, useRef, useState } from 'react';
import {
  FlipHorizontal2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  ShieldAlert,
  ShieldBan,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CallSessionItem } from '../types';
import { formatCallDuration } from '../lib/liveAndCalls';

interface CallSessionOverlayProps {
  activeCall: CallSessionItem | null;
  currentUserId: string | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  rtcState: RTCPeerConnectionState | 'idle';
  permissionError: string | null;
  micMuted: boolean;
  camEnabled: boolean;
  facingMode: 'user' | 'environment';
  onAcceptCall: (call: CallSessionItem) => Promise<void>;
  onDeclineCall: (call: CallSessionItem) => Promise<void>;
  onEndCall: (call: CallSessionItem, durationSec: number) => Promise<void>;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onSwitchCamera: () => Promise<void>;
  onBlockUser: (targetUid: string) => Promise<void>;
  onReportCall: (call: CallSessionItem, reason: string) => Promise<void>;
}

export const CallSessionOverlay: React.FC<CallSessionOverlayProps> = ({
  activeCall,
  currentUserId,
  localStream,
  remoteStream,
  rtcState,
  permissionError,
  micMuted,
  camEnabled,
  facingMode,
  onAcceptCall,
  onDeclineCall,
  onEndCall,
  onToggleMic,
  onToggleCam,
  onSwitchCamera,
  onBlockUser,
  onReportCall,
}) => {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [speakerMode, setSpeakerMode] = useState<'speaker' | 'earpiece'>('speaker');
  const [audioOutputNotice, setAudioOutputNotice] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportSent, setReportSent] = useState(false);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream || null;
    }
  }, [localStream, activeCall?.id]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream || null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream || null;
    }
  }, [remoteStream, activeCall?.id]);

  useEffect(() => {
    if (!activeCall || activeCall.status !== 'accepted') {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [activeCall?.id, activeCall?.status]);

  if (!activeCall || !currentUserId) return null;

  const isCaller = activeCall.callerId === currentUserId;
  const peerId = isCaller ? activeCall.calleeId : activeCall.callerId;
  const peerName = isCaller ? activeCall.calleeName : activeCall.callerName;
  const peerHandle = isCaller ? activeCall.calleeHandle : activeCall.callerHandle;
  const isIncomingRinging = !isCaller && activeCall.status === 'ringing';
  const hasRemoteTracks = Boolean(remoteStream && remoteStream.getTracks().length > 0);
  const hasRemoteVideo = Boolean(remoteStream && remoteStream.getVideoTracks().length > 0);

  const handleToggleSpeaker = async () => {
    const nextMode = speakerMode === 'speaker' ? 'earpiece' : 'speaker';
    setSpeakerMode(nextMode);
    setAudioOutputNotice(null);

    const mediaEl = (activeCall.mode === 'video'
      ? remoteVideoRef.current
      : remoteAudioRef.current) as (HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> }) | null;

    if (mediaEl && typeof mediaEl.setSinkId === 'function' && navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const outputs = devices.filter((d) => d.kind === 'audiooutput');
        if (outputs.length > 1) {
          const target = nextMode === 'speaker' ? outputs[outputs.length - 1] : outputs[0];
          await mediaEl.setSinkId(target.deviceId);
          setAudioOutputNotice(`Audio routed to: ${target.label || nextMode}`);
          return;
        }
      } catch {
        // Ignore browser sink denial and show OS notice
      }
    }
    setAudioOutputNotice(
      nextMode === 'speaker'
        ? 'Speaker output preference active. Some mobile browsers route audio via your phone OS control.'
        : 'Standard earpiece / headset output preference active.'
    );
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    await onReportCall(activeCall, reportReason.trim());
    setReportReason('');
    setReportOpen(false);
    setReportSent(true);
  };

  const statusText = (() => {
    if (isIncomingRinging) {
      return `Incoming ${activeCall.mode === 'video' ? 'video' : 'voice'} call...`;
    }
    if (activeCall.status === 'ringing') {
      return 'Calling · Waiting for answer...';
    }
    if (activeCall.status === 'accepted') {
      if (rtcState === 'connected') {
        return `Connected · ${formatCallDuration(elapsedSec)}`;
      }
      if (rtcState === 'connecting' || rtcState === 'new') {
        return `Connecting WebRTC · ${formatCallDuration(elapsedSec)}`;
      }
      if (rtcState === 'failed' || rtcState === 'disconnected') {
        return `Connection interrupted (NAT/TURN may be required) · ${formatCallDuration(elapsedSec)}`;
      }
      return `In call · ${formatCallDuration(elapsedSec)}`;
    }
    return `Call ${activeCall.status}`;
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${activeCall.mode === 'video' ? 'Video' : 'Voice'} call with ${peerName}`}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#0D1118] border border-white/15 text-white p-5 sm:p-6 space-y-5 shadow-2xl">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              {activeCall.mode === 'video' ? (
                <Video className="w-3.5 h-3.5" />
              ) : (
                <Phone className="w-3.5 h-3.5" />
              )}
              <span>{statusText}</span>
            </div>
            <h2 className="font-display text-xl font-bold truncate mt-0.5">{peerName}</h2>
            <p className="text-xs text-zinc-400 truncate">@{peerHandle}</p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              title="Report call safety issue"
              aria-label="Report call"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center"
            >
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            </button>
            <button
              type="button"
              onClick={async () => {
                await onBlockUser(peerId);
                if (isIncomingRinging) {
                  await onDeclineCall(activeCall);
                } else {
                  await onEndCall(activeCall, elapsedSec);
                }
              }}
              title="Block caller and end"
              aria-label="Block user"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-rose-950/60 text-rose-400 flex items-center justify-center"
            >
              <ShieldBan className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Report inline box */}
        {reportOpen && (
          <form
            onSubmit={handleReportSubmit}
            className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2 text-left"
          >
            <label className="block text-xs font-semibold text-amber-300">
              Report unwanted call or safety concern
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                minLength={3}
                maxLength={300}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe reason (e.g. spam or harassment)"
                className="flex-1 min-h-[40px] rounded-xl bg-black/50 border border-white/10 px-3 text-xs text-white"
              />
              <button
                type="submit"
                className="min-h-[40px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-semibold text-white"
              >
                Submit
              </button>
            </div>
          </form>
        )}

        {reportSent && (
          <p className="text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-xl px-3 py-2">
            Safety report recorded for owner review.
          </p>
        )}

        {/* Hidden audio sink for voice calls */}
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

        {/* Media Stage */}
        {activeCall.mode === 'video' && !isIncomingRinging ? (
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-black border border-white/10">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${hasRemoteVideo ? 'opacity-100' : 'opacity-0'}`}
            />
            {!hasRemoteVideo && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-4">
                <div className="w-20 h-20 rounded-full bg-emerald-900/50 border border-emerald-500/40 flex items-center justify-center text-2xl font-display font-bold">
                  {peerName.slice(0, 2).toUpperCase()}
                </div>
                <p className="text-xs text-zinc-400">
                  {hasRemoteTracks
                    ? 'Connected audio stream (remote camera paused)'
                    : 'Waiting for peer video track over WebRTC...'}
                </p>
              </div>
            )}

            {/* Local Self-View PiP */}
            <div className="absolute bottom-3 right-3 w-28 sm:w-32 aspect-[3/4] rounded-xl overflow-hidden border border-white/20 bg-zinc-900 shadow-lg">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                } ${camEnabled && localStream ? 'opacity-100' : 'opacity-20'}`}
              />
              {(!camEnabled || !localStream) && (
                <span className="absolute inset-0 flex items-center justify-center text-[10px] text-zinc-300">
                  Cam Off
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="py-6 flex flex-col items-center justify-center gap-3">
            <div className="w-24 h-24 rounded-full bg-emerald-900/45 border-2 border-emerald-500/60 flex items-center justify-center text-3xl font-display font-bold shadow-lg shadow-emerald-950/50">
              {peerName.slice(0, 2).toUpperCase()}
            </div>
            {isIncomingRinging && (
              <p className="text-xs text-zinc-300 max-w-xs text-center">
                Tap Accept to grant {activeCall.mode === 'video' ? 'camera & microphone' : 'microphone'} access and connect via WebRTC.
              </p>
            )}
          </div>
        )}

        {/* Diagnostic & Permission Messages */}
        {permissionError && (
          <div className="rounded-xl bg-rose-950/60 border border-rose-700/70 p-3 text-xs text-rose-200 leading-relaxed">
            {permissionError}
          </div>
        )}

        {audioOutputNotice && (
          <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-[11px] text-zinc-300">
            {audioOutputNotice}
          </div>
        )}

        {/* Call Controls */}
        {isIncomingRinging ? (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => void onDeclineCall(activeCall)}
              className="min-h-[52px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Decline</span>
            </button>
            <button
              type="button"
              onClick={() => void onAcceptCall(activeCall)}
              className="min-h-[52px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              {activeCall.mode === 'video' ? (
                <Video className="w-4 h-4" />
              ) : (
                <Phone className="w-4 h-4" />
              )}
              <span>Accept Call</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onToggleMic}
              aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
              className={`min-h-[48px] px-4 rounded-2xl flex items-center justify-center gap-1.5 text-xs font-semibold ${
                micMuted ? 'bg-amber-600 text-white' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100'
              }`}
            >
              {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{micMuted ? 'Muted' : 'Mic'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleSpeaker()}
              aria-label="Toggle speaker output"
              className={`min-h-[48px] px-4 rounded-2xl flex items-center justify-center gap-1.5 text-xs font-semibold ${
                speakerMode === 'speaker'
                  ? 'bg-emerald-700/80 text-white'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100'
              }`}
            >
              {speakerMode === 'speaker' ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              <span>{speakerMode === 'speaker' ? 'Speaker' : 'Default'}</span>
            </button>

            {activeCall.mode === 'video' && (
              <>
                <button
                  type="button"
                  onClick={onToggleCam}
                  aria-label={camEnabled ? 'Turn camera off' : 'Turn camera on'}
                  className={`min-h-[48px] px-4 rounded-2xl flex items-center justify-center gap-1.5 text-xs font-semibold ${
                    !camEnabled
                      ? 'bg-amber-600 text-white'
                      : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100'
                  }`}
                >
                  {camEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  <span>{camEnabled ? 'Cam On' : 'Cam Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void onSwitchCamera()}
                  aria-label="Switch front or back camera"
                  className="min-h-[48px] px-4 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 flex items-center justify-center gap-1.5 text-xs font-semibold"
                >
                  <FlipHorizontal2 className="w-4 h-4" />
                  <span>{facingMode === 'user' ? 'Front' : 'Back'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void onEndCall(activeCall, elapsedSec)}
              aria-label="End call"
              className="min-h-[48px] px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <PhoneOff className="w-4 h-4" />
              <span>End</span>
            </button>
          </div>
        )}

        <p className="text-[11px] text-zinc-400 text-center leading-relaxed">
          Real-time signaling via Firestore &amp; browser WebRTC (STUN). Symmetric mobile carrier firewalls require a configured external TURN server (Twilio NTS / coturn) for guaranteed relay.
        </p>
      </div>
    </div>
  );
};
