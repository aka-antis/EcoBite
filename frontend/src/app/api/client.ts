export interface AuthUser {
  token: string;
  userId: number;
  fullName: string;
  email: string;
  role: 'CUSTOMER' | 'BUSINESS' | 'ADMIN';
  restaurantId: number | null;
  restaurantName: string | null;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
}

export interface Listing {
  id: number;
  restaurantId: number;
  restaurantName: string;
  category: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  restaurantRating: number;
  ratingCount: number;
  name: string;
  description: string;
  imageUrl: string;
  originalPrice: number;
  discountedPrice: number;
  availableQuantity: number;
  pickupWindow: string;
  active: boolean;
}

export type OrderStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface Order {
  id: number;
  orderNumber: string;
  listingId: number;
  itemName: string;
  itemImageUrl: string;
  restaurantId: number;
  restaurantName: string;
  restaurantAddress: string;
  pickupWindow: string;
  customerName: string;
  customerEmail: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  tax: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: 'CHARGED' | 'FAILED' | 'REFUNDED';
  paymentReference: string | null;
  status: OrderStatus;
  rejectionReason: string | null;
  rated: boolean;
  createdAt: string;
  expiresAt: string;
  updatedAt: string;
}

export interface RestaurantAnalytics {
  restaurantId: number;
  restaurantName: string;
  approvalStatus: string;
  averageRating: number;
  ratingCount: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  rejectedOrExpiredOrders: number;
  totalRevenue: number;
  estimatedFoodSavedKg: number;
}

export interface AdminOverview {
  totalUsers: number;
  approvedRestaurants: number;
  pendingRestaurantsCount: number;
  totalOrders: number;
  completedOrders: number;
  estimatedFoodSavedKg: number;
  estimatedCo2ReducedKg: number;
  restaurants: {
    id: number;
    name: string;
    category: string;
    address: string;
    ownerName: string;
    ownerEmail: string;
    approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    createdAt: string;
  }[];
  complaints: {
    id: number;
    customerName: string;
    restaurantName: string;
    issue: string;
    status: string;
    createdAt: string;
  }[];
}

export interface NotificationItem {
  id: number;
  recipientEmail: string;
  recipientRole: string;
  eventType: string;
  orderId: number | null;
  title: string;
  message: string;
  readFlag: boolean;
  createdAt: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  availableQuantity?: number;
  reason?: string;

  constructor(status: number, data: Record<string, unknown>) {
    super(String(data.message || 'Request failed'));
    this.status = status;
    this.code = String(data.error || 'UNKNOWN_ERROR');
    if (typeof data.availableQuantity === 'number') {
      this.availableQuantity = data.availableQuantity;
    }
    if (typeof data.reason === 'string') {
      this.reason = data.reason;
    }
  }
}

const TOKEN_STORAGE_KEY = 'ecobite-auth-session';

export function getSavedSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function saveSession(user: AuthUser | null) {
  try {
    if (user) {
      localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  const authToken = token ?? getSavedSession()?.token;
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetch(path, { ...options, headers });
  if (res.status === 204) {
    return undefined as T;
  }
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try {
    body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    body = { message: text || res.statusText };
  }

  if (!res.ok) {
    throw new ApiError(res.status, body);
  }
  return body as unknown as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<AuthUser>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: 'CUSTOMER' | 'BUSINESS';
    restaurantName?: string;
    restaurantCategory?: string;
    restaurantAddress?: string;
  }) =>
    request<AuthUser>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Listings
  getListings: (params?: { q?: string; category?: string; sort?: string }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.category && params.category !== 'All food') sp.set('category', params.category);
    if (params?.sort) sp.set('sort', params.sort);
    const qs = sp.toString();
    return request<Listing[]>(`/api/listings${qs ? `?${qs}` : ''}`);
  },

  getListing: (id: number) => request<Listing>(`/api/listings/${id}`),

  // Orders (Task 3/4 business flow)
  placeOrder: (payload: {
    listingId: number;
    quantity: number;
    paymentMethod: string;
    simulatePaymentFailure?: boolean;
    timeoutSeconds?: number;
  }) =>
    request<Order>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyOrders: () => request<Order[]>('/api/orders/mine'),
  getOrder: (id: number) => request<Order>(`/api/orders/${id}`),

  acceptOrder: (id: number) => request<Order>(`/api/orders/${id}/accept`, { method: 'POST' }),

  rejectOrder: (id: number, reason: string) =>
    request<Order>(`/api/orders/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  updateOrderStatus: (id: number, status: OrderStatus) =>
    request<Order>(`/api/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  cancelOrder: (id: number) => request<Order>(`/api/orders/${id}/cancel`, { method: 'POST' }),

  expireOrderDemo: (id: number) => request<Order>(`/api/orders/${id}/expire-demo`, { method: 'POST' }),

  rateOrder: (id: number, score: number, comment: string) =>
    request<Order>(`/api/orders/${id}/rating`, {
      method: 'POST',
      body: JSON.stringify({ score, comment }),
    }),

  // Restaurant portal
  getRestaurantOrders: () => request<Order[]>('/api/restaurant/orders'),
  getRestaurantAnalytics: () => request<RestaurantAnalytics>('/api/restaurant/analytics'),
  getRestaurantListings: () => request<Listing[]>('/api/restaurant/listings'),
  createListing: (payload: {
    name: string;
    description?: string;
    originalPrice: number;
    discountedPrice: number;
    availableQuantity: number;
    pickupWindow: string;
  }) =>
    request<Listing>('/api/restaurant/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateListing: (id: number, payload: { discountedPrice?: number; availableQuantity?: number; active?: boolean }) =>
    request<Listing>(`/api/restaurant/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Admin portal
  getAdminOverview: () => request<AdminOverview>('/api/admin/overview'),
  approveRestaurant: (id: number) => request(`/api/admin/restaurants/${id}/approve`, { method: 'POST' }),
  rejectRestaurant: (id: number) => request(`/api/admin/restaurants/${id}/reject`, { method: 'POST' }),
  resolveComplaint: (id: number) => request(`/api/admin/complaints/${id}/resolve`, { method: 'POST' }),

  // Notifications
  getNotifications: () => request<NotificationItem[]>('/api/notifications'),
  markAllNotificationsRead: () => request<void>('/api/notifications/read-all', { method: 'POST' }),
};
