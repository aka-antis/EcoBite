package com.ecobite.service;

import com.ecobite.dto.ListingDtos.CreateListingRequest;
import com.ecobite.model.ApprovalStatus;
import com.ecobite.model.Restaurant;
import com.ecobite.model.Role;
import com.ecobite.model.User;
import com.ecobite.repository.FoodListingRepository;
import com.ecobite.repository.RestaurantRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ListingServiceUnitTest {

    @Mock private FoodListingRepository listingRepository;
    @Mock private RestaurantRepository restaurantRepository;

    private ListingService listingService;

    @BeforeEach
    void setUp() {
        listingService = new ListingService(listingRepository, restaurantRepository);
    }

    @Test
    void haversineKm_calculatesShortDistanceAccurately() {
        double dist = ListingService.haversineKm(29.9602, 31.2569, 29.9625, 31.2580);
        assertThat(dist).isBetween(0.2, 0.4);
    }

    @Test
    void createListing_unapprovedBusiness_throwsAccessDenied() {
        User owner = new User("Karim", "pending@ecobite.app", "hash", Role.BUSINESS);
        Restaurant pending = new Restaurant("Pending Bistro", "Healthy", "Maadi",
            29.96, 31.25, ApprovalStatus.PENDING, 5.0, 0, owner);
        when(restaurantRepository.findFirstByOwnerEmailIgnoreCase("pending@ecobite.app"))
            .thenReturn(Optional.of(pending));

        var req = new CreateListingRequest("Salad", "Fresh", null,
            new BigDecimal("200"), new BigDecimal("80"), 5, "6 PM - 8 PM");

        assertThatThrownBy(() -> listingService.createListing(req, "pending@ecobite.app"))
            .isInstanceOf(AccessDeniedException.class)
            .hasMessageContaining("BR8");
    }

    @Test
    void createListing_discountedHigherThanOriginal_throwsBadRequest() {
        User owner = new User("Nour", "business@ecobite.app", "hash", Role.BUSINESS);
        Restaurant approved = new Restaurant("Healthy Eats", "Cafes", "Maadi",
            29.96, 31.25, ApprovalStatus.APPROVED, 4.8, 10, owner);
        when(restaurantRepository.findFirstByOwnerEmailIgnoreCase("business@ecobite.app"))
            .thenReturn(Optional.of(approved));

        var req = new CreateListingRequest("Bowl", "Fresh", null,
            new BigDecimal("100"), new BigDecimal("150"), 5, "6 PM - 8 PM");

        assertThatThrownBy(() -> listingService.createListing(req, "business@ecobite.app"))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("exceed original price");
    }
}
