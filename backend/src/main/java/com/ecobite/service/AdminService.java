package com.ecobite.service;

import com.ecobite.dto.AdminDtos.*;
import com.ecobite.exception.ResourceNotFoundException;
import com.ecobite.model.ApprovalStatus;
import com.ecobite.model.Complaint;
import com.ecobite.model.OrderStatus;
import com.ecobite.model.Restaurant;
import com.ecobite.repository.*;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AdminService {

    private final UserRepository userRepository;
    private final RestaurantRepository restaurantRepository;
    private final OrderRepository orderRepository;
    private final ComplaintRepository complaintRepository;

    public AdminService(UserRepository userRepository,
                        RestaurantRepository restaurantRepository,
                        OrderRepository orderRepository,
                        ComplaintRepository complaintRepository) {
        this.userRepository = userRepository;
        this.restaurantRepository = restaurantRepository;
        this.orderRepository = orderRepository;
        this.complaintRepository = complaintRepository;
    }

    @Transactional(readOnly = true)
    public AdminOverviewResponse getOverview() {
        long totalUsers = userRepository.count();
        long approvedRestaurants = restaurantRepository.countByApprovalStatus(ApprovalStatus.APPROVED);
        long pendingRestaurantsCount = restaurantRepository.countByApprovalStatus(ApprovalStatus.PENDING);
        long totalOrders = orderRepository.count();
        long completedOrders = orderRepository.countByStatus(OrderStatus.PICKED_UP)
            + orderRepository.countByStatus(OrderStatus.ACCEPTED)
            + orderRepository.countByStatus(OrderStatus.PREPARING)
            + orderRepository.countByStatus(OrderStatus.READY_FOR_PICKUP);

        double foodSavedKg = Math.round((completedOrders * 0.5 + 456.0) * 10.0) / 10.0;
        double co2ReducedKg = Math.round(foodSavedKg * 2.5 * 10.0) / 10.0;

        List<PendingRestaurantDto> restaurants = restaurantRepository.findAll().stream()
            .map(r -> new PendingRestaurantDto(
                r.getId(),
                r.getName(),
                r.getCategory(),
                r.getAddress(),
                r.getOwner().getFullName(),
                r.getOwner().getEmail(),
                r.getApprovalStatus().name(),
                r.getCreatedAt()
            ))
            .toList();

        List<ComplaintDto> complaints = complaintRepository.findAllByOrderByCreatedAtDesc().stream()
            .map(c -> new ComplaintDto(
                c.getId(),
                c.getCustomerName(),
                c.getRestaurantName(),
                c.getIssue(),
                c.getStatus(),
                c.getCreatedAt()
            ))
            .toList();

        return new AdminOverviewResponse(
            totalUsers,
            approvedRestaurants,
            pendingRestaurantsCount,
            totalOrders,
            completedOrders,
            foodSavedKg,
            co2ReducedKg,
            restaurants,
            complaints
        );
    }

    @CacheEvict(value = "nearbyListings", allEntries = true)
    @Transactional
    public PendingRestaurantDto updateRestaurantApproval(Long restaurantId, ApprovalStatus status) {
        Restaurant restaurant = restaurantRepository.findById(restaurantId)
            .orElseThrow(() -> new ResourceNotFoundException("Restaurant not found: " + restaurantId));
        restaurant.setApprovalStatus(status);
        Restaurant saved = restaurantRepository.save(restaurant);
        return new PendingRestaurantDto(
            saved.getId(),
            saved.getName(),
            saved.getCategory(),
            saved.getAddress(),
            saved.getOwner().getFullName(),
            saved.getOwner().getEmail(),
            saved.getApprovalStatus().name(),
            saved.getCreatedAt()
        );
    }

    @Transactional
    public ComplaintDto resolveComplaint(Long complaintId) {
        Complaint complaint = complaintRepository.findById(complaintId)
            .orElseThrow(() -> new ResourceNotFoundException("Complaint not found: " + complaintId));
        complaint.setStatus("RESOLVED");
        Complaint saved = complaintRepository.save(complaint);
        return new ComplaintDto(
            saved.getId(),
            saved.getCustomerName(),
            saved.getRestaurantName(),
            saved.getIssue(),
            saved.getStatus(),
            saved.getCreatedAt()
        );
    }
}
