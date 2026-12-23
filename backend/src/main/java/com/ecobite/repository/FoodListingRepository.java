package com.ecobite.repository;

import com.ecobite.model.ApprovalStatus;
import com.ecobite.model.FoodListing;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface FoodListingRepository extends JpaRepository<FoodListing, Long> {

    List<FoodListing> findByActiveTrueAndRestaurantApprovalStatus(ApprovalStatus status);

    List<FoodListing> findByRestaurantIdOrderByCreatedAtDesc(Long restaurantId);

    /**
     * Atomic conditional stock reservation inside a single SQL UPDATE (Slide 11 & Slide 12 #2).
     * Prevents overselling when concurrent customers rush for the last remaining portion.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE FoodListing f SET f.availableQuantity = f.availableQuantity - :qty " +
           "WHERE f.id = :id AND f.active = true AND f.availableQuantity >= :qty")
    int reserveStock(@Param("id") Long id, @Param("qty") int qty);

    /**
     * Releases previously reserved portions on rejection, timeout expiration, or customer cancellation.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE FoodListing f SET f.availableQuantity = f.availableQuantity + :qty WHERE f.id = :id")
    int releaseStock(@Param("id") Long id, @Param("qty") int qty);
}
