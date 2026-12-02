import assert from 'node:assert/strict';
import {
  AD_AGE_RANGES,
  BUSINESS_INDUSTRIES,
  MARKETPLACE_CATEGORIES,
  PARTNERSHIP_CATEGORY_LABELS,
  SHIPPING_TYPE_META,
  aggregateAdBudgetsByCurrency,
  aggregateOrdersByCurrency,
  buildBusinessCsvReport,
  escapeCsvCell,
  formatBusinessRating,
  getTimestampMs,
  groupCartItemsByBusinessAndCurrency,
  isWithinDateRange,
  sanitizeHttpUrl,
} from '../src/lib/business';
import {
  AdCampaignItem,
  BusinessAccountItem,
  MarketplaceListingItem,
  MarketplaceOrderItem,
} from '../src/types';

function makeBusiness(overrides: Partial<BusinessAccountItem> = {}): BusinessAccountItem {
  return {
    id: 'biz_1',
    ownerId: 'owner_1',
    name: 'Lagos Craft House',
    handle: 'lagos.craft',
    industry: 'Fashion & Apparel',
    description: 'Handcrafted contemporary Nigerian menswear and textiles.',
    country: 'Nigeria',
    city: 'Lagos',
    timezone: 'Africa/Lagos',
    currency: 'NGN',
    contactInfo: 'hello@lagoscraft.example',
    autoReplyEnabled: true,
    verificationStatus: 'verified',
    followersCount: 120,
    visitsCount: 450,
    ratingSum: 24,
    ratingCount: 5,
    visibility: 'public',
    ...overrides,
  };
}

function makeListing(overrides: Partial<MarketplaceListingItem> = {}): MarketplaceListingItem {
  return {
    id: 'lst_1',
    businessId: 'biz_1',
    ownerId: 'owner_1',
    businessName: 'Lagos Craft House',
    title: 'Adire Linen Jacket',
    description: 'Tailored cotton-linen jacket dyed in Abeokuta.',
    category: 'Fashion & Style',
    listingType: 'product',
    price: 35000,
    currency: 'NGN',
    stockCount: 10,
    shippingType: 'domestic_courier',
    shippingInfo: 'Lagos courier 24-48h',
    paymentDisclosure: 'Offline or external seller payment confirmation required.',
    country: 'Nigeria',
    status: 'active',
    visibility: 'public',
    ordersCount: 2,
    ...overrides,
  };
}

function makeOrder(overrides: Partial<MarketplaceOrderItem> = {}): MarketplaceOrderItem {
  return {
    id: 'ord_1',
    buyerId: 'buyer_1',
    buyerName: 'Tunde',
    buyerHandle: 'tunde',
    sellerId: 'owner_1',
    businessId: 'biz_1',
    businessName: 'Lagos Craft House',
    primaryListingId: 'lst_1',
    itemsSummary: '1x Adire Linen Jacket',
    itemsJson: '[]',
    itemsCount: 1,
    currency: 'NGN',
    subtotalAmount: 35000,
    shippingMethod: 'domestic_courier',
    deliveryCountry: 'Nigeria',
    deliveryAddress: '12 Admiralty Way, Lekki',
    orderStatus: 'confirmed_preparing',
    paymentStatus: 'awaiting_payment_confirmation',
    ...overrides,
  };
}

function makeCampaign(overrides: Partial<AdCampaignItem> = {}): AdCampaignItem {
  return {
    id: 'ad_1',
    ownerId: 'owner_1',
    businessId: 'biz_1',
    businessName: 'Lagos Craft House',
    headline: 'Worldwide Adire Capsule Launch',
    objective: 'conversions',
    mediaKind: 'image',
    targetRegion: 'Global',
    budgetCurrency: 'NGN',
    dailyBudget: 15000,
    status: 'active_approved',
    approvalStatus: 'approved',
    impressionsCount: 200,
    clicksCount: 10,
    engagementsCount: 10,
    ...overrides,
  };
}

// 1. URL sanitization against XSS protocols
assert.equal(sanitizeHttpUrl('https://koraa.example/shop'), 'https://koraa.example/shop');
assert.equal(sanitizeHttpUrl('http://localhost:3000/store'), 'http://localhost:3000/store');
assert.equal(sanitizeHttpUrl('javascript:alert(1)'), '');
assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), '');
assert.equal(sanitizeHttpUrl('not a url'), '');

// 2. Business ratings & timestamp helpers
assert.equal(formatBusinessRating(0, 0), 'New');
assert.equal(formatBusinessRating(245, 50), '4.9');
assert.equal(getTimestampMs({ seconds: 1700000000 }), 1700000000 * 1000);
assert.equal(getTimestampMs(1700000000000), 1700000000000);

