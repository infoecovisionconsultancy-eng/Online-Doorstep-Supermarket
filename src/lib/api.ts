import type {
  AdminProduct,
  AuditLog,
  BankAccount,
  Branch,
  Category,
  CustomerProfile,
  DeliveryLocation,
  DeliveryZone,
  HirePurchaseEmailLog,
  HirePurchaseFulfillment,
  HirePurchasePayment,
  HirePurchasePlan,
  HirePurchaseReceipt,
  HirePurchaseTermMonths,
  OperatingExpense,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  ProductImageAnalysis,
  ProductReview,
  Promotion,
  PublicProduct,
  Rider,
  StaffMember,
  StaffRole,
  StockMovement,
  Supplier,
  SupportTicket,
} from '../shared/types';

// Hold Bearer session tokens strictly in JS memory (never persisted in localStorage/sessionStorage)
let appSessionToken: string | null = null;

export function setAppSessionToken(token: string | null): void {
  appSessionToken = token;
}

export function getAppSessionToken(): string | null {
  return appSessionToken;
}

export interface AdminSecurityStatus {
  configured: boolean;
  needsSetup: boolean;
  source: 'env' | 'stored' | 'none';
  sessionTimeoutMinutes: number;
  lockedUntil: string | null;
  authenticated: boolean;
  user: { id: string; email: string; fullName: string; role: string } | null;
  dataProtection: {
    passwordHashing: string;
    sessionMode: string;
    fieldEncryptionAtRest: boolean;
    storeFilePermissions: string;
    csvFormulaGuard: boolean;
    bruteForceProtection: string;
    emailOtpMode?: 'resend' | 'smtp' | 'preview' | 'unconfigured';
  };
}

export interface SecurityOverview {
  checks: { label: string; ok: boolean; fix: string }[];
  twoFactor: boolean;
  recoveryLeft: number;
  blocked: { at: string; ip: string; area: string }[];
}

export interface StudioImage {
  id: string;
  prompt: string;
  style: string;
  createdAt: string;
}

export interface StudioRequest {
  prompt: string;
  style: '3d' | 'studio' | 'lifestyle' | 'poster';
  aspectRatio: '1:1' | '4:5' | '16:9' | '9:16';
  quality: 'standard' | 'pro';
  referenceDataUrl?: string;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (appSessionToken) {
    headers.Authorization = `Bearer ${appSessionToken}`;
  }
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    if (res.status === 401 && data?.code === 'ADMIN_AUTH_REQUIRED') {
      appSessionToken = null;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ods-admin-auth-required'));
      }
    }
    throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { code: data.code });
  }
  return data as T;
}

export interface StorefrontPayload {
  categories: Category[];
  zones: DeliveryZone[];
  locations: DeliveryLocation[];
  branches: Branch[];
  promotions: Promotion[];
  products: PublicProduct[];
  bankAccounts: BankAccount[];
  demoCleared: boolean;
}

