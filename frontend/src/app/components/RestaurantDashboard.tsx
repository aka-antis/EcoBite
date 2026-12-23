import { Plus, Package, DollarSign, TrendingUp, Bell, Leaf, RefreshCw, Check, X } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useCallback, useEffect, useState } from 'react';
import ManagementLayout from './ManagementLayout';
import { api, ApiError, AuthUser, Listing, Order, OrderStatus, RestaurantAnalytics } from '../api/client';

const weeklyBaseline = [
  { day: 'Mon', sales: 12 },
  { day: 'Tue', sales: 19 },
  { day: 'Wed', sales: 15 },
  { day: 'Thu', sales: 22 },
  { day: 'Fri', sales: 28 },
  { day: 'Sat', sales: 25 },
  { day: 'Sun', sales: 18 },
];

export default function RestaurantDashboard({
  user,
  onRequireBusinessLogin,
  onListingsChanged,
  onBackToMarketplace,
  onLogout,
}: {
  user: AuthUser | null;
  onRequireBusinessLogin: () => void;
  onListingsChanged: () => void;
  onBackToMarketplace?: () => void;
  onLogout?: () => void;
}) {
  const [analytics, setAnalytics] = useState<RestaurantAnalytics | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('Item sold out at counter');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!user || user.role !== 'BUSINESS') return;
    setLoading(true);
    try {
      const [a, o, l] = await Promise.all([
        api.getRestaurantAnalytics(),
        api.getRestaurantOrders(),
        api.getRestaurantListings(),
      ]);
      setAnalytics(a);
      setOrders(o);
      setListings(l);
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load restaurant data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 4000);
    return () => clearInterval(timer);
  }, [loadData]);

  if (!user || user.role !== 'BUSINESS') {
    return (
      <ManagementLayout role="Restaurant" onBackToMarketplace={onBackToMarketplace} onLogout={onLogout}>
        <div className="mx-auto max-w-xl px-6 py-20 text-center">
          <h2 className="text-2xl font-extrabold">Business Portal Requires Restaurant Sign-In</h2>
          <p className="my-4 text-sm text-muted-foreground">
            Sign in with a Restaurant account (e.g., <code>business@ecobite.app</code>) to accept/reject live customer orders, progress pickup status, and manage surplus listings.
          </p>
          <button
            onClick={onRequireBusinessLogin}
            className="rounded-xl bg-primary px-6 py-3 font-bold text-white hover:bg-green-700"
          >
            Sign in as Healthy Eats Cafe (Demo)
          </button>
        </div>
      </ManagementLayout>
    );
  }

  const pendingOrders = orders.filter((o) => o.status === 'PENDING');
  const activeOrders = orders.filter((o) => ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP'].includes(o.status));
  const historyOrders = orders.filter((o) => ['PICKED_UP', 'REJECTED', 'CANCELLED', 'EXPIRED'].includes(o.status));

  const handleAccept = async (orderId: number) => {
    try {
      const updated = await api.acceptOrder(orderId);
      setNotice(`Accepted order #${updated.orderNumber}! Customer push notification sent.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to accept order.');
    }
  };

  const handleReject = async (orderId: number) => {
    if (!rejectReason.trim()) return;
    try {
      const updated = await api.rejectOrder(orderId, rejectReason.trim());
      setRejectingId(null);
      setNotice(
        `Declined #${updated.orderNumber} ("${updated.rejectionReason}"). Stock released and payment refunded (Scenario 5).`
      );
      await loadData();
      onListingsChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to decline order.');
    }
  };

  const handleAdvanceStatus = async (orderId: number, nextStatus: OrderStatus) => {
    try {
      const updated = await api.updateOrderStatus(orderId, nextStatus);
      setNotice(`Order #${updated.orderNumber} updated to ${nextStatus.replace(/_/g, ' ')}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update order status.');
    }
  };

  const handleRestock = async (listing: Listing, delta: number) => {
    try {
      await api.updateListing(listing.id, {
        availableQuantity: Math.max(0, listing.availableQuantity + delta),
      });
      await loadData();
      onListingsChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update stock.');
    }
  };

  const nextStepFor = (status: OrderStatus): { label: string; next: OrderStatus } | null => {
    if (status === 'ACCEPTED') return { label: 'Start Preparing', next: 'PREPARING' };
    if (status === 'PREPARING') return { label: 'Mark Ready for Pickup', next: 'READY_FOR_PICKUP' };
    if (status === 'READY_FOR_PICKUP') return { label: 'Confirm Picked Up', next: 'PICKED_UP' };
    return null;
  };

  return (
    <ManagementLayout role="Restaurant">
      <div className="min-h-screen bg-background pb-20">
        <div className="px-6 pt-8 lg:px-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-1 text-sm text-muted-foreground">Live Business Portal · {user.email}</p>
              <h1 className="text-3xl font-extrabold tracking-tight">
                {analytics?.restaurantName ?? user.restaurantName ?? 'Your Restaurant'}
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                Approval status: <strong>{analytics?.approvalStatus ?? user.approvalStatus}</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                aria-label="Refresh orders"
                onClick={loadData}
                className="flex h-11 items-center gap-2 rounded-xl border bg-white px-4 text-sm font-semibold hover:bg-green-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
              </button>
              <button
                aria-label="Pending count"
                onClick={() => setNotice(`${pendingOrders.length} pending order(s) waiting for your response.`)}
                className="relative flex h-11 w-11 items-center justify-center rounded-xl border bg-white hover:bg-green-50"
              >
                <Bell className="h-5 w-5" />
                {pendingOrders.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-orange-500 text-[11px] font-bold text-white">
                    {pendingOrders.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 lg:p-8">
          {notice && (
            <p role="status" className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-primary">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          )}

          {/* Live Analytics Cards (BR11) */}
          <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-green-100">
                <Package className="h-5 w-5 text-green-600" />
              </div>
              <p className="mb-1 text-2xl font-bold text-green-600">{analytics?.totalOrders ?? 0}</p>
              <p className="text-xs text-muted-foreground">Live Orders</p>
              <p className="mt-1 text-xs text-green-600">{analytics?.completedOrders ?? 0} active / completed</p>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100">
                <DollarSign className="h-5 w-5 text-orange-600" />
              </div>
              <p className="mb-1 text-2xl font-bold text-orange-600">{analytics?.totalRevenue ?? 0} EGP</p>
              <p className="text-xs text-muted-foreground">Net Charged Revenue</p>
              <p className="mt-1 text-xs text-orange-600">Excludes refunded orders</p>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-green-100">
                <Leaf className="h-5 w-5 text-green-600" />
              </div>
              <p className="mb-1 text-2xl font-bold text-green-600">
                {(analytics?.estimatedFoodSavedKg ?? 0).toFixed(1)} kg
              </p>
              <p className="text-xs text-muted-foreground">Food Saved</p>
              <p className="mt-1 text-xs text-green-600">0.5 kg per rescued portion</p>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-green-100">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <p className="mb-1 text-2xl font-bold text-green-600">{analytics?.averageRating ?? 4.8}</p>
              <p className="text-xs text-muted-foreground">Avg Rating</p>
              <p className="mt-1 text-xs text-green-600">{analytics?.ratingCount ?? 0} reviews (BR7)</p>
            </div>
          </div>

          {/* Pending Orders (BR10 + Scenario 5) */}
          <div className="mb-4 flex items-center justify-between">
            <h4 className="text-lg font-extrabold">Pending Orders (Action Required)</h4>
            <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
              {pendingOrders.length} awaiting response
            </span>
          </div>

          <div className="mb-6 grid gap-4 xl:grid-cols-2">
            {!pendingOrders.length && (
              <p className="rounded-2xl border bg-white p-6 text-sm text-muted-foreground">
                All caught up! Place an order from the Customer screen to see it arrive here live.
              </p>
            )}
            {pendingOrders.map((order) => (
              <div key={order.id} className="rounded-2xl border-2 border-orange-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <h5 className="font-bold">Order #{order.orderNumber}</h5>
                    <p className="text-xs text-muted-foreground">Customer: {order.customerName}</p>
                  </div>
                  <span className="rounded-lg bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-700">
                    Expires {new Date(order.expiresAt).toLocaleTimeString()}
                  </span>
                </div>
                <p className="mb-3 text-sm font-medium">
                  {order.itemName} × {order.quantity}
                </p>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-green-600">
                    {order.totalAmount} EGP ({order.paymentStatus})
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setRejectingId(order.id);
                        setRejectReason('Item sold out at counter');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/20"
                    >
                      <X className="h-4 w-4" /> Decline
                    </button>
                    <button
                      onClick={() => handleAccept(order.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                    >
                      <Check className="h-4 w-4" /> Accept
                    </button>
                  </div>
                </div>

                {rejectingId === order.id && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3">
                    <label className="block text-xs font-bold text-red-900">
                      Rejection reason (sent to customer + triggers stock release & refund):
                      <input
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-foreground"
                      />
                    </label>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleReject(order.id)}
                        className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white"
                      >
                        Confirm Reject & Refund
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectingId(null)}
                        className="rounded-lg border bg-white px-3 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Active Accepted Orders (Progress through PREPARING -> READY -> PICKED_UP) */}
          {activeOrders.length > 0 && (
            <div className="mb-6">
              <h4 className="mb-3 text-lg font-extrabold">In-Progress Orders (Pickup Workflow)</h4>
              <div className="grid gap-3 xl:grid-cols-2">
                {activeOrders.map((order) => {
                  const action = nextStepFor(order.status);
                  return (
                    <div key={order.id} className="rounded-2xl border border-green-200 bg-white p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-bold">
                            #{order.orderNumber} · {order.itemName} × {order.quantity}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {order.customerName} · Status: <strong>{order.status.replace(/_/g, ' ')}</strong>
                          </p>
                        </div>
                        {action && (
                          <button
                            onClick={() => handleAdvanceStatus(order.id, action.next)}
                            className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-green-700"
                          >
                            {action.label}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Manage Surplus Listings (BR9) */}
          <div className="mb-6 rounded-2xl border bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h4 className="text-lg font-extrabold">Your Surplus Listings (BR9)</h4>
              <button
                onClick={() => setShowForm(!showForm)}
                aria-expanded={showForm}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-green-700"
              >
                <Plus className="h-4 w-4" /> Add Surplus Food Item
              </button>
            </div>

            {showForm && (
              <form
                className="mb-6 space-y-4 rounded-2xl border border-green-200 bg-green-50/40 p-5"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  try {
                    const created = await api.createListing({
                      name: String(form.get('name')).trim(),
                      description: String(form.get('description') || '').trim(),
                      originalPrice: Number(form.get('originalPrice')),
                      discountedPrice: Number(form.get('discountedPrice')),
                      availableQuantity: Number(form.get('portions')),
                      pickupWindow: String(form.get('pickupWindow')).trim(),
                    });
                    setShowForm(false);
                    setNotice(`Published "${created.name}" (${created.availableQuantity} portions) live to customers!`);
                    await loadData();
                    onListingsChanged();
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : 'Failed to create listing.');
                  }
                }}
              >
                <h5 className="font-extrabold">Publish new surplus meal</h5>
                <label className="block text-sm font-medium">
                  Meal name
                  <input name="name" required maxLength={150} placeholder="e.g. Evening Pastry Box" className="mt-1.5 w-full rounded-xl border bg-white p-3" />
                </label>
                <label className="block text-sm font-medium">
                  Description
                  <input name="description" maxLength={500} placeholder="Freshly baked surplus items from today" className="mt-1.5 w-full rounded-xl border bg-white p-3" />
                </label>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <label className="block text-sm font-medium">
                    Original (EGP)
                    <input name="originalPrice" required type="number" min="2" defaultValue="400" className="mt-1.5 w-full rounded-xl border bg-white p-3" />
                  </label>
                  <label className="block text-sm font-medium">
                    Discounted (EGP)
                    <input name="discountedPrice" required type="number" min="1" defaultValue="130" className="mt-1.5 w-full rounded-xl border bg-white p-3" />
                  </label>
                  <label className="block text-sm font-medium">
                    Portions
                    <input name="portions" required type="number" min="1" max="100" defaultValue="4" className="mt-1.5 w-full rounded-xl border bg-white p-3" />
                  </label>
                  <label className="block text-sm font-medium">
                    Pickup Window
                    <input name="pickupWindow" required defaultValue="7:00 PM - 9:00 PM" className="mt-1.5 w-full rounded-xl border bg-white p-3" />
                  </label>
                </div>
                <div className="flex gap-3">
                  <button className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
                    Publish Live Listing
                  </button>
                  <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border bg-white px-5 py-2.5 text-sm">
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {listings.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
                  <div>
                    <p className="font-bold">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.discountedPrice} EGP (was {item.originalPrice} EGP) · {item.pickupWindow}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-green-50 px-3 py-1.5 text-xs font-bold text-primary">
                      Stock: {item.availableQuantity}
                    </span>
                    <button
                      onClick={() => handleRestock(item, -1)}
                      className="rounded-lg border px-2.5 py-1 text-xs font-bold hover:bg-muted"
                    >
                      -1
                    </button>
                    <button
                      onClick={() => handleRestock(item, 1)}
                      className="rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-white hover:bg-green-700"
                    >
                      +1
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Chart */}
          <div className="mb-6 rounded-2xl border border-border bg-white p-6 shadow-sm">
            <h4 className="mb-4 text-lg font-extrabold">Weekly meals rescued</h4>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={weeklyBaseline}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="sales" fill="var(--primary)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Order History */}
          {historyOrders.length > 0 && (
            <div className="rounded-2xl border bg-white p-5 shadow-sm">
              <h4 className="mb-3 font-bold">Order History ({historyOrders.length})</h4>
              <div className="divide-y text-sm">
                {historyOrders.map((order) => (
                  <div key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span>
                      <strong>#{order.orderNumber}</strong> · {order.itemName} × {order.quantity} ({order.customerName})
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {order.status} · {order.paymentStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </ManagementLayout>
  );
}
