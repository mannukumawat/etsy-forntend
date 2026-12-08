// Shared domain types matching the shapes returned by the backend API.

/** Storefront UI language. English variants share one translation and differ only in date/number format. */
export type LanguageCode = 'en-US' | 'en-GB' | 'en-IN' | 'de' | 'fr' | 'it' | 'es' | 'hi';
export type CurrencyCode = string;

/** Store content is authored in English; the API adds `de`/`fr`/`it`/`es`/`hi` when a translation exists. */
export type ContentLanguage = 'de' | 'fr' | 'it' | 'es' | 'hi';
export type Localized = { en: string } & Partial<Record<ContentLanguage, string>>;

/** Integer amount in minor units (cents, paise...). Never use floats for money. */
export type Minor = number;

/** A product video: public URL, optional poster still, and its slot in the combined gallery order. */
export interface ProductVideo {
  src: string;
  poster?: string;
  position: number;
}

export interface ProductImage {
  src: string;
  alt: Localized;
}

/**
 * Category slugs are data-driven: the seeded store ships ceramics / bags / jewellery / home-decor,
 * but the owner can add more through the admin, so this is a plain string.
 */
export type CategorySlug = string;

export interface Category {
  id: CategorySlug;
  slug: CategorySlug;
  /** Parent category slug; null/undefined for top-level categories (the tree is two levels deep). */
  parentId?: CategorySlug | null;
  name: Localized;
  description: Localized;
  image: ProductImage;
  banner: string;
}

export interface OptionValue {
  id: string;
  label: Localized;
  /** CSS colour for swatches (colour options only). */
  swatch?: string;
}

export interface ProductOption {
  id: string; // e.g. "color", "size"
  name: Localized;
  type: 'swatch' | 'button';
  values: OptionValue[];
}

export interface ProductVariant {
  id: string;
  sku: string;
  /** optionId -> valueId */
  options: Record<string, string>;
  /** Base-currency (USD) price in minor units. */
  price: Minor;
  salePrice?: Minor;
  stock: number;
  images: ProductImage[];
  /** The API normally strips hidden variants entirely; this is only a safety net if one arrives. */
  isVisible?: boolean;
}

export interface Review {
  id: string;
  /** Public display name only — the API never returns email, phone, address or order details. */
  author: string;
  rating: number;
  date: string;
  title: string;
  body: string;
  edited?: boolean;
  /** Set by the server from a delivered order of this product; never client-claimed. */
  verifiedPurchase: boolean;
  photos?: string[];
}

export type RatingDistribution = Record<'1' | '2' | '3' | '4' | '5', number>;

/** The signed-in customer's own review (any moderation status). */
export interface OwnReview {
  id: string;
  productId: string;
  productSlug: string;
  productName: { en: string; hi: string };
  rating: number;
  title: string;
  body: string;
  status: 'published' | 'hidden';
  createdAt: string;
  editedAt: string | null;
  photos: string[];
}

export interface ReviewInput {
  rating: number;
  title: string;
  body: string;
  photos: string[];
}

export type ReviewSort = 'newest' | 'highest' | 'lowest';

