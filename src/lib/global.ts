import { getLanguageOption } from '../data/i18n';
import {
  CurrencyCode,
  DateFormatPreference,
  LanguageCode,
  NotificationItem,
  NotificationPreferences,
  PostItem,
  PrivacyPreferences,
  PublicProfile,
  TextScaleOption,
} from '../types';

export interface CountryMeta {
  iso2: string;
  name: string;
  flag: string;
  dialCode: string;
  defaultCurrency: CurrencyCode;
  defaultTimezone: string;
  defaultLanguage: LanguageCode;
  region: string;
  privacyNote: string;
}

export const COUNTRIES_CATALOG: CountryMeta[] = [
  {
    iso2: 'NG',
    name: 'Nigeria',
    flag: '🇳🇬',
    dialCode: '+234',
    defaultCurrency: 'NGN',
    defaultTimezone: 'Africa/Lagos',
    defaultLanguage: 'en',
    region: 'West Africa',
    privacyNote: 'Regional NDPR-aligned user privacy & consent preferences',
  },
  {
    iso2: 'GH',
    name: 'Ghana',
    flag: '🇬🇭',
    dialCode: '+233',
    defaultCurrency: 'GHS',
    defaultTimezone: 'Africa/Accra',
    defaultLanguage: 'en',
    region: 'West Africa',
    privacyNote: 'Regional Data Protection Act user preferences',
  },
  {
    iso2: 'KE',
    name: 'Kenya',
    flag: '🇰🇪',
    dialCode: '+254',
    defaultCurrency: 'KES',
    defaultTimezone: 'Africa/Nairobi',
    defaultLanguage: 'sw',
    region: 'East Africa',
    privacyNote: 'Regional Kenya DPA user data & consent preferences',
  },
  {
    iso2: 'ZA',
    name: 'South Africa',
    flag: '🇿🇦',
    dialCode: '+27',
    defaultCurrency: 'ZAR',
    defaultTimezone: 'Africa/Johannesburg',
    defaultLanguage: 'en',
    region: 'Southern Africa',
    privacyNote: 'Regional POPIA-aligned user visibility & export controls',
  },
  {
    iso2: 'EG',
    name: 'Egypt',
    flag: '🇪🇬',
    dialCode: '+20',
    defaultCurrency: 'USD',
    defaultTimezone: 'Africa/Cairo',
    defaultLanguage: 'ar',
    region: 'North Africa',
    privacyNote: 'Regional personal data consent & export controls',
  },
  {
    iso2: 'MA',
    name: 'Morocco',
    flag: '🇲🇦',
    dialCode: '+212',
    defaultCurrency: 'EUR',
    defaultTimezone: 'Africa/Casablanca',
    defaultLanguage: 'ar',
    region: 'North Africa',
    privacyNote: 'Regional CNDP personal data & consent controls',
  },
  {
    iso2: 'TZ',
    name: 'Tanzania',
    flag: '🇹🇿',
    dialCode: '+255',
    defaultCurrency: 'USD',
    defaultTimezone: 'Africa/Dar_es_Salaam',
    defaultLanguage: 'sw',
    region: 'East Africa',
    privacyNote: 'Regional personal data & privacy controls',
  },
  {
    iso2: 'RW',
    name: 'Rwanda',
    flag: '🇷🇼',
    dialCode: '+250',
    defaultCurrency: 'USD',
    defaultTimezone: 'Africa/Kigali',
    defaultLanguage: 'en',
    region: 'East Africa',
    privacyNote: 'Regional personal data & consent controls',
  },
  {
    iso2: 'SN',
    name: 'Senegal',
    flag: '🇸🇳',
    dialCode: '+221',
    defaultCurrency: 'EUR',
    defaultTimezone: 'Africa/Dakar',
    defaultLanguage: 'fr',
    region: 'West Africa',
    privacyNote: 'Regional personal data & privacy controls',
  },
  {
    iso2: 'GB',
    name: 'United Kingdom',
    flag: '🇬🇧',
    dialCode: '+44',
    defaultCurrency: 'GBP',
    defaultTimezone: 'Europe/London',
    defaultLanguage: 'en',
    region: 'Europe',
    privacyNote: 'UK GDPR user export, consent & visibility preferences',
  },
  {
    iso2: 'US',
    name: 'United States',
    flag: '🇺🇸',
    dialCode: '+1',
    defaultCurrency: 'USD',
    defaultTimezone: 'America/New_York',
    defaultLanguage: 'en',
    region: 'North America',
    privacyNote: 'US state privacy controls (analytics opt-out, export, age gate)',
  },
  {
    iso2: 'CA',
    name: 'Canada',
    flag: '🇨🇦',
    dialCode: '+1',
    defaultCurrency: 'CAD',
    defaultTimezone: 'America/Toronto',
    defaultLanguage: 'en',
    region: 'North America',
    privacyNote: 'PIPEDA-aligned consent & export preferences',
  },
  {
    iso2: 'FR',
    name: 'France',
    flag: '🇫🇷',
    dialCode: '+33',
    defaultCurrency: 'EUR',
    defaultTimezone: 'Europe/Paris',
    defaultLanguage: 'fr',
    region: 'Europe',
    privacyNote: 'EU GDPR user consent, export & analytics opt-out controls',
  },
  {
    iso2: 'DE',
    name: 'Germany',
    flag: '🇩🇪',
    dialCode: '+49',
    defaultCurrency: 'EUR',
    defaultTimezone: 'Europe/Berlin',
    defaultLanguage: 'de',
    region: 'Europe',
    privacyNote: 'EU GDPR user consent, export & strict tracking opt-out controls',
  },
  {
    iso2: 'ES',
    name: 'Spain',
    flag: '🇪🇸',
    dialCode: '+34',
    defaultCurrency: 'EUR',
    defaultTimezone: 'Europe/Madrid',
    defaultLanguage: 'es',
    region: 'Europe',
    privacyNote: 'EU GDPR user consent & data export controls',
  },
  {
    iso2: 'PT',
    name: 'Portugal',
    flag: '🇵🇹',
    dialCode: '+351',
    defaultCurrency: 'EUR',
    defaultTimezone: 'Europe/Lisbon',
    defaultLanguage: 'pt',
    region: 'Europe',
    privacyNote: 'EU GDPR user consent & data export controls',
  },
  {
    iso2: 'BR',
    name: 'Brazil',
    flag: '🇧🇷',
    dialCode: '+55',
    defaultCurrency: 'USD',
    defaultTimezone: 'America/Sao_Paulo',
    defaultLanguage: 'pt',
    region: 'South America',
    privacyNote: 'LGPD-aligned user consent, visibility & data download controls',
  },
  {
    iso2: 'MX',
    name: 'Mexico',
    flag: '🇲🇽',
    dialCode: '+52',
    defaultCurrency: 'USD',
    defaultTimezone: 'America/Mexico_City',
    defaultLanguage: 'es',
    region: 'North America',
    privacyNote: 'LFPDPPP-aligned consent & data export preferences',
  },
  {
    iso2: 'AE',
    name: 'United Arab Emirates',
    flag: '🇦🇪',
    dialCode: '+971',
    defaultCurrency: 'AED',
    defaultTimezone: 'Asia/Dubai',
    defaultLanguage: 'ar',
    region: 'Middle East',
    privacyNote: 'UAE PDPL user consent & visibility controls',
  },
  {
    iso2: 'SA',
    name: 'Saudi Arabia',
    flag: '🇸🇦',
    dialCode: '+966',
    defaultCurrency: 'USD',
    defaultTimezone: 'Asia/Riyadh',
    defaultLanguage: 'ar',
    region: 'Middle East',
    privacyNote: 'Saudi PDPL user consent & visibility controls',
  },
  {
    iso2: 'IN',
    name: 'India',
    flag: '🇮🇳',
    dialCode: '+91',
    defaultCurrency: 'INR',
    defaultTimezone: 'Asia/Kolkata',
    defaultLanguage: 'en',
    region: 'South Asia',
    privacyNote: 'DPDP-aligned user consent & account deletion guidance',
  },
  {
    iso2: 'CN',
    name: 'China',
    flag: '🇨🇳',
    dialCode: '+86',
    defaultCurrency: 'USD',
    defaultTimezone: 'Asia/Shanghai',
    defaultLanguage: 'zh',
    region: 'East Asia',
    privacyNote: 'Regional personal information consent & export controls',
  },
  {
    iso2: 'JP',
    name: 'Japan',
    flag: '🇯🇵',
    dialCode: '+81',
    defaultCurrency: 'JPY',
    defaultTimezone: 'Asia/Tokyo',
    defaultLanguage: 'en',
    region: 'East Asia',
    privacyNote: 'APPI-aligned user consent & export preferences',
  },
  {
    iso2: 'AU',
    name: 'Australia',
    flag: '🇦🇺',
    dialCode: '+61',
    defaultCurrency: 'AUD',
    defaultTimezone: 'Australia/Sydney',
    defaultLanguage: 'en',
    region: 'Oceania',
    privacyNote: 'Australian Privacy Principles user consent & export controls',
  },
  {
    iso2: 'SG',
    name: 'Singapore',
    flag: '🇸🇬',
    dialCode: '+65',
    defaultCurrency: 'USD',
    defaultTimezone: 'Asia/Singapore',
    defaultLanguage: 'en',
    region: 'Southeast Asia',
    privacyNote: 'PDPA-aligned user consent & visibility controls',
  },
];

