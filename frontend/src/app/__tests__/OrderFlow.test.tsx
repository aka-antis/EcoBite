import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CartScreen from '../components/CartScreen';
import OrderTrackingScreen from '../components/OrderTrackingScreen';
import { api, ApiError, AuthUser, Listing, Order } from '../api/client';

const sampleListing: Listing = {
  id: 1,
  restaurantId: 10,
  restaurantName: 'Healthy Eats Cafe',
  category: 'Cafes',
  address: 'Road 9, Maadi, Cairo',
  latitude: 29.9625,
  longitude: 31.258,
  distanceKm: 0.3,
  restaurantRating: 4.8,
  ratingCount: 234,
  name: 'Mixed Mediterranean Bowl',
  description: 'Quinoa, grilled vegetables, falafel and tahini.',
  imageUrl: 'https://example.com/bowl.jpg',
  originalPrice: 450,
  discountedPrice: 150,
  availableQuantity: 3,
  pickupWindow: '6:00 PM - 8:00 PM',
  active: true,
};

const sampleUser: AuthUser = {
  token: 'jwt-token',
  userId: 1,
  fullName: 'Mostafa Farid',
  email: 'customer@ecobite.app',
  role: 'CUSTOMER',
  restaurantId: null,
  restaurantName: null,
  approvalStatus: null,
};

const sampleOrder: Order = {
  id: 101,
  orderNumber: 'EC-2026-5681',
  listingId: 1,
  itemName: 'Mixed Mediterranean Bowl',
  itemImageUrl: 'https://example.com/bowl.jpg',
  restaurantId: 10,
  restaurantName: 'Healthy Eats Cafe',
  restaurantAddress: 'Road 9, Maadi, Cairo',
  pickupWindow: '6:00 PM - 8:00 PM',
  customerName: 'Mostafa Farid',
  customerEmail: 'customer@ecobite.app',
  quantity: 2,
  unitPrice: 150,
  subtotal: 300,
  tax: 30,
  totalAmount: 330,
  paymentMethod: 'CARD',
  paymentStatus: 'CHARGED',
  paymentReference: 'PAY-TEST1234',
  status: 'PENDING',
  rejectionReason: null,
  rated: false,
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 300000).toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('EcoBite Place an Order Frontend Flow (Task 4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('Scenario 1: places order via API and invokes onOrderCreated', async () => {
    const placeSpy = vi.spyOn(api, 'placeOrder').mockResolvedValue(sampleOrder);
    const onOrderCreated = vi.fn();

    render(
      <CartScreen
        item={{ listing: sampleListing, quantity: 2 }}
        user={sampleUser}
        onBack={vi.fn()}
        onOrderCreated={onOrderCreated}
        onRequireLogin={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onClearCart={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Confirm Order & Pay/i }));

    await waitFor(() => {
      expect(placeSpy).toHaveBeenCalledWith({
        listingId: 1,
        quantity: 2,
        paymentMethod: 'CARD',
        simulatePaymentFailure: false,
        timeoutSeconds: 300,
      });
      expect(onOrderCreated).toHaveBeenCalledWith(sampleOrder);
    });
  });

  it('Scenario 2: redirects guest to login while preserving cart item', () => {
    const onRequireLogin = vi.fn();

    render(
      <CartScreen
        item={{ listing: sampleListing, quantity: 1 }}
        user={null}
        onBack={vi.fn()}
        onOrderCreated={vi.fn()}
        onRequireLogin={onRequireLogin}
        onUpdateQuantity={vi.fn()}
        onClearCart={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Sign in & Place Order/i }));
    expect(onRequireLogin).toHaveBeenCalledTimes(1);
  });

  it('Scenario 3: displays 409 Conflict remaining stock and lets user adjust quantity', async () => {
    vi.spyOn(api, 'placeOrder').mockRejectedValue(
      new ApiError(409, {
        error: 'INSUFFICIENT_STOCK',
        message: 'Only 1 portion(s) left.',
        availableQuantity: 1,
      })
    );
    const onUpdateQuantity = vi.fn();

    render(
      <CartScreen
        item={{ listing: sampleListing, quantity: 5 }}
        user={sampleUser}
        onBack={vi.fn()}
        onOrderCreated={vi.fn()}
        onRequireLogin={vi.fn()}
        onUpdateQuantity={onUpdateQuantity}
        onClearCart={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Confirm Order & Pay/i }));

    const adjustBtn = await screen.findByRole('button', { name: /Adjust quantity to 1 left/i });
    expect(screen.getByText(/409 Conflict · Not enough stock left/i)).toBeInTheDocument();

    fireEvent.click(adjustBtn);
    expect(onUpdateQuantity).toHaveBeenCalledWith(1);
  });

  it('Scenario 4: displays 402 Payment Failed alert confirming stock release', async () => {
    vi.spyOn(api, 'placeOrder').mockRejectedValue(
      new ApiError(402, {
        error: 'PAYMENT_FAILED',
        message: 'Payment was declined. Reserved portions were released.',
        reason: 'Card declined',
      })
    );

    render(
      <CartScreen
        item={{ listing: sampleListing, quantity: 1 }}
        user={sampleUser}
        onBack={vi.fn()}
        onOrderCreated={vi.fn()}
        onRequireLogin={vi.fn()}
        onUpdateQuantity={vi.fn()}
        onClearCart={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Confirm Order & Pay/i }));

    expect(await screen.findByText(/402 Payment Required/i)).toBeInTheDocument();
    expect(screen.getByText(/Reserved portions were released/i)).toBeInTheDocument();
  });

  it('Scenario 7: allows customer to cancel a PENDING order and shows refund confirmation', async () => {
    const cancelSpy = vi.spyOn(api, 'cancelOrder').mockResolvedValue({
      ...sampleOrder,
      status: 'CANCELLED',
      paymentStatus: 'REFUNDED',
    });
    const onOrdersChanged = vi.fn();

    render(
      <OrderTrackingScreen
        orders={[sampleOrder]}
        selectedOrderId={sampleOrder.id}
        onSelectOrder={vi.fn()}
        onOrdersChanged={onOrdersChanged}
        onBack={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Cancel Order & Refund/i }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(101);
      expect(onOrdersChanged).toHaveBeenCalled();
    });
  });

  it('Scenario 5 & BR7: shows rejection reason for rejected order and rating form for picked-up order', async () => {
    const rejectedOrder: Order = {
      ...sampleOrder,
      status: 'REJECTED',
      paymentStatus: 'REFUNDED',
      rejectionReason: 'Kitchen closed early',
    };

    const { rerender } = render(
      <OrderTrackingScreen
        orders={[rejectedOrder]}
        selectedOrderId={rejectedOrder.id}
        onSelectOrder={vi.fn()}
        onOrdersChanged={vi.fn()}
        onBack={vi.fn()}
      />
    );

    expect(screen.getByText(/Order Declined & Refunded/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Kitchen closed early/i).length).toBeGreaterThan(0);

    const rateSpy = vi.spyOn(api, 'rateOrder').mockResolvedValue({
      ...sampleOrder,
      status: 'PICKED_UP',
      rated: true,
    });

    rerender(
      <OrderTrackingScreen
        orders={[{ ...sampleOrder, status: 'PICKED_UP', rated: false }]}
        selectedOrderId={sampleOrder.id}
        onSelectOrder={vi.fn()}
        onOrdersChanged={vi.fn()}
        onBack={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Submit 5-Star Rating/i }));
    await waitFor(() => {
      expect(rateSpy).toHaveBeenCalledWith(101, 5, '');
    });
  });
});
