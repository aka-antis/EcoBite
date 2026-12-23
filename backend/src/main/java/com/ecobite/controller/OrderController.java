package com.ecobite.controller;

import com.ecobite.dto.OrderDtos.*;
import com.ecobite.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    public ResponseEntity<OrderResponse> placeOrder(
        @Valid @RequestBody PlaceOrderRequest req,
        Authentication authentication
    ) {
        OrderResponse created = orderService.placeOrder(req, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/mine")
    public ResponseEntity<List<OrderResponse>> myOrders(Authentication authentication) {
        return ResponseEntity.ok(orderService.getCustomerOrders(authentication.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderResponse> getOrder(@PathVariable Long id, Authentication authentication) {
        boolean isAdmin = authentication.getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        return ResponseEntity.ok(orderService.getOrderById(id, authentication.getName(), isAdmin));
    }

    @PostMapping("/{id}/accept")
    @PreAuthorize("hasRole('BUSINESS')")
    public ResponseEntity<OrderResponse> acceptOrder(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(orderService.acceptOrder(id, authentication.getName()));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasRole('BUSINESS')")
    public ResponseEntity<OrderResponse> rejectOrder(
        @PathVariable Long id,
        @Valid @RequestBody RejectOrderRequest req,
        Authentication authentication
    ) {
        return ResponseEntity.ok(orderService.rejectOrder(id, req.reason(), authentication.getName()));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('BUSINESS')")
    public ResponseEntity<OrderResponse> updateStatus(
        @PathVariable Long id,
        @Valid @RequestBody UpdateOrderStatusRequest req,
        Authentication authentication
    ) {
        return ResponseEntity.ok(orderService.updateOrderStatus(id, req.status(), authentication.getName()));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<OrderResponse> cancelOrder(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(orderService.cancelOrder(id, authentication.getName()));
    }

    @PostMapping("/{id}/expire-demo")
    public ResponseEntity<OrderResponse> expireForDemo(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(orderService.forceExpireOrderForDemo(id, authentication.getName()));
    }

    @PostMapping("/{id}/rating")
    public ResponseEntity<OrderResponse> rateOrder(
        @PathVariable Long id,
        @Valid @RequestBody RateOrderRequest req,
        Authentication authentication
    ) {
        return ResponseEntity.ok(orderService.rateOrder(id, req, authentication.getName()));
    }
}
