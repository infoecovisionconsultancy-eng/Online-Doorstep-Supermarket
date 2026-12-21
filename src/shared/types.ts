export type StaffRole =
  | 'Super Administrator'
  | 'Store Owner'
  | 'General Manager'
  | 'Inventory Manager'
  | 'Cashier'
  | 'Sales Attendant'
  | 'Warehouse Staff'
  | 'Delivery Manager'
  | 'Delivery Rider'
  | 'Customer Support Agent'
  | 'Accountant';

export type PermissionKey =
  | 'admin.all'
  | 'products.manage'
  | 'products.view_cost'
  | 'inventory.manage'
  | 'pos.sell'
  | 'orders.manage'
  | 'delivery.manage'
  | 'delivery.assigned'
  | 'payments.verify'
  | 'finance.view'
  | 'staff.manage'
  | 'promotions.manage'
  | 'support.manage';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Payment processing'
  | 'Paid'
  | 'Preparing'
  | 'Packed'
  | 'Ready for dispatch'
  | 'Assigned to rider'
  | 'Out for delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned'
  | 'Refunded';

export type PaymentMethod = 'mpesa' | 'cod' | 'bank_transfer' | 'card';

export type PaymentStatus =
  | 'Pending'
  | 'Processing'
  | 'Successful'
  | 'Failed'
  | 'Cancelled'
  | 'Refunded'
  | 'Partially refunded';

export interface ProductVariation {
  id: string;
  label: string;
  priceDelta: number;
  stock: number;
  skuSuffix: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
  moderated: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl?: string;
  iconKey: string;
  sortOrder: number;
}

export type MarketTier = 'value' | 'standard' | 'premium';

/** Public-facing product shape (never exposes buyingPrice). */
export interface PublicProduct {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  subcategory: string;
  brand: string;
  sellingPrice: number;
  discountedPrice: number | null;
  availableQuantity: number;
  minStockLevel: number;
  unit: string;
  weight: string;
  expiryDate: string | null;
  status: 'active' | 'draft' | 'out_of_stock';
  featured: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  trending: boolean;
  variations: ProductVariation[];
  branchId?: string;
  branchStock: Record<string, number>;
  rating: number;
  reviewCount: number;
  audienceTags?: string[];
  platformSource?: string;
  marketTier?: MarketTier;
  isDemoData: boolean;
}

/** Admin product shape including internal cost price and supplier info. */
export interface AdminProduct extends PublicProduct {
  buyingPrice: number;
  supplierId?: string;
  supplierName?: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  zoneId: string;
  county: string;
  town: string;
  estate: string;
  streetAddress: string;
  landmark: string;
  phone: string;
  isDefault: boolean;
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'customer';
  addresses: SavedAddress[];
  wishlistIds: string[];
  marketingOptIn: boolean;
  smsOptIn: boolean;
  loyaltyPoints: number;
  verified: boolean;
  emailVerifiedAt?: string | null;
  createdAt: string;
}

export type LocationCategory =
  | 'supermarket'
  | 'mall'
  | 'mini_supermarket'
  | 'convenience_shop'
  | 'shopping_centre'
  | 'residential_estate'
  | 'market_commercial';

export type LocationCoordSource =
  | 'user_verified'
  | 'google_places'
  | 'google_geocoding'
  | 'manual_admin'
  | 'unverified';

