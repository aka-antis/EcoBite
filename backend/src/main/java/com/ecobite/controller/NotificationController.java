package com.ecobite.controller;

import com.ecobite.messaging.NotificationWorker;
import com.ecobite.model.NotificationRecord;
import com.ecobite.repository.NotificationRepository;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationRepository notificationRepository;
    private final NotificationWorker notificationWorker;

    public NotificationController(NotificationRepository notificationRepository,
                                  NotificationWorker notificationWorker) {
        this.notificationRepository = notificationRepository;
        this.notificationWorker = notificationWorker;
    }

    @GetMapping
    public ResponseEntity<List<NotificationRecord>> myNotifications(Authentication auth) {
        return ResponseEntity.ok(notificationRepository.findTop30ByRecipientEmailIgnoreCaseOrderByCreatedAtDesc(auth.getName()));
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(Authentication auth) {
        return notificationWorker.subscribe(auth.getName());
    }

    @PostMapping("/read-all")
    public ResponseEntity<Void> markAllRead(Authentication auth) {
        List<NotificationRecord> list = notificationRepository.findTop30ByRecipientEmailIgnoreCaseOrderByCreatedAtDesc(auth.getName());
        list.forEach(n -> n.setReadFlag(true));
        notificationRepository.saveAll(list);
        return ResponseEntity.noContent().build();
    }
}
