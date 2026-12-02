import {
  AdAgeRange,
  AdCampaignItem,
  BrandPartnershipCategory,
  BusinessAccountItem,
  CurrencyCode,
  MarketplaceCartItem,
  MarketplaceOrderItem,
  MarketplaceShippingType,
} from '../types';

export const BUSINESS_INDUSTRIES = [
  'Fashion & Apparel',
  'Food, Hospitality & Catering',
  'Tech & Digital Services',
  'Music, Media & Events',
  'Beauty & Wellness',
  'Electronics & Gadgets',
  'Education & Coaching',
  'Logistics & Global Trade',
  'Home & Artisan Crafts',
] as const;

export const MARKETPLACE_CATEGORIES = [
  'Fashion & Style',
  'Tech & Electronics',
  'Digital Services',
  'Food & Pantry',
  'Beauty & Skincare',
  'Audio & Studio Gear',
  'Events & Tickets',
  'Consulting & Design',
] as const;

export const SHIPPING_TYPE_META: Record<
  MarketplaceShippingType,
  { label: string; description: string }
> = {
  local_pickup: {
    label: 'Local Pickup',
    description: 'Buyer collects directly at the merchant location',
  },
  domestic_courier: {
    label: 'Domestic Courier',
    description: 'Tracked courier dispatch within the seller country',
  },
  international_shipping: {
    label: 'International Shipping',
    description: 'Cross-border courier / DHL / FedEx (external carrier required)',
  },
  digital_delivery: {
    label: 'Digital / Remote Service',
    description: 'Delivered electronically or via online consultation',
  },
};

export const AD_AGE_RANGES: Array<{ id: AdAgeRange; label: string }> = [
  { id: 'all_ages', label: 'All eligible ages' },
  { id: '18_plus', label: '18+ Adults' },
  { id: '18_24', label: '18–24 Young Adults' },
  { id: '25_34', label: '25–34 Creators & Professionals' },
  { id: '35_44', label: '35–44 Established Buyers' },
  { id: '45_plus', label: '45+ Global Consumers' },
];

export const PARTNERSHIP_CATEGORY_LABELS: Record<BrandPartnershipCategory, string> = {
  sponsored_post: 'Sponsored Feed Post',
  product_review: 'Product Review',
  video_reel: 'Short Video Reel',
  livestream_mention: 'Livestream Shoutout',
  brand_ambassador: 'Brand Ambassador',
};

export function sanitizeHttpUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function formatBusinessRating(ratingSum: number, ratingCount: number): string {
  if (!ratingCount || ratingCount <= 0) return 'New';
  return (ratingSum / ratingCount).toFixed(1);
}

export function getTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const sec = (ts as { seconds?: unknown }).seconds;
    if (typeof sec === 'number') return sec * 1000;
  }
  return 0;
}

export type AnalyticsDateRange = '7d' | '30d' | 'all';

export function isWithinDateRange(
  createdAt: unknown,
  range: AnalyticsDateRange,
  nowMs: number = Date.now()
): boolean {
  if (range === 'all') return true;
  const ms = getTimestampMs(createdAt);
  if (ms <= 0) return true;
  const windowDays = range === '7d' ? 7 : 30;
  return nowMs - ms <= windowDays * 86_400_000;
}

export interface CartOrderGroup {
  key: string;
  businessId: string;
  businessName: string;
  sellerId: string;
  currency: CurrencyCode;
  items: MarketplaceCartItem[];
  itemsCount: number;
  subtotalAmount: number;
}

export function groupCartItemsByBusinessAndCurrency(
  cart: MarketplaceCartItem[]
): CartOrderGroup[] {
  const map = new Map<string, CartOrderGroup>();
  for (const item of cart) {
    const qty = Math.max(1, Math.round(item.quantity));
    const key = `${item.listing.businessId}__${item.listing.currency}`;
    const existing = map.get(key);
    if (existing) {
      existing.items.push({ ...item, quantity: qty });
      existing.itemsCount += qty;
      existing.subtotalAmount += item.listing.price * qty;
    } else {
      map.set(key, {
        key,
        businessId: item.listing.businessId,
        businessName: item.listing.businessName,
        sellerId: item.listing.ownerId,
        currency: item.listing.currency,
        items: [{ ...item, quantity: qty }],
        itemsCount: qty,
        subtotalAmount: item.listing.price * qty,
      });
    }
  }
  return Array.from(map.values());
}

export function aggregateOrdersByCurrency(
  orders: MarketplaceOrderItem[]
): Array<{ currency: CurrencyCode; orderCount: number; totalAmount: number }> {
  const map = new Map<CurrencyCode, { currency: CurrencyCode; orderCount: number; totalAmount: number }>();
  for (const order of orders) {
    if (order.orderStatus === 'cancelled') continue;
    const prev = map.get(order.currency) || {
      currency: order.currency,
      orderCount: 0,
      totalAmount: 0,
    };
    prev.orderCount += 1;
    prev.totalAmount += order.subtotalAmount;
    map.set(order.currency, prev);
  }
  return Array.from(map.values());
}

export function aggregateAdBudgetsByCurrency(
  campaigns: AdCampaignItem[]
): Array<{ currency: CurrencyCode; campaignCount: number; dailyBudgetSum: number }> {
  const map = new Map<
    CurrencyCode,
    { currency: CurrencyCode; campaignCount: number; dailyBudgetSum: number }
  >();
  for (const ad of campaigns) {
    if (ad.status === 'archived') continue;
    const prev = map.get(ad.budgetCurrency) || {
      currency: ad.budgetCurrency,
      campaignCount: 0,
      dailyBudgetSum: 0,
    };
    prev.campaignCount += 1;
    prev.dailyBudgetSum += ad.dailyBudget;
    map.set(ad.budgetCurrency, prev);
  }
  return Array.from(map.values());
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildBusinessCsvReport(input: {
  business: BusinessAccountItem;
  range: AnalyticsDateRange;
  orders: MarketplaceOrderItem[];
  campaigns: AdCampaignItem[];
}): string {
  const lines: string[] = [];
  lines.push(['Section', 'Metric / Reference', 'Currency', 'Amount / Value', 'Status / Detail'].map(escapeCsvCell).join(','));

  lines.push(
    [
      'Storefront',
      input.business.name,
      input.business.currency,
      `${input.business.visitsCount} visits / ${input.business.followersCount} followers`,
      `Verification: ${input.business.verificationStatus} · Range: ${input.range}`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  for (const ord of input.orders) {
    lines.push(
      [
        'Order',
        ord.id,
        ord.currency,
        ord.subtotalAmount,
        `${ord.orderStatus} | Payment: ${ord.paymentStatus} | ${ord.itemsSummary}`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const ad of input.campaigns) {
    const impr = ad.impressionsCount || 0;
    const clicks = ad.clicksCount || 0;
    const ctr = impr > 0 ? `${((clicks / impr) * 100).toFixed(1)}%` : '0.0%';
    lines.push(
      [
        'Ad Campaign',
        ad.headline,
        ad.budgetCurrency,
        ad.dailyBudget,
        `${ad.status} | Approval: ${ad.approvalStatus || 'pending_admin_review'} | Impressions: ${impr} | Clicks: ${clicks} | CTR: ${ctr}`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\n');
}