export function getCountryMeta(countryNameOrIso?: string): CountryMeta | null {
  if (!countryNameOrIso) return null;
  const q = countryNameOrIso.trim().toLowerCase();
  if (!q || q === 'global') return null;
  return (
    COUNTRIES_CATALOG.find(
      (c) => c.name.toLowerCase() === q || c.iso2.toLowerCase() === q
    ) || null
  );
}

export function getCountryFlag(countryName?: string): string {
  if (!countryName) return '🌍';
  if (countryName.toLowerCase() === 'global') return '🌍';
  return getCountryMeta(countryName)?.flag || '🌍';
}

export function normalizeInternationalPhone(dialCode: string, nationalInput: string): string {
  const cleanDial = dialCode.startsWith('+')
    ? `+${dialCode.replace(/\D/g, '')}`
    : `+${dialCode.replace(/\D/g, '')}`;
  const cleanDigits = nationalInput.replace(/\D/g, '').replace(/^0+/, '');
  if (!cleanDigits) return '';
  return `${cleanDial}${cleanDigits}`;
}

export function isValidInternationalPhone(phoneE164: string): boolean {
  if (!phoneE164) return true; // optional field when omitted
  return /^\+[1-9]\d{6,14}$/.test(phoneE164.trim());
}

export function formatLocaleNumber(value: number, language: LanguageCode): string {
  const locale = getLanguageOption(language).bcp47;
  try {
    return new Intl.NumberFormat(locale).format(value);
  } catch {
    return value.toLocaleString();
  }
}

