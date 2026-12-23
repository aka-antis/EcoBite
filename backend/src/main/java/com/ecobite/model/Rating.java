package com.ecobite.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "ratings")
public class Rating {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false, unique = true)
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id", nullable = false)
    private User customer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "restaurant_id", nullable = false)
    private Restaurant restaurant;

    @Column(nullable = false)
    private int score;

    @Column(length = 500)
    private String comment;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    public Rating() {}

    public Rating(Order order, User customer, Restaurant restaurant, int score, String comment) {
        this.order = order;
        this.customer = customer;
        this.restaurant = restaurant;
        this.score = score;
        this.comment = comment;
    }

    public Long getId() { return id; }
    public Order getOrder() { return order; }
    public User getCustomer() { return customer; }
    public Restaurant getRestaurant() { return restaurant; }
    public int getScore() { return score; }
    public String getComment() { return comment; }
    public Instant getCreatedAt() { return createdAt; }
}
