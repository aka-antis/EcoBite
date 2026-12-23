package com.ecobite.service;

import com.ecobite.dto.AuthDtos.*;
import com.ecobite.model.ApprovalStatus;
import com.ecobite.model.Restaurant;
import com.ecobite.model.Role;
import com.ecobite.model.User;
import com.ecobite.repository.RestaurantRepository;
import com.ecobite.repository.UserRepository;
import com.ecobite.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final RestaurantRepository restaurantRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository,
                       RestaurantRepository restaurantRepository,
                       PasswordEncoder passwordEncoder,
                       JwtService jwtService) {
        this.userRepository = userRepository;
        this.restaurantRepository = restaurantRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByEmailIgnoreCase(req.email())) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }
        Role role = req.role() == null ? Role.CUSTOMER : req.role();
        if (role == Role.ADMIN) {
            throw new IllegalArgumentException("Admin accounts cannot be self-registered.");
        }

        User user = userRepository.save(new User(
            req.fullName().trim(),
            req.email().trim().toLowerCase(),
            passwordEncoder.encode(req.password()),
            role
        ));

        Restaurant restaurant = null;
        if (role == Role.BUSINESS) {
            String restName = (req.restaurantName() == null || req.restaurantName().isBlank())
                ? req.fullName().trim() + "'s Kitchen"
                : req.restaurantName().trim();
            String category = (req.restaurantCategory() == null || req.restaurantCategory().isBlank())
                ? "Restaurants" : req.restaurantCategory().trim();
            String address = (req.restaurantAddress() == null || req.restaurantAddress().isBlank())
                ? "Maadi, Cairo" : req.restaurantAddress().trim();

            restaurant = restaurantRepository.save(new Restaurant(
                restName, category, address,
                29.9602, 31.2569,
                ApprovalStatus.PENDING, // BR8: requires admin approval
                5.0, 0, user
            ));
        }

        String token = jwtService.generateToken(user);
        return buildAuthResponse(token, user, restaurant);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmailIgnoreCase(req.email().trim())
            .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password.");
        }

        Restaurant restaurant = user.getRole() == Role.BUSINESS
            ? restaurantRepository.findFirstByOwnerEmailIgnoreCase(user.getEmail()).orElse(null)
            : null;

        String token = jwtService.generateToken(user);
        return buildAuthResponse(token, user, restaurant);
    }

    @Transactional(readOnly = true)
    public AuthResponse getCurrentUser(String email) {
        User user = userRepository.findByEmailIgnoreCase(email)
            .orElseThrow(() -> new IllegalArgumentException("User not found."));
        Restaurant restaurant = user.getRole() == Role.BUSINESS
            ? restaurantRepository.findFirstByOwnerEmailIgnoreCase(user.getEmail()).orElse(null)
            : null;
        String token = jwtService.generateToken(user);
        return buildAuthResponse(token, user, restaurant);
    }

    private AuthResponse buildAuthResponse(String token, User user, Restaurant restaurant) {
        return new AuthResponse(
            token,
            user.getId(),
            user.getFullName(),
            user.getEmail(),
            user.getRole().name(),
            restaurant != null ? restaurant.getId() : null,
            restaurant != null ? restaurant.getName() : null,
            restaurant != null ? restaurant.getApprovalStatus().name() : null
        );
    }
}
