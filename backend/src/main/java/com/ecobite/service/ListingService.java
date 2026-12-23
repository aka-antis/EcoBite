package com.ecobite.service;

import com.ecobite.dto.ListingDtos.*;
import com.ecobite.exception.ResourceNotFoundException;
import com.ecobite.model.ApprovalStatus;
import com.ecobite.model.FoodListing;
import com.ecobite.model.Restaurant;
import com.ecobite.repository.FoodListingRepository;
import com.ecobite.repository.RestaurantRepository;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
public class ListingService {

    // Default Maadi, Cairo pickup center (matches Figma prototype)
    public static final double DEFAULT_LAT = 29.9602;
    public static final double DEFAULT_LNG = 31.2569;

    private final FoodListingRepository listingRepository;
    private final RestaurantRepository restaurantRepository;

    public ListingService(FoodListingRepository listingRepository,
                          RestaurantRepository restaurantRepository) {
        this.listingRepository = listingRepository;
        this.restaurantRepository = restaurantRepository;
    }

    /**
     * Browse nearby surplus listings with optional search, category filter, and sorting (BR2, BR3).
     * Cached in Spring Cache / Redis (Slide 9 & Slide 12 #1).
     */
    @Cacheable(value = "nearbyListings", key = "{#query, #category, #sort, #lat, #lng}")
    @Transactional(readOnly = true)
    public List<ListingResponse> findNearbyListings(String query, String category, String sort,
                                                    Double lat, Double lng) {
        double userLat = lat != null ? lat : DEFAULT_LAT;
        double userLng = lng != null ? lng : DEFAULT_LNG;
        String q = query == null ? "" : query.trim().toLowerCase();
        String cat = category == null ? "All food" : category.trim();

        List<ListingResponse> results = listingRepository
            .findByActiveTrueAndRestaurantApprovalStatus(ApprovalStatus.APPROVED)
            .stream()
            .filter(item -> q.isEmpty()
                || item.getName().toLowerCase().contains(q)
                || item.getRestaurant().getName().toLowerCase().contains(q)
                || item.getDescription().toLowerCase().contains(q))
            .filter(item -> cat.equalsIgnoreCase("All food")
                || item.getRestaurant().getCategory().equalsIgnoreCase(cat))
            .map(item -> toResponse(item, userLat, userLng))
            .toList();

        Comparator<ListingResponse> comparator = switch (sort == null ? "recommended" : sort.toLowerCase()) {
            case "price" -> Comparator.comparing(ListingResponse::discountedPrice);
            case "rating" -> Comparator.comparingDouble(ListingResponse::restaurantRating).reversed();
            case "distance" -> Comparator.comparingDouble(ListingResponse::distanceKm);
            default -> Comparator.comparingLong(ListingResponse::id);
        };

        return results.stream().sorted(comparator).toList();
    }

    @Transactional(readOnly = true)
    public ListingResponse getListingById(Long id, Double lat, Double lng) {
        FoodListing item = listingRepository.findById(id)
            .orElseThrow(() -> new ResourceNotFoundException("Food listing not found: " + id));
        return toResponse(item, lat != null ? lat : DEFAULT_LAT, lng != null ? lng : DEFAULT_LNG);
    }

    @Transactional(readOnly = true)
    public List<ListingResponse> getListingsForBusiness(String businessEmail) {
        Restaurant restaurant = restaurantRepository.findFirstByOwnerEmailIgnoreCase(businessEmail)
            .orElseThrow(() -> new ResourceNotFoundException("Restaurant profile not found for account."));
        return listingRepository.findByRestaurantIdOrderByCreatedAtDesc(restaurant.getId())
            .stream()
            .map(item -> toResponse(item, DEFAULT_LAT, DEFAULT_LNG))
            .toList();
    }

    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional
    public ListingResponse createListing(CreateListingRequest req, String businessEmail) {
        Restaurant restaurant = restaurantRepository.findFirstByOwnerEmailIgnoreCase(businessEmail)
            .orElseThrow(() -> new ResourceNotFoundException("Restaurant profile not found."));

        if (restaurant.getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new AccessDeniedException("Your business account is " + restaurant.getApprovalStatus() +
                ". An administrator must approve your restaurant before posting listings (BR8).");
        }
        if (req.discountedPrice().compareTo(req.originalPrice()) > 0) {
            throw new IllegalArgumentException("Discounted price must not exceed original price.");
        }

        String desc = (req.description() == null || req.description().isBlank())
            ? "Freshly prepared surplus meal from " + restaurant.getName() + "."
            : req.description().trim();
        String img = (req.imageUrl() == null || req.imageUrl().isBlank())
            ? "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=85"
            : req.imageUrl().trim();

        FoodListing saved = listingRepository.save(new FoodListing(
            restaurant,
            req.name().trim(),
            desc,
            img,
            req.originalPrice(),
            req.discountedPrice(),
            req.availableQuantity(),
            req.pickupWindow().trim()
        ));
        return toResponse(saved, DEFAULT_LAT, DEFAULT_LNG);
    }

    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional
    public ListingResponse updateListing(Long listingId, UpdateListingRequest req, String businessEmail) {
        FoodListing listing = listingRepository.findById(listingId)
            .orElseThrow(() -> new ResourceNotFoundException("Listing not found: " + listingId));
        if (!listing.getRestaurant().getOwner().getEmail().equalsIgnoreCase(businessEmail)) {
            throw new AccessDeniedException("You can only modify your own restaurant listings.");
        }
        if (req.discountedPrice() != null) {
            listing.setDiscountedPrice(req.discountedPrice());
        }
        if (req.availableQuantity() != null) {
            listing.setAvailableQuantity(req.availableQuantity());
        }
        if (req.active() != null) {
            listing.setActive(req.active());
        }
        return toResponse(listingRepository.save(listing), DEFAULT_LAT, DEFAULT_LNG);
    }

    @CacheEvict(value = "nearbyListings", allEntries = true)
    public void evictNearbyCache() {
        // Triggered whenever stock or restaurant ratings change
    }

    public ListingResponse toResponse(FoodListing item, double userLat, double userLng) {
        Restaurant r = item.getRestaurant();
        double dist = Math.round(haversineKm(userLat, userLng, r.getLatitude(), r.getLongitude()) * 10.0) / 10.0;
        return new ListingResponse(
            item.getId(),
            r.getId(),
            r.getName(),
            r.getCategory(),
            r.getAddress(),
            r.getLatitude(),
            r.getLongitude(),
            dist,
            Math.round(r.getAverageRating() * 10.0) / 10.0,
            r.getRatingCount(),
            item.getName(),
            item.getDescription(),
            item.getImageUrl(),
            item.getOriginalPrice(),
            item.getDiscountedPrice(),
            item.getAvailableQuantity(),
            item.getPickupWindow(),
            item.isActive()
        );
    }

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        final double R = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
            * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
