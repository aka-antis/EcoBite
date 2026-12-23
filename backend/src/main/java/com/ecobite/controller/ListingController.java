package com.ecobite.controller;

import com.ecobite.dto.ListingDtos.ListingResponse;
import com.ecobite.service.ListingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/listings")
public class ListingController {

    private final ListingService listingService;

    public ListingController(ListingService listingService) {
        this.listingService = listingService;
    }

    @GetMapping
    public ResponseEntity<List<ListingResponse>> browse(
        @RequestParam(name = "q", required = false) String query,
        @RequestParam(name = "category", required = false) String category,
        @RequestParam(name = "sort", required = false, defaultValue = "recommended") String sort,
        @RequestParam(name = "lat", required = false) Double lat,
        @RequestParam(name = "lng", required = false) Double lng
    ) {
        return ResponseEntity.ok(listingService.findNearbyListings(query, category, sort, lat, lng));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ListingResponse> getById(
        @PathVariable Long id,
        @RequestParam(name = "lat", required = false) Double lat,
        @RequestParam(name = "lng", required = false) Double lng
    ) {
        return ResponseEntity.ok(listingService.getListingById(id, lat, lng));
    }
}
