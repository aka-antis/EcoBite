package com.ecobite.model;

public enum OrderStatus {
    PENDING,
    ACCEPTED,
    PREPARING,
    READY_FOR_PICKUP,
    PICKED_UP,
    REJECTED,
    CANCELLED,
    EXPIRED;

    public boolean canTransitionTo(OrderStatus next) {
        return switch (this) {
            case PENDING -> next == ACCEPTED || next == REJECTED || next == CANCELLED || next == EXPIRED;
            case ACCEPTED -> next == PREPARING;
            case PREPARING -> next == READY_FOR_PICKUP;
            case READY_FOR_PICKUP -> next == PICKED_UP;
            default -> false;
        };
    }
}
