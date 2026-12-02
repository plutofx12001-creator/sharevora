import assert from 'node:assert/strict';
import {
  CURRENCY_CODES,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  createZeroCurrencyMap,
  formatMoney,
  getTranslations,
  isRtlLanguage,
  localizeNotificationMessage,
} from '../src/data/i18n';
import {
  COUNTRIES_CATALOG,
  DEFAULT_NOTIFICATION_PREFS,
  dedupeNotifications,
  formatLocaleDateTime,
  formatLocaleNumber,
  getCountryFlag,
  getCountryMeta,
  isNotificationKindEnabled,
  isValidInternationalPhone,
  normalizeInternationalPhone,
  scorePostForDiscovery,
} from '../src/lib/global';
import {
  HIGH_RISK_THRESHOLD_BY_CURRENCY,
  computeSegregatedLedgerTotals,
} from '../src/lib/wallet';
import { NotificationItem, PostItem, PublicProfile, WalletTransactionItem } from '../src/types';

// 1. i18n completeness across all 12 languages + Arabic RTL + notification templates
assert.equal(LANGUAGE_OPTIONS.length, 12);
assert.equal(isRtlLanguage('ar'), true);
assert.equal(isRtlLanguage('en'), false);
assert.equal(isRtlLanguage('zh'), false);

const englishKeys = Object.keys(TRANSLATIONS.en).filter((k) => k !== 'notifLabels');
const notifKinds = Object.keys(TRANSLATIONS.en.notifLabels) as Array<NotificationItem['kind']>;

for (const opt of LANGUAGE_OPTIONS) {
  const bundle = getTranslations(opt.code);
  for (const key of englishKeys) {
    const val = (bundle as unknown as Record<string, unknown>)[key];
    assert.equal(typeof val, 'string', `Missing key "${key}" in language "${opt.code}"`);
    assert.ok((val as string).trim().length > 0, `Empty key "${key}" in language "${opt.code}"`);
  }
  for (const kind of notifKinds) {
    assert.ok(
      bundle.notifLabels[kind]?.trim().length > 0,
      `Missing notifLabels.${kind} in language "${opt.code}"`
    );
  }
}

const frLike = localizeNotificationMessage({ kind: 'like', message: 'liked your post.' }, 'fr');
assert.notEqual(frLike, 'liked your post.');
const arFollow = localizeNotificationMessage(
  { kind: 'follow', message: 'started following you.' },
  'ar'
);
assert.notEqual(arFollow, 'started following you.');

// 2. Multi-currency coverage (12 currencies) & strict ledger segregation
assert.equal(CURRENCY_CODES.length, 12);
const zeroMap = createZeroCurrencyMap();
assert.equal(Object.keys(zeroMap).length, 12);

for (const code of CURRENCY_CODES) {
  assert.ok(
    HIGH_RISK_THRESHOLD_BY_CURRENCY[code] > 0,
    `Missing HIGH_RISK_THRESHOLD_BY_CURRENCY for ${code}`
  );
  const formatted = formatMoney(1234, code, 'en');
  assert.ok(formatted.length > 0);
}

const jpyFormatted = formatMoney(1500, 'JPY', 'en');
assert.equal(jpyFormatted.includes('.00'), false, 'JPY should use 0 decimal places');

const mixedTxs: WalletTransactionItem[] = [
  {
    id: 'tx_cad_1',
    userId: 'u1',
    reference: 'CR-1',
    kind: 'creator_earning',
    currency: 'CAD',
    amount: 250,
    provider: 'stripe',
    destinationLabel: 'Stripe CA',
    note: 'Brand sponsorship',
    status: 'settled_via_provider',
    isDemo: false,
    fraudFlag: false,
  },
  {
    id: 'tx_jpy_demo',
    userId: 'u1',
    reference: 'DEMO-1',
    kind: 'sandbox_deposit',
    currency: 'JPY',
    amount: 10000,
    provider: 'none',
    destinationLabel: 'Demo',
    note: 'Test',
    status: 'sandbox_test',
    isDemo: true,
    fraudFlag: false,
  },
  {
    id: 'tx_aud_wd',
    userId: 'u1',
    reference: 'WD-1',
    kind: 'withdrawal_request',
    currency: 'AUD',
    amount: 90,
    provider: 'wise',
    destinationLabel: 'Wise AU',
    note: 'Payout',
    status: 'pending_review',
    isDemo: false,
    fraudFlag: false,
  },
];

