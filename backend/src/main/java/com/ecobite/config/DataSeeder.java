package com.ecobite.config;

import com.ecobite.model.*;
import com.ecobite.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Seeds initial EcoBite accounts, restaurants (Maadi, Cairo), listings, and sample complaints
 * matching the Figma prototype so the demo works immediately out of the box.
 */
@Configuration
public class DataSeeder {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    @Bean
    CommandLineRunner seedDatabase(UserRepository users,
                                   RestaurantRepository restaurants,
                                   FoodListingRepository listings,
                                   ComplaintRepository complaints,
                                   OrderRepository orders,
                                   PasswordEncoder encoder) {
        return args -> {
            if (users.count() > 0) {
                return;
            }
            String pass = encoder.encode("password123");

            User customer = users.save(new User("Mostafa Farid", "customer@ecobite.app", pass, Role.CUSTOMER));
            User customer2 = users.save(new User("Ahmed Mohamed", "ahmed@ecobite.app", pass, Role.CUSTOMER));
            User healthyOwner = users.save(new User("Noureldeen Saeed", "business@ecobite.app", pass, Role.BUSINESS));
            User italianOwner = users.save(new User("Marco Rossi", "italian@ecobite.app", pass, Role.BUSINESS));
            User bakeryOwner = users.save(new User("Salma Hassan", "bakery@ecobite.app", pass, Role.BUSINESS));
            User pendingOwner = users.save(new User("Karim Nabil", "pending@ecobite.app", pass, Role.BUSINESS));
            users.save(new User("EcoBite Admin", "admin@ecobite.app", pass, Role.ADMIN));

            Restaurant healthyEats = restaurants.save(new Restaurant(
                "Healthy Eats Cafe", "Cafes", "Road 9, Maadi, Cairo",
                29.9625, 31.2580, ApprovalStatus.APPROVED, 4.8, 234, healthyOwner
            ));
            Restaurant italianCorner = restaurants.save(new Restaurant(
                "Italian Corner", "Restaurants", "Street 231, Degla, Maadi",
                29.9565, 31.2602, ApprovalStatus.APPROVED, 4.9, 182, italianOwner
            ));
            Restaurant bakeryHouse = restaurants.save(new Restaurant(
                "The Bakery House", "Bakeries", "Road 250, Maadi, Cairo",
                29.9540, 31.2625, ApprovalStatus.APPROVED, 4.7, 145, bakeryOwner
            ));
            Restaurant greenGarden = restaurants.save(new Restaurant(
                "Green Garden Restaurant", "Healthy", "Corniche El Maadi, Cairo",
                29.9695, 31.2495, ApprovalStatus.APPROVED, 4.6, 98, healthyOwner
            ));
            Restaurant urbanGrill = restaurants.save(new Restaurant(
                "Urban Grill", "Restaurants", "Street 233, Maadi, Cairo",
                29.9558, 31.2530, ApprovalStatus.APPROVED, 4.9, 210, italianOwner
            ));
            Restaurant dragonWok = restaurants.save(new Restaurant(
                "Dragon Wok", "Restaurants", "Road 206, Degla, Maadi",
                29.9532, 31.2630, ApprovalStatus.APPROVED, 4.8, 167, bakeryOwner
            ));

            // Pending restaurants for Admin BR8 approval workflow
            restaurants.save(new Restaurant(
                "Green Garden Bistro", "Healthy", "Downtown Cairo",
                30.0444, 31.2357, ApprovalStatus.PENDING, 5.0, 0, pendingOwner
            ));
            restaurants.save(new Restaurant(
                "Sunrise Cafe", "Cafes", "Zamalek, Cairo",
                30.0609, 31.2197, ApprovalStatus.PENDING, 5.0, 0, pendingOwner
            ));

            FoodListing bowl = listings.save(new FoodListing(
                healthyEats,
                "Mixed Mediterranean Bowl",
                "A delicious Mediterranean bowl with quinoa, grilled vegetables, hummus, falafel and tahini dressing.",
                "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=85",
                new BigDecimal("450.00"), new BigDecimal("150.00"), 3, "6:00 PM - 8:00 PM"
            ));
            listings.save(new FoodListing(
                italianCorner,
                "Gourmet Pasta Dish",
                "Fresh handmade tagliatelle tossed with slow-roasted tomato basil sauce and parmesan.",
                "https://images.unsplash.com/photo-1622115837997-90c89ae689f9?auto=format&fit=crop&w=800&q=85",
                new BigDecimal("550.00"), new BigDecimal("180.00"), 2, "7:00 PM - 9:00 PM"
            ));
            listings.save(new FoodListing(
                bakeryHouse,
                "Artisan Sandwich Platter",
                "Assorted sourdough sandwiches and freshly baked croissants rescued from today's display.",
                "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?auto=format&fit=crop&w=800&q=85",
                new BigDecimal("380.00"), new BigDecimal("120.00"), 5, "5:30 PM - 7:30 PM"
            ));
            listings.save(new FoodListing(
                greenGarden,
                "Fresh Salad Bowl",
                "Crisp seasonal greens, roasted sweet potato, avocado, toasted seeds and lemon vinaigrette.",
                "https://images.unsplash.com/photo-1651440204227-a9a5b9d19712?auto=format&fit=crop&w=800&q=85",
                new BigDecimal("420.00"), new BigDecimal("140.00"), 4, "6:30 PM - 8:30 PM"
            ));
            listings.save(new FoodListing(
                urbanGrill,
                "Gourmet Burger Combo",
                "Flame-grilled beef burger on brioche bun with herbed wedges and house dip.",
                "https://images.unsplash.com/photo-1657053460900-3a12f32b592f?auto=format&fit=crop&w=800&q=85",
                new BigDecimal("520.00"), new BigDecimal("170.00"), 2, "7:30 PM - 9:00 PM"
            ));
            listings.save(new FoodListing(
                dragonWok,
                "Asian Fusion Plate",
                "Wok-seared jasmine rice, sesame glazed tofu and crunchy stir-fried vegetables.",
                "https://images.unsplash.com/photo-1564758564527-b97d79cb27c1?auto=format&fit=crop&w=800&q=85",
                new BigDecimal("480.00"), new BigDecimal("150.00"), 3, "6:00 PM - 8:00 PM"
            ));

            // One initial pending order for Healthy Eats Cafe so Business Portal is immediately populated
            Order seedOrder = new Order();
            seedOrder.setOrderNumber("EC-2026-5678");
            seedOrder.setCustomer(customer2);
            seedOrder.setRestaurant(healthyEats);
            seedOrder.setListing(bowl);
            seedOrder.setQuantity(1);
            seedOrder.setUnitPrice(new BigDecimal("150.00"));
            seedOrder.setSubtotal(new BigDecimal("150.00"));
            seedOrder.setTax(new BigDecimal("15.00"));
            seedOrder.setTotalAmount(new BigDecimal("165.00"));
            seedOrder.setPaymentMethod("CARD");
            seedOrder.setPaymentStatus(PaymentStatus.CHARGED);
            seedOrder.setPaymentReference("PAY-SEED5678");
            seedOrder.setStatus(OrderStatus.PENDING);
            seedOrder.setExpiresAt(Instant.now().plusSeconds(1800));
            orders.save(seedOrder);

            complaints.saveAll(List.of(
                new Complaint("Ahmed M.", "Italian Corner", "Food quality issue reported at pickup", "PENDING"),
                new Complaint("Sarah M.", "Healthy Eats Cafe", "Late pickup window adjustment", "RESOLVED")
            ));

            log.info("EcoBite demo data seeded: customer={}, business={}, admin=admin@ecobite.app (password: password123)",
                customer.getEmail(), healthyOwner.getEmail());
        };
    }
}
