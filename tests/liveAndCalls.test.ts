import assert from 'node:assert/strict';
import {
  CALL_PRIVACY_OPTIONS,
  LIVESTREAM_CATEGORIES,
  LIVESTREAM_FORM_CATEGORIES,
  VIRTUAL_GIFTS,
  canUserCallTarget,
  formatCallDuration,
  mapMediaPermissionError,
} from '../src/lib/liveAndCalls';
import { PublicProfile } from '../src/types';

function makeProfile(overrides: Partial<PublicProfile> = {}): PublicProfile {
  return {
    uid: 'user_target_1',
    displayName: 'Tunde Adebayo',
    handle: 'tunde.lagos',
    bio: 'Creator',
    avatarUrl: '',
    country: 'Nigeria',
    location: 'Lagos',
    language: 'English',
    accountType: 'creator',
    visibility: 'public',
    followersCount: 10,
    followingCount: 5,
    isVerifiedCreator: false,
    callPrivacy: 'everyone',
    ...overrides,
  };
}

// 1. Call privacy & safety gating
assert.equal(
  canUserCallTarget({
    callerId: null,
    targetProfile: makeProfile(),
    isBlockedByMe: false,
    isAcceptedFriend: false,
    isFollowingTarget: false,
    isTargetFollowingMe: false,
  }).allowed,
  false,
  'Signed-out callers must be blocked'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile({ uid: 'user_me' }),
    isBlockedByMe: false,
    isAcceptedFriend: false,
    isFollowingTarget: false,
    isTargetFollowingMe: false,
  }).allowed,
  false,
  'Self-calling must be blocked'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile({ uid: 'showcase_1' }),
    isBlockedByMe: false,
    isAcceptedFriend: true,
    isFollowingTarget: true,
    isTargetFollowingMe: true,
  }).allowed,
  false,
  'Showcase profiles cannot receive live calls'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile(),
    isBlockedByMe: true,
    isAcceptedFriend: true,
    isFollowingTarget: true,
    isTargetFollowingMe: true,
  }).allowed,
  false,
  'Blocked users cannot be called'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile({ callPrivacy: 'nobody' }),
    isBlockedByMe: false,
    isAcceptedFriend: true,
    isFollowingTarget: true,
    isTargetFollowingMe: true,
  }).allowed,
  false,
  'callPrivacy=nobody blocks everyone'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile({ callPrivacy: 'friends_only' }),
    isBlockedByMe: false,
    isAcceptedFriend: false,
    isFollowingTarget: true,
    isTargetFollowingMe: true,
  }).allowed,
  false,
  'callPrivacy=friends_only blocks non-friends even if following'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile({ callPrivacy: 'friends_only' }),
    isBlockedByMe: false,
    isAcceptedFriend: true,
    isFollowingTarget: false,
    isTargetFollowingMe: false,
  }).allowed,
  true,
  'callPrivacy=friends_only allows accepted friends'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile({ callPrivacy: 'followers_and_friends' }),
    isBlockedByMe: false,
    isAcceptedFriend: false,
    isFollowingTarget: false,
    isTargetFollowingMe: false,
  }).allowed,
  false,
  'callPrivacy=followers_and_friends blocks strangers'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile({ callPrivacy: 'followers_and_friends' }),
    isBlockedByMe: false,
    isAcceptedFriend: false,
    isFollowingTarget: false,
    isTargetFollowingMe: true,
  }).allowed,
  true,
  'callPrivacy=followers_and_friends allows followers'
);

assert.equal(
  canUserCallTarget({
    callerId: 'user_me',
    targetProfile: makeProfile({ callPrivacy: 'everyone' }),
    isBlockedByMe: false,
    isAcceptedFriend: false,
    isFollowingTarget: false,
    isTargetFollowingMe: false,
  }).allowed,
  true,
  'callPrivacy=everyone allows non-blocked signed-in members'
);

// 2. Media permission error mapping
assert.match(
  mapMediaPermissionError({ name: 'NotAllowedError' }, 'video'),
  /camera and microphone/i
);
assert.match(
  mapMediaPermissionError({ name: 'NotFoundError' }, 'audio'),
  /microphone hardware/i
);
assert.match(
  mapMediaPermissionError({ name: 'NotReadableError' }, 'video'),
  /busy in another app/i
);
assert.match(
  mapMediaPermissionError({ name: 'SecurityError' }, 'audio'),
  /HTTPS/i
);

// 3. Duration formatter
assert.equal(formatCallDuration(-5), '0:00');
assert.equal(formatCallDuration(7), '0:07');
assert.equal(formatCallDuration(125), '2:05');

// 4. Virtual gifts non-cash enforcement & categories
assert.equal(VIRTUAL_GIFTS.length, 6);
for (const gift of VIRTUAL_GIFTS) {
  assert.equal(gift.isDemo, true, `${gift.id} must be explicitly marked isDemo: true`);
  assert.match(gift.nonCashLabel, /Non-Cash/i);
  assert.ok(gift.displayPoints > 0);
}
assert.equal(LIVESTREAM_CATEGORIES[0], 'All');
assert.equal(LIVESTREAM_FORM_CATEGORIES.length, LIVESTREAM_CATEGORIES.length - 1);
assert.equal(CALL_PRIVACY_OPTIONS.length, 4);

console.log('All liveAndCalls unit tests passed!');
