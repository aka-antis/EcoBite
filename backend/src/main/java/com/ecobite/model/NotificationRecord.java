package com.ecobite.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "notifications")
public class NotificationRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 160)
    private String recipientEmail;

    @Column(nullable = false, length = 20)
    private String recipientRole;

    @Column(nullable = false, length = 40)
    private String eventType;

    @Column
    private Long orderId;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, length = 500)
    private String message;

    @Column(nullable = false)
    private boolean readFlag = false;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    public NotificationRecord() {}

    public NotificationRecord(String recipientEmail, String recipientRole, String eventType,
                              Long orderId, String title, String message) {
        this.recipientEmail = recipientEmail;
        this.recipientRole = recipientRole;
        this.eventType = eventType;
        this.orderId = orderId;
        this.title = title;
        this.message = message;
    }

    public Long getId() { return id; }
    public String getRecipientEmail() { return recipientEmail; }
    public String getRecipientRole() { return recipientRole; }
    public String getEventType() { return eventType; }
    public Long getOrderId() { return orderId; }
    public String getTitle() { return title; }
    public String getMessage() { return message; }
    public boolean isReadFlag() { return readFlag; }
    public void setReadFlag(boolean readFlag) { this.readFlag = readFlag; }
    public Instant getCreatedAt() { return createdAt; }
}
