import { CallPrivacyLevel, PublicProfile } from '../types';

export const LIVESTREAM_CATEGORIES = [
  'All',
  'Music & Culture',
  'Tech & Creators',
  'Gaming',
  'Comedy & Talk',
  'Fashion & Lifestyle',
  'Business & Learning',
] as const;

export const LIVESTREAM_FORM_CATEGORIES = LIVESTREAM_CATEGORIES.slice(1);

export type VirtualGiftIconKey =
  | 'sparkles'
  | 'flame'
  | 'crown'
  | 'music'
  | 'gem'
  | 'trophy';

export interface VirtualGiftDefinition {
  id: string;
  name: string;
  displayPoints: number;
  iconKey: VirtualGiftIconKey;
  accentClass: string;
  description: string;
  isDemo: true;
  nonCashLabel: string;
}

export const VIRTUAL_GIFTS: VirtualGiftDefinition[] = [
  {
    id: 'kora-spark',
    name: 'Kora Spark',
    displayPoints: 25,
    iconKey: 'sparkles',
    accentClass: 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    description: 'Bright opening cheer for live creators',
    isDemo: true,
    nonCashLabel: 'Demo Virtual Gift (Non-Cash)',
  },
  {
    id: 'lagos-flame',
    name: 'Lagos Flame',
    displayPoints: 100,
    iconKey: 'flame',
    accentClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    description: 'Boost energy when the live session heats up',
    isDemo: true,
    nonCashLabel: 'Demo Virtual Gift (Non-Cash)',
  },
  {
    id: 'palm-crown',
    name: 'Palm Crown',
    displayPoints: 250,
    iconKey: 'crown',
    accentClass: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30',
    description: 'Spotlight badge for standout hosts',
    isDemo: true,
    nonCashLabel: 'Demo Virtual Gift (Non-Cash)',
  },
  {
    id: 'acoustic-gold',
    name: 'Acoustic Gold',
    displayPoints: 500,
    iconKey: 'music',
    accentClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    description: 'Celebrate live music, vocals, and studio sets',
    isDemo: true,
    nonCashLabel: 'Demo Virtual Gift (Non-Cash)',
  },
  {
    id: 'victoria-gem',
    name: 'Victoria Gem',
    displayPoints: 1000,
    iconKey: 'gem',
    accentClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    description: 'Rare supporter crest during broadcasts',
    isDemo: true,
    nonCashLabel: 'Demo Virtual Gift (Non-Cash)',
  },
  {
    id: 'global-trophy',
    name: 'Global Stage Trophy',
    displayPoints: 2500,
    iconKey: 'trophy',
    accentClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    description: 'Top-tier celebration trophy for special nights',
    isDemo: true,
    nonCashLabel: 'Demo Virtual Gift (Non-Cash)',
  },
];

export const CALL_PRIVACY_OPTIONS: {
  value: CallPrivacyLevel;
  label: string;
  description: string;
}[] = [
  {
    value: 'everyone',
    label: 'Everyone on Koraa',
    description: 'Any signed-in non-blocked member can ring you.',
  },
  {
    value: 'followers_and_friends',
    label: 'Followers & Friends',
    description: 'Only people you follow, who follow you, or accepted friends can call.',
  },
  {
    value: 'friends_only',
    label: 'Accepted Friends Only',
    description: 'Only mutual accepted friends can start voice or video calls.',
  },
  {
    value: 'nobody',
    label: 'No One (Calls Disabled)',
    description: 'All incoming voice and video call requests are blocked.',
  },
];

