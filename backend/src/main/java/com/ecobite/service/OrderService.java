package com.ecobite.service;

import com.ecobite.dto.OrderDtos.*;
import com.ecobite.exception.InsufficientStockException;
import com.ecobite.exception.InvalidOrderStateException;
import com.ecobite.exception.PaymentFailedException;
import com.ecobite.exception.ResourceNotFoundException;
import com.ecobite.messaging.OrderEvent;
import com.ecobite.messaging.OrderEventPublisher;
import com.ecobite.model.*;
import com.ecobite.payment.PaymentGatewayClient;
import com.ecobite.repository.*;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Core implementation of the Task 3 chosen business flow: "Place an Order" (Slides 15–19).
 * Covers all 8 scenarios: Normal, Not logged in (401), Insufficient stock (409),
 * Payment failure rollback (402), Restaurant rejection + refund, Timeout expiration + refund,
 * Customer cancellation + refund, and Transactional system-error rollback (500).
 */
@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);
    private static final BigDecimal TAX_RATE = new BigDecimal("0.10");

    private final OrderRepository orderRepository;
    private final FoodListingRepository listingRepository;
    private final UserRepository userRepository;
    private final RestaurantRepository restaurantRepository;
    private final RatingRepository ratingRepository;
    private final PaymentGatewayClient paymentGateway;
    private final OrderEventPublisher eventPublisher;
    private final int defaultTimeoutSeconds;
    private final AtomicLong orderSequence = new AtomicLong(5680);

    private final Counter placedCounter;
    private final Counter acceptedCounter;
    private final Counter rejectedCounter;
    private final Counter expiredCounter;
    private final Counter cancelledCounter;
    private final Counter paymentFailedCounter;

    public OrderService(OrderRepository orderRepository,
                        FoodListingRepository listingRepository,
                        UserRepository userRepository,
                        RestaurantRepository restaurantRepository,
                        RatingRepository ratingRepository,
                        PaymentGatewayClient paymentGateway,
                        OrderEventPublisher eventPublisher,
                        MeterRegistry meterRegistry,
                        @Value("${ecobite.orders.default-timeout-seconds:300}") int defaultTimeoutSeconds) {
        this.orderRepository = orderRepository;
        this.listingRepository = listingRepository;
        this.userRepository = userRepository;
        this.restaurantRepository = restaurantRepository;
        this.ratingRepository = ratingRepository;
        this.paymentGateway = paymentGateway;
        this.eventPublisher = eventPublisher;
        this.defaultTimeoutSeconds = defaultTimeoutSeconds;

        this.placedCounter = meterRegistry.counter("ecobite.orders.placed");
        this.acceptedCounter = meterRegistry.counter("ecobite.orders.accepted");
        this.rejectedCounter = meterRegistry.counter("ecobite.orders.rejected");
        this.expiredCounter = meterRegistry.counter("ecobite.orders.expired");
        this.cancelledCounter = meterRegistry.counter("ecobite.orders.cancelled");
        this.paymentFailedCounter = meterRegistry.counter("ecobite.orders.payment_failed");
    }

    /**
     * Step 1–4 of the Place an Order sequence diagram (Slide 17 & Slide 18).
     * Runs stock reservation and order creation inside ONE @Transactional boundary.
     * If payment fails or any system error occurs, the transaction rolls back so stock is never leaked.
     */
    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional(rollbackFor = Exception.class)
    public OrderResponse placeOrder(PlaceOrderRequest req, String customerEmail) {
        User customer = userRepository.findByEmailIgnoreCase(customerEmail)
            .orElseThrow(() -> new ResourceNotFoundException("Customer account not found."));

        FoodListing listing = listingRepository.findById(req.listingId())
            .orElseThrow(() -> new ResourceNotFoundException("Food listing not found: " + req.listingId()));

        if (!listing.isActive() || listing.getRestaurant().getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new IllegalArgumentException("This listing is no longer available.");
        }

        // Atomic conditional stock reservation (Scenario 3: 409 Conflict with remaining quantity)
        int updated = listingRepository.reserveStock(listing.getId(), req.quantity());
        if (updated == 0) {
            int remaining = listingRepository.findById(listing.getId())
                .map(FoodListing::getAvailableQuantity)
                .orElse(0);
            String msg = remaining == 0
                ? "Sorry, this item is sold out."
                : "Only " + remaining + " portion(s) left. Please lower your quantity.";
            throw new InsufficientStockException(msg, remaining);
        }

        BigDecimal unitPrice = listing.getDiscountedPrice();
        BigDecimal subtotal = unitPrice.multiply(BigDecimal.valueOf(req.quantity()));
        BigDecimal tax = subtotal.multiply(TAX_RATE).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.add(tax);

        String orderNumber = "EC-2026-" + orderSequence.incrementAndGet();
        int timeoutSec = req.timeoutSeconds() != null ? req.timeoutSeconds() : defaultTimeoutSeconds;

        // Step 5: Charge external payment gateway (Scenario 4: 402 rolls back stock reservation)
        PaymentGatewayClient.PaymentResult payResult = paymentGateway.charge(
            orderNumber, total, req.paymentMethod(), req.simulatePaymentFailure()
        );
        if (!payResult.success()) {
            paymentFailedCounter.increment();
            throw new PaymentFailedException(
                "Payment was declined. No order was created and your reserved portions were released.",
                payResult.failureReason()
            );
        }

        Order order = new Order();
        order.setOrderNumber(orderNumber);
        order.setCustomer(customer);
        order.setRestaurant(listing.getRestaurant());
        order.setListing(listing);
        order.setQuantity(req.quantity());
        order.setUnitPrice(unitPrice);
        order.setSubtotal(subtotal);
        order.setTax(tax);
        order.setTotalAmount(total);
        order.setPaymentMethod(req.paymentMethod());
        order.setPaymentStatus(PaymentStatus.CHARGED);
        order.setPaymentReference(payResult.reference());
        order.setStatus(OrderStatus.PENDING);
        order.setExpiresAt(Instant.now().plusSeconds(timeoutSec));

        Order saved = orderRepository.save(order);
        placedCounter.increment();

        // Step 6: Publish event to RabbitMQ / local event bus -> NotificationWorker
        publishEvent("ORDER_PLACED", saved, null);
        log.info("Order {} placed for {}x {} by {}", saved.getOrderNumber(), saved.getQuantity(),
            listing.getName(), customer.getEmail());

        return toResponse(saved);
    }

    /**
     * Step 7–9 (Normal flow): Restaurant accepts a pending order (BR10).
     */
    @Transactional
    public OrderResponse acceptOrder(Long orderId, String businessEmail) {
        Order order = getOrderOwnedByRestaurant(orderId, businessEmail);
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new InvalidOrderStateException(
                "Only pending orders can be accepted. Current status: " + order.getStatus(),
                order.getStatus().name()
            );
        }
        order.setStatus(OrderStatus.ACCEPTED);
        Order saved = orderRepository.save(order);
        acceptedCounter.increment();
        publishEvent("ORDER_ACCEPTED", saved, null);
        return toResponse(saved);
    }

    /**
     * Scenario 5: Restaurant rejects a pending order -> stock released + payment refunded (Slide 19).
     */
    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional
    public OrderResponse rejectOrder(Long orderId, String reason, String businessEmail) {
        Order order = getOrderOwnedByRestaurant(orderId, businessEmail);
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new InvalidOrderStateException(
                "Only pending orders can be rejected. Current status: " + order.getStatus(),
                order.getStatus().name()
            );
        }
        order.setStatus(OrderStatus.REJECTED);
        order.setRejectionReason(reason.trim());
        releaseAndRefund(order);

        Order saved = orderRepository.save(order);
        rejectedCounter.increment();
        publishEvent("ORDER_REJECTED", saved, saved.getRejectionReason());
        return toResponse(saved);
    }

    /**
     * Advances an accepted order through PREPARING -> READY_FOR_PICKUP -> PICKED_UP (BR6).
     */
    @Transactional
    public OrderResponse updateOrderStatus(Long orderId, OrderStatus nextStatus, String businessEmail) {
        Order order = getOrderOwnedByRestaurant(orderId, businessEmail);
        if (nextStatus == OrderStatus.ACCEPTED || nextStatus == OrderStatus.REJECTED
            || nextStatus == OrderStatus.CANCELLED || nextStatus == OrderStatus.EXPIRED) {
            throw new IllegalArgumentException("Use the dedicated accept/reject/cancel endpoints for status " + nextStatus);
        }
        if (!order.getStatus().canTransitionTo(nextStatus)) {
            throw new InvalidOrderStateException(
                "Cannot transition order from " + order.getStatus() + " to " + nextStatus,
                order.getStatus().name()
            );
        }
        order.setStatus(nextStatus);
        Order saved = orderRepository.save(order);
        publishEvent("ORDER_STATUS_UPDATED", saved, null);
        return toResponse(saved);
    }

    /**
     * Scenario 7: Customer cancels a PENDING order before restaurant acceptance -> stock released + refunded.
     */
    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional
    public OrderResponse cancelOrder(Long orderId, String customerEmail) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        if (!order.getCustomer().getEmail().equalsIgnoreCase(customerEmail)) {
            throw new AccessDeniedException("You can only cancel your own orders.");
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new InvalidOrderStateException(
                "Orders can only be cancelled before restaurant acceptance. Current status: " + order.getStatus(),
                order.getStatus().name()
            );
        }
        order.setStatus(OrderStatus.CANCELLED);
        order.setRejectionReason("Cancelled by customer before restaurant acceptance.");
        releaseAndRefund(order);

        Order saved = orderRepository.save(order);
        cancelledCounter.increment();
        publishEvent("ORDER_CANCELLED", saved, saved.getRejectionReason());
        return toResponse(saved);
    }

    /**
     * Scenario 6: Order Timeout Scheduler expires unanswered PENDING orders -> releases stock + refunds (Slide 19).
     */
    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional
    public int expireTimedOutOrders() {
        List<Order> expired = orderRepository.findByStatusAndExpiresAtBefore(OrderStatus.PENDING, Instant.now());
        for (Order order : expired) {
            expireSingleOrder(order);
        }
        return expired.size();
    }

    /**
     * Demo helper: immediately trigger timeout expiration on a specific PENDING order to showcase Scenario 6 live.
     */
    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional
    public OrderResponse forceExpireOrderForDemo(Long orderId, String requesterEmail) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        boolean isOwner = order.getCustomer().getEmail().equalsIgnoreCase(requesterEmail)
            || order.getRestaurant().getOwner().getEmail().equalsIgnoreCase(requesterEmail);
        if (!isOwner) {
            throw new AccessDeniedException("Not authorized to expire this order.");
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new InvalidOrderStateException(
                "Only pending orders can expire. Current status: " + order.getStatus(),
                order.getStatus().name()
            );
        }
        expireSingleOrder(order);
        return toResponse(order);
    }

    /**
     * BR7: Customer rates a restaurant after picking up the order.
     */
    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional
    public OrderResponse rateOrder(Long orderId, RateOrderRequest req, String customerEmail) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        if (!order.getCustomer().getEmail().equalsIgnoreCase(customerEmail)) {
            throw new AccessDeniedException("You can only rate your own orders.");
        }
        if (order.getStatus() != OrderStatus.PICKED_UP) {
            throw new InvalidOrderStateException(
                "You can rate the restaurant once your order is picked up. Current status: " + order.getStatus(),
                order.getStatus().name()
            );
        }
        if (ratingRepository.existsByOrderId(orderId)) {
            throw new InvalidOrderStateException("This order has already been rated.", order.getStatus().name());
        }

        Restaurant restaurant = order.getRestaurant();
        ratingRepository.save(new Rating(order, order.getCustomer(), restaurant, req.score(),
            req.comment() == null ? "" : req.comment().trim()));

        // Recalculate running average rating
        int prevCount = restaurant.getRatingCount();
        double newAvg = ((restaurant.getAverageRating() * prevCount) + req.score()) / (prevCount + 1);
        restaurant.setRatingCount(prevCount + 1);
        restaurant.setAverageRating(Math.round(newAvg * 10.0) / 10.0);
        restaurantRepository.save(restaurant);

        return toResponse(order);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getCustomerOrders(String customerEmail) {
        return orderRepository.findByCustomerEmailIgnoreCaseOrderByCreatedAtDesc(customerEmail)
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(Long orderId, String requesterEmail, boolean isAdmin) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        boolean allowed = isAdmin
            || order.getCustomer().getEmail().equalsIgnoreCase(requesterEmail)
            || order.getRestaurant().getOwner().getEmail().equalsIgnoreCase(requesterEmail);
        if (!allowed) {
            throw new AccessDeniedException("You do not have access to this order.");
        }
        return toResponse(order);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getRestaurantOrders(String businessEmail) {
        Restaurant restaurant = restaurantRepository.findFirstByOwnerEmailIgnoreCase(businessEmail)
            .orElseThrow(() -> new ResourceNotFoundException("Restaurant profile not found."));
        return orderRepository.findByRestaurantIdOrderByCreatedAtDesc(restaurant.getId())
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @Transactional(readOnly = true)
    public RestaurantAnalyticsResponse getRestaurantAnalytics(String businessEmail) {
        Restaurant restaurant = restaurantRepository.findFirstByOwnerEmailIgnoreCase(businessEmail)
            .orElseThrow(() -> new ResourceNotFoundException("Restaurant profile not found."));
        List<Order> orders = orderRepository.findByRestaurantIdOrderByCreatedAtDesc(restaurant.getId());

        long pending = orders.stream().filter(o -> o.getStatus() == OrderStatus.PENDING).count();
        long completed = orders.stream().filter(o -> o.getStatus() == OrderStatus.PICKED_UP
            || o.getStatus() == OrderStatus.ACCEPTED
            || o.getStatus() == OrderStatus.PREPARING
            || o.getStatus() == OrderStatus.READY_FOR_PICKUP).count();
        long rejectedOrExpired = orders.stream().filter(o -> o.getStatus() == OrderStatus.REJECTED
            || o.getStatus() == OrderStatus.EXPIRED || o.getStatus() == OrderStatus.CANCELLED).count();

        BigDecimal revenue = orders.stream()
            .filter(o -> o.getPaymentStatus() == PaymentStatus.CHARGED)
            .map(Order::getSubtotal)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        int portionsSaved = orders.stream()
            .filter(o -> o.getStatus() != OrderStatus.REJECTED && o.getStatus() != OrderStatus.EXPIRED
                && o.getStatus() != OrderStatus.CANCELLED)
            .mapToInt(Order::getQuantity)
            .sum();

        return new RestaurantAnalyticsResponse(
            restaurant.getId(),
            restaurant.getName(),
            restaurant.getApprovalStatus().name(),
            restaurant.getAverageRating(),
            restaurant.getRatingCount(),
            orders.size(),
            pending,
            completed,
            rejectedOrExpired,
            revenue,
            portionsSaved * 0.5
        );
    }

    private void expireSingleOrder(Order order) {
        order.setStatus(OrderStatus.EXPIRED);
        order.setRejectionReason("Restaurant did not respond within the time limit.");
        releaseAndRefund(order);
        orderRepository.save(order);
        expiredCounter.increment();
        publishEvent("ORDER_EXPIRED", order, order.getRejectionReason());
        log.info("Order {} expired due to timeout; stock released and payment refunded.", order.getOrderNumber());
    }

    private void releaseAndRefund(Order order) {
        listingRepository.releaseStock(order.getListing().getId(), order.getQuantity());
        if (order.getPaymentStatus() == PaymentStatus.CHARGED) {
            paymentGateway.refund(order.getPaymentReference(), order.getTotalAmount());
            order.setPaymentStatus(PaymentStatus.REFUNDED);
        }
    }

    private Order getOrderOwnedByRestaurant(Long orderId, String businessEmail) {
        Order order = orderRepository.findById(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
        if (!order.getRestaurant().getOwner().getEmail().equalsIgnoreCase(businessEmail)) {
            throw new AccessDeniedException("This order belongs to another restaurant.");
        }
        return order;
    }

    private void publishEvent(String eventType, Order order, String reason) {
        eventPublisher.publish(new OrderEvent(
            eventType,
            order.getId(),
            order.getOrderNumber(),
            order.getCustomer().getEmail(),
            order.getCustomer().getFullName(),
            order.getRestaurant().getOwner().getEmail(),
            order.getRestaurant().getName(),
            order.getListing().getName(),
            order.getQuantity(),
            order.getStatus().name(),
            reason,
            Instant.now()
        ));
    }

    public OrderResponse toResponse(Order order) {
        return new OrderResponse(
            order.getId(),
            order.getOrderNumber(),
            order.getListing().getId(),
            order.getListing().getName(),
            order.getListing().getImageUrl(),
            order.getRestaurant().getId(),
            order.getRestaurant().getName(),
            order.getRestaurant().getAddress(),
            order.getListing().getPickupWindow(),
            order.getCustomer().getFullName(),
            order.getCustomer().getEmail(),
            order.getQuantity(),
            order.getUnitPrice(),
            order.getSubtotal(),
            order.getTax(),
            order.getTotalAmount(),
            order.getPaymentMethod(),
            order.getPaymentStatus().name(),
            order.getPaymentReference(),
            order.getStatus().name(),
            order.getRejectionReason(),
            ratingRepository.existsByOrderId(order.getId()),
            order.getCreatedAt(),
            order.getExpiresAt(),
            order.getUpdatedAt()
        );
    }
}
