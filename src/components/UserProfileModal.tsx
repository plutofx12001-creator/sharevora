import React, { useState } from 'react';
import {
  BadgeCheck,
  Check,
  Clock,
  Film,
  MapPin,
  MessageSquare,
  Phone,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { FriendRequestItem, GameScoreItem, PostItem, PublicProfile } from '../types';
import { formatLastSeenLabel, isProfileOnline, isVideoMediaUrl } from '../lib/firebase';
import { computePlayerProgression } from '../lib/gaming';
import { canUserCallTarget } from '../lib/liveAndCalls';
import { SafeImage } from './SafeImage';

interface UserProfileModalProps {
  profile: PublicProfile | null;
  posts: PostItem[];
  scores: GameScoreItem[];
  allProfiles: PublicProfile[];
  isFollowing: boolean;
  isTargetFollowingMe?: boolean;
  isBlockedByMe?: boolean;
  isOwnProfile: boolean;
  friendRequest: FriendRequestItem | null;
  currentUserId: string | null;
  onClose: () => void;
  onToggleFollow: (targetUid: string, targetName: string) => Promise<void>;
  onSendFriendRequest: (target: PublicProfile) => Promise<void>;
  onRespondFriendRequest: (req: FriendRequestItem, status: 'accepted' | 'declined') => Promise<void>;
  onStartDirectMessage: (target: PublicProfile) => Promise<void>;
  onStartCall?: (target: PublicProfile, mode: 'voice' | 'video') => Promise<void>;
  onEditOwnProfile?: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  profile,
  posts,
  scores,
  allProfiles,
  isFollowing,
  isTargetFollowingMe = false,
  isBlockedByMe = false,
  isOwnProfile,
  friendRequest,
  currentUserId,
  onClose,
  onToggleFollow,
  onSendFriendRequest,
  onRespondFriendRequest,
  onStartDirectMessage,
  onStartCall,
  onEditOwnProfile,
}) => {
  const [tab, setTab] = useState<'posts' | 'network'>('posts');
  const [callNotice, setCallNotice] = useState<string | null>(null);

  if (!profile) return null;
  const playerStats = computePlayerProgression(scores, profile.uid);

  const userPosts = posts.filter((p) => p.authorId === profile.uid);
  const online = isProfileOnline(profile);
  const statusLabel = formatLastSeenLabel(profile);
  const isShowcaseUser = profile.uid.startsWith('showcase_');

  const isFriends = friendRequest?.status === 'accepted';
  const incomingPending =
    friendRequest?.status === 'pending' && friendRequest.toId === currentUserId;
  const outgoingPending =
    friendRequest?.status === 'pending' && friendRequest.fromId === currentUserId;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
      <div className="w-full max-w-lg koraa-surface rounded-2xl overflow-hidden max-h-[88vh] flex flex-col">
        {/* Cover Banner */}
        <div className="relative h-32 sm:h-36 bg-gradient-to-br from-emerald-900 via-zinc-900 to-zinc-950 shrink-0">
          {profile.coverUrl && (
            <SafeImage
              src={profile.coverUrl}
              alt={`${profile.displayName} cover`}
              className="w-full h-full object-cover opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/30" />
          <div className="absolute top-3 left-4 right-3 flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-md text-[11px] font-semibold text-white">
              @{profile.handle}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-black/50 backdrop-blur-md text-white hover:bg-black/70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          {/* Avatar + Identity */}
          <div className="flex items-start gap-4 -mt-12 relative z-10">
            <div className="relative shrink-0">
              <div className="w-20 h-20 rounded-full overflow-hidden border-4 border-white dark:border-[#11151E] bg-zinc-200 dark:bg-zinc-800 shadow-lg">
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-full h-full object-cover"
                  fallbackLabel={profile.displayName.slice(0, 2).toUpperCase()}
                />
              </div>
              {online && (
                <span
                  title="Online now"
                  className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-[#11151E]"
                />
              )}
            </div>

            <div className="min-w-0 flex-1 pt-9 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 truncate">
                  {profile.displayName}
                </h2>
                {profile.isVerifiedCreator && (
                  <BadgeCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                )}
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                    online
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      : 'bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {statusLabel}
                </span>
              </div>

              <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 flex-wrap">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {profile.location ? `${profile.location}, ` : ''}
                  {profile.country}
                </span>
                <span>·</span>
                <span>{profile.language}</span>
                {profile.timezone && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {profile.timezone}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
            {profile.bio || 'Koraa community member.'}
          </p>

          <div className="grid grid-cols-3 gap-2 text-center koraa-inset rounded-xl p-3">
            <div>
              <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                {profile.followersCount.toLocaleString()}
              </div>
              <div className="text-[11px] text-zinc-500">Followers</div>
            </div>
            <div>
              <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                {profile.followingCount.toLocaleString()}
              </div>
              <div className="text-[11px] text-zinc-500">Following</div>
            </div>
            <div>
              <div className="text-base font-bold font-mono-tabular text-zinc-950 dark:text-zinc-100">
                {userPosts.length}
              </div>
              <div className="text-[11px] text-zinc-500">Posts</div>
            </div>
          </div>

          <div className="koraa-inset rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              Arena Rank: Lv.{playerStats.level} {playerStats.levelTitle}
            </span>
            <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
              {playerStats.kp.toLocaleString()} KP ·{' '}
              {playerStats.badges.filter((b) => b.earned).length} badges
            </span>
          </div>

          {isOwnProfile ? (
            onEditOwnProfile && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditOwnProfile();
                }}
                className="w-full min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                Edit Profile, Cover &amp; Location
              </button>
            )
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void onToggleFollow(profile.uid, profile.displayName)}
                className={`min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                  isFollowing
                    ? 'bg-zinc-100 dark:bg-white/10 text-zinc-800 dark:text-zinc-200'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                <span>{isFollowing ? 'Following' : 'Follow'}</span>
              </button>

              {!isShowcaseUser && (
                <button
                  type="button"
                  disabled={outgoingPending || isFriends}
                  onClick={() => {
                    if (incomingPending && friendRequest) {
                      void onRespondFriendRequest(friendRequest, 'accepted');
                    } else if (!friendRequest) {
                      void onSendFriendRequest(profile);
                    }
                  }}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 px-2 ${
                    isFriends
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : incomingPending
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : outgoingPending
                      ? 'bg-zinc-100 dark:bg-white/10 text-zinc-500'
                      : 'border border-zinc-200 dark:border-white/10 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/5'
                  }`}
                >
                  {isFriends ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Friends</span>
                    </>
                  ) : incomingPending ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Accept</span>
                    </>
                  ) : outgoingPending ? (
                    <span>Requested</span>
                  ) : (
                    <>
                      <Users className="w-4 h-4" />
                      <span>Add Friend</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  void onStartDirectMessage(profile);
                }}
                className={`min-h-[44px] rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-white/5 ${
                  isShowcaseUser ? 'col-span-2' : ''
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Message</span>
              </button>

              {!isShowcaseUser && onStartCall && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      setCallNotice(null);
                      const check = canUserCallTarget({
                        callerId: currentUserId,
                        targetProfile: profile,
                        isBlockedByMe,
                        isAcceptedFriend: isFriends,
                        isFollowingTarget: isFollowing,
                        isTargetFollowingMe,
                      });
                      if (!check.allowed) {
                        setCallNotice(check.reason || 'Call unavailable.');
                        return;
                      }
                      onClose();
                      await onStartCall(profile, 'voice');
                    }}
                    className="col-span-1 min-h-[40px] rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-white/5"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Voice Call</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setCallNotice(null);
                      const check = canUserCallTarget({
                        callerId: currentUserId,
                        targetProfile: profile,
                        isBlockedByMe,
                        isAcceptedFriend: isFriends,
                        isFollowingTarget: isFollowing,
                        isTargetFollowingMe,
                      });
                      if (!check.allowed) {
                        setCallNotice(check.reason || 'Call unavailable.');
                        return;
                      }
                      onClose();
                      await onStartCall(profile, 'video');
                    }}
                    className="col-span-2 min-h-[40px] rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-white/5"
                  >
                    <Video className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Video Call</span>
                  </button>
                </>
              )}
            </div>
          )}

          {callNotice && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 rounded-xl px-3 py-2">
              {callNotice}
            </p>
          )}

          {/* Profile Content Tabs */}
          <div className="flex items-center gap-2 border-b border-zinc-200/80 dark:border-white/[0.08] pb-2">
            <button
              type="button"
              onClick={() => setTab('posts')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                tab === 'posts'
                  ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              Posts &amp; Videos ({userPosts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('network')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold ${
                tab === 'network'
                  ? 'bg-zinc-950 text-white dark:bg-emerald-600'
                  : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              Network ({allProfiles.length - 1})
            </button>
          </div>

          {tab === 'posts' ? (
            <div className="space-y-3">
              {userPosts.length === 0 ? (
                <p className="text-xs text-zinc-400">No public posts yet.</p>
              ) : (
                userPosts.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-zinc-200 dark:border-white/10 p-3 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>
                        {p.category} · {p.kind === 'short' ? 'Short Video' : 'Post'}
                      </span>
                      <span>
                        {p.likesCount} likes · {p.commentsCount} comments
                      </span>
                    </div>
                    <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">{p.caption}</p>
                    {p.mediaUrl && (
                      <div className="rounded-lg overflow-hidden max-h-40 bg-zinc-100 dark:bg-black">
                        {isVideoMediaUrl(p.mediaUrl) ? (
                          <div className="p-3 flex items-center gap-2 text-zinc-400">
                            <Film className="w-4 h-4 text-emerald-500" />
                            <span>Video clip attached</span>
                          </div>
                        ) : (
                          <SafeImage
                            src={p.mediaUrl}
                            alt={p.caption.slice(0, 60)}
                            className="w-full h-36 object-cover"
                          />
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {allProfiles
                .filter((p) => p.uid !== profile.uid)
                .slice(0, 6)
                .map((peer) => (
                  <div
                    key={peer.uid}
                    className="flex items-center justify-between gap-2 rounded-xl koraa-inset px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {peer.displayName}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        @{peer.handle} · {peer.country}
                      </div>
                    </div>
                    <span className="text-[11px] text-zinc-400 shrink-0">
                      {peer.followersCount.toLocaleString()} followers
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
