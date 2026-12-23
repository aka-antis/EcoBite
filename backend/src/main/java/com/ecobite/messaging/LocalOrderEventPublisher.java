package com.ecobite.messaging;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Default local-demo event publisher. Uses Spring's ApplicationEventPublisher
 * so the NotificationWorker works out of the box without a local RabbitMQ broker.
 */
@Component
@Profile("!rabbitmq")
public class LocalOrderEventPublisher implements OrderEventPublisher {

    private final ApplicationEventPublisher eventPublisher;

    public LocalOrderEventPublisher(ApplicationEventPublisher eventPublisher) {
        this.eventPublisher = eventPublisher;
    }

    @Override
    public void publish(OrderEvent event) {
        eventPublisher.publishEvent(event);
    }
}
