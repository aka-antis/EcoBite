package com.ecobite.controller;

import com.ecobite.dto.ListingDtos.*;
import com.ecobite.dto.OrderDtos.*;
import com.ecobite.service.ListingService;
import com.ecobite.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/restaurant")
public class RestaurantController {

    private final OrderService orderService;
    private final ListingService listingService;

    public RestaurantController(OrderService orderService, ListingService listingService) {
        this.orderService = orderService;
        this.listingService = listingService;
    }

    @GetMapping("/orders")
    public ResponseEntity<List<OrderResponse>> orders(Authentication auth) {
        return ResponseEntity.ok(orderService.getRestaurantOrders(auth.getName()));
    }

    @GetMapping("/analytics")
    public ResponseEntity<RestaurantAnalyticsResponse> analytics(Authentication auth) {
        return ResponseEntity.ok(orderService.getRestaurantAnalytics(auth.getName()));
    }

    @GetMapping("/listings")
    public ResponseEntity<List<ListingResponse>> listings(Authentication auth) {
        return ResponseEntity.ok(listingService.getListingsForBusiness(auth.getName()));
    }

    @PostMapping("/listings")
    public ResponseEntity<ListingResponse> createListing(
        @Valid @RequestBody CreateListingRequest req,
        Authentication auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(listingService.createListing(req, auth.getName()));
    }

    @PatchMapping("/listings/{id}")
    public ResponseEntity<ListingResponse> updateListing(
        @PathVariable Long id,
        @Valid @RequestBody UpdateListingRequest req,
        Authentication auth
    ) {
        return ResponseEntity.ok(listingService.updateListing(id, req, auth.getName()));
    }
}
