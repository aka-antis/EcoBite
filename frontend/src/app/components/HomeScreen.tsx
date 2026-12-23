import {
  Search, MapPin, Star, Clock, Home, User, ShoppingBag, Heart,
  ArrowUpRight, Leaf, SlidersHorizontal, ArrowRight, Utensils, Croissant, Coffee, RefreshCw
} from 'lucide-react';
import { useEffect, useState } from 'react';
import Brand from './Brand';
import FoodImage from './FoodImage';
import { api, AuthUser, Listing } from '../api/client';

export default function HomeScreen({
  listings,
  loading,
  error,
  onRefresh,
  onSelectFood,
  onCart,
  onOrders,
  onProfile,
  cartCount,
  user,
}: {
  listings: Listing[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onSelectFood: (listing: Listing) => void;
  onCart?: () => void;
  onOrders?: () => void;
  onProfile?: () => void;
  cartCount: number;
  user: AuthUser | null;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All food');
  const [favorites, setFavorites] = useState<number[]>([]);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sort, setSort] = useState('recommended');
  const [showNearby, setShowNearby] = useState(false);
  const [filteredFromServer, setFilteredFromServer] = useState<Listing[] | null>(null);

  // Query backend search/filter API whenever query/category/sort changes (BR2, BR3)
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await api.getListings({ q: query, category, sort });
        if (active) setFilteredFromServer(res);
      } catch {
        if (active) setFilteredFromServer(null);
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category, sort, listings]);

  const categories = [
    { name: 'All food', icon: Utensils },
    { name: 'Restaurants', icon: ShoppingBag },
    { name: 'Bakeries', icon: Croissant },
    { name: 'Cafes', icon: Coffee },
    { name: 'Healthy', icon: Leaf },
  ];

  const baseList = filteredFromServer ?? listings;
  const displayed = savedOnly ? baseList.filter((item) => favorites.includes(item.id)) : baseList;

  const initials = user
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'ME';

  return (
    <div className="min-h-screen pb-24 lg:pb-8">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-5 py-5 lg:px-10">
          <Brand />
          <nav aria-label="Customer navigation" className="hidden items-center gap-7 text-sm font-bold lg:flex">
            <button onClick={() => setSavedOnly(false)} className={!savedOnly ? 'text-primary' : 'text-muted-foreground'}>
              Discover
            </button>
            <button onClick={onOrders} className="text-muted-foreground hover:text-primary">
              My orders
            </button>
            <button
              onClick={() => setSavedOnly(!savedOnly)}
              aria-pressed={savedOnly}
              className={savedOnly ? 'text-primary' : 'text-muted-foreground'}
            >
              Favorites
            </button>
          </nav>
          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 text-sm sm:flex">
              <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">Picking up near</p>
                <p className="font-bold">Maadi, Cairo</p>
              </div>
            </div>
            <button
              onClick={onCart}
              aria-label="Open cart"
              className="relative flex size-11 items-center justify-center rounded-full border hover:bg-green-50"
            >
              <ShoppingBag aria-hidden="true" className="h-5 w-5 shrink-0" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              onClick={onProfile}
              aria-label={user ? `Signed in as ${user.fullName}` : 'Sign in'}
              className="flex size-11 items-center justify-center rounded-full bg-green-100 text-sm font-bold text-primary"
            >
              {initials}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mb-2 text-sm font-semibold text-muted-foreground">A good day for a good bite.</p>
            <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
              Fresh finds. <span className="text-primary">Feel-good prices.</span>
            </h1>
          </div>
          <p className="flex items-center gap-2 text-sm text-primary">
            <Leaf aria-hidden="true" className="h-4 w-4 shrink-0" /> A little less waste, a lot more taste.
          </p>
        </div>

        <section className="relative mb-8 grid overflow-hidden rounded-3xl bg-primary md:grid-cols-2">
          <div className="relative z-10 p-7 text-white lg:p-10">
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-green-100">
              Good food deserves a second chance
            </p>
            <h2 className="max-w-md text-3xl font-extrabold leading-tight tracking-tight lg:text-5xl">
              Your next meal.<br />A better deal.<br />
              <span className="text-secondary">A greener planet.</span>
            </h2>
            <p className="mb-6 mt-4 max-w-sm text-sm leading-relaxed text-green-50">
              Rescue delicious surplus from local favorites.<br />Same great food. Up to 70% less.
            </p>
            <button
              onClick={() => document.getElementById('marketplace-search')?.focus()}
              className="inline-flex items-center gap-5 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-primary hover:bg-green-50"
            >
              Explore today's finds <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </button>
          </div>
          <div className="relative min-h-64">
            <FoodImage
              src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1000&q=85"
              alt="Fresh colorful bowl with greens, vegetables and grains"
              className="h-full max-h-96 w-full object-cover"
            />
            <div className="absolute bottom-5 right-5 rounded-2xl bg-white p-4 text-primary shadow-xl">
              <p className="text-2xl font-extrabold">100% delicious.</p>
              <p className="text-sm">Too good to waste.</p>
            </div>
          </div>
        </section>

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-green-200 bg-green-50 px-5 py-4">
          <div className="flex items-center gap-3">
            <Leaf aria-hidden="true" className="h-6 w-6 shrink-0 text-primary" />
            <p className="text-sm">
              <strong className="text-primary">Every bite counts.</strong> Live inventory connected to Spring Boot + JPA with atomic stock reservation.
            </p>
          </div>
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-green-300 bg-white px-3 py-1.5 text-xs font-bold text-primary hover:bg-green-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh stock
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <section aria-labelledby="nearby-heading">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="nearby-heading" className="text-2xl font-extrabold tracking-tight">
                {savedOnly ? 'Your saved bites' : 'Good food, right around you'}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Freshly prepared. Thoughtfully priced. Ready for pickup.
              </p>
            </div>
            <button
              onClick={() => setShowNearby(!showNearby)}
              aria-pressed={showNearby}
              className="flex items-center gap-2 text-sm font-bold text-primary"
            >
              <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
              {showNearby ? 'Hide locations' : 'Nearby locations'}
              <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
            </button>
          </div>

          {showNearby && (
            <div className="mb-5 grid gap-3 rounded-2xl border bg-white p-5 md:grid-cols-3">
              {listings.map((item) => (
                <button
                  key={item.id}
                  onClick={() => onSelectFood(item)}
                  className="rounded-xl bg-green-50 p-3 text-left hover:bg-green-100"
                >
                  <p className="text-sm font-bold">{item.restaurantName}</p>
                  <p className="text-sm text-muted-foreground">
                    {item.distanceKm} km · {item.address}
                  </p>
                </button>
              ))}
            </div>
          )}

          <div className="mb-5 flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 basis-72">
              <Search aria-hidden="true" className="absolute left-4 top-3.5 h-5 w-5 shrink-0 text-muted-foreground" />
              <input
                id="marketplace-search"
                aria-label="Search food or restaurants"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="What are you craving?"
                className="min-h-12 w-full rounded-xl border bg-white py-3 pl-12 pr-4 text-sm"
              />
            </div>
            <label className="flex min-h-12 items-center gap-2 rounded-xl border bg-white px-3 text-sm">
              <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0" />
              <select
                aria-label="Sort meals"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="max-w-full bg-transparent text-sm"
              >
                <option value="recommended">Recommended</option>
                <option value="distance">Nearest first</option>
                <option value="price">Lowest price</option>
                <option value="rating">Top rated</option>
              </select>
            </label>
          </div>

          <div className="mb-5 flex gap-2 overflow-x-auto pb-2">
            {categories.map(({ name, icon: Icon }) => (
              <button
                key={name}
                aria-pressed={category === name}
                onClick={() => setCategory(name)}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                  category === name
                    ? 'border-primary bg-primary text-white'
                    : 'bg-white text-muted-foreground hover:border-primary'
                }`}
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                {name}
              </button>
            ))}
            <button
              aria-label="Show saved meals"
              aria-pressed={savedOnly}
              onClick={() => setSavedOnly(!savedOnly)}
              className={`flex size-11 shrink-0 items-center justify-center rounded-full border ${
                savedOnly ? 'bg-primary text-white' : 'bg-white text-primary'
              }`}
            >
              <Heart aria-hidden="true" className="h-5 w-5 shrink-0" />
            </button>
          </div>

          <p aria-live="polite" className="mb-4 text-sm text-muted-foreground">
            {displayed.length} delicious finds near you <span className="ml-2 text-xs">· Live Spring Boot API</span>
          </p>

          {!displayed.length && !loading && (
            <div className="rounded-2xl border bg-white p-10 text-center">
              <h3 className="font-bold">No bites found just yet</h3>
              <p className="my-3 text-sm text-muted-foreground">Try a different search or explore all food.</p>
              <button
                onClick={() => {
                  setQuery('');
                  setCategory('All food');
                  setSavedOnly(false);
                }}
                className="rounded-xl bg-primary px-5 py-3 text-white"
              >
                Clear filters
              </button>
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {displayed.map((item) => {
              const soldOut = item.availableQuantity <= 0;
              const discountPct = Math.round((1 - item.discountedPrice / item.originalPrice) * 100);
              return (
                <article
                  key={item.id}
                  className="group min-w-0 overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg motion-reduce:transform-none"
                >
                  <div className="relative">
                    <button
                      onClick={() => onSelectFood(item)}
                      aria-label={`View ${item.name}`}
                      className="block w-full"
                    >
                      <FoodImage
                        src={item.imageUrl}
                        alt={item.name}
                        className={`h-52 w-full object-cover ${soldOut ? 'opacity-60 grayscale' : ''}`}
                      />
                    </button>
                    <span className="absolute left-3 top-3 rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-primary">
                      SAVE {discountPct}%
                    </span>
                    <button
                      aria-label={`Save ${item.name}`}
                      aria-pressed={favorites.includes(item.id)}
                      onClick={() =>
                        setFavorites((old) =>
                          old.includes(item.id) ? old.filter((id) => id !== item.id) : [...old, item.id]
                        )
                      }
                      className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-white text-primary shadow-sm"
                    >
                      <Heart
                        aria-hidden="true"
                        className={`h-5 w-5 shrink-0 ${favorites.includes(item.id) ? 'fill-primary' : ''}`}
                      />
                    </button>
                    <span
                      className={`absolute bottom-3 left-3 rounded-lg bg-white px-3 py-1.5 text-xs font-bold ${
                        soldOut ? 'text-red-600' : 'text-orange-600'
                      }`}
                    >
                      {soldOut ? 'Sold out today' : `${item.availableQuantity} portions left today`}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-muted-foreground">{item.restaurantName}</p>
                      <span className="flex items-center gap-1 text-xs font-bold">
                        <Star aria-hidden="true" className="h-3.5 w-3.5 shrink-0 fill-secondary text-orange-600" />
                        {item.restaurantRating}
                      </span>
                    </div>
                    <button onClick={() => onSelectFood(item)} className="text-left">
                      <h3 className="text-lg font-extrabold tracking-tight">{item.name}</h3>
                    </button>
                    <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
                      {item.distanceKm} km away · {item.address}
                    </p>
                    <p className="mb-4 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                      <Clock aria-hidden="true" className="h-4 w-4 shrink-0" />
                      Pick up today, {item.pickupWindow}
                    </p>
                    <div className="flex items-center justify-between border-t pt-4">
                      <div>
                        <span className="text-xl font-extrabold text-primary">
                          {item.discountedPrice} <span className="text-xs">EGP</span>
                        </span>
                        <s className="ml-2 text-sm text-muted-foreground">{item.originalPrice} EGP</s>
                      </div>
                      <button
                        onClick={() => onSelectFood(item)}
                        aria-label={`Rescue ${item.name}`}
                        className="flex size-11 items-center justify-center rounded-full bg-green-50 text-primary hover:bg-green-100"
                      >
                        <ArrowUpRight aria-hidden="true" className="h-5 w-5 shrink-0" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-sm text-muted-foreground">
          <Brand />
          <p>Good food. Great prices. Less waste.</p>
          <span className="text-xs">Software Architecture · Task 4 Working Demo</span>
        </footer>
      </main>

      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t bg-white px-3 py-3 lg:hidden">
        {[
          { label: 'Discover', icon: Home, action: () => setSavedOnly(false) },
          { label: 'Saved', icon: Heart, action: () => setSavedOnly(!savedOnly) },
          { label: 'Orders', icon: ShoppingBag, action: onOrders },
          { label: 'Profile', icon: User, action: onProfile },
        ].map(({ label, icon: Icon, action }) => (
          <button key={label} onClick={action} className="flex min-w-16 flex-col items-center gap-1 text-primary">
            <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
            <span className="text-xs font-semibold">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
