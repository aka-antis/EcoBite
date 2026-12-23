package com.ecobite.dto;

import com.ecobite.model.OrderStatus;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;

public class OrderDtos {

    public record PlaceOrderRequest(
        @NotNull Long listingId,
        @Min(1) @Max(50) int quantity,
        @NotBlank String paymentMethod,
        boolean simulatePaymentFailure,
        @Min(5) @Max(3600) Integer timeoutSeconds
    ) {}

    public record RejectOrderRequest(
        @NotBlank @Size(max = 300) String reason
    ) {}

    public record UpdateOrderStatusRequest(
        @NotNull OrderStatus status
    ) {}

    public record RateOrderRequest(
        @Min(1) @Max(5) int score,
        @Size(max = 500) String comment
    ) {}

    public record OrderResponse(
        Long id,
        String orderNumber,
        Long listingId,
        String itemName,
        String itemImageUrl,
        Long restaurantId,
        String restaurantName,
        String restaurantAddress,
        String pickupWindow,
        String customerName,
        String customerEmail,
        int quantity,
        BigDecimal unitPrice,
        BigDecimal subtotal,
        BigDecimal tax,
        BigDecimal totalAmount,
        String paymentMethod,
        String paymentStatus,
        String paymentReference,
        String status,
        String rejectionReason,
        boolean rated,
        Instant createdAt,
        Instant expiresAt,
        Instant updatedAt
    ) {}

    public record RestaurantAnalyticsResponse(
        Long restaurantId,
        String restaurantName,
        String approvalStatus,
        double averageRating,
        int ratingCount,
        long totalOrders,
        long pendingOrders,
        long completedOrders,
        long rejectedOrExpiredOrders,
        BigDecimal totalRevenue,
        double estimatedFoodSavedKg
    ) {}
}