export function canUserCallTarget(input: {
  callerId: string | null;
  targetProfile: PublicProfile | null;
  isBlockedByMe: boolean;
  isAcceptedFriend: boolean;
  isFollowingTarget: boolean;
  isTargetFollowingMe: boolean;
}): { allowed: boolean; reason?: string } {
  if (!input.callerId) {
    return {
      allowed: false,
      reason: 'Sign in with a verified account to place real voice or video calls.',
    };
  }
  if (!input.targetProfile) {
    return {
      allowed: false,
      reason: 'Select a real registered Koraa member to call.',
    };
  }
  if (input.targetProfile.uid === input.callerId) {
    return {
      allowed: false,
      reason: 'You cannot start a call with your own account.',
    };
  }
  if (input.targetProfile.uid.startsWith('showcase_')) {
    return {
      allowed: false,
      reason:
        'Demo showcase profiles cannot receive live calls. Select a real signed-in Koraa member from Conversations or Friends.',
    };
  }
  if (input.isBlockedByMe) {
    return {
      allowed: false,
      reason: 'You blocked this account. Unblock them in Profile & Safety before calling.',
    };
  }

  const privacy = input.targetProfile.callPrivacy || 'everyone';
  if (privacy === 'nobody') {
    return {
      allowed: false,
      reason: `${input.targetProfile.displayName} has turned off incoming calls in Call Privacy settings.`,
    };
  }
  if (privacy === 'friends_only' && !input.isAcceptedFriend) {
    return {
      allowed: false,
      reason: `${input.targetProfile.displayName} only accepts calls from accepted friends.`,
    };
  }
  if (
    privacy === 'followers_and_friends' &&
    !input.isAcceptedFriend &&
    !input.isFollowingTarget &&
    !input.isTargetFollowingMe
  ) {
    return {
      allowed: false,
      reason: `${input.targetProfile.displayName} only accepts calls from followers or friends.`,
    };
  }

  return { allowed: true };
}

export function mapMediaPermissionError(err: unknown, mode: 'audio' | 'video'): string {
  const errName =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name || '')
      : '';
  const deviceLabel = mode === 'video' ? 'camera and microphone' : 'microphone';

  if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
    return `Permission to access your ${deviceLabel} was denied. Open browser/Android site permissions, allow ${deviceLabel} access, and try again.`;
  }
  if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
    return `No ${deviceLabel} hardware was detected on this device.`;
  }
  if (errName === 'NotReadableError' || errName === 'TrackStartError') {
    return `Your ${deviceLabel} is currently busy in another app or tab. Close the other app and retry.`;
  }
  if (errName === 'SecurityError') {
    return `Secure HTTPS context is required before the browser can access your ${deviceLabel}.`;
  }
  if (errName === 'OverconstrainedError') {
    return `Requested camera mode is unavailable on this device. Switching to default ${deviceLabel}.`;
  }
  return `Unable to initialize ${deviceLabel} in this browser preview. Verify permissions and try again.`;
}

export async function requestUserMediaStream(options: {
  audio: boolean;
  video: boolean;
  facingMode?: 'user' | 'environment';
}): Promise<{ stream: MediaStream | null; error: string | null }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      error: 'WebRTC camera/microphone APIs are unavailable in this browser environment.',
    };
  }

  const modeLabel: 'audio' | 'video' = options.video ? 'video' : 'audio';
  try {
    const constraints: MediaStreamConstraints = {
      audio: options.audio,
      video: options.video
        ? {
            facingMode: options.facingMode || 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }
        : false,
    };
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    return { stream, error: null };
  } catch (firstErr) {
    const errName =
      firstErr && typeof firstErr === 'object' && 'name' in firstErr
        ? String((firstErr as { name?: unknown }).name || '')
        : '';
    if (options.video && errName === 'OverconstrainedError') {
      try {
        const fallback = await navigator.mediaDevices.getUserMedia({
          audio: options.audio,
          video: true,
        });
        return { stream: fallback, error: null };
      } catch (fallbackErr) {
        return {
          stream: null,
          error: mapMediaPermissionError(fallbackErr, modeLabel),
        };
      }
    }
    return {
      stream: null,
      error: mapMediaPermissionError(firstErr, modeLabel),
    };
  }
}

export const DEFAULT_RTC_CONFIGURATION: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function createWebRtcPeerConnection(callbacks: {
  onIceCandidate: (candidate: RTCIceCandidate) => void;
  onRemoteStream: (stream: MediaStream) => void;
  onConnectionStateChange?: (state: RTCPeerConnectionState) => void;
}): RTCPeerConnection {
  const pc = new RTCPeerConnection(DEFAULT_RTC_CONFIGURATION);
  const remoteStream = new MediaStream();

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      callbacks.onIceCandidate(event.candidate);
    }
  };

  pc.ontrack = (event) => {
    if (event.streams && event.streams[0]) {
      event.streams[0].getTracks().forEach((track) => {
        if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
          remoteStream.addTrack(track);
        }
      });
    } else if (event.track) {
      remoteStream.addTrack(event.track);
    }
    callbacks.onRemoteStream(remoteStream);
  };

  pc.onconnectionstatechange = () => {
    callbacks.onConnectionStateChange?.(pc.connectionState);
  };

  return pc;
}

export function formatCallDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}
