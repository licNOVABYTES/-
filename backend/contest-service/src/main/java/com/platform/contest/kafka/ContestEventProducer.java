package com.platform.contest.kafka;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class ContestEventProducer {

    private static final String CONTEST_EVENTS_TOPIC = "contest.events";

    private final KafkaTemplate<String, Object> kafkaTemplate;

    public void publishContestCreated(UUID contestId, String title, String description, String category) {
        Map<String, Object> event = Map.of(
                "eventType", "CONTEST_CREATED",
                "contestId", contestId.toString(),
                "title", title,
                "description", description,
                "category", category
        );

        kafkaTemplate.send(CONTEST_EVENTS_TOPIC, contestId.toString(), event)
                .whenComplete((result, ex) -> {
                    if (ex != null) {
                        log.error("Failed to publish contest event for {}: {}", contestId, ex.getMessage());
                    } else {
                        log.debug("Published contest event for {}", contestId);
                    }
                });
    }

    public void publishContestApproved(UUID contestId) {
        Map<String, Object> event = Map.of(
                "eventType", "CONTEST_APPROVED",
                "contestId", contestId.toString()
        );
        kafkaTemplate.send(CONTEST_EVENTS_TOPIC, contestId.toString(), event);
    }
}
