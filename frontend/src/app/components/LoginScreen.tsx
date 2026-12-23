import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Leaf, Mail, Lock, Store, User as UserIcon } from 'lucide-react';
import Brand from './Brand';
import { api, ApiError, AuthUser } from '../api/client';

export default function LoginScreen({
  onLogin,
  onContinueAsGuest,
  redirectReason,
}: {
  onLogin: (user: AuthUser) => void;
  onContinueAsGuest: () => void;
  redirectReason?: string | null;
}) {
  const [mode, setMode] = useState<'Sign in' | 'Register'>('Sign in');
  const [accountRole, setAccountRole] = useState<'CUSTOMER' | 'BUSINESS'>('CUSTOMER');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [restaurantName, setRestaurantName] = useState('');
  const [restaurantCategory, setRestaurantCategory] = useState('Restaurants');
  const [restaurantAddress, setRestaurantAddress] = useState('Maadi, Cairo');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setSubmitting(true);
    try {
      const user =
        mode === 'Sign in'
          ? await api.login(email, password)
          : await api.register({
              fullName,
              email,
              password,
              role: accountRole,
              restaurantName: accountRole === 'BUSINESS' ? restaurantName : undefined,
              restaurantCategory: accountRole === 'BUSINESS' ? restaurantCategory : undefined,
              restaurantAddress: accountRole === 'BUSINESS' ? restaurantAddress : undefined,
            });
      onLogin(user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Could not connect to EcoBite API. Make sure the Spring Boot backend is running on port 8080.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await api.login(demoEmail, 'password123');
      onLogin(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Backend connection failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-primary p-16 text-white lg:flex">
        <Brand light />
        <div>
          <Leaf aria-hidden="true" className="mb-8 h-20 w-20 shrink-0 text-green-100" />
          <h1 className="text-6xl font-extrabold leading-tight tracking-tight">
            Good for you.<br />Better for<br />the planet.
          </h1>
          <p className="mt-6 max-w-sm text-lg leading-relaxed text-green-50">
            A community of food lovers making a difference, one delicious bite at a time.
          </p>
        </div>
        <p className="text-sm text-green-100">Save food. Save money. Support your neighborhood.</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Brand /></div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-primary">
            Your next good bite starts here
          </p>
          <h2 className="text-4xl font-extrabold tracking-tight">
            {mode === 'Sign in' ? 'Welcome back.' : 'Join the good food movement.'}
          </h2>
          <p className="mb-6 mt-2 text-muted-foreground">
            Discover more. Spend less. Waste nothing.
          </p>

          {redirectReason && (
            <div role="status" className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-900">
              {redirectReason}
            </div>
          )}

          <div className="mb-6 grid grid-cols-2 rounded-xl bg-muted p-1" role="tablist" aria-label="Account mode">
            {(['Sign in', 'Register'] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={mode === item}
                onClick={() => {
                  setMode(item);
                  setError('');
                  setStatusMessage('');
                }}
                className={`rounded-lg p-3 text-sm font-bold ${
                  mode === item ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'Register' && (
              <>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
                  <button
                    type="button"
                    onClick={() => setAccountRole('CUSTOMER')}
                    aria-pressed={accountRole === 'CUSTOMER'}
                    className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold ${
                      accountRole === 'CUSTOMER'
                        ? 'border-primary bg-green-50 text-primary'
                        : 'bg-white text-muted-foreground'
                    }`}
                  >
                    <UserIcon className="h-4 w-4" aria-hidden="true" /> Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountRole('BUSINESS')}
                    aria-pressed={accountRole === 'BUSINESS'}
                    className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold ${
                      accountRole === 'BUSINESS'
                        ? 'border-primary bg-green-50 text-primary'
                        : 'bg-white text-muted-foreground'
                    }`}
                  >
                    <Store className="h-4 w-4" aria-hidden="true" /> Restaurant
                  </button>
                </div>

                <div>
                  <label htmlFor="fullname" className="block text-sm font-semibold">Full name</label>
                  <input
                    id="fullname"
                    name="fullname"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    enterKeyHint="next"
                    placeholder="Your name"
                    className="mt-1.5 w-full rounded-xl border bg-white px-4 py-3"
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-semibold">Email address</label>
              <div className="relative mt-1.5">
                <Mail aria-hidden="true" className="absolute left-4 top-3.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <input
                  id="email"
                  name="email"
                  required
                  type="email"
                  spellCheck={false}
                  autoComplete="username"
                  enterKeyHint="next"
                  aria-invalid={Boolean(error)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border bg-white py-3 pl-12 pr-4"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold">Password</label>
              <div className="relative mt-1.5">
                <Lock aria-hidden="true" className="absolute left-4 top-3.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <input
                  id="password"
                  name="password"
                  required
                  minLength={8}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'Register' ? 'new-password' : 'current-password'}
                  enterKeyHint="done"
                  aria-invalid={Boolean(error)}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl border bg-white py-3 pl-12 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 rounded-lg p-1.5 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {mode === 'Register' && accountRole === 'BUSINESS' && (
              <div className="space-y-3 rounded-xl border border-green-200 bg-green-50/50 p-4">
                <p className="text-xs font-semibold text-primary">
                  Business details (requires Admin approval per BR8 before posting surplus)
                </p>
                <label className="block text-sm font-semibold">
                  Restaurant name
                  <input
                    required
                    value={restaurantName}
                    onChange={(e) => setRestaurantName(e.target.value)}
                    placeholder="e.g. Nile Bakery"
                    className="mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-sm"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-semibold">
                    Category
                    <select
                      value={restaurantCategory}
                      onChange={(e) => setRestaurantCategory(e.target.value)}
                      className="mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-sm"
                    >
                      <option>Restaurants</option>
                      <option>Cafes</option>
                      <option>Bakeries</option>
                      <option>Healthy</option>
                    </select>
                  </label>
                  <label className="block text-sm font-semibold">
                    Neighborhood
                    <input
                      required
                      value={restaurantAddress}
                      onChange={(e) => setRestaurantAddress(e.target.value)}
                      className="mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-sm"
                    />
                  </label>
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-between rounded-xl bg-primary px-5 py-4 font-bold text-white hover:bg-green-700 disabled:opacity-60"
            >
              <span>{submitting ? 'Authenticating...' : mode === 'Register' ? 'Create account' : 'Sign in'}</span>
              <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />
            </button>
          </form>

          <div className="mt-6 rounded-2xl border bg-green-50/60 p-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-primary">
              Quick Demo Sign-In (Spring Security JWT)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickLogin('customer@ecobite.app')}
                className="rounded-xl border border-green-200 bg-white px-3 py-2 text-xs font-bold text-primary hover:bg-green-50"
              >
                Customer
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickLogin('business@ecobite.app')}
                className="rounded-xl border border-green-200 bg-white px-3 py-2 text-xs font-bold text-primary hover:bg-green-50"
              >
                Restaurant
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickLogin('admin@ecobite.app')}
                className="rounded-xl border border-green-200 bg-white px-3 py-2 text-xs font-bold text-primary hover:bg-green-50"
              >
                Admin
              </button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Demo credentials: <code>customer@ecobite.app</code> / <code>business@ecobite.app</code> / <code>admin@ecobite.app</code> (password: <code>password123</code>)
            </p>
          </div>

          <button
            type="button"
            onClick={onContinueAsGuest}
            className="mt-4 w-full rounded-xl border bg-white py-3 text-sm font-semibold text-primary hover:bg-green-50"
          >
            Browse as guest (tests Scenario 2: login redirect on order)
          </button>

          {statusMessage && (
            <p role="status" className="mt-4 rounded-xl bg-green-50 p-4 text-sm text-primary">
              {statusMessage}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
