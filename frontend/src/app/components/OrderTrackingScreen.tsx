import {
  ArrowLeft, MapPin, Clock, CheckCircle2, Package, Utensils,
  XCircle, AlertTriangle, Star, RefreshCw, Timer
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { api, ApiError, Order } from '../api/client';
import FoodImage from './FoodImage';

const STATUS_STEP_ORDER = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP'] as const;

export default function OrderTrackingScreen({
  onBack,
  orders,
  selectedOrderId,
  onSelectOrder,
  onOrdersChanged,
}: {
  onBack: () => void;
  orders: Order[];
  selectedOrderId: number | null;
  onSelectOrder: (id: number) => void;
  onOrdersChanged: () => void;
}) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');

  // Tick every second for live expiration countdown while PENDING
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const currentOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0] ?? null;

  // Auto-poll while an order is PENDING / in progress so scheduler expirations & restaurant updates appear live
  useEffect(() => {
    if (!currentOrder) return;
    if (['PICKED_UP', 'REJECTED', 'CANCELLED', 'EXPIRED'].includes(currentOrder.status)) return;
    const poll = setInterval(() => onOrdersChanged(), 3000);
    return () => clearInterval(poll);
  }, [currentOrder?.id, currentOrder?.status, onOrdersChanged]);

  if (!currentOrder) {
    return (
      <div className="min-h-screen px-6 py-20 text-center">
        <Package aria-hidden="true" className="mx-auto mb-6 h-16 w-16 shrink-0 text-primary" />
        <h1 className="text-3xl font-extrabold">Your good bites will appear here.</h1>
        <p className="my-5 text-muted-foreground">
          No orders yet. Explore nearby surplus meals to place your first order.
        </p>
        <button onClick={onBack} className="rounded-xl bg-primary px-6 py-3 font-semibold text-white">
          Find a meal
        </button>
      </div>
    );
  }

  const isTerminalFailure = ['REJECTED', 'CANCELLED', 'EXPIRED'].includes(currentOrder.status);
  const stepIndex = STATUS_STEP_ORDER.indexOf(currentOrder.status as (typeof STATUS_STEP_ORDER)[number]);
  const progressPct = isTerminalFailure ? 100 : Math.max(15, ((stepIndex + 1) / STATUS_STEP_ORDER.length) * 100);
  const secondsLeft = Math.max(0, Math.ceil((new Date(currentOrder.expiresAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  const steps = [
    { key: 'PENDING', label: 'Order Placed (Stock Reserved)', icon: CheckCircle2 },
    { key: 'ACCEPTED', label: 'Restaurant Accepted', icon: Utensils },
    { key: 'PREPARING', label: 'Preparing Your Meal', icon: Package },
    { key: 'READY_FOR_PICKUP', label: 'Ready for Pickup', icon: Clock },
    { key: 'PICKED_UP', label: 'Picked Up', icon: CheckCircle2 },
  ];

  const handleCancel = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.cancelOrder(currentOrder.id);
      setNotice('Order cancelled. Reserved portions were released and your payment was refunded (Scenario 7).');
      onOrdersChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not cancel order.');
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateTimeout = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.expireOrderDemo(currentOrder.id);
      setNotice('Order timed out with no restaurant response. Stock released and payment refunded (Scenario 6).');
      onOrdersChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not trigger timeout.');
    } finally {
      setBusy(false);
    }
  };

  const handleRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.rateOrder(currentOrder.id, ratingScore, ratingComment);
      setNotice(`Thank you! Your ${ratingScore}-star rating updated ${currentOrder.restaurantName}'s average rating (BR7).`);
      setRatingComment('');
      onOrdersChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit rating.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="sticky top-0 z-10 border-b border-border bg-white shadow-sm">
        <div className="flex items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <button
              aria-label="Back to marketplace"
              onClick={onBack}
              className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-muted"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h3 className="text-2xl font-extrabold">Order #{currentOrder.orderNumber}</h3>
              <p className="text-xs text-muted-foreground">
                Live order tracking · Payment: {currentOrder.paymentStatus}
                {currentOrder.paymentReference ? ` (${currentOrder.paymentReference})` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={onOrdersChanged}
            aria-label="Refresh order status"
            className="flex h-10 w-10 items-center justify-center rounded-xl border bg-white hover:bg-green-50"
          >
            <RefreshCw className="h-4 w-4 text-primary" />
          </button>
        </div>

        {orders.length > 1 && (
          <div className="flex gap-2 overflow-x-auto border-t px-4 py-2">
            {orders.map((o) => (
              <button
                key={o.id}
                onClick={() => onSelectOrder(o.id)}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                  o.id === currentOrder.id
                    ? 'border-primary bg-primary text-white'
                    : 'bg-white text-muted-foreground hover:border-primary'
                }`}
              >
                #{o.orderNumber} · {o.status.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-6 p-4">
        {notice && (
          <div role="status" className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-primary">
            {notice}
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Status Hero Banner */}
        <div
          className={`rounded-2xl p-6 text-white shadow-lg ${
            isTerminalFailure
              ? 'bg-gradient-to-r from-red-600 to-orange-600'
              : 'bg-gradient-to-r from-green-600 to-emerald-600'
          }`}
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
              {isTerminalFailure ? <XCircle className="h-6 w-6" /> : <Package className="h-6 w-6" />}
            </div>
            <div>
              <h4 className="text-lg font-extrabold">
                {currentOrder.status === 'PENDING' && 'Waiting for Restaurant Confirmation'}
                {currentOrder.status === 'ACCEPTED' && 'Restaurant Accepted Your Order!'}
                {currentOrder.status === 'PREPARING' && 'Preparing Your Order'}
                {currentOrder.status === 'READY_FOR_PICKUP' && 'Ready for Pickup!'}
                {currentOrder.status === 'PICKED_UP' && 'Order Picked Up — Enjoy!'}
                {currentOrder.status === 'REJECTED' && 'Order Declined & Refunded'}
                {currentOrder.status === 'EXPIRED' && 'Order Expired & Refunded'}
                {currentOrder.status === 'CANCELLED' && 'Order Cancelled & Refunded'}
              </h4>
              <p className="text-sm text-white/90">
                {currentOrder.status === 'PENDING' &&
                  `Response timer: ${mins}:${secs.toString().padStart(2, '0')} remaining before auto-expiry`}
                {currentOrder.status !== 'PENDING' &&
                  (currentOrder.rejectionReason || `Pickup window: ${currentOrder.pickupWindow}`)}
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-white/20 p-1 backdrop-blur-sm">
            <div className="h-2 rounded-lg bg-white transition-all duration-500" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {/* Refund / Failure Explanation Card (Scenarios 5, 6, 7) */}
        {isTerminalFailure && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <h5 className="font-bold">
                  Status: {currentOrder.status} · Payment: {currentOrder.paymentStatus}
                </h5>
                <p className="mt-1 text-sm">
                  {currentOrder.rejectionReason || 'Order was closed.'} Reserved portions ({currentOrder.quantity}x) were automatically returned to live stock and your payment of {currentOrder.totalAmount} EGP has been refunded.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* PENDING Actions: Scenario 7 Cancel & Scenario 6 Timeout Demo */}
        {currentOrder.status === 'PENDING' && (
          <div className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-bold">While Waiting for {currentOrder.restaurantName}</h4>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                <Timer className="h-3.5 w-3.5" /> {mins}:{secs.toString().padStart(2, '0')}
              </span>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">
              Switch to the <strong>Business Portal</strong> in the top bar to accept or reject this order — or test customer cancellation (Scenario 7) and timeout expiry (Scenario 6) below.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleCancel}
                className="flex-1 rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                Cancel Order & Refund (Scenario 7)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSimulateTimeout}
                className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              >
                Simulate Timeout Now (Scenario 6)
              </button>
            </div>
          </div>
        )}

        {/* Timeline */}
        {!isTerminalFailure && (
          <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
            <h4 className="mb-6 font-bold">Order Timeline</h4>
            <div className="space-y-5">
              {steps.map((step, index) => {
                const IconComponent = step.icon;
                const completed = index <= stepIndex;
                return (
                  <motion.div key={step.key} initial={false} animate={{ opacity: 1 }} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-full ${
                          completed ? 'bg-green-600 text-white' : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <IconComponent className="h-5 w-5" />
                      </div>
                      {index < steps.length - 1 && (
                        <div className={`h-8 w-0.5 ${completed ? 'bg-green-600' : 'bg-border'}`} />
                      )}
                    </div>
                    <div className="flex-1 pt-2">
                      <h5 className={`text-sm font-semibold ${completed ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {step.label}
                      </h5>
                      <p className="text-xs text-muted-foreground">
                        {index === stepIndex
                          ? `Current status · Updated ${new Date(currentOrder.updatedAt).toLocaleTimeString()}`
                          : completed
                          ? 'Completed'
                          : 'Upcoming'}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* BR7 Rating Form after PICKED_UP */}
        {currentOrder.status === 'PICKED_UP' && !currentOrder.rated && (
          <form onSubmit={handleRate} className="rounded-2xl border-2 border-green-300 bg-white p-6 shadow-sm">
            <h4 className="mb-1 text-lg font-extrabold">Rate {currentOrder.restaurantName} (BR7)</h4>
            <p className="mb-4 text-xs text-muted-foreground">
              Your rating updates the restaurant's average score for other EcoBite users.
            </p>
            <div className="mb-4 flex gap-2" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star} stars`}
                  onClick={() => setRatingScore(star)}
                  className="rounded-lg p-1"
                >
                  <Star
                    className={`h-8 w-8 ${
                      star <= ratingScore ? 'fill-orange-400 text-orange-500' : 'text-gray-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder="Share a quick comment about the meal quality or pickup..."
              rows={2}
              className="mb-4 w-full rounded-xl border p-3 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-primary py-3 font-bold text-white hover:bg-green-700 disabled:opacity-50"
            >
              Submit {ratingScore}-Star Rating
            </button>
          </form>
        )}

        {currentOrder.rated && (
          <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-primary">
            ✓ You rated this order! Thank you for supporting {currentOrder.restaurantName}.
          </div>
        )}

        {/* Reserved Item Details */}
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
          <h4 className="mb-4 font-bold">Order Details</h4>
          <div className="flex items-center gap-4 border-b pb-4">
            <FoodImage
              src={currentOrder.itemImageUrl}
              alt={currentOrder.itemName}
              className="h-20 w-20 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{currentOrder.itemName}</p>
              <p className="text-sm text-muted-foreground">
                {currentOrder.restaurantName} · Qty {currentOrder.quantity}
              </p>
              <p className="text-sm font-semibold text-primary">
                Subtotal: {currentOrder.subtotal} EGP + Tax: {currentOrder.tax} EGP
              </p>
            </div>
          </div>
          <p className="mt-4 flex justify-between font-bold">
            <span>Total ({currentOrder.paymentMethod})</span>
            <span className="text-primary">{currentOrder.totalAmount} EGP</span>
          </p>
        </div>

        {/* Pickup Location */}
        <div className="rounded-2xl border border-border bg-white p-6 shadow-sm">
          <h4 className="mb-4 font-bold">Pickup Info</h4>
          <div className="flex items-center gap-3 rounded-xl bg-muted p-4">
            <MapPin className="h-5 w-5 text-green-600" />
            <div>
              <p className="text-sm font-semibold">{currentOrder.restaurantName}</p>
              <p className="text-xs text-muted-foreground">
                {currentOrder.restaurantAddress} · Window: {currentOrder.pickupWindow}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