export interface DeliveryLocation {
  id: string;
  name: string;
  chain?: string;
  category: LocationCategory;
  county: string;
  zoneId: string;
  neighbourhood: string;
  address: string;
  lat: number | null;
  lng: number | null;
  placeId?: string | null;
  verified: boolean;
  active: boolean;
  coordSource: LocationCoordSource;
  verifiedAt?: string | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryZone {
  id: string;
  county: string;
  town: string;
  estate: string;
  name: string;
  branchId: string;
  fee: number;
  baseDistanceKm?: number;
  perKmFee?: number;
  minOrderValue: number;
  freeDeliveryThreshold: number;
  etaWindow: string;
  neighbourhoods?: string[];
  active: boolean;
  adminOverrideOnly?: boolean;
}

export interface Branch {
  id: string;
  name: string;
  code: string;
  county: string;
  town: string;
  address: string;
  phone: string;
  hours: string;
  active: boolean;
  lat?: number;
  lng?: number;
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  category: string;
  leadTimeDays: number;
  balanceKES: number;
}

export interface Rider {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  plateNumber: string;
  branchId: string;
  status: 'Available' | 'On Delivery' | 'Offline';
  activeDeliveries: number;
  completedDeliveries: number;
}

export interface Promotion {
  id: string;
  code: string;
  title: string;
  description: string;
  type: 'percentage' | 'fixed' | 'free_delivery';
  value: number;
  minSpend: number;
  maxUses: number;
  usedCount: number;
  startsAt: string;
  expiresAt: string;
  active: boolean;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  variationLabel?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  buyingPrice: number;
  lineTotal: number;
  imageUrl: string;
}

export interface OrderActivity {
  at: string;
  status: OrderStatus;
  note: string;
  actor: string;
}

export interface GpsCoordinate {
  lat: number;
  lng: number;
}

export interface OrderLiveLocation {
  lat: number;
  lng: number;
  heading?: number | null;
  speedKmh?: number | null;
  accuracyMeters?: number | null;
  source: 'device_gps' | 'rider_update';
  updatedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  source: 'online' | 'pos';
  branchId: string;
  branchName?: string;
  branchAddress?: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  zoneId: string;
  zoneName: string;
  county?: string;
  neighbourhood?: string;
  landmarkLocationId?: string | null;
  deliveryAddress: string;
  landmark: string;
  distanceKm?: number | null;
  adminZoneOverride?: boolean;
  deliveryCoords?: GpsCoordinate | null;
  liveLocation?: OrderLiveLocation | null;
  deliveryDate: string;
  timeSlot: string;
  deliveryInstructions: string;
  contactBeforeArrival: boolean;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  promoCode: string | null;
  deliveryFee: number;
  baseTransportFee?: number;
  distanceTransportFee?: number;
  bulkyHandlingFee?: number;
  transportCommission?: number;
  riderPayout?: number;
  taxAmount: number;
  totalAmount: number;
  costOfGoodsSold: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string | null;
  bankAccountId?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  orderStatus: OrderStatus;
  riderId: string | null;
  riderName: string | null;
  deliveryConfirmationCode: string;
  deliveryProofNote: string | null;
  activity: OrderActivity[];
  createdAt: string;
  isDemoData: boolean;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  reference: string;
  phoneNumber?: string;
  bankAccountId?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  channelNote: string;
  verifiedBy?: string;
  createdAt: string;
  isDemoData: boolean;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  branchId: string;
  type: 'receive' | 'sale' | 'reserve' | 'adjustment' | 'damage' | 'expired' | 'return' | 'transfer';
  quantityDelta: number;
  note: string;
  actor: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderNumber?: string;
  category: 'Order Issue' | 'Delivery' | 'Refund Request' | 'Product Enquiry' | 'General';
  subject: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  adminReply?: string;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: StaffRole;
  branchId: string;
  active: boolean;
  lastActiveAt: string;
}

export interface OperatingExpense {
  id: string;
  category: 'Delivery & Fuel' | 'Salaries' | 'Utilities & Rent' | 'Payment Fees' | 'Packaging' | 'Marketing' | 'Other';
  description: string;
  amount: number;
  date: string;
  recordedBy: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  role: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export interface CartItemInput {
  productId: string;
  variationId?: string;
  quantity: number;
}

export interface CartLineResolved {
  productId: string;
  variationId?: string;
  variationLabel?: string;
  sku: string;
  name: string;
  unit: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  lineTotal: number;
}

export interface GmailDigest {
  id: string;
  threadId: string;
  senderName: string;
  senderEmail: string;
  subject: string;
  snippet: string;
  dateIso: string;
  bodyText: string;
  readingMinutes: number;
  category: 'newsletter' | 'order' | 'general';
  labelIds: string[];
  isUnread: boolean;
  listUnsubscribe?: string;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName: string;
  paybillOrTill?: string;
  swiftCode?: string;
  currency: string;
  instructions?: string;
  isDefault: boolean;
  active: boolean;
  isDemoData?: boolean;
  createdAt: string;
}

export interface ProductImageAnalysis {
  name: string;
  brand: string;
  categorySlug: string;
  unit: string;
  weight: string;
  description: string;
  suggestedBuyingPrice: number;
  suggestedSellingPrice: number;
  detectedBarcode: string;
}

export type HirePurchaseTermMonths = 4 | 5;

export type HirePurchaseStatus = 'Quoted' | 'Active' | 'Cleared' | 'Released' | 'Cancelled';

export type HirePurchaseFulfillment = 'pickup' | 'delivery';

export interface HirePurchaseItem {
  productId: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  imageUrl: string;
  unit: string;
  quantity: number;
  cashUnitPrice: number;
  cashLineTotal: number;
  hpLineTotal: number;
}

export interface HirePurchaseScheduleItem {
  instalmentNumber: number;
  label: string;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  status: 'Pending' | 'Partial' | 'Paid' | 'Overdue';
  paidAt?: string | null;
  reminderSentAt?: string | null;
  overdueNoticeSentAt?: string | null;
}

export interface HirePurchasePayment {
  id: string;
  receiptNumber: string;
  planId: string;
  quoteNumber: string;
  type: 'deposit' | 'instalment' | 'final_clearance';
  method: PaymentMethod;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reference: string;
  status: 'Pending' | 'Verified';
  note?: string;
  recordedBy: string;
  verifiedBy?: string | null;
  createdAt: string;
  verifiedAt?: string | null;
}

export interface HirePurchaseReceipt {
  receiptNumber: string;
  planId: string;
  quoteNumber: string;
  paymentId: string;
  paymentType: 'deposit' | 'instalment' | 'final_clearance';
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  itemsSummary: string;
  termMonths: HirePurchaseTermMonths;
  method: PaymentMethod;
  reference: string;
  amountPaid: number;
  balanceBefore: number;
  balanceAfter: number;
  totalHirePurchasePrice: number;
  totalPaidToDate: number;
  isFullyCleared: boolean;
  nextDueDate: string | null;
  releasePolicy: string;
  issuedAt: string;
}

export interface HirePurchaseEmailLog {
  id: string;
  type: 'quote_created' | 'payment_receipt' | 'due_reminder' | 'overdue_alert' | 'fully_cleared';
  recipientEmail: string;
  subject: string;
  deliveryMode: 'email' | 'preview';
  instalmentNumber?: number | null;
  previewSummary: string;
  sentAt: string;
}

export interface HirePurchasePlan {
  id: string;
  quoteNumber: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: HirePurchaseItem[];
  termMonths: HirePurchaseTermMonths;
  markupRate: number;
  cashSubtotal: number;
  markupAmount: number;
  deliveryFee: number;
  totalHirePurchasePrice: number;
  depositRate: number;
  depositAmount: number;
  balanceAfterDeposit: number;
  monthlyInstalmentAmount: number;
  totalPaid: number;
  remainingBalance: number;
  fulfillment: HirePurchaseFulfillment;
  zoneId?: string | null;
  zoneName?: string | null;
  branchId: string;
  branchName: string;
  deliveryAddress?: string | null;
  releasePolicy: string;
  status: HirePurchaseStatus;
  hasOverdue: boolean;
  nextDueDate: string | null;
  quoteExpiresAt: string;
  schedule: HirePurchaseScheduleItem[];
  payments: HirePurchasePayment[];
  receipts: HirePurchaseReceipt[];
  emailLogs: HirePurchaseEmailLog[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
  clearedAt?: string | null;
  releasedAt?: string | null;
  releasedBy?: string | null;
  isDemoData?: boolean;
}


