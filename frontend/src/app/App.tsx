import { useCallback, useEffect, useState } from 'react';
import { Bell, LogOut } from 'lucide-react';
import {
  api,
  AuthUser,
  getSavedSession,
  Listing,
  NotificationItem,
  Order,
  saveSession,
} from './api/client';
import SplashScreen from './components/SplashScreen';
import LoginScreen from './components/LoginScreen';
import HomeScreen from './components/HomeScreen';
import FoodDetailsScreen from './components/FoodDetailsScreen';
import CartScreen from './components/CartScreen';
import OrderTrackingScreen from './components/OrderTrackingScreen';
import RestaurantDashboard from './components/RestaurantDashboard';
import AdminDashboard from './components/AdminDashboard';

type Screen =
  | 'splash'
  | 'login'
  | 'home'
  | 'food-details'
  | 'cart'
  | 'order-tracking'
  | 'restaurant-dashboard'
  | 'admin-dashboard';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [user, setUser] = useState<AuthUser | null>(() => getSavedSession());
  const [listings, setListings] = useState<Listing[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [listingsError, setListingsError] = useState('');
  const [selectedListingId, setSelectedListingId] = useState<number | null>(null);
  const [cartItem, setCartItem] = useState<{ listing: Listing; quantity: number } | null>(null);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [loginRedirectReason, setLoginRedirectReason] = useState<string | null>(null);
  const [postLoginScreen, setPostLoginScreen] = useState<Screen | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);

  const navigate = (screen: Screen) => {
    setCurrentScreen(screen);
    window.scrollTo(0, 0);
  };

  const fetchListings = useCallback(async () => {
    setListingsLoading(true);
    try {
      const data = await api.getListings();
      setListings(data);
      setListingsError('');
      setCartItem((prev) => {
        if (!prev) return null;
        const fresh = data.find((l) => l.id === prev.listing.id);
        return fresh ? { ...prev, listing: fresh } : prev;
      });
    } catch {
      setListingsError('Could not load live listings. Ensure the Spring Boot backend is running on port 8080.');
    } finally {
      setListingsLoading(false);
    }
  }, []);

  const fetchMyOrders = useCallback(async () => {
    if (!user) {
      setMyOrders([]);
      return;
    }
    try {
      const data = await api.getMyOrders();
      setMyOrders(data);
    } catch {
      // Non-customer or expired token
    }
  }, [user]);

  const fetchNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    try {
      const list = await api.getNotifications();
      setNotifications(list);
    } catch {
      // Ignore notification fetch errors
    }
  }, [user]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    fetchMyOrders();
    fetchNotifications();
  }, [fetchMyOrders, fetchNotifications]);

  // Live SSE push notifications from backend NotificationWorker
  useEffect(() => {
    if (!user) return;
    const source = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(user.token)}`);
    source.addEventListener('notification', (event) => {
      try {
        const notif = JSON.parse((event as MessageEvent).data) as NotificationItem;
        setNotifications((prev) => [notif, ...prev]);
        setLiveToast(`${notif.title} — ${notif.message}`);
        setTimeout(() => setLiveToast(null), 5000);
        fetchListings();
        fetchMyOrders();
      } catch {
        // Ignore parse issues
      }
    });
    return () => source.close();
  }, [user, fetchListings, fetchMyOrders]);

  const handleLoginSuccess = (authUser: AuthUser) => {
    setUser(authUser);
    saveSession(authUser);
    setLoginRedirectReason(null);
    if (postLoginScreen) {
      const target = postLoginScreen;
      setPostLoginScreen(null);
      navigate(target);
      return;
    }
    if (authUser.role === 'BUSINESS') navigate('restaurant-dashboard');
    else if (authUser.role === 'ADMIN') navigate('admin-dashboard');
    else navigate('home');
  };

  const quickSwitchRole = async (demoEmail: string, targetScreen: Screen) => {
    try {
      const authUser = await api.login(demoEmail, 'password123');
      setUser(authUser);
      saveSession(authUser);
      setLoginRedirectReason(null);
      setPostLoginScreen(null);
      navigate(targetScreen);
    } catch {
      navigate('login');
    }
  };

  const handleLogout = () => {
    setUser(null);
    saveSession(null);
    setMyOrders([]);
    setNotifications([]);
    navigate('home');
  };

  const selectedListing =
    listings.find((l) => l.id === selectedListingId) ?? listings[0] ?? null;

  const unreadCount = notifications.filter((n) => !n.readFlag).length;

  const renderScreen = () => {
    switch (currentScreen) {
      case 'splash':
        return <SplashScreen onComplete={() => navigate('home')} />;
      case 'login':
        return (
          <LoginScreen
            redirectReason={loginRedirectReason}
            onLogin={handleLoginSuccess}
            onContinueAsGuest={() => {
              setLoginRedirectReason(null);
              navigate('home');
            }}
          />
        );
      case 'home':
        return (
          <HomeScreen
            listings={listings}
            loading={listingsLoading}
            error={listingsError}
            onRefresh={fetchListings}
            cartCount={cartItem ? cartItem.quantity : 0}
            user={user}
            onSelectFood={(listing) => {
              setSelectedListingId(listing.id);
              navigate('food-details');
            }}
            onCart={() => navigate('cart')}
            onOrders={() => {
              if (!user) {
                setLoginRedirectReason('Please sign in to view and track your orders.');
                setPostLoginScreen('order-tracking');
                navigate('login');
              } else {
                fetchMyOrders();
                navigate('order-tracking');
              }
            }}
            onProfile={() => navigate('login')}
          />
        );
      case 'food-details':
        if (!selectedListing) return null;
        return (
          <FoodDetailsScreen
            food={selectedListing}
            onBack={() => navigate('home')}
            onAddToCart={(quantity) => {
              setCartItem({ listing: selectedListing, quantity });
              // Scenario 2: if guest, redirect to Login while preserving selected item & cart
              if (!user) {
                setLoginRedirectReason(
                  `Sign in to place your order for ${quantity}x ${selectedListing.name}. Your selection is saved!`
                );
                setPostLoginScreen('cart');
                navigate('login');
              } else {
                navigate('cart');
              }
            }}
          />
        );
      case 'cart':
        return (
          <CartScreen
            item={cartItem}
            user={user}
            onBack={() => navigate('home')}
            onUpdateQuantity={(qty) =>
              setCartItem((prev) => (prev ? { ...prev, quantity: qty } : null))
            }
            onClearCart={() => setCartItem(null)}
            onRequireLogin={() => {
              setLoginRedirectReason('Sign in to confirm and pay for your saved cart item (Scenario 2).');
              setPostLoginScreen('cart');
              navigate('login');
            }}
            onOrderCreated={(order) => {
              setCartItem(null);
              setSelectedOrderId(order.id);
              setMyOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
              fetchListings();
              fetchNotifications();
              navigate('order-tracking');
            }}
          />
        );
      case 'order-tracking':
        return (
          <OrderTrackingScreen
            orders={myOrders}
            selectedOrderId={selectedOrderId}
            onSelectOrder={setSelectedOrderId}
            onOrdersChanged={() => {
              fetchMyOrders();
              fetchListings();
              fetchNotifications();
            }}
            onBack={() => navigate('home')}
          />
        );
      case 'restaurant-dashboard':
        return (
          <RestaurantDashboard
            user={user}
            onRequireBusinessLogin={() => quickSwitchRole('business@ecobite.app', 'restaurant-dashboard')}
            onListingsChanged={fetchListings}
          />
        );
      case 'admin-dashboard':
        return (
          <AdminDashboard
            user={user}
            onRequireAdminLogin={() => quickSwitchRole('admin@ecobite.app', 'admin-dashboard')}
            onPlatformChanged={fetchListings}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden">
      {/* Live Demo Navigation & Role Switcher Bar */}
      <div className="sticky top-0 z-30 border-b bg-white px-4 py-2 shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-primary px-2 py-0.5 text-xs font-extrabold text-white">
              ECOBITE LIVE
            </span>
            <span className="text-xs text-muted-foreground">
              {user ? (
                <>
                  Signed in as <strong>{user.fullName}</strong> ({user.role})
                </>
              ) : (
                'Guest mode (not signed in)'
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-muted p-0.5 text-xs">
              <button
                type="button"
                onClick={() => quickSwitchRole('customer@ecobite.app', 'home')}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  user?.role === 'CUSTOMER' ? 'bg-white text-primary shadow-xs' : 'text-muted-foreground'
                }`}
              >
                Customer
              </button>
              <button
                type="button"
                onClick={() => quickSwitchRole('business@ecobite.app', 'restaurant-dashboard')}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  user?.role === 'BUSINESS' ? 'bg-white text-primary shadow-xs' : 'text-muted-foreground'
                }`}
              >
                Business
              </button>
              <button
                type="button"
                onClick={() => quickSwitchRole('admin@ecobite.app', 'admin-dashboard')}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  user?.role === 'ADMIN' ? 'bg-white text-primary shadow-xs' : 'text-muted-foreground'
                }`}
              >
                Admin
              </button>
            </div>

            <select
              aria-label="Navigate screens"
              value={currentScreen}
              onChange={(e) => navigate(e.target.value as Screen)}
              className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="home">Marketplace (Home)</option>
              <option value="food-details">Food Details</option>
              <option value="cart">Cart / Checkout</option>
              <option value="order-tracking">Order Tracking</option>
              <option value="restaurant-dashboard">Restaurant Portal</option>
              <option value="admin-dashboard">Admin Portal</option>
              <option value="login">Login / Register</option>
              <option value="splash">Splash Screen</option>
            </select>

            {user && (
              <>
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Open notifications"
                    onClick={async () => {
                      setShowNotifPanel((s) => !s);
                      if (!showNotifPanel && unreadCount > 0) {
                        await api.markAllNotificationsRead();
                        fetchNotifications();
                      }
                    }}
                    className="relative flex h-8 w-8 items-center justify-center rounded-lg border bg-white hover:bg-green-50"
                  >
                    <Bell className="h-4 w-4 text-primary" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-orange-500 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  {showNotifPanel && (
                    <div className="absolute right-0 mt-2 w-80 rounded-2xl border bg-white p-3 shadow-xl">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-xs font-bold text-primary">Push Notifications (NotificationWorker)</p>
                        <button onClick={() => setShowNotifPanel(false)} className="text-xs text-muted-foreground">
                          Close
                        </button>
                      </div>
                      <div className="max-h-72 space-y-2 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="py-4 text-center text-xs text-muted-foreground">No notifications yet.</p>
                        ) : (
                          notifications.map((n) => (
                            <div key={n.id} className="rounded-xl border bg-green-50/40 p-2.5 text-xs">
                              <p className="font-bold text-foreground">{n.title}</p>
                              <p className="mt-0.5 text-muted-foreground">{n.message}</p>
                              <p className="mt-1 text-[10px] text-muted-foreground">
                                {new Date(n.createdAt).toLocaleTimeString()} · {n.eventType}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Sign out"
                  onClick={handleLogout}
                  className="flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  <LogOut className="h-3.5 w-3.5" /> Out
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live Push Notification Toast */}
      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-green-300 bg-primary p-4 text-sm text-white shadow-2xl"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-green-200">Live Push Notification</p>
          <p className="mt-1 font-medium">{liveToast}</p>
        </div>
      )}

      <div
        className={
          currentScreen === 'food-details' || currentScreen === 'cart' || currentScreen === 'order-tracking'
            ? 'mx-auto max-w-3xl'
            : ''
        }
      >
        {renderScreen()}
      </div>
    </div>
  );
}
