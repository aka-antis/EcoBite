package com.ecobite.controller;

import com.ecobite.dto.AdminDtos.*;
import com.ecobite.dto.OrderDtos.OrderResponse;
import com.ecobite.model.ApprovalStatus;
import com.ecobite.repository.OrderRepository;
import com.ecobite.service.AdminService;
import com.ecobite.service.OrderService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;
    private final OrderRepository orderRepository;
    private final OrderService orderService;

    public AdminController(AdminService adminService,
                           OrderRepository orderRepository,
                           OrderService orderService) {
        this.adminService = adminService;
        this.orderRepository = orderRepository;
        this.orderService = orderService;
    }

    @GetMapping("/overview")
    public ResponseEntity<AdminOverviewResponse> overview() {
        return ResponseEntity.ok(adminService.getOverview());
    }

    @PostMapping("/restaurants/{id}/approve")
    public ResponseEntity<PendingRestaurantDto> approve(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.updateRestaurantApproval(id, ApprovalStatus.APPROVED));
    }

    @PostMapping("/restaurants/{id}/reject")
    public ResponseEntity<PendingRestaurantDto> reject(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.updateRestaurantApproval(id, ApprovalStatus.REJECTED));
    }

    @PostMapping("/complaints/{id}/resolve")
    public ResponseEntity<ComplaintDto> resolveComplaint(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.resolveComplaint(id));
    }

    @GetMapping("/orders")
    public ResponseEntity<List<OrderResponse>> allOrders() {
        return ResponseEntity.ok(
            orderRepository.findAllByOrderByCreatedAtDesc().stream().map(orderService::toResponse).toList()
        );
    }
}
