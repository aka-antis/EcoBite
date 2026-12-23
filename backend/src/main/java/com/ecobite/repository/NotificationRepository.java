package com.ecobite.repository;

import com.ecobite.model.NotificationRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface NotificationRepository extends JpaRepository<NotificationRecord, Long> {
    List<NotificationRecord> findTop30ByRecipientEmailIgnoreCaseOrderByCreatedAtDesc(String email);
}
