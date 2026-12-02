import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flag,
  Globe,
  MessageSquare,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { CURRENCY_CODES, formatMoney } from '../data/i18n';
import { ASSET_IMAGES } from '../data/showcase';
import { compressImageToDataUrl, formatTimeInTimezone } from '../lib/firebase';
import {
  MARKETPLACE_CATEGORIES,
  SHIPPING_TYPE_META,
  groupCartItemsByBusinessAndCurrency,
} from '../lib/business';
import {
  BusinessAccountItem,
  CurrencyCode,
  MarketplaceCartItem,
  MarketplaceListingItem,
  MarketplaceOrderItem,
  MarketplaceOrderStatus,
  MarketplacePaymentStatus,
  MarketplaceShippingType,
} from '../types';
import { SafeImage } from './SafeImage';

interface BusinessMarketplaceProps {
  listings: MarketplaceListingItem[];
  businesses: BusinessAccountItem[];
  orders: MarketplaceOrderItem[];
  myBusinesses: BusinessAccountItem[];
  currentUserId: string | null;
  userCountry?: string;
  userTimezone?: string;
  onRequireSignIn: () => void;
  onCreateListing: (input: {
    business: BusinessAccountItem;
    title: string;
    description: string;
    category: string;
    listingType: 'product' | 'service';
    price: number;
    currency: CurrencyCode;
    imageUrl: string;
    stockCount: number;
    shippingType: MarketplaceShippingType;
    shippingInfo: string;
    paymentDisclosure: string;
    country: string;
  }) => Promise<void>;
  onUpdateListingStatus: (
    listingId: string,
    updates: Partial<Pick<MarketplaceListingItem, 'status' | 'visibility' | 'stockCount'>>
  ) => Promise<void>;
  onPlaceOrders: (input: {
    groups: ReturnType<typeof groupCartItemsByBusinessAndCurrency>;
    shippingMethod: MarketplaceShippingType;
    deliveryCountry: string;
    deliveryAddress: string;
    deliveryNote: string;
  }) => Promise<void>;
  onUpdateOrderStatus: (input: {
    order: MarketplaceOrderItem;
    orderStatus: MarketplaceOrderStatus;
    paymentStatus: MarketplacePaymentStatus;
    sellerNote: string;
  }) => Promise<void>;
  onContactBusiness: (business: BusinessAccountItem, contextNote?: string) => Promise<void>;
  onViewBusiness: (business: BusinessAccountItem) => void;
  onReportListing: (listing: MarketplaceListingItem, reason: string) => Promise<void>;
  onOpenBusinessTab: () => void;
}

const LISTING_PRESETS = [
  { label: 'No photo', url: '' },
  { label: 'Fashion Studio', url: ASSET_IMAGES.streetStyle },
  { label: 'Audio Studio', url: ASSET_IMAGES.lagosStudio },
  { label: 'Creator Event', url: ASSET_IMAGES.afrobeatsLive },
];