export interface ReviewPage {
  items: Review[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
  sort: ReviewSort;
  rating: number | null;
  summary: { average: number; count: number; distribution: RatingDistribution };
}

export interface ProductDimension {
  key: 'height' | 'width' | 'depth' | 'diameter' | 'capacity' | 'length' | 'weight' | 'chain' | 'dropLength';
  value: string;
}

export interface Product {
  id: string;
  slug: string;
  name: Localized;
  shortDescription: Localized;
  description: Localized;
  categoryId: CategorySlug;
  /** Delivery profile id (null = the default profile): delivery estimates use that profile's zones. */
  shippingProfileId?: string | null;
  navLinkId?: string | null;
  /** Lowest base price across variants (minor units, USD). */
  price: Minor;
  salePrice?: Minor;
  /** Whole-number % off the list price while a sale (or manual sale price) applies to the cheapest variant. */
  percentOff?: number;
  /** ISO time the automatic sale ends (countdown). Only present while an automatic sale sets the price. */
  saleEndsAt?: string;
  /** Units left when 0 < stock <= the owner's low-stock threshold (drives "Only N left"). */
  stockLeft?: number;
  images: ProductImage[];
  /** Up to 2 product videos (detail endpoint only). `position` = index in the combined photo+video gallery. */
  videos?: ProductVideo[];
  options: ProductOption[];
  variants: ProductVariant[];
  /** Buyer-filled custom fields (detail endpoint only). */
  /** Item details shown on the product page (active attributes only). */
  attributes?: ProductAttribute[];
  /** List rows only: `{ attributeId: valueId[] }`, used to filter the catalogue by attributes. */
  attributeValueIds?: Record<string, string[]>;
  personalisations?: ProductPersonalisation[];
  /** Owner opt-ins (detail endpoint): 'notify me when it's back' when sold out / buyer price offers. */
  allowRestockRequests?: boolean;
  allowOffers?: boolean;
  materials: Localized;
  care: Localized;
  /** Derived from the product's return policy. */
  returnsAllowed: boolean;
  exchangeAllowed: boolean;
  returnDays: number;
  /** Processing time (calendar days) from the product's processing profile, else the store default. */
  processing?: { kind: 'made_to_order' | 'ready_to_dispatch'; minDays: number; maxDays: number };
  dimensions: ProductDimension[];
  /** Newest few published reviews (detail endpoint only; empty in lists). */
  reviews: Review[];
  /** Average of published reviews, 0 when there are none. */
  rating: number;
  reviewCount: number;
  reviewDistribution: RatingDistribution;
  tags: string[];
  isFeatured: boolean;
  isBestseller: boolean;
  isNew: boolean;
  createdAt: string;
  /** Position used by the "featured" sort. */
  featuredRank: number;
}

/** One attribute of a product (Shape: Oval ...), as shown on the product page. */
export interface ProductAttribute {
  id: string;
  name: string;
  values: Array<{ id: string; label: string }>;
}

/** A filterable attribute with the values in use and how many products have each (shop facets). */
export interface AttributeFacet {
  id: string;
  name: string;
  inputType: 'single' | 'multi';
  values: Array<{ id: string; label: string; count: number }>;
}

/** Public attribute definition (all values, no counts). */
export interface AttributeDef {
  id: string;
  name: string;
  inputType: 'single' | 'multi';
  maxSelect: number | null;
  values: Array<{ id: string; label: string }>;
}

export type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'newest';
export type AvailabilityFilter = 'in_stock' | 'out_of_stock';

export interface ProductQuery {
  q?: string;
  categories?: CategorySlug[];
  /** Price bounds in the *display* currency, major units. */
  minPrice?: number;
  maxPrice?: number;
  currency: CurrencyCode;
  minRating?: number;
  availability?: AvailabilityFilter[];
  onSale?: boolean;
  navLinkId?: string;
  /** `{ attributeId: valueId[] }`: AND across attributes, OR within one. */
  attributes?: Record<string, string[]>;
  sort?: SortOption;
  page?: number;
  pageSize?: number;
}

export interface ProductListResult {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  facets: {
    categories: Record<CategorySlug, number>;
    availability: Record<AvailabilityFilter, number>;
    attributes?: AttributeFacet[];
  };
}

// ---------- Cart ----------

/** A custom field the shopper fills in before adding the product to the cart (owner-defined, max 5 per product). */
export interface ProductPersonalisation {
  id: string;
  title: string;
  type: 'text' | 'list';
  required: boolean;
  /** Max characters of a text field. */
  maxLength: number;
  instructions?: string;
  /** Choices of a list field. */
  options: Array<{ id: string; label: string }>;
}

export interface CartLine {
  productId: string;
  variantId: string;
  quantity: number;
  addedAt: string;
  /** Personalisation answers (fieldId -> text / chosen option label). Same variant + different answers = separate lines. */
  personalisation?: Record<string, string>;
}

export interface WishlistItem {
  productId: string;
  variantId?: string;
  addedAt: string;
}

// ---------- Currency ----------

export interface RateSnapshot {
  base: 'USD';
  rates: Record<CurrencyCode, number>;
  asOf: string;
  illustrative: boolean;
}

// ---------- Address / shipping ----------

export interface Address {
  fullName: string;
  phoneCountry: string; // ISO country code used for the dial prefix
  phone: string;
  country: string; // ISO 3166-1 alpha-2
  line1: string;
  line2?: string;
  /** Optional where the country has no city line (e.g. Singapore, Hong Kong). */
  city?: string;
  region?: string;
  postalCode?: string;
}

export interface SavedAddress extends Address {
  id: string;
  label: string;
  isDefault: boolean;
}

export type ShippingMethodId = 'standard' | 'express';

export interface ShippingQuote {
  id: ShippingMethodId;
  /** Amount in the requested display currency, minor units. */
  amount: Minor;
  minDays: number;
  maxDays: number;
}

export interface CartTotals {
  currency: CurrencyCode;
  itemCount: number;
  subtotal: Minor;
  discount: Minor;
  shipping: Minor | null;
  tax: Minor;
  taxRate: number;
  total: Minor;
}

// ---------- Orders ----------

export type OrderStatus = 'placed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentMethodPreview = 'card' | 'upi' | 'wallet';

/** What the shopper entered for one personalisation field, saved on the order line. */
export interface OrderLinePersonalisation {
  /** Product field id (lets "buy again" pre-fill the same field). */
  id: string;
  title: string;
  value: string;
}

export interface OrderLine {
  id: string;
  productId: string;
  variantId: string;
  slug: string;
  name: Localized;
  variantLabel: Localized | null;
  image: ProductImage;
  unitPrice: Minor;
  quantity: number;
  lineTotal: Minor;
  /** The shopper's personalisation answers (empty when the product had none). */
  personalisation?: OrderLinePersonalisation[];
  /** Server-side fulfilment counters (present on order-detail responses). */
  cancelledQty?: number;
  returnedQty?: number;
  exchangedQty?: number;
  returnsAllowed?: boolean;
  exchangeAllowed?: boolean;
  returnRef?: string;
  returnStatus?: string | null;
  returnRefundAmount?: number | null;
  exchangeRef?: string;
  /** Price of one selected replacement unit in the order currency. */
  exchangeReplacementUnitPrice?: Minor | null;
  /** Total replacement-minus-original difference for the active exchange. */
  exchangePriceDifference?: Minor | null;
  exchangeStatus?: string | null;
  exchangeReplacementVariantId?: string | null;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  date: string;
}

export interface Order {
  id: string;
  number: string;
  createdAt: string;
  userId?: string;
  email: string;
  phone: string;
  lines: OrderLine[];
  currency: CurrencyCode;
  rateSnapshot: RateSnapshot;
  subtotal: Minor;
  discount: Minor;
  couponCode?: string;
  shipping: Minor;
  tax: Minor;
  taxRate: number;
  total: Minor;
  refundedTotal: Minor;
  shippingMethod: { id: ShippingMethodId; minDays: number; maxDays: number };
  address: Address;
  paymentMethod: PaymentMethodPreview;
  status: OrderStatus;
  timeline: OrderTimelineEntry[];
  tracking?: { carrier: string; number: string };
}

// ---------- Returns ----------

export type ReturnStatus =
  | 'requested' | 'approved' | 'rejected' | 'shipping_arranged'
  | 'in_transit' | 'received' | 'inspected' | 'refunded' | 'withdrawn' | 'closed';

export interface ReturnRequest {
  id: string;
  reference: string;
  orderId: string;
  lineId: string;
  requestedQty: number;
  approvedQty: number | null;
  receivedQty: number | null;
  acceptedQty: number | null;
  reason: string;
  customerNote: string | null;
  photos: string[];
  status: ReturnStatus;
  shippingMethod: string | null;
  customerCarrier: string | null;
  customerTracking: string | null;
  returnCarrier: string | null;
  returnTracking: string | null;
  refundableAmount: number;
  shippingFee: number;
  refundAmount: number | null;
  returnWindowDays: number;
  requestedAt: string;
  decidedAt: string | null;
  receivedAt: string | null;
  inspectedAt: string | null;
  refundedAt: string | null;
  rejectionReason: string | null;
  pickupAddress: string | null;
  events: Array<{ id: string; type: string; actor: string; message: string | null; createdAt: string }>;
  refund: { id: string; amount: number; method: string; status: string; reference: string | null; completedAt: string | null } | null;
}

// ---------- Exchanges ----------

export type ExchangeStatus =
  | 'requested' | 'approved' | 'rejected' | 'shipped' | 'delivered' | 'closed' | 'withdrawn';

export interface ExchangeRequest {
  id: string;
  reference: string;
  orderId: string;
  lineId: string;
  originalVariantId: string;
  replacementVariantId: string;
  requestedQty: number;
  approvedQty: number | null;
  reason: string;
  customerNote: string | null;
  status: ExchangeStatus;
  priceDifference: number;
  currency: string | null;
  exchangeWindowDays: number;
  replacementCarrier: string | null;
  replacementTracking: string | null;
  requestedAt: string;
  decidedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  closedAt: string | null;
  events: Array<{ id: string; type: string; actor: string; message: string | null; createdAt: string }>;
}

// ---------- Bank accounts ----------

export interface BankAccount {
  id: string;
  accountHolderName: string;
  accountNumberMasked: string;
  ifscCode: string;
  createdAt: string;
}

// ---------- Account ----------

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: string;
  avatarUrl?: string;
  gender?: string;
  languages?: string;
  occupation?: string;
  pincode?: string;
  city?: string;
  state?: string;
  dateOfBirth?: string;
  maritalStatus?: string;
  numberOfKids?: string;
  education?: string;
  monthlyIncome?: string;
}