const nowMs = 1_750_000_000_000;
assert.equal(isWithinDateRange(nowMs - 2 * 86_400_000, '7d', nowMs), true);
assert.equal(isWithinDateRange(nowMs - 10 * 86_400_000, '7d', nowMs), false);
assert.equal(isWithinDateRange(nowMs - 10 * 86_400_000, '30d', nowMs), true);
assert.equal(isWithinDateRange(nowMs - 45 * 86_400_000, '30d', nowMs), false);
assert.equal(isWithinDateRange(nowMs - 90 * 86_400_000, 'all', nowMs), true);

// 3. Cart grouping strictly segregates seller AND currency
const cartGroups = groupCartItemsByBusinessAndCurrency([
  { listing: makeListing({ id: 'l1', businessId: 'biz_1', currency: 'NGN', price: 10000 }), quantity: 2 },
  { listing: makeListing({ id: 'l2', businessId: 'biz_1', currency: 'NGN', price: 5000 }), quantity: 1 },
  { listing: makeListing({ id: 'l3', businessId: 'biz_1', currency: 'USD', price: 50 }), quantity: 3 },
  { listing: makeListing({ id: 'l4', businessId: 'biz_2', ownerId: 'owner_2', currency: 'NGN', price: 8000 }), quantity: 1 },
]);
assert.equal(cartGroups.length, 3, 'Same business in different currencies must produce separate orders');
const biz1Ngn = cartGroups.find((g) => g.key === 'biz_1__NGN');
assert.ok(biz1Ngn);
assert.equal(biz1Ngn.itemsCount, 3);
assert.equal(biz1Ngn.subtotalAmount, 25000);
const biz1Usd = cartGroups.find((g) => g.key === 'biz_1__USD');
assert.ok(biz1Usd);
assert.equal(biz1Usd.subtotalAmount, 150);

// 4. Order & ad budget currency segregation
const orderAgg = aggregateOrdersByCurrency([
  makeOrder({ id: 'o1', currency: 'NGN', subtotalAmount: 35000, orderStatus: 'confirmed_preparing' }),
  makeOrder({ id: 'o2', currency: 'NGN', subtotalAmount: 15000, orderStatus: 'cancelled' }),
  makeOrder({ id: 'o3', currency: 'USD', subtotalAmount: 120, orderStatus: 'completed' }),
]);
assert.equal(orderAgg.length, 2);
assert.equal(orderAgg.find((r) => r.currency === 'NGN')?.totalAmount, 35000);
assert.equal(orderAgg.find((r) => r.currency === 'USD')?.totalAmount, 120);

const adAgg = aggregateAdBudgetsByCurrency([
  makeCampaign({ id: 'a1', budgetCurrency: 'NGN', dailyBudget: 15000, status: 'active_approved' }),
  makeCampaign({ id: 'a2', budgetCurrency: 'NGN', dailyBudget: 5000, status: 'archived' }),
  makeCampaign({ id: 'a3', budgetCurrency: 'GBP', dailyBudget: 40, status: 'paused' }),
]);
assert.equal(adAgg.length, 2);
assert.equal(adAgg.find((r) => r.currency === 'NGN')?.dailyBudgetSum, 15000);
assert.equal(adAgg.find((r) => r.currency === 'GBP')?.dailyBudgetSum, 40);

// 5. CSV formula injection prevention & report structure
assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
assert.equal(escapeCsvCell('+SUM(A1:A2)'), "'+SUM(A1:A2)");
assert.equal(escapeCsvCell('Lagos, Nigeria'), '"Lagos, Nigeria"');

const csv = buildBusinessCsvReport({
  business: makeBusiness(),
  range: '30d',
  orders: [makeOrder()],
  campaigns: [makeCampaign()],
});
assert.match(csv, /Lagos Craft House/);
assert.match(csv, /CTR: 5\.0%/);
assert.match(csv, /awaiting_payment_confirmation/);

// 6. Metadata catalogs populated
assert.ok(BUSINESS_INDUSTRIES.length >= 5);
assert.ok(MARKETPLACE_CATEGORIES.length >= 5);
assert.equal(Object.keys(SHIPPING_TYPE_META).length, 4);
assert.equal(AD_AGE_RANGES.length, 6);
assert.equal(Object.keys(PARTNERSHIP_CATEGORY_LABELS).length, 5);

console.log('All businessCentre unit tests passed!');