export const api = {
  getSecurityOverview: () => request<SecurityOverview>('/api/admin/security/overview'),
  setupTwoFactor: () =>
    request<{ secret: string; uri: string }>('/api/admin/security/2fa/setup', { method: 'POST' }),
  enableTwoFactor: (code: string) =>
    request<{ token: string; recovery: string[] }>('/api/admin/security/2fa/enable', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),
  disableTwoFactor: (code: string) =>
    request<{ token: string }>('/api/admin/security/2fa/disable', { method: 'POST', body: JSON.stringify({ code }) }),
  getStudio: () => request<{ configured: boolean; images: StudioImage[] }>('/api/admin/studio'),
  generateStudioImage: (body: StudioRequest) =>
    request<{ image: StudioImage }>('/api/admin/studio/generate', { method: 'POST', body: JSON.stringify(body) }),
  useStudioImage: (id: string, productId: string) =>
    request<{ ok: boolean }>(`/api/admin/studio/${id}/use`, { method: 'POST', body: JSON.stringify({ productId }) }),
  getStorefront: () => request<StorefrontPayload>('/api/storefront'),
  getProductDetail: (id: string) =>
    request<{ product: PublicProduct; reviews: ProductReview[] }>(`/api/products/${id}`),
  lookupProductByBarcode: (code: string) =>
    request<{
      found: boolean;
      source: 'store' | 'reference_preset';
      barcode: string;
      pricing: {
        originalPrice: number;
        finalPrice: number;
        hasDiscount: boolean;
        savingsAmount: number;
        savingsPercent: number;
      };
      product?: PublicProduct | AdminProduct;
      preset?: {
        barcode: string;
        name: string;
        brand: string;
        categoryId: string;
        subcategory: string;
        unit: string;
        weight: string;
        sellingPrice: number;
        discountedPrice: number;
        description: string;
        buyingPrice?: number;
      };
    }>(`/api/products/barcode/${encodeURIComponent(code)}`),
  postReview: (id: string, body: { customerName: string; rating: number; comment: string }) =>
    request<{ review: ProductReview }>(`/api/products/${id}/reviews`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  validatePromo: (code: string, subtotal: number) =>
    request<{ valid: boolean; promo: Promotion; discountAmount: number; freeDelivery: boolean }>(
      '/api/promotions/validate',
      { method: 'POST', body: JSON.stringify({ code, subtotal }) }
    ),
  createOrder: (payload: {
    idempotencyKey: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    zoneId: string;
    county?: string;
    neighbourhood?: string;
    landmarkLocationId?: string | null;
    deliveryAddress: string;
    landmark: string;
    distanceKm?: number | null;
    adminZoneOverride?: boolean;
    deliveryDate: string;
    timeSlot: string;
    deliveryInstructions: string;
    contactBeforeArrival: boolean;
    deliveryCoords?: { lat: number; lng: number };
    paymentMethod: PaymentMethod;
    mpesaPhone?: string;
    bankAccountId?: string;
    bankReference?: string;
    promoCode?: string;
    items: Array<{ productId: string; variationId?: string; quantity: number }>;
  }) =>
    request<{ order: Order; paymentNotice?: string; duplicatePrevented?: boolean }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  trackOrder: (orderNumber: string) =>
    request<{ order: Order }>(`/api/orders/track/${encodeURIComponent(orderNumber)}`),
  submitBankReference: (orderIdOrNumber: string, bankReference: string) =>
    request<{ order: Order }>(`/api/orders/${encodeURIComponent(orderIdOrNumber)}/bank-reference`, {
      method: 'PUT',
      body: JSON.stringify({ bankReference }),
    }),
  updateOrderLocation: (
    orderIdOrNumber: string,
    body: {
      lat: number;
      lng: number;
      heading?: number | null;
      speedKmh?: number | null;
      accuracyMeters?: number | null;
      source?: 'device_gps' | 'rider_update';
    }
  ) =>
    request<{ order: Order }>(`/api/orders/${encodeURIComponent(orderIdOrNumber)}/location`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  clearOrderLocation: (orderIdOrNumber: string) =>
    request<{ ok: boolean }>(`/api/orders/${encodeURIComponent(orderIdOrNumber)}/location`, {
      method: 'DELETE',
    }),
  setOrderDeliveryPin: (orderIdOrNumber: string, coords: { lat: number; lng: number }) =>
    request<{ deliveryCoords: { lat: number; lng: number } }>(
      `/api/orders/${encodeURIComponent(orderIdOrNumber)}/delivery-pin`,
      { method: 'PUT', body: JSON.stringify(coords) }
    ),
  getMyOrders: () => request<{ orders: Order[] }>('/api/orders/my'),
  getSignupMode: () =>
    request<{ signupMode: 'otp' | 'preview' | 'direct' | 'blocked'; emailRequired: boolean }>(
      '/api/auth/signup-mode'
    ),
  requestRegisterOtp: (body: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword?: string;
  }) =>
    request<{
      ok: true;
      challengeId: string;
      expiresAt: string;
      resendAvailableInSeconds: number;
      deliveryMode: 'email' | 'preview';
      previewOtp?: string;
    }>('/api/auth/register/request-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  resendRegisterOtp: (body: { challengeId?: string; email: string }) =>
    request<{
      ok: true;
      challengeId: string;
      expiresAt: string;
      resendAvailableInSeconds: number;
      deliveryMode: 'email' | 'preview';
      previewOtp?: string;
    }>('/api/auth/register/resend-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  verifyRegisterOtp: (body: { challengeId?: string; email: string; otp: string }) =>
    request<{ token: string; user: CustomerProfile }>('/api/auth/register/verify-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  register: (body: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword?: string;
  }) =>
    request<{ token: string; user: CustomerProfile; emailVerificationPending?: boolean }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),
  login: (body: { email: string; password: string }) =>
    request<{ token: string; kind: 'customer' | 'staff'; user: CustomerProfile | StaffMember }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(body) }
    ),
  me: () => request<{ kind: 'customer' | 'staff'; user: CustomerProfile | StaffMember }>('/api/auth/me'),
  updateProfile: (body: Partial<Pick<CustomerProfile, 'fullName' | 'phone' | 'marketingOptIn' | 'smsOptIn'>>) =>
    request<{ user: CustomerProfile }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  addAddress: (body: {
    label: string;
    zoneId: string;
    streetAddress: string;
    landmark: string;
    phone: string;
    isDefault?: boolean;
  }) =>
    request<{ user: CustomerProfile }>('/api/auth/addresses', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  submitTicket: (body: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    orderNumber?: string;
    category: string;
    subject: string;
    message: string;
  }) =>
    request<{ ticket: SupportTicket }>('/api/support/tickets', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getSalesSummary: (branchId = 'all') =>
    request<{
      metrics: {
        totalSalesAmount: number;
        posSalesAmount: number;
        ordersHandled: number;
        posTransactions: number;
        itemsSold: number;
        averageBasket: number;
        pendingPrepCount: number;
      };
      byMethod: Record<PaymentMethod, number>;
      branches: Branch[];
      products: PublicProduct[];
      orders: Order[];
    }>(`/api/sales/summary?branchId=${encodeURIComponent(branchId)}`),
  // Admin security & authentication endpoints
  getAdminSecurityStatus: () => request<AdminSecurityStatus>('/api/admin/security/status'),
  setupAdminPassword: (body: { password: string; confirmPassword: string; email?: string }) =>
    request<{ token: string; status: AdminSecurityStatus }>('/api/admin/security/setup', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  loginAdminDashboard: (body: { password: string; email?: string; code?: string }) =>
    request<{ token: string; status: AdminSecurityStatus }>('/api/admin/security/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logoutAdminDashboard: () =>
    request<{ ok: boolean }>('/api/admin/security/logout', { method: 'POST' }),
  changeAdminPassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ token: string; status: AdminSecurityStatus }>('/api/admin/security/change-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateAdminSecuritySettings: (body: { sessionTimeoutMinutes: number }) =>
    request<{ status: AdminSecurityStatus }>('/api/admin/security/settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  revokeAdminSessions: () =>
    request<{ token: string; status: AdminSecurityStatus }>('/api/admin/security/revoke-sessions', {
      method: 'POST',
    }),
  downloadOrdersCsv: async () => {
    const headers: Record<string, string> = {};
    if (appSessionToken) headers.Authorization = `Bearer ${appSessionToken}`;
    const res = await fetch('/api/admin/export/orders.csv', { headers });
    if (!res.ok) {
      throw new Error('Could not export CSV. Please ensure you are signed in.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'doorstep-orders-export.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  // Admin endpoints
  getAdminOverview: (days = 0) =>
    request<{
      finance: {
        grossSalesRevenue: number;
        totalDiscounts: number;
        netSalesRevenue: number;
        costOfGoodsSold: number;
        grossProfit: number;
        operatingExpenses: number;
        refunds: number;
        netOperatingProfit: number;
        orderCount: number;
        averageOrderValue: number;
        grossMarginPct: number;
      };
      counts: {
        totalOrders: number;
        pendingOrders: number;
        completedOrders: number;
        cancelledOrders: number;
        totalCustomers: number;
        totalProducts: number;
        lowStockCount: number;
        inventoryValue: number;
      };
      lowStockProducts: AdminProduct[];
      topCategories: Array<{ name: string; revenue: number }>;
      revenueTrend: Array<{ date: string; revenue: number; orders: number }>;
      paymentSummary: Record<PaymentMethod, number>;
      demoCleared: boolean;
    }>(`/api/admin/overview?days=${days}`),
  getAdminBootstrap: () =>
    request<{
      categories: Category[];
      products: AdminProduct[];
      orders: Order[];
      payments: PaymentRecord[];
      suppliers: Supplier[];
      stockMovements: StockMovement[];
      branches: Branch[];
      zones: DeliveryZone[];
      locations: DeliveryLocation[];
      riders: Rider[];
      promotions: Promotion[];
      staff: StaffMember[];
      customers: CustomerProfile[];
      supportTickets: SupportTicket[];
      expenses: OperatingExpense[];
      bankAccounts: BankAccount[];
      auditLogs: AuditLog[];
      mpesaConfigured: boolean;
    }>('/api/admin/bootstrap'),
  createProduct: (body: Record<string, unknown>) =>
    request<{ product: AdminProduct }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  analyzeProductImage: (imageDataUrl: string, barcode?: string) =>
    request<{ analysis: ProductImageAnalysis }>('/api/admin/products/analyze-image', {
      method: 'POST',
      body: JSON.stringify({ imageDataUrl, barcode }),
    }),
  updateProduct: (id: string, body: Record<string, unknown>) =>
    request<{ product: AdminProduct }>(`/api/admin/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteProduct: (id: string) =>
    request<{ deletedId: string; sku: string; name: string }>(`/api/admin/products/${id}`, {
      method: 'DELETE',
    }),
  bulkUpdateProducts: (body: {
    ids: string[];
    action: 'set_status' | 'set_category' | 'adjust_price_percent' | 'set_flag' | 'delete';
    status?: 'active' | 'draft' | 'out_of_stock';
    categoryId?: string;
    percent?: number;
    flag?: 'featured' | 'bestSeller' | 'newArrival' | 'trending';
    enabled?: boolean;
  }) =>
    request<{ affected: number; action: string }>('/api/admin/products/bulk-update', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  bulkImportCsv: (csv: string) =>
    request<{ added: number; updated?: number; skipped?: number }>('/api/admin/products/bulk-csv', {
      method: 'POST',
      body: JSON.stringify({ csv }),
    }),
  createCategory: (body: { name: string; description?: string; imageUrl?: string; sortOrder?: number }) =>
    request<{ category: Category }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateCategory: (
    id: string,
    body: { name?: string; description?: string; imageUrl?: string; sortOrder?: number }
  ) =>
    request<{ category: Category }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteCategory: (id: string) =>
    request<{ deletedId: string }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adjustInventory: (body: {
    productId: string;
    branchId: string;
    type: 'receive' | 'adjustment' | 'damage' | 'expired' | 'return';
    quantity: number;
    note: string;
  }) =>
    request<{ product: AdminProduct; movement: StockMovement }>('/api/admin/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  posCheckout: (body: {
    branchId: string;
    customerName: string;
    paymentMethod: PaymentMethod;
    items: Array<{ productId: string; quantity: number }>;
  }) =>
    request<{ order: Order }>('/api/admin/pos/checkout', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateOrderStatus: (id: string, status: OrderStatus, note?: string, deliveryProofNote?: string) =>
    request<{ order: Order }>(`/api/admin/orders/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, note, deliveryProofNote }),
    }),
  assignRider: (id: string, riderId: string) =>
    request<{ order: Order; rider: Rider }>(`/api/admin/orders/${id}/assign-rider`, {
      method: 'PUT',
      body: JSON.stringify({ riderId }),
    }),
  verifyPayment: (id: string, status: 'Successful' | 'Failed' | 'Refunded') =>
    request<{ payment: PaymentRecord }>(`/api/admin/payments/${id}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  updateZone: (
    id: string,
    body: {
      active?: boolean;
      fee?: number;
      baseDistanceKm?: number;
      perKmFee?: number;
      minOrderValue?: number;
      freeDeliveryThreshold?: number;
      etaWindow?: string;
      branchId?: string;
      neighbourhoods?: string[];
    }
  ) =>
    request<{ zone: DeliveryZone }>(`/api/admin/zones/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  createZone: (body: Partial<DeliveryZone>) =>
    request<{ zone: DeliveryZone }>('/api/admin/zones', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getLocations: (params?: { zoneId?: string; category?: string; q?: string; includeInactive?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.zoneId) qs.set('zoneId', params.zoneId);
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    if (params?.includeInactive) qs.set('includeInactive', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ locations: DeliveryLocation[]; total: number }>(`/api/locations${suffix}`);
  },
  createLocation: (body: Partial<DeliveryLocation>) =>
    request<{ location: DeliveryLocation }>('/api/admin/locations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateLocation: (id: string, body: Partial<DeliveryLocation>) =>
    request<{ location: DeliveryLocation }>(`/api/admin/locations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteLocation: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/locations/${id}`, {
      method: 'DELETE',
    }),
  geocodeLocation: (query: string) =>
    request<{
      formattedAddress: string;
      placeId: string | null;
      lat: number;
      lng: number;
      source: string;
      fallbackToClientPlaces?: boolean;
    }>('/api/admin/locations/geocode', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),
  getDeliveryAnalytics: () =>
    request<{
      byZone: Array<{ zoneId: string; zoneName: string; orderCount: number; revenue: number; deliveryFees: number }>;
      byNeighbourhood: Array<{ neighbourhood: string; zoneName: string; orderCount: number; revenue: number }>;
    }>('/api/admin/analytics/delivery'),
  createExpense: (body: { category: string; description: string; amount: number; date?: string }) =>
    request<{ expense: OperatingExpense }>('/api/admin/expenses', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createBankAccount: (body: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branchName?: string;
    paybillOrTill?: string;
    swiftCode?: string;
    currency?: string;
    instructions?: string;
    isDefault?: boolean;
  }) =>
    request<{ bankAccount: BankAccount }>('/api/admin/bank-accounts', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateBankAccount: (id: string, body: { active?: boolean; isDefault?: boolean; instructions?: string }) =>
    request<{ bankAccount: BankAccount }>(`/api/admin/bank-accounts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteBankAccount: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/bank-accounts/${id}`, {
      method: 'DELETE',
    }),
  createPromo: (body: Partial<Promotion>) =>
    request<{ promo: Promotion }>('/api/admin/promotions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createSupplier: (body: Partial<Supplier>) =>
    request<{ supplier: Supplier }>('/api/admin/suppliers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createStaff: (body: { fullName: string; email: string; phone: string; role: StaffRole; branchId: string; password?: string }) =>
    request<{ member: StaffMember; temporaryPassword?: string }>('/api/admin/staff', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateStaff: (id: string, body: { active?: boolean; role?: StaffRole }) =>
    request<{ member: StaffMember }>(`/api/admin/staff/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  replyTicket: (id: string, reply: string, status: 'In Progress' | 'Resolved') =>
    request<{ ticket: SupportTicket }>(`/api/admin/support/${id}/reply`, {
      method: 'PUT',
      body: JSON.stringify({ reply, status }),
    }),
  getMarketing: () =>
    request<{ missing: string[]; sandbox: boolean; recipients: number; optOut: string }>('/api/admin/marketing'),
  sendSms: (message: string, testPhone?: string) =>
    request<{ sent: number; total: number }>('/api/admin/marketing/sms', {
      method: 'POST',
      body: JSON.stringify({ message, testPhone }),
    }),
  resetDemoData: () => request<{ ok: boolean }>('/api/admin/demo/reset', { method: 'POST' }),
  clearDemoData: () => request<{ ok: boolean }>('/api/admin/demo/clear', { method: 'POST' }),

  // ---------- HIRE PURCHASE ----------
  getHirePurchaseCatalog: () =>
    request<{
      rules: {
        minItemPriceKES: number;
        allowedTerms: HirePurchaseTermMonths[];
        minDepositRatePct: number;
        markupByTermPct: Record<number, number>;
        excludesFoodStuff: boolean;
        releaseRule: string;
      };
      products: Array<
        PublicProduct & {
          cashPrice: number;
          hirePurchase: {
            plan4: { total: number; deposit: number; monthly: number; markupRatePct: number };
            plan5: { total: number; deposit: number; monthly: number; markupRatePct: number };
          };
        }
      >;
      branches: Branch[];
      zones: DeliveryZone[];
      bankAccounts: BankAccount[];
    }>('/api/hire-purchase/catalog'),
  createHirePurchaseQuote: (body: {
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    termMonths: HirePurchaseTermMonths;
    requestedDepositAmount?: number;
    fulfillment: HirePurchaseFulfillment;
    zoneId?: string;
    branchId?: string;
    deliveryAddress?: string;
    notes?: string;
    items: Array<{ productId: string; quantity: number }>;
  }) =>
    request<{ plan: HirePurchasePlan; emailDeliveryMode: 'email' | 'preview'; bankAccounts: BankAccount[] }>(
      '/api/hire-purchase/quotes',
      { method: 'POST', body: JSON.stringify(body) }
    ),
  getMyHirePurchasePlans: () => request<{ plans: HirePurchasePlan[] }>('/api/hire-purchase/my'),
  lookupHirePurchaseQuote: (quoteNumber: string, email?: string) => {
    const qs = email ? `?email=${encodeURIComponent(email)}` : '';
    return request<{ plan: HirePurchasePlan; verifiedOwner: boolean; bankAccounts: BankAccount[] }>(
      `/api/hire-purchase/lookup/${encodeURIComponent(quoteNumber)}${qs}`
    );
  },
  submitHirePurchasePayment: (
    quoteNumber: string,
    body: { email?: string; amount: number; method: 'mpesa' | 'bank_transfer'; reference: string; note?: string }
  ) =>
    request<{ payment: HirePurchasePayment; plan: HirePurchasePlan; message: string }>(
      `/api/hire-purchase/quotes/${encodeURIComponent(quoteNumber)}/submit-payment`,
      { method: 'POST', body: JSON.stringify(body) }
    ),
  getAdminHirePurchase: () =>
    request<{
      plans: HirePurchasePlan[];
      summary: {
        totalPlans: number;
        quotedCount: number;
        activeCount: number;
        overdueCount: number;
        clearedReadyCount: number;
        releasedCount: number;
        pendingVerifications: number;
        totalCollectedKES: number;
        totalOutstandingKES: number;
      };
    }>('/api/admin/hire-purchase'),
  recordAdminHirePurchasePayment: (
    planId: string,
    body: { amount: number; method: PaymentMethod; reference: string; note?: string }
  ) =>
    request<{ plan: HirePurchasePlan; payment: HirePurchasePayment; receipt: HirePurchaseReceipt }>(
      `/api/admin/hire-purchase/${encodeURIComponent(planId)}/payments`,
      { method: 'POST', body: JSON.stringify(body) }
    ),
  verifyAdminHirePurchasePayment: (planId: string, paymentId: string) =>
    request<{ plan: HirePurchasePlan; payment: HirePurchasePayment; receipt: HirePurchaseReceipt }>(
      `/api/admin/hire-purchase/${encodeURIComponent(planId)}/payments/${encodeURIComponent(paymentId)}/verify`,
      { method: 'POST' }
    ),
  sendAdminHirePurchaseReminder: (planId: string) =>
    request<{ plan: HirePurchasePlan; emailLog: HirePurchaseEmailLog }>(
      `/api/admin/hire-purchase/${encodeURIComponent(planId)}/send-reminder`,
      { method: 'POST' }
    ),
  runAdminHirePurchaseAlerts: () =>
    request<{ checked: number; remindersSent: number; overdueSent: number }>(
      '/api/admin/hire-purchase/run-alerts',
      { method: 'POST' }
    ),
  releaseAdminHirePurchase: (planId: string) =>
    request<{ plan: HirePurchasePlan }>(`/api/admin/hire-purchase/${encodeURIComponent(planId)}/release`, {
      method: 'POST',
    }),
  cancelAdminHirePurchase: (planId: string) =>
    request<{ plan: HirePurchasePlan }>(`/api/admin/hire-purchase/${encodeURIComponent(planId)}/cancel`, {
      method: 'POST',
    }),
};