const ledgerTotals = computeSegregatedLedgerTotals(mixedTxs);
assert.equal(ledgerTotals.settledCreatorEarningsByCurrency.CAD, 250);
assert.equal(ledgerTotals.settledCreatorEarningsByCurrency.JPY, 0);
assert.equal(ledgerTotals.demoNetByCurrency.JPY, 10000);
assert.equal(ledgerTotals.demoNetByCurrency.CAD, 0);
assert.equal(ledgerTotals.pendingWithdrawalsByCurrency.AUD, 90);

// 3. Worldwide country catalog, flags & E.164 phone validation
assert.ok(COUNTRIES_CATALOG.length >= 25);
assert.equal(getCountryFlag('Nigeria'), '🇳🇬');
assert.equal(getCountryFlag('Japan'), '🇯🇵');
assert.equal(getCountryFlag('United Kingdom'), '🇬🇧');
assert.equal(getCountryFlag('UnknownLand'), '🌍');
assert.equal(getCountryMeta('DE')?.defaultCurrency, 'EUR');

const e164Ng = normalizeInternationalPhone('+234', '0803 123 4567');
assert.equal(e164Ng, '+2348031234567');
assert.equal(isValidInternationalPhone(e164Ng), true);
assert.equal(isValidInternationalPhone('+447911123456'), true);
assert.equal(isValidInternationalPhone('12345'), false);
assert.equal(isValidInternationalPhone(''), true); // optional

// 4. Locale date, time, timezone & number formatting
const sampleUtcMs = Date.UTC(2026, 5, 15, 14, 30, 0);
const lagosDate = formatLocaleDateTime(sampleUtcMs, {
  language: 'en',
  timezone: 'Africa/Lagos',
  dateFormat: 'YMD',
  mode: 'date',
});
assert.equal(lagosDate.includes('2026'), true);
assert.equal(formatLocaleNumber(12500, 'en').includes('12'), true);

// 5. Discovery ranking & Notification preferences / deduplication
const samplePosts: PostItem[] = [
  {
    id: 'p_global_viral',
    authorId: 'u_us',
    authorName: 'Maya',
    authorHandle: 'maya',
    kind: 'post',
    caption: 'Global drop',
    mediaUrl: '',
    category: 'Music & Culture',
    region: 'United States',
    likesCount: 200,
    commentsCount: 40,
    sharesCount: 15,
    visibility: 'public',
  },
  {
    id: 'p_local',
    authorId: 'u_ke',
    authorName: 'Zuri',
    authorHandle: 'zuri',
    kind: 'post',
    caption: 'Nairobi studio',
    mediaUrl: '',
    category: 'Music & Culture',
    region: 'Kenya',
    likesCount: 15,
    commentsCount: 3,
    sharesCount: 1,
    visibility: 'public',
  },
];

const keProfile: PublicProfile = {
  uid: 'u_ke',
  displayName: 'Zuri',
  handle: 'zuri',
  bio: '',
  avatarUrl: '',
  coverUrl: '',
  country: 'Kenya',
  location: 'Nairobi',
  timezone: 'Africa/Nairobi',
  language: 'Swahili',
  accountType: 'creator',
  visibility: 'public',
  followersCount: 100,
  followingCount: 10,
  isVerifiedCreator: false,
};

const localScoreKe = scorePostForDiscovery({
  post: samplePosts[1],
  authorProfile: keProfile,
  userCountry: 'Kenya',
  userLanguage: 'sw',
  scope: 'local',
});
const localScoreUs = scorePostForDiscovery({
  post: samplePosts[0],
  userCountry: 'Kenya',
  userLanguage: 'sw',
  scope: 'local',
});
assert.ok(localScoreKe > localScoreUs, 'Local discovery should prioritize local country/language');

const dupNotifs: NotificationItem[] = [
  {
    id: 'n1',
    recipientId: 'u1',
    actorName: 'Tunde',
    message: 'liked your post on Koraa.',
    kind: 'like',
    read: false,
    createdAt: { seconds: 1000 },
  },
  {
    id: 'n2',
    recipientId: 'u1',
    actorName: 'Tunde',
    message: 'liked your post on Koraa.',
    kind: 'like',
    read: false,
    createdAt: { seconds: 1040 },
  },
  {
    id: 'n3',
    recipientId: 'u1',
    actorName: 'Amara',
    message: 'sent a direct message.',
    kind: 'message',
    read: false,
    createdAt: { seconds: 1050 },
  },
];

const deduped = dedupeNotifications(dupNotifs);
assert.equal(deduped.length, 2);

const filteredPrefs = { ...DEFAULT_NOTIFICATION_PREFS, likesAndComments: false };
assert.equal(isNotificationKindEnabled('like', filteredPrefs), false);
assert.equal(isNotificationKindEnabled('message', filteredPrefs), true);

console.log('ALL STAGE 9 GLOBAL PLATFORM TESTS PASSED');
