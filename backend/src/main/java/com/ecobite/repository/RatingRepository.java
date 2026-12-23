package com.ecobite.repository;

import com.ecobite.model.Rating;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RatingRepository extends JpaRepository<Rating, Long> {
    boolean existsByOrderId(Long orderId);
    List<Rating> findByRestaurantId(Long restaurantId);
}
