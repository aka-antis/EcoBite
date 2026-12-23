package com.ecobite.messaging;

import java.io.Serializable;
import java.time.Instant;

public record OrderEvent(
    String eventType,
    Long orderId,
    String orderNumber,
    String customerEmail,
    String customerName,
    String restaurantOwnerEmail,
    String restaurantName,
    String itemName,
    int quantity,
    String status,
    String reason,
    Instant occurredAt
) implements Serializable {}
