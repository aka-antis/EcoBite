package com.ecobite.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public class ListingDtos {

    public record ListingResponse(
        Long id,
        Long restaurantId,
        String restaurantName,
        String category,
        String address,
        double latitude,
        double longitude,
        double distanceKm,
        double restaurantRating,
        int ratingCount,
        String name,
        String description,
        String imageUrl,
        BigDecimal originalPrice,
        BigDecimal discountedPrice,
        int availableQuantity,
        String pickupWindow,
        boolean active
    ) {}

    public record CreateListingRequest(
        @NotBlank @Size(max = 150) String name,
        @Size(max = 600) String description,
        @Size(max = 500) String imageUrl,
        @NotNull @DecimalMin("1.00") BigDecimal originalPrice,
        @NotNull @DecimalMin("1.00") BigDecimal discountedPrice,
        @Min(1) @Max(500) int availableQuantity,
        @NotBlank @Size(max = 80) String pickupWindow
    ) {}

    public record UpdateListingRequest(
        @DecimalMin("1.00") BigDecimal discountedPrice,
        @Min(0) @Max(500) Integer availableQuantity,
        Boolean active
    ) {}
}
