package com.ecobite.messaging;

import com.ecobite.model.NotificationRecord;
import com.ecobite.repository.NotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Notification Worker (Slide 8 & Slide 9): consumes order lifecycle events,
 * persists notifications, and pushes live updates to connected clients via SSE.
 */
@Component
public class NotificationWorker {

    private static final Logger log = LoggerFactory.getLogger(NotificationWorker.class);

    private final NotificationRepository notificationRepository;
    private final Map<String, List<SseEmitter>> emittersByEmail = new ConcurrentHashMap<>();

    public NotificationWorker(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    public SseEmitter subscribe(String email) {
        String key = email.toLowerCase();
        SseEmitter emitter = new SseEmitter(0L);
        emittersByEmail.computeIfAbsent(key, k -> new CopyOnWriteArrayList<>()).add(emitter);
        Runnable cleanup = () -> {
            List<SseEmitter> list = emittersByEmail.get(key);
            if (list != null) list.remove(emitter);
        };
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(e -> cleanup.run());
        return emitter;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onLocalOrderEvent(OrderEvent event) {
        processEvent(event);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void processEvent(OrderEvent event) {
        log.info("NotificationWorker processing {} for order {}", event.eventType(), event.orderNumber());

        switch (event.eventType()) {
            case "ORDER_PLACED" -> {
                saveAndPush(new NotificationRecord(
                    event.restaurantOwnerEmail(), "BUSINESS", event.eventType(), event.orderId(),
                    "New order #" + event.orderNumber(),
                    event.customerName() + " ordered " + event.quantity() + "x " + event.itemName() + ". Accept or decline before timeout."
                ));
                saveAndPush(new NotificationRecord(
                    event.customerEmail(), "CUSTOMER", event.eventType(), event.orderId(),
                    "Order placed #" + event.orderNumber(),
                    "Waiting for " + event.restaurantName() + " to confirm your order."
                ));
            }
            case "ORDER_ACCEPTED" -> saveAndPush(new NotificationRecord(
                event.customerEmail(), "CUSTOMER", event.eventType(), event.orderId(),
                "Order accepted!",
                event.restaurantName() + " accepted #" + event.orderNumber() + " (" + event.itemName() + ")."
            ));
            case "ORDER_REJECTED" -> saveAndPush(new NotificationRecord(
                event.customerEmail(), "CUSTOMER", event.eventType(), event.orderId(),
                "Order rejected & refunded",
                event.restaurantName() + " declined #" + event.orderNumber() + ": " + event.reason() + ". Your payment was refunded."
            ));
            case "ORDER_EXPIRED" -> {
                saveAndPush(new NotificationRecord(
                    event.customerEmail(), "CUSTOMER", event.eventType(), event.orderId(),
                    "Order expired & refunded",
                    "#" + event.orderNumber() + " timed out waiting for " + event.restaurantName() + ". Stock released and payment refunded."
                ));
                saveAndPush(new NotificationRecord(
                    event.restaurantOwnerEmail(), "BUSINESS", event.eventType(), event.orderId(),
                    "Order expired #" + event.orderNumber(),
                    "Order #" + event.orderNumber() + " expired because it was not answered in time. Portions returned to stock."
                ));
            }
            case "ORDER_CANCELLED" -> {
                saveAndPush(new NotificationRecord(
                    event.customerEmail(), "CUSTOMER", event.eventType(), event.orderId(),
                    "Order cancelled & refunded",
                    "You cancelled #" + event.orderNumber() + ". Payment has been refunded."
                ));
                saveAndPush(new NotificationRecord(
                    event.restaurantOwnerEmail(), "BUSINESS", event.eventType(), event.orderId(),
                    "Order cancelled #" + event.orderNumber(),
                    event.customerName() + " cancelled #" + event.orderNumber() + " before acceptance. Portions returned to stock."
                ));
            }
            case "ORDER_STATUS_UPDATED" -> saveAndPush(new NotificationRecord(
                event.customerEmail(), "CUSTOMER", event.eventType(), event.orderId(),
                "Order update: " + event.status().replace('_', ' '),
                "Your order #" + event.orderNumber() + " from " + event.restaurantName() + " is now " + event.status().replace('_', ' ').toLowerCase() + "."
            ));
            default -> log.debug("Unhandled order event type: {}", event.eventType());
        }
    }

    private void saveAndPush(NotificationRecord record) {
        NotificationRecord saved = notificationRepository.save(record);
        List<SseEmitter> emitters = emittersByEmail.get(record.getRecipientEmail().toLowerCase());
        if (emitters != null) {
            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(SseEmitter.event().name("notification").data(saved));
                } catch (IOException ex) {
                    emitters.remove(emitter);
                }
            }
        }
    }

    @Component
    @Profile("rabbitmq")
    public static class RabbitNotificationListener {
        private final NotificationWorker worker;

        public RabbitNotificationListener(NotificationWorker worker) {
            this.worker = worker;
        }

        @RabbitListener(queues = RabbitConfig.QUEUE)
        public void consume(OrderEvent event) {
            worker.processEvent(event);
        }
    }
}
