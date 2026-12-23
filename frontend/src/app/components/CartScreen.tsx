import { ArrowLeft, Trash2, CreditCard, Wallet, Smartphone, AlertTriangle, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { api, ApiError, AuthUser, Listing, Order } from '../api/client';
import FoodImage from './FoodImage';

export default function CartScreen({
  onBack,
  onOrderCreated,
  onRequireLogin,
  item,
  onUpdateQuantity,
  onClearCart,
  user,
}: {
  onBack: () => void;
  onOrderCreated: (order: Order) => void;
  onRequireLogin: () => void;
  item: { listing: Listing; quantity: number } | null;
  onUpdateQuantity: (qty: number) => void;
  onClearCart: () => void;
  user: AuthUser | null;
}) {
  const [paymentMethod, setPaymentMethod] = useState<'CARD' | 'WALLET' | 'CASH_ON_PICKUP'>('CARD');
  const [simulateDecline, setSimulateDecline] = useState(false);
  const [demoShortTimeout, setDemoShortTimeout] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [stockConflict, setStockConflict] = useState<{ message: string; available: number } | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const subtotal = item ? item.listing.discountedPrice * item.quantity : 0;
  const tax = Math.round(subtotal * 0.1 * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;

  const handlePlaceOrder = async () => {
    if (!item) return;
    setStockConflict(null);
    setPaymentError(null);
    setGeneralError(null);

    // Scenario 2: Not logged in -> preserve item and go to Login
    if (!user) {
      onRequireLogin();
      return;
    }

    setSubmitting(true);
    try {
      const order = await api.placeOrder({
        listingId: item.listing.id,
        quantity: item.quantity,
        paymentMethod,
        simulatePaymentFailure: simulateDecline,
        timeoutSeconds: demoShortTimeout ? 15 : 300,
      });
      onOrderCreated(order);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onRequireLogin();
        } else if (err.status === 409 && err.code === 'INSUFFICIENT_STOCK') {
          // Scenario 3: 409 Conflict with remaining quantity
          setStockConflict({
            message: err.message,
            available: err.availableQuantity ?? 0,
          });
        } else if (err.status === 402 || err.code === 'PAYMENT_FAILED') {
          // Scenario 4: 402 Payment failed & reserved stock released
          setPaymentError(err.message + (err.reason ? ` (${err.reason})` : ''));
        } else {
          setGeneralError(err.message);
        }
      } else {
        setGeneralError('Network error while placing order. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-36">
      <div className="sticky top-0 z-10 border-b border-border bg-white shadow-sm">
        <div className="flex items-center gap-4 px-4 py-4">
          <button
            aria-label="Back to marketplace"
            onClick={onBack}
            className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-muted"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h3 className="text-2xl font-extrabold tracking-tight">Confirm & Pay</h3>
            <p className="text-sm text-muted-foreground">
              {item ? `${item.quantity} portion(s) · ${item.listing.restaurantName}` : 'Empty cart'}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-6 p-4">
        {!item ? (
          <div className="rounded-2xl border bg-white p-8 text-center">
            <Wallet aria-hidden="true" className="mx-auto h-10 w-10 text-primary" />
            <h4 className="mt-4 font-bold">Your cart is waiting for something good.</h4>
            <p className="my-3 text-sm text-muted-foreground">
              Find a local surplus meal and give it a second chance.
            </p>
            <button onClick={onBack} className="rounded-xl bg-primary px-6 py-3 font-semibold text-white">
              Explore meals
            </button>
          </div>
        ) : (
          <>
            {/* Scenario 3: 409 Conflict alert */}
            {stockConflict && (
              <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div className="flex-1">
                    <p className="font-bold">409 Conflict · Not enough stock left</p>
                    <p className="mt-1 text-sm">{stockConflict.message} Nothing was reserved.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {stockConflict.available > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateQuantity(stockConflict.available);
                            setStockConflict(null);
                          }}
                          className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
                        >
                          Adjust quantity to {stockConflict.available} left
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onClearCart}
                        className="rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Scenario 4: 402 Payment Failed alert */}
            {paymentError && (
              <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-4 text-red-900">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <div className="flex-1">
                    <p className="font-bold">402 Payment Required · Payment Declined</p>
                    <p className="mt-1 text-sm">{paymentError}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSimulateDecline(false);
                          setPaymentError(null);
                        }}
                        className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
                      >
                        Switch to valid card & retry
                      </button>
                      <button
                        type="button"
                        onClick={onClearCart}
                        className="rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {generalError && (
              <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">
                {generalError}
              </div>
            )}

            {/* Cart item card */}
            <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
              <div className="flex gap-4 p-4">
                <FoodImage
                  src={item.listing.imageUrl}
                  alt={item.listing.name}
                  className="h-24 w-24 flex-shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <h5 className="truncate font-bold">{item.listing.name}</h5>
                  <p className="text-xs text-muted-foreground">{item.listing.restaurantName}</p>
                  <p className="mb-2 text-xs text-muted-foreground">
                    Pickup: {item.listing.pickupWindow} · Live stock: {item.listing.availableQuantity} left
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-green-600">{item.listing.discountedPrice} EGP / portion</p>
                    <div className="flex items-center gap-2">
                      <button
                        aria-label="Decrease quantity"
                        onClick={() =>
                          item.quantity <= 1 ? onClearCart() : onUpdateQuantity(item.quantity - 1)
                        }
                        className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted hover:bg-border"
                      >
                        -
                      </button>
                      <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                      <button
                        aria-label="Increase quantity"
                        onClick={() => onUpdateQuantity(item.quantity + 1)}
                        className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white hover:bg-green-700"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  {item.quantity > item.listing.availableQuantity && (
                    <p className="mt-2 text-xs font-medium text-amber-700">
                      Tip: Requesting {item.quantity} when {item.listing.availableQuantity} left will demonstrate Scenario 3 (409 Conflict).
                    </p>
                  )}
                </div>
                <button
                  aria-label="Remove item"
                  onClick={onClearCart}
                  className="h-fit rounded-lg p-2 text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Payment Method */}
            <div>
              <h4 className="mb-3 font-bold">Payment Method</h4>
              <div className="space-y-3">
                {[
                  {
                    id: 'CARD' as const,
                    label: 'Credit / Debit Card',
                    desc: 'Instant charge via payment gateway (auto-refunds on reject/timeout/cancel)',
                    icon: CreditCard,
                  },
                  {
                    id: 'WALLET' as const,
                    label: 'Digital Wallet',
                    desc: 'Apple Pay / Google Pay simulated gateway',
                    icon: Wallet,
                  },
                  {
                    id: 'CASH_ON_PICKUP' as const,
                    label: 'Cash on Pickup',
                    desc: 'Pay at the restaurant counter during pickup window',
                    icon: Smartphone,
                  },
                ].map(({ id, label, desc, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={paymentMethod === id}
                    onClick={() => setPaymentMethod(id)}
                    className={`flex w-full items-center gap-4 rounded-2xl border-2 p-4 text-left transition ${
                      paymentMethod === id ? 'border-primary bg-green-50' : 'border-border bg-white'
                    }`}
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm">
                      <Icon className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold">{label}</p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Task 4 Demo Scenario Controls */}
            <div className="rounded-2xl border border-dashed border-green-300 bg-green-50/40 p-4">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-primary">
                Task 4 Architecture Demo Controls (Alternative Flows)
              </p>
              <div className="space-y-2.5 text-sm">
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={simulateDecline}
                    onChange={(e) => setSimulateDecline(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>
                    <strong>Scenario 4:</strong> Simulate payment gateway decline (returns HTTP <code>402</code> and rolls back stock)
                  </span>
                </label>
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={demoShortTimeout}
                    onChange={(e) => setDemoShortTimeout(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-primary" />
                    <strong>Scenario 6:</strong> Use 15-second restaurant timeout (auto-expires via Spring <code>@Scheduled</code>)
                  </span>
                </label>
              </div>
            </div>

            {/* Order Summary */}
            <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
              <h4 className="mb-4 font-bold">Order Summary</h4>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal ({item.quantity}x)</span>
                  <span>{subtotal.toFixed(2)} EGP</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Service & Tax (10%)</span>
                  <span>{tax.toFixed(2)} EGP</span>
                </div>
                <div className="flex justify-between text-sm text-green-600">
                  <span>Savings vs original price</span>
                  <span>
                    -{(item.listing.originalPrice - item.listing.discountedPrice) * item.quantity} EGP
                  </span>
                </div>
                <div className="border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Total</span>
                    <span className="text-2xl font-bold text-green-600">{total.toFixed(2)} EGP</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {item && (
        <div className="fixed bottom-0 left-0 right-0 mx-auto max-w-3xl border-t border-border bg-white p-4 shadow-lg">
          {!user && (
            <p className="mb-2 text-center text-xs font-medium text-amber-700">
              You are browsing as a guest — clicking below will take you to Sign In and keep your selected meal (Scenario 2).
            </p>
          )}
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={handlePlaceOrder}
            disabled={submitting}
            className="w-full rounded-xl bg-primary py-4 font-bold text-white shadow-lg hover:bg-green-700 disabled:opacity-60"
          >
            <div className="flex items-center justify-between px-4">
              <span>
                {submitting
                  ? 'Reserving stock & charging payment...'
                  : !user
                  ? 'Sign in & Place Order'
                  : 'Confirm Order & Pay'}
              </span>
              <span>{total.toFixed(2)} EGP</span>
            </div>
          </motion.button>
        </div>
      )}
    </div>
  );
}
