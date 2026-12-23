import { useCallback, useEffect, useState } from 'react';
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

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    fetchMyOrders();
  }, [fetchMyOrders]);

  // Live SSE push notifications from backend NotificationWorker
  useEffect(() => {
    if (!user) return;
    const source = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(user.token)}`);
    source.addEventListener('notification', (event) => {
      try {
        const notif = JSON.parse((event as MessageEvent).data) as NotificationItem;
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
    navigate('login');
  };

  const selectedListing =
    listings.find((l) => l.id === selectedListingId) ?? listings[0] ?? null;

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
            onBackToMarketplace={() => navigate('home')}
            onLogout={handleLogout}
          />
        );
      case 'admin-dashboard':
        return (
          <AdminDashboard
            user={user}
            onRequireAdminLogin={() => quickSwitchRole('admin@ecobite.app', 'admin-dashboard')}
            onPlatformChanged={fetchListings}
            onBackToMarketplace={() => navigate('home')}
            onLogout={handleLogout}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden">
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
