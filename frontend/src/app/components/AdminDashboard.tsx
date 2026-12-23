import { Users, Store, AlertCircle, TrendingUp, CheckCircle, XCircle, Clock, Search, RefreshCw } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useCallback, useEffect, useState } from 'react';
import ManagementLayout from './ManagementLayout';
import { AdminOverview, api, ApiError, AuthUser } from '../api/client';

const growthBaseline = [
  { month: 'Jan', users: 1200, orders: 3400 },
  { month: 'Feb', users: 1900, orders: 4200 },
  { month: 'Mar', users: 2400, orders: 5100 },
  { month: 'Apr', users: 3100, orders: 6800 },
  { month: 'May', users: 3800, orders: 8200 },
];

export default function AdminDashboard({
  user,
  onRequireAdminLogin,
  onPlatformChanged,
  onBackToMarketplace,
  onLogout,
}: {
  user: AuthUser | null;
  onRequireAdminLogin: () => void;
  onPlatformChanged: () => void;
  onBackToMarketplace?: () => void;
  onLogout?: () => void;
}) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') return;
    try {
      const data = await api.getAdminOverview();
      setOverview(data);
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load admin overview.');
    }
  }, [user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <ManagementLayout role="Administrator" onBackToMarketplace={onBackToMarketplace} onLogout={onLogout}>
        <div className="mx-auto max-w-xl px-6 py-20 text-center">
          <h2 className="text-2xl font-extrabold">Admin Portal Requires Administrator Sign-In</h2>
          <p className="my-4 text-sm text-muted-foreground">
            Sign in with the Administrator account (<code>admin@ecobite.app</code>) to approve or reject pending restaurants (BR8) and monitor transactions and complaints (BR12).
          </p>
          <button
            onClick={onRequireAdminLogin}
            className="rounded-xl bg-primary px-6 py-3 font-bold text-white hover:bg-green-700"
          >
            Sign in as EcoBite Admin (Demo)
          </button>
        </div>
      </ManagementLayout>
    );
  }

  const matches = (text: string) => text.toLowerCase().includes(query.toLowerCase());
  const pendingRestaurants = (overview?.restaurants ?? []).filter(
    (r) => r.approvalStatus === 'PENDING' && matches(`${r.name} ${r.address} ${r.ownerEmail}`)
  );
  const complaints = (overview?.complaints ?? []).filter((c) =>
    matches(`${c.issue} ${c.customerName} ${c.restaurantName}`)
  );

  const handleApproval = async (id: number, approve: boolean) => {
    try {
      if (approve) {
        await api.approveRestaurant(id);
        setNotice('Restaurant approved! Owner can now publish surplus food listings (BR8).');
      } else {
        await api.rejectRestaurant(id);
        setNotice('Restaurant registration rejected.');
      }
      await loadOverview();
      onPlatformChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed.');
    }
  };

  const handleResolveComplaint = async (id: number) => {
    try {
      await api.resolveComplaint(id);
      setNotice('Complaint marked resolved in database (BR12).');
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to resolve complaint.');
    }
  };

  return (
    <ManagementLayout role="Administrator">
      <div className="min-h-screen bg-background pb-20">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 pt-8 lg:px-8">
          <div>
            <p className="mb-1 text-sm text-muted-foreground">Live Admin Control · BR8 & BR12</p>
            <h1 className="text-3xl font-extrabold tracking-tight">Platform overview</h1>
          </div>
          <button
            onClick={loadOverview}
            className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2.5 text-sm font-semibold hover:bg-green-50"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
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

          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input
              aria-label="Search restaurants and complaints"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="text"
              placeholder="Search restaurants and complaints..."
              className="w-full rounded-xl border border-border bg-white py-3 pl-10 pr-4 shadow-sm"
            />
          </div>

          <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-green-100">
                <Users className="h-5 w-5 text-green-600" />
              </div>
              <p className="mb-1 text-2xl font-bold text-green-600">{overview?.totalUsers ?? 0}</p>
              <p className="text-xs text-muted-foreground">Registered Users (DB)</p>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100">
                <Store className="h-5 w-5 text-orange-600" />
              </div>
              <p className="mb-1 text-2xl font-bold text-orange-600">{overview?.approvedRestaurants ?? 0}</p>
              <p className="text-xs text-muted-foreground">
                Approved Restaurants ({overview?.pendingRestaurantsCount ?? 0} pending)
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-green-100">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <p className="mb-1 text-2xl font-bold text-green-600">{overview?.totalOrders ?? 0}</p>
              <p className="text-xs text-muted-foreground">Total Live Orders</p>
            </div>

            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-green-100">
                <AlertCircle className="h-5 w-5 text-green-600" />
              </div>
              <p className="mb-1 text-2xl font-bold text-green-600">{overview?.estimatedFoodSavedKg ?? 0} kg</p>
              <p className="text-xs text-muted-foreground">Estimated Food Saved</p>
            </div>
          </div>

          {/* Pending Restaurant Approvals (BR8) */}
          <div className="mb-6">
            <div className="mb-4 flex items-center justify-between">
              <h4 className="text-lg font-extrabold">Pending Restaurant Approvals (BR8)</h4>
              <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-600">
                {pendingRestaurants.length} pending
              </span>
            </div>
            <div className="space-y-3">
              {!pendingRestaurants.length && (
                <p className="rounded-xl border bg-white p-5 text-sm text-muted-foreground">
                  No pending restaurant registrations.
                </p>
              )}
              {pendingRestaurants.map((restaurant) => (
                <div key={restaurant.id} className="rounded-2xl border border-border bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-start justify-between">
                    <div>
                      <h5 className="font-bold">{restaurant.name}</h5>
                      <p className="text-xs text-muted-foreground">
                        {restaurant.category} · {restaurant.address} · Owner: {restaurant.ownerName} ({restaurant.ownerEmail})
                      </p>
                    </div>
                    <span className="flex items-center gap-1 rounded-lg bg-orange-100 px-2 py-1 text-xs text-orange-600">
                      <Clock className="h-3 w-3" /> Pending
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApproval(restaurant.id, false)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/20"
                    >
                      <XCircle className="h-4 w-4" /> Reject
                    </button>
                    <button
                      onClick={() => handleApproval(restaurant.id, true)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                    >
                      <CheckCircle className="h-4 w-4" /> Approve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Complaints (BR12) */}
          <div className="mb-6">
            <h4 className="mb-4 text-lg font-extrabold">Recent Complaints (BR12)</h4>
            <div className="space-y-3">
              {complaints.map((complaint) => (
                <div key={complaint.id} className="rounded-2xl border border-border bg-white p-4 shadow-sm">
                  <div className="mb-2 flex items-start justify-between">
                    <div>
                      <h5 className="font-bold">{complaint.issue}</h5>
                      <p className="text-xs text-muted-foreground">
                        User: {complaint.customerName} · Restaurant: {complaint.restaurantName}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        complaint.status === 'RESOLVED'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-orange-100 text-orange-700'
                      }`}
                    >
                      {complaint.status}
                    </span>
                  </div>
                  {complaint.status !== 'RESOLVED' && (
                    <button
                      onClick={() => handleResolveComplaint(complaint.id)}
                      className="mt-3 w-full rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Growth Chart */}
          <div className="mb-6 rounded-2xl border border-border bg-white p-6 shadow-sm">
            <h4 className="mb-4 font-bold">Platform Growth Projection</h4>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={growthBaseline}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="users" stroke="#22c55e" strokeWidth={2} />
                <Line type="monotone" dataKey="orders" stroke="#fb923c" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-2xl bg-primary p-6 text-white shadow-sm">
            <h4 className="mb-2 font-bold">Environmental Impact</h4>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <p className="mb-1 text-3xl font-bold">{overview?.estimatedFoodSavedKg ?? 0} kg</p>
                <p className="text-sm text-green-50">Food Saved</p>
              </div>
              <div>
                <p className="mb-1 text-3xl font-bold">{overview?.estimatedCo2ReducedKg ?? 0} kg</p>
                <p className="text-sm text-green-50">CO₂ Reduced</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ManagementLayout>
  );
}
