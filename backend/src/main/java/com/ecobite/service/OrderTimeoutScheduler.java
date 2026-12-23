package com.ecobite.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Order Timeout Scheduler (Slide 8, Slide 12 #5, Slide 19 Scenario 6).
 * Periodically checks for PENDING orders whose response deadline has elapsed,
 * expires them, releases stock, refunds payment, and notifies the customer.
 */
@Component
public class OrderTimeoutScheduler {

    private static final Logger log = LoggerFactory.getLogger(OrderTimeoutScheduler.class);
    private final OrderService orderService;

    public OrderTimeoutScheduler(OrderService orderService) {
        this.orderService = orderService;
    }

    @Scheduled(fixedDelayString = "${ecobite.orders.scheduler-interval-ms:5000}")
    public void sweepExpiredOrders() {
        int expiredCount = orderService.expireTimedOutOrders();
        if (expiredCount > 0) {
            log.info("OrderTimeoutScheduler expired {} unanswered order(s).", expiredCount);
        }
    }
}