export const BusinessMarketplace: React.FC<BusinessMarketplaceProps> = ({
  listings,
  businesses,
  orders,
  myBusinesses,
  currentUserId,
  userCountry,
  userTimezone,
  onRequireSignIn,
  onCreateListing,
  onUpdateListingStatus,
  onPlaceOrders,
  onUpdateOrderStatus,
  onContactBusiness,
  onViewBusiness,
  onReportListing,
  onOpenBusinessTab,
}) => {
  const [subView, setSubView] = useState<'browse' | 'orders' | 'sell'>('browse');
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<'all' | 'product' | 'service'>('all');
  const [currFilter, setCurrFilter] = useState<'all' | CurrencyCode>('all');
  const [countryFilter, setCountryFilter] = useState<string>('All');

  // Shopping Cart
  const [cart, setCart] = useState<MarketplaceCartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [shippingMethod, setShippingMethod] = useState<MarketplaceShippingType>('domestic_courier');
  const [deliveryCountry, setDeliveryCountry] = useState(userCountry || 'Nigeria');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  // Publish Listing Form
  const [selBizId, setSelBizId] = useState<string>(myBusinesses[0]?.id || '');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<string>(MARKETPLACE_CATEGORIES[0]);
  const [listingType, setListingType] = useState<'product' | 'service'>('product');
  const [price, setPrice] = useState('25000');
  const [currency, setCurrency] = useState<CurrencyCode>(myBusinesses[0]?.currency || 'NGN');
  const [imageUrl, setImageUrl] = useState('');
  const [imageErr, setImageErr] = useState<string | null>(null);
  const [stockCount, setStockCount] = useState('15');
  const [shipType, setShipType] = useState<MarketplaceShippingType>('domestic_courier');
  const [shipInfo, setShipInfo] = useState('Dispatches within 2–4 business days via verified courier.');
  const [payDisclosure, setPayDisclosure] = useState(
    'Order reservation only — payment settled directly with merchant or via future gateway.'
  );
  const [savingListing, setSavingListing] = useState(false);

  // Order management state
  const [sellerNoteDrafts, setSellerNoteDrafts] = useState<Record<string, string>>({});
  const [reportingListing, setReportingListing] = useState<MarketplaceListingItem | null>(null);
  const [reportReason, setReportReason] = useState('');

  const businessMap = useMemo(() => {
    const map = new Map<string, BusinessAccountItem>();
    businesses.forEach((b) => map.set(b.id, b));
    return map;
  }, [businesses]);

  const availableCountries = useMemo(() => {
    const set = new Set<string>(['Nigeria', 'Ghana', 'Kenya', 'United Kingdom', 'United States']);
    listings.forEach((l) => {
      if (l.country) set.add(l.country);
    });
    return ['All', ...Array.from(set)];
  }, [listings]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return listings.filter((item) => {
      if (item.visibility !== 'public') return false;
      if (catFilter !== 'All' && item.category !== catFilter) return false;
      if (typeFilter !== 'all' && item.listingType !== typeFilter) return false;
      if (currFilter !== 'all' && item.currency !== currFilter) return false;
      if (countryFilter !== 'All' && item.country !== countryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.businessName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.country.toLowerCase().includes(q)
      );
    });
  }, [listings, searchQuery, catFilter, typeFilter, currFilter, countryFilter]);

  const cartGroups = useMemo(() => groupCartItemsByBusinessAndCurrency(cart), [cart]);
  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const buyerOrders = useMemo(
    () => orders.filter((o) => o.buyerId === currentUserId),
    [orders, currentUserId]
  );
  const sellerOrders = useMemo(
    () => orders.filter((o) => o.sellerId === currentUserId),
    [orders, currentUserId]
  );

  const handleAddToCart = (listing: MarketplaceListingItem) => {
    setCartNotice(null);
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (listing.isShowcase) {
      setCartNotice('Showcase previews cannot be ordered. Browse or publish live Firestore listings.');
      return;
    }
    if (listing.ownerId === currentUserId) {
      setCartNotice('You cannot place an order on your own business listing.');
      return;
    }
    if (listing.status !== 'active' || listing.stockCount <= 0) {
      setCartNotice('This listing is currently unavailable or out of stock.');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.listing.id === listing.id);
      if (existing) {
        return prev.map((c) =>
          c.listing.id === listing.id
            ? { ...c, quantity: Math.min(listing.stockCount, c.quantity + 1) }
            : c
        );
      }
      return [...prev, { listing, quantity: 1 }];
    });
    setCartOpen(true);
  };

  const updateCartQty = (listingId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.listing.id === listingId
            ? {
                ...c,
                quantity: Math.min(c.listing.stockCount, Math.max(0, c.quantity + delta)),
              }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (cartGroups.length === 0 || !deliveryAddress.trim()) return;
    setPlacingOrder(true);
    try {
      await onPlaceOrders({
        groups: cartGroups,
        shippingMethod,
        deliveryCountry: deliveryCountry.trim() || 'Nigeria',
        deliveryAddress: deliveryAddress.trim(),
        deliveryNote: deliveryNote.trim(),
      });
      setCart([]);
      setDeliveryAddress('');
      setDeliveryNote('');
      setCartOpen(false);
      setSubView('orders');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageErr(null);
    try {
      const compressed = await compressImageToDataUrl(file, 880, 180000);
      setImageUrl(compressed);
    } catch (err) {
      setImageErr(err instanceof Error ? err.message : 'Unable to attach listing image.');
    }
  };

  const activeBizForSell =
    myBusinesses.find((b) => b.id === selBizId) || myBusinesses[0] || null;

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    if (!activeBizForSell || !title.trim() || !desc.trim()) return;
    setSavingListing(true);
    try {
      await onCreateListing({
        business: activeBizForSell,
        title: title.trim(),
        description: desc.trim(),
        category,
        listingType,
        price: Math.max(0, Number(price) || 0),
        currency,
        imageUrl,
        stockCount: Math.max(1, Math.round(Number(stockCount) || 1)),
        shippingType: shipType,
        shippingInfo: shipInfo.trim(),
        paymentDisclosure: payDisclosure.trim(),
        country: activeBizForSell.country,
      });
      setTitle('');
      setDesc('');
      setImageUrl('');
      setSubView('browse');
    } finally {
      setSavingListing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation & Cart trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: 'browse', label: `Catalog (${filteredListings.length})`, icon: ShoppingBag },
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'sell', label: 'Sell Product / Service', icon: Store },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubView(tab.id as 'browse' | 'orders' | 'sell')}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'koraa-inset text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="min-h-[42px] px-4 rounded-xl bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-2 shrink-0"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Cart ({totalCartItems})</span>
        </button>
      </div>

      {cartNotice && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
          <span>{cartNotice}</span>
          <button type="button" onClick={() => setCartNotice(null)} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* BROWSE CATALOG */}
      {subView === 'browse' && (
        <div className="space-y-4">
          <div className="koraa-surface rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <div className="md:col-span-5 relative flex items-center">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products, services, sellers, or countries..."
                  className="w-full min-h-[42px] rounded-xl koraa-inset pl-9 pr-3 text-xs text-zinc-950 dark:text-zinc-100"
                />
              </div>

              <select
                aria-label="Filter category"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="md:col-span-3 min-h-[42px] rounded-xl koraa-inset px-2.5 text-xs font-medium"
              >
                <option value="All">All Categories</option>
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter currency"
                value={currFilter}
                onChange={(e) => setCurrFilter(e.target.value as 'all' | CurrencyCode)}
                className="md:col-span-2 min-h-[42px] rounded-xl koraa-inset px-2.5 text-xs font-medium"
              >
                <option value="all">All Currencies</option>
                {CURRENCY_CODES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter country"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="md:col-span-2 min-h-[42px] rounded-xl koraa-inset px-2.5 text-xs font-medium"
              >
                {availableCountries.map((country) => (
                  <option key={country} value={country}>
                    {country === 'All' ? 'All Countries' : country}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(['all', 'product', 'service'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`min-h-[34px] px-3 rounded-lg font-semibold capitalize ${
                    typeFilter === t
                      ? 'bg-zinc-900 text-white dark:bg-emerald-600'
                      : 'koraa-inset text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {t === 'all' ? 'Products & Services' : `${t}s`}
                </button>
              ))}
              <span className="text-[11px] text-zinc-500 ml-auto">
                Orders create unconfirmed reservations until external payment or merchant confirmation.
              </span>
            </div>
          </div>

          {filteredListings.length === 0 ? (
            <div className="koraa-surface rounded-2xl p-8 text-center space-y-3">
              <ShoppingBag className="w-8 h-8 mx-auto text-zinc-400" />
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                No listings match your current filter
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                Try clearing filters, or register a Business Account to publish the first product or service listing in this category.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredListings.map((item) => {
                const sellerBiz = businessMap.get(item.businessId);
                const isOwn = item.ownerId === currentUserId;
                return (
                  <article
                    key={item.id}
                    className="koraa-surface rounded-2xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-44 bg-zinc-100 dark:bg-black/40 overflow-hidden">
                        {item.imageUrl ? (
                          <SafeImage
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-400 text-xs">
                            <Package className="w-6 h-6 mr-1.5" />
                            <span>{item.listingType === 'service' ? 'Service' : 'Product'}</span>
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-lg bg-black/75 text-white text-[10px] font-semibold capitalize">
                            {item.listingType}
                          </span>
                          {item.isShowcase && (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-zinc-950 text-[10px] font-bold">
                              Showcase Preview
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50 line-clamp-1">
                            {item.title}
                          </h3>
                          <span className="text-sm font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 shrink-0">
                            {formatMoney(item.price, item.currency)}
                          </span>
                        </div>

                        <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>

                        <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
                          <span className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300">
                            <Store className="w-3 h-3 text-emerald-600" />
                            {sellerBiz ? (
                              <button
                                type="button"
                                onClick={() => onViewBusiness(sellerBiz)}
                                className="hover:underline"
                              >
                                {item.businessName}
                              </button>
                            ) : (
                              <span>{item.businessName}</span>
                            )}
                          </span>
                          <span>· {item.country}</span>
                          <span>· Stock: {item.stockCount}</span>
                        </div>

                        <div className="koraa-inset rounded-xl p-2.5 text-[11px] space-y-1 text-zinc-600 dark:text-zinc-400">
                          <div className="flex items-center gap-1.5 font-medium text-zinc-800 dark:text-zinc-200">
                            <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{SHIPPING_TYPE_META[item.shippingType].label}</span>
                          </div>
                          <div className="line-clamp-1">{item.shippingInfo}</div>
                          <div className="text-[10px] text-amber-700 dark:text-amber-400 line-clamp-2">
                            {item.paymentDisclosure}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-1 flex flex-wrap items-center gap-2">
                      {!isOwn ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAddToCart(item)}
                            disabled={item.status !== 'active' || item.stockCount <= 0}
                            className="flex-1 min-h-[40px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>{item.status === 'active' ? 'Add to Cart' : item.status}</span>
                          </button>

                          {sellerBiz && !item.isShowcase && (
                            <button
                              type="button"
                              aria-label={`Message ${item.businessName}`}
                              onClick={() =>
                                void onContactBusiness(
                                  sellerBiz,
                                  `Inquiry about "${item.title}" (${formatMoney(item.price, item.currency)})`
                                )
                              }
                              className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-700 dark:text-zinc-300"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                          )}

                          {!item.isShowcase && (
                            <button
                              type="button"
                              aria-label={`Report ${item.title}`}
                              onClick={() => setReportingListing(item)}
                              className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-500 hover:text-rose-600"
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateListingStatus(item.id, {
                                status: item.status === 'active' ? 'paused' : 'active',
                              })
                            }
                            className="flex-1 min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold"
                          >
                            {item.status === 'active' ? 'Pause Listing' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateListingStatus(item.id, { visibility: 'archived' })
                            }
                            className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold text-zinc-500"
                          >
                            Archive
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ORDERS MANAGEMENT (BUYER + SELLER) */}
      {subView === 'orders' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Buyer Orders */}
          <section className="koraa-surface rounded-2xl p-5 space-y-3.5">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              My Purchase Reservations ({buyerOrders.length})
            </h2>
            {!currentUserId ? (
              <div className="koraa-inset rounded-xl p-4 text-xs text-zinc-500 space-y-2">
                <p>Sign in to track your marketplace orders and shipping statuses.</p>
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="min-h-[38px] px-4 rounded-xl bg-emerald-700 text-white font-semibold"
                >
                  Sign In
                </button>
              </div>
            ) : buyerOrders.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No marketplace orders placed yet. Add items from the Catalog to reserve an order.
              </p>
            ) : (
              <div className="space-y-3">
                {buyerOrders.map((ord) => (
                  <div key={ord.id} className="koraa-inset rounded-xl p-4 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-zinc-950 dark:text-zinc-100">
                          {ord.businessName}
                        </div>
                        <div className="text-[11px] text-zinc-500 font-mono">
                          {ord.id} · {formatTimeInTimezone(ord.createdAt, userTimezone, 'Just now')}
                        </div>
                      </div>
                      <div className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                        {formatMoney(ord.subtotalAmount, ord.currency)}
                      </div>
                    </div>

                    <div className="text-zinc-700 dark:text-zinc-300">{ord.itemsSummary}</div>
                    <div className="text-[11px] text-zinc-500">
                      {SHIPPING_TYPE_META[ord.shippingMethod].label} · {ord.deliveryCountry} ·{' '}
                      {ord.deliveryAddress}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        Order: {ord.orderStatus.replace(/_/g, ' ')} · Payment:{' '}
                        {ord.paymentStatus.replace(/_/g, ' ')}
                      </span>
                      {ord.orderStatus === 'pending_seller_confirmation' && (
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateOrderStatus({
                              order: ord,
                              orderStatus: 'cancelled',
                              paymentStatus: 'cancelled',
                              sellerNote: ord.sellerNote || '',
                            })
                          }
                          className="min-h-[32px] px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                    {ord.sellerNote && (
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-400 border-t border-zinc-200/70 dark:border-white/10 pt-1.5">
                        Seller note: {ord.sellerNote}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Seller Fulfillment Queue */}
          <section className="koraa-surface rounded-2xl p-5 space-y-3.5">
            <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Incoming Customer Orders ({sellerOrders.length})
            </h2>
            {!currentUserId ? (
              <p className="text-xs text-zinc-500">Sign in to manage customer orders for your business.</p>
            ) : sellerOrders.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No incoming customer orders yet. Publish listings under your Business Account to start receiving reservations.
              </p>
            ) : (
              <div className="space-y-3">
                {sellerOrders.map((ord) => {
                  const noteDraft = sellerNoteDrafts[ord.id] ?? ord.sellerNote ?? '';
                  return (
                    <div key={ord.id} className="koraa-inset rounded-xl p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-zinc-950 dark:text-zinc-100">
                            {ord.buyerName} (@{ord.buyerHandle})
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {ord.businessName} · {ord.deliveryCountry} ({ord.buyerTimezone || 'UTC'})
                          </div>
                        </div>
                        <div className="font-mono-tabular font-bold text-zinc-950 dark:text-zinc-50">
                          {formatMoney(ord.subtotalAmount, ord.currency)}
                        </div>
                      </div>

                      <div className="text-zinc-700 dark:text-zinc-300">{ord.itemsSummary}</div>
                      <div className="text-[11px] text-zinc-500">
                        Ship to: {ord.deliveryAddress}
                        {ord.deliveryNote ? ` (${ord.deliveryNote})` : ''}
                      </div>

                      <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        Status: {ord.orderStatus.replace(/_/g, ' ')} · Payment:{' '}
                        {ord.paymentStatus.replace(/_/g, ' ')}
                      </div>

                      <input
                        type="text"
                        maxLength={200}
                        value={noteDraft}
                        onChange={(e) =>
                          setSellerNoteDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                        }
                        placeholder="Add tracking number, pickup instructions, or settlement note..."
                        className="w-full min-h-[36px] rounded-lg border border-zinc-200 dark:border-white/10 bg-white dark:bg-[#0E1218] px-3 text-xs"
                      />

                      {ord.orderStatus !== 'cancelled' && ord.orderStatus !== 'completed' && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateOrderStatus({
                                order: ord,
                                orderStatus: 'confirmed_preparing',
                                paymentStatus: ord.paymentStatus,
                                sellerNote: noteDraft,
                              })
                            }
                            className="min-h-[34px] px-2.5 rounded-lg bg-emerald-700 text-white font-semibold"
                          >
                            Confirm Order
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateOrderStatus({
                                order: ord,
                                orderStatus: 'dispatched',
                                paymentStatus: 'payment_confirmed_external',
                                sellerNote: noteDraft || 'Payment confirmed & dispatched by seller',
                              })
                            }
                            className="min-h-[34px] px-2.5 rounded-lg border border-zinc-200 dark:border-white/10 font-semibold"
                          >
                            Mark Dispatched (Paid)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateOrderStatus({
                                order: ord,
                                orderStatus: 'completed',
                                paymentStatus: 'payment_confirmed_external',
                                sellerNote: noteDraft || 'Completed',
                              })
                            }
                            className="min-h-[34px] px-2.5 rounded-lg bg-zinc-900 text-white font-semibold"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateOrderStatus({
                                order: ord,
                                orderStatus: 'cancelled',
                                paymentStatus: 'cancelled',
                                sellerNote: noteDraft || 'Cancelled by seller',
                              })
                            }
                            className="min-h-[34px] px-2.5 rounded-lg bg-rose-600 text-white font-semibold"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PUBLISH LISTING */}
      {subView === 'sell' && (
        <section className="koraa-surface rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Publish Marketplace Product or Service
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Every listing belongs to one of your registered Koraa Business Accounts and supports multi-currency pricing.
              </p>
            </div>
          </div>

          {!currentUserId ? (
            <div className="koraa-inset rounded-xl p-5 text-center space-y-3">
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Sign in and register a Business Account before publishing listings to Koraa Global Marketplace.
              </p>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="min-h-[42px] px-5 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
              >
                Sign In to Continue
              </button>
            </div>
          ) : myBusinesses.length === 0 ? (
            <div className="koraa-inset rounded-xl p-5 text-center space-y-3">
              <Store className="w-7 h-7 mx-auto text-emerald-700 dark:text-emerald-400" />
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Create your Business Account first so customers can inspect your storefront, location, and verification status.
              </p>
              <button
                type="button"
                onClick={onOpenBusinessTab}
                className="min-h-[42px] px-5 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
              >
                Create Business Account
              </button>
            </div>
          ) : (
            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Selling Business Account
                  </span>
                  <select
                    value={activeBizForSell?.id || ''}
                    onChange={(e) => {
                      setSelBizId(e.target.value);
                      const matched = myBusinesses.find((b) => b.id === e.target.value);
                      if (matched) setCurrency(matched.currency);
                    }}
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3 font-medium"
                  >
                    {myBusinesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.country} · {b.currency})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Listing Type</span>
                  <select
                    value={listingType}
                    onChange={(e) => setListingType(e.target.value as 'product' | 'service')}
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3 font-medium"
                  >
                    <option value="product">Physical / Digital Product</option>
                    <option value="service">Professional Service / Booking</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Title</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Handwoven Adire Linen Jacket"
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3"
                  >
                    {MARKETPLACE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">Description</span>
                <textarea
                  rows={2}
                  required
                  minLength={4}
                  maxLength={600}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Include sizes, deliverables, turnaround time, and authenticity details..."
                  className="w-full rounded-xl koraa-inset px-3 py-2"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Currency</span>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-2.5 font-semibold"
                  >
                    {CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">Price</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3 font-mono-tabular"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    {listingType === 'service' ? 'Monthly Slots' : 'Stock Qty'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={1000000}
                    required
                    value={stockCount}
                    onChange={(e) => setStockCount(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3 font-mono-tabular"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Delivery / Fulfillment Mode
                  </span>
                  <select
                    value={shipType}
                    onChange={(e) => setShipType(e.target.value as MarketplaceShippingType)}
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3"
                  >
                    {(Object.keys(SHIPPING_TYPE_META) as MarketplaceShippingType[]).map((key) => (
                      <option key={key} value={key}>
                        {SHIPPING_TYPE_META[key].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    Shipping &amp; Delivery Terms
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={shipInfo}
                    onChange={(e) => setShipInfo(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl koraa-inset px-3"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-medium text-zinc-600 dark:text-zinc-400">
                  Payment Disclosure
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={payDisclosure}
                  onChange={(e) => setPayDisclosure(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl koraa-inset px-3"
                />
              </label>

              <div className="koraa-inset rounded-xl p-3 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="min-h-[38px] px-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Product Photo</span>
                    <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                  </label>
                  {LISTING_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setImageUrl(p.url)}
                      className={`min-h-[36px] px-2.5 rounded-xl font-medium ${
                        imageUrl === p.url
                          ? 'bg-emerald-700 text-white'
                          : 'bg-white dark:bg-[#141923] border border-zinc-200 dark:border-white/10'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                {imageErr && <p className="text-rose-600">{imageErr}</p>}
              </div>

              <button
                type="submit"
                disabled={savingListing}
                className="w-full min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold"
              >
                {savingListing ? 'Publishing Listing...' : 'Publish to Global Marketplace'}
              </button>
            </form>
          )}
        </section>
      )}

      {/* SHOPPING CART & CHECKOUT MODAL */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-lg koraa-surface rounded-2xl p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Shopping Cart &amp; Order Reservation</span>
              </h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {cartGroups.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                Your cart is empty. Add live products or services from the Marketplace catalog.
              </p>
            ) : (
              <form onSubmit={handleCheckout} className="space-y-4 text-xs">
                {cartGroups.map((group) => (
                  <div key={group.key} className="koraa-inset rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-zinc-200/70 dark:border-white/10 pb-2">
                      <span className="font-bold text-zinc-950 dark:text-zinc-100">
                        {group.businessName} ({group.currency})
                      </span>
                      <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-400">
                        Subtotal: {formatMoney(group.subtotalAmount, group.currency)}
                      </span>
                    </div>

                    {group.items.map(({ listing, quantity }) => (
                      <div key={listing.id} className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{listing.title}</div>
                          <div className="text-[11px] text-zinc-500">
                            {formatMoney(listing.price, listing.currency)} each
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(listing.id, -1)}
                            aria-label="Decrease quantity"
                            className="w-7 h-7 rounded-lg border border-zinc-200 dark:border-white/10 flex items-center justify-center"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-mono-tabular font-bold">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(listing.id, 1)}
                            aria-label="Increase quantity"
                            className="w-7 h-7 rounded-lg border border-zinc-200 dark:border-white/10 flex items-center justify-center"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateCartQty(listing.id, -quantity)}
                            aria-label="Remove item"
                            className="w-7 h-7 rounded-lg text-rose-600 flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="font-medium text-zinc-600 dark:text-zinc-400">
                        Shipping Method
                      </span>
                      <select
                        value={shippingMethod}
                        onChange={(e) =>
                          setShippingMethod(e.target.value as MarketplaceShippingType)
                        }
                        className="w-full min-h-[40px] rounded-xl koraa-inset px-2.5"
                      >
                        {(Object.keys(SHIPPING_TYPE_META) as MarketplaceShippingType[]).map((k) => (
                          <option key={k} value={k}>
                            {SHIPPING_TYPE_META[k].label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="font-medium text-zinc-600 dark:text-zinc-400">
                        Delivery Country
                      </span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={64}
                        value={deliveryCountry}
                        onChange={(e) => setDeliveryCountry(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Delivery Address / Pickup City
                    </span>
                    <input
                      type="text"
                      required
                      minLength={4}
                      maxLength={240}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Street, city, postal code or digital contact handle"
                      className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      Note for Seller (Optional)
                    </span>
                    <input
                      type="text"
                      maxLength={200}
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                      placeholder="Preferred color, size, or delivery window..."
                      className="w-full min-h-[40px] rounded-xl koraa-inset px-3"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/35 p-3 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Order &amp; Payment Transparency:</strong> Submitting places a reservation in{' '}
                    <code>awaiting_payment_confirmation</code> status. Koraa does not charge cards or pretend orders are paid until an external payment gateway or seller confirmation occurs.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={placingOrder}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {placingOrder
                      ? 'Submitting Reservation...'
                      : `Submit ${cartGroups.length} Unpaid Order Reservation(s)`}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* REPORT LISTING MODAL */}
      {reportingListing && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4">
          <div className="w-full max-w-md koraa-surface rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-base font-bold">
              Report Listing: {reportingListing.title}
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!reportReason.trim()) return;
                await onReportListing(reportingListing, reportReason.trim());
                setReportingListing(null);
                setReportReason('');
              }}
              className="space-y-3"
            >
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={400}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe counterfeit, prohibited item, or misleading pricing..."
                className="w-full rounded-xl koraa-inset p-3 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportingListing(null)}
                  className="min-h-[40px] px-4 rounded-xl border border-zinc-200 dark:border-white/10 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-rose-700 text-white text-xs font-semibold"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
