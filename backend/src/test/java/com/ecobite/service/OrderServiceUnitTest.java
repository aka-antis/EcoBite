package com.ecobite.service;

import com.ecobite.dto.OrderDtos.PlaceOrderRequest;
import com.ecobite.dto.OrderDtos.RateOrderRequest;
import com.ecobite.exception.InsufficientStockException;
import com.ecobite.exception.InvalidOrderStateException;
import com.ecobite.exception.PaymentFailedException;
import com.ecobite.messaging.OrderEvent;
import com.ecobite.messaging.OrderEventPublisher;
import com.ecobite.model.*;
import com.ecobite.payment.PaymentGatewayClient;
import com.ecobite.payment.PaymentGatewayClient.PaymentResult;
import com.ecobite.repository.*;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceUnitTest {

    @Mock private OrderRepository orderRepository;
    @Mock private FoodListingRepository listingRepository;
    @Mock private UserRepository userRepository;
    @Mock private RestaurantRepository restaurantRepository;
    @Mock private RatingRepository ratingRepository;
    @Mock private PaymentGatewayClient paymentGateway;
    @Mock private OrderEventPublisher eventPublisher;

    private OrderService orderService;
    private User customer;
    private User businessOwner;
    private Restaurant restaurant;
    private FoodListing listing;

    @BeforeEach
    void setUp() {
        orderService = new OrderService(
            orderRepository, listingRepository, userRepository,
            restaurantRepository, ratingRepository, paymentGateway,
            eventPublisher, new SimpleMeterRegistry(), 300
        );

        customer = new User("Mostafa Farid", "customer@ecobite.app", "hash", Role.CUSTOMER);
        customer.setId(1L);

        businessOwner = new User("Nour Saeed", "business@ecobite.app", "hash", Role.BUSINESS);
        businessOwner.setId(2L);

        restaurant = new Restaurant(
            "Healthy Eats Cafe", "Cafes", "Maadi", 29.96, 31.25,
            ApprovalStatus.APPROVED, 4.8, 10, businessOwner
        );
        restaurant.setId(10L);

        listing = new FoodListing(
            restaurant, "Mixed Mediterranean Bowl", "Fresh bowl", "img.jpg",
            new BigDecimal("450.00"), new BigDecimal("150.00"), 3, "6:00 PM - 8:00 PM"
        );
        listing.setId(100L);
    }

    @Test
    void placeOrder_normalFlow_reservesStockChargesPaymentAndPublishesEvent() {
        when(userRepository.findByEmailIgnoreCase("customer@ecobite.app")).thenReturn(Optional.of(customer));
        when(listingRepository.findById(100L)).thenReturn(Optional.of(listing));
        when(listingRepository.reserveStock(100L, 2)).thenReturn(1);
        when(paymentGateway.charge(anyString(), eq(new BigDecimal("330.00")), eq("CARD"), eq(false)))
            .thenReturn(new PaymentResult(true, "PAY-123456", null));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(500L);
            return o;
        });

        var res = orderService.placeOrder(
            new PlaceOrderRequest(100L, 2, "CARD", false, 300),
            "customer@ecobite.app"
        );

        assertThat(res.status()).isEqualTo("PENDING");
        assertThat(res.paymentStatus()).isEqualTo("CHARGED");
        assertThat(res.subtotal()).isEqualByComparingTo("300.00");
        assertThat(res.tax()).isEqualByComparingTo("30.00");
        assertThat(res.totalAmount()).isEqualByComparingTo("330.00");

        ArgumentCaptor<OrderEvent> eventCaptor = ArgumentCaptor.forClass(OrderEvent.class);
        verify(eventPublisher).publish(eventCaptor.capture());
        assertThat(eventCaptor.getValue().eventType()).isEqualTo("ORDER_PLACED");
    }

    @Test
    void placeOrder_insufficientStock_throws409WithRemainingQuantity() {
        listing.setAvailableQuantity(1);
        when(userRepository.findByEmailIgnoreCase("customer@ecobite.app")).thenReturn(Optional.of(customer));
        when(listingRepository.findById(100L)).thenReturn(Optional.of(listing));
        when(listingRepository.reserveStock(100L, 3)).thenReturn(0);

        assertThatThrownBy(() -> orderService.placeOrder(
            new PlaceOrderRequest(100L, 3, "CARD", false, null), "customer@ecobite.app"
        ))
            .isInstanceOf(InsufficientStockException.class)
            .satisfies(ex -> assertThat(((InsufficientStockException) ex).getAvailableQuantity()).isEqualTo(1));

        verifyNoInteractions(paymentGateway, eventPublisher);
        verify(orderRepository, never()).save(any());
    }

    @Test
    void placeOrder_paymentDeclined_throws402AndDoesNotSaveOrderOrNotify() {
        when(userRepository.findByEmailIgnoreCase("customer@ecobite.app")).thenReturn(Optional.of(customer));
        when(listingRepository.findById(100L)).thenReturn(Optional.of(listing));
        when(listingRepository.reserveStock(100L, 1)).thenReturn(1);
        when(paymentGateway.charge(anyString(), any(), eq("CARD"), eq(true)))
            .thenReturn(new PaymentResult(false, null, "Card declined"));

        assertThatThrownBy(() -> orderService.placeOrder(
            new PlaceOrderRequest(100L, 1, "CARD", true, null), "customer@ecobite.app"
        ))
            .isInstanceOf(PaymentFailedException.class)
            .hasMessageContaining("declined");

        verify(orderRepository, never()).save(any());
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void rejectOrder_pendingOrder_releasesStockRefundsPaymentAndPublishesEvent() {
        Order order = createPendingOrder(501L);
        when(orderRepository.findById(501L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = orderService.rejectOrder(501L, "Kitchen closed early", "business@ecobite.app");

        assertThat(res.status()).isEqualTo("REJECTED");
        assertThat(res.paymentStatus()).isEqualTo("REFUNDED");
        assertThat(res.rejectionReason()).isEqualTo("Kitchen closed early");
        verify(listingRepository).releaseStock(100L, 2);
        verify(paymentGateway).refund("PAY-OK", new BigDecimal("330.00"));
        verify(eventPublisher).publish(argThat(e -> e.eventType().equals("ORDER_REJECTED")));
    }

    @Test
    void cancelOrder_beforeAcceptance_releasesStockAndRefunds() {
        Order order = createPendingOrder(502L);
        when(orderRepository.findById(502L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        var res = orderService.cancelOrder(502L, "customer@ecobite.app");

        assertThat(res.status()).isEqualTo("CANCELLED");
        assertThat(res.paymentStatus()).isEqualTo("REFUNDED");
        verify(listingRepository).releaseStock(100L, 2);
        verify(paymentGateway).refund("PAY-OK", new BigDecimal("330.00"));
    }

    @Test
    void cancelOrder_afterAcceptance_throwsInvalidOrderState() {
        Order order = createPendingOrder(503L);
        order.setStatus(OrderStatus.ACCEPTED);
        when(orderRepository.findById(503L)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderService.cancelOrder(503L, "customer@ecobite.app"))
            .isInstanceOf(InvalidOrderStateException.class)
            .hasMessageContaining("before restaurant acceptance");
    }

    @Test
    void expireTimedOutOrders_expiresPendingPastDeadlineReleasesStockAndRefunds() {
        Order expiredOrder = createPendingOrder(504L);
        expiredOrder.setExpiresAt(Instant.now().minusSeconds(30));
        when(orderRepository.findByStatusAndExpiresAtBefore(eq(OrderStatus.PENDING), any(Instant.class)))
            .thenReturn(List.of(expiredOrder));

        int count = orderService.expireTimedOutOrders();

        assertThat(count).isEqualTo(1);
        assertThat(expiredOrder.getStatus()).isEqualTo(OrderStatus.EXPIRED);
        assertThat(expiredOrder.getPaymentStatus()).isEqualTo(PaymentStatus.REFUNDED);
        verify(listingRepository).releaseStock(100L, 2);
        verify(paymentGateway).refund("PAY-OK", new BigDecimal("330.00"));
        verify(eventPublisher).publish(argThat(e -> e.eventType().equals("ORDER_EXPIRED")));
    }

    @Test
    void rateOrder_afterPickup_recalculatesAverageRating() {
        Order order = createPendingOrder(505L);
        order.setStatus(OrderStatus.PICKED_UP);
        when(orderRepository.findById(505L)).thenReturn(Optional.of(order));
        when(ratingRepository.existsByOrderId(505L)).thenReturn(false, true);

        var res = orderService.rateOrder(505L, new RateOrderRequest(5, "Delicious!"), "customer@ecobite.app");

        assertThat(res.rated()).isTrue();
        assertThat(restaurant.getRatingCount()).isEqualTo(11);
        assertThat(restaurant.getAverageRating()).isEqualTo(4.8);
        verify(ratingRepository).save(any(Rating.class));
        verify(restaurantRepository).save(restaurant);
    }

    @Test
    void updateOrderStatus_rejectsInvalidStateJump() {
        Order order = createPendingOrder(506L);
        order.setStatus(OrderStatus.ACCEPTED);
        when(orderRepository.findById(506L)).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> orderService.updateOrderStatus(506L, OrderStatus.PICKED_UP, "business@ecobite.app"))
            .isInstanceOf(InvalidOrderStateException.class);
    }

    private Order createPendingOrder(Long id) {
        Order order = new Order();
        order.setId(id);
        order.setOrderNumber("EC-2026-" + id);
        order.setCustomer(customer);
        order.setRestaurant(restaurant);
        order.setListing(listing);
        order.setQuantity(2);
        order.setUnitPrice(new BigDecimal("150.00"));
        order.setSubtotal(new BigDecimal("300.00"));
        order.setTax(new BigDecimal("30.00"));
        order.setTotalAmount(new BigDecimal("330.00"));
        order.setPaymentMethod("CARD");
        order.setPaymentStatus(PaymentStatus.CHARGED);
        order.setPaymentReference("PAY-OK");
        order.setStatus(OrderStatus.PENDING);
        order.setExpiresAt(Instant.now().plusSeconds(300));
        return order;
    }
}
