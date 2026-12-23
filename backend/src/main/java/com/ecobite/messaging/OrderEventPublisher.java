package com.ecobite.messaging;

public interface OrderEventPublisher {
    void publish(OrderEvent event);
}
