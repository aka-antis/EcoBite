package com.ecobite.dto;

import com.ecobite.model.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {

    public record LoginRequest(
        @NotBlank @Email String email,
        @NotBlank String password
    ) {}

    public record RegisterRequest(
        @NotBlank @Size(min = 2, max = 120) String fullName,
        @NotBlank @Email String email,
        @NotBlank @Size(min = 8, max = 100) String password,
        Role role,
        String restaurantName,
        String restaurantCategory,
        String restaurantAddress
    ) {}

    public record AuthResponse(
        String token,
        Long userId,
        String fullName,
        String email,
        String role,
        Long restaurantId,
        String restaurantName,
        String approvalStatus
    ) {}
}
