package com.ecobite.dto;

import java.time.Instant;
import java.util.List;

public class AdminDtos {

    public record PendingRestaurantDto(
        Long id,
        String name,
        String category,
        String address,
        String ownerName,
        String ownerEmail,
        String approvalStatus,
        Instant createdAt
    ) {}

    public record ComplaintDto(
        Long id,
        String customerName,
        String restaurantName,
        String issue,
        String status,
        Instant createdAt
    ) {}

    public record AdminOverviewResponse(
        long totalUsers,
        long approvedRestaurants,
        long pendingRestaurantsCount,
        long totalOrders,
        long completedOrders,
        double estimatedFoodSavedKg,
        double estimatedCo2ReducedKg,
        List<PendingRestaurantDto> restaurants,
        List<ComplaintDto> complaints
    ) {}
}
