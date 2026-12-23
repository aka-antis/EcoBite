package com.ecobite.repository;

import com.ecobite.model.ApprovalStatus;
import com.ecobite.model.Restaurant;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface RestaurantRepository extends JpaRepository<Restaurant, Long> {
    List<Restaurant> findByApprovalStatus(ApprovalStatus approvalStatus);
    List<Restaurant> findByOwnerEmailIgnoreCase(String email);
    Optional<Restaurant> findFirstByOwnerEmailIgnoreCase(String email);
    long countByApprovalStatus(ApprovalStatus approvalStatus);
}