export function formatLocaleDateTime(
  value: unknown,
  options: {
    language?: LanguageCode;
    timezone?: string;
    dateFormat?: DateFormatPreference;
    mode?: 'time' | 'date' | 'datetime';
    fallback?: string;
  } = {}
): string {
  const seconds = (value as { seconds?: number } | undefined)?.seconds;
  let date: Date | null = null;
  if (typeof seconds === 'number' && Number.isFinite(seconds)) {
    date = new Date(seconds * 1000);
  } else if (value instanceof Date && !Number.isNaN(value.getTime())) {
    date = value;
  } else if (typeof value === 'number' && Number.isFinite(value)) {
    date = new Date(value);
  }
  if (!date) return options.fallback || 'Just now';

  const tz =
    options.timezone ||
    (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      } catch {
        return 'UTC';
      }
    })();

  let locale = options.language ? getLanguageOption(options.language).bcp47 : 'en-US';
  if (options.dateFormat === 'DMY') locale = 'en-GB';
  else if (options.dateFormat === 'MDY') locale = 'en-US';
  else if (options.dateFormat === 'YMD') locale = 'sv-SE';

  const mode = options.mode || 'time';
  try {
    if (mode === 'date') {
      return new Intl.DateTimeFormat(locale, {
        timeZone: tz,
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      }).format(date);
    }
    if (mode === 'datetime') {
      return new Intl.DateTimeFormat(locale, {
        timeZone: tz,
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    }
    return new Intl.DateTimeFormat(locale, {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return options.fallback || 'Just now';
  }
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  followsAndFriends: true,
  messagesAndCalls: true,
  likesAndComments: true,
  liveStreams: true,
  businessAndOrders: true,
  gamesAndCommunity: true,
};

export const DEFAULT_PRIVACY_PREFS: PrivacyPreferences = {
  searchableByCountries: true,
  analyticsOptIn: true,
  personalizedDiscovery: true,
  marketingEmailsOptIn: false,
  restrictedMinorProtections: false,
};

export function isNotificationKindEnabled(
  kind: NotificationItem['kind'],
  prefs: NotificationPreferences
): boolean {
  switch (kind) {
    case 'follow':
    case 'friend_request':
      return prefs.followsAndFriends;
    case 'message':
    case 'call':
      return prefs.messagesAndCalls;
    case 'like':
    case 'comment':
    case 'mention':
      return prefs.likesAndComments;
    case 'live':
      return prefs.liveStreams;
    case 'business':
    case 'order':
      return prefs.businessAndOrders;
    case 'game':
    case 'community':
      return prefs.gamesAndCommunity;
    default:
      return true;
  }
}

export function dedupeNotifications(items: NotificationItem[]): NotificationItem[] {
  const seen = new Set<string>();
  const out: NotificationItem[] = [];
  for (const item of items) {
    const bucket = Math.floor(
      ((item.createdAt as { seconds?: number } | undefined)?.seconds || 0) / 180
    );
    const sig = `${item.recipientId}|${item.actorName.toLowerCase()}|${item.kind}|${item.message.toLowerCase()}|${bucket}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(item);
  }
  return out;
}

export function scorePostForDiscovery(params: {
  post: PostItem;
  authorProfile?: PublicProfile;
  userCountry?: string;
  userLanguage: LanguageCode;
  scope: 'global' | 'local';
}): number {
  const engagement =
    params.post.likesCount + params.post.commentsCount * 2 + params.post.sharesCount * 2;
  const countryMatch =
    params.userCountry &&
    (params.post.region.toLowerCase() === params.userCountry.toLowerCase() ||
      params.authorProfile?.country?.toLowerCase() === params.userCountry.toLowerCase())
      ? 1
      : 0;
  const langMatch =
    params.authorProfile?.language?.toLowerCase() ===
    getLanguageOption(params.userLanguage).label.toLowerCase()
      ? 1
      : 0;

  if (params.scope === 'local') {
    return countryMatch * 500 + langMatch * 120 + engagement;
  }
  return engagement + langMatch * 35 + countryMatch * 15;
}

export const GLOBAL_PREFS_STORAGE_KEY = 'koraa_global_prefs_v1';

export interface StoredGlobalPreferences {
  language: LanguageCode;
  currency: CurrencyCode;
  darkMode: boolean;
  dateFormat: DateFormatPreference;
  textScale: TextScaleOption;
  dataSaver: boolean;
  contentScope: 'global' | 'local';
  preferredCountry: string;
  preferredTimezone: string;
  notificationPrefs: NotificationPreferences;
  privacyPrefs: PrivacyPreferences;
}

export function loadStoredGlobalPreferences(): Partial<StoredGlobalPreferences> {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(GLOBAL_PREFS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<StoredGlobalPreferences>;
  } catch {
    return {};
  }
}

export function saveStoredGlobalPreferences(prefs: StoredGlobalPreferences): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(GLOBAL_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}
