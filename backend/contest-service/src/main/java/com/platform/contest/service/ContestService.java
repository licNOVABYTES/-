package com.platform.contest.service;

import com.platform.contest.entity.Contest;
import com.platform.contest.kafka.ContestEventProducer;
import com.platform.contest.repository.ContestRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ContestService {

    private final ContestRepository contestRepository;
    private final ContestEventProducer eventProducer;
    private final RestTemplate restTemplate;

    @Value("${ai.server.url}")
    private String aiServerUrl;

    // Fraud score threshold: auto-reject above this
    private static final double FRAUD_AUTO_REJECT_THRESHOLD = 0.8;
    // Below this: auto-approve (skip human review)
    private static final double FRAUD_AUTO_APPROVE_THRESHOLD = 0.1;

    @Transactional
    public Contest submitContest(Map<String, Object> contestData, UUID createdBy) {
        Contest contest = Contest.builder()
                .title((String) contestData.get("title"))
                .description((String) contestData.get("description"))
                .category((String) contestData.get("category"))
                .organizer((String) contestData.get("organizer"))
                .organizerType((String) contestData.get("organizerType"))
                .prize((String) contestData.get("prize"))
                .deadline(contestData.get("deadline") != null
                        ? LocalDate.parse((String) contestData.get("deadline")) : null)
                .targetAudience((String) contestData.get("targetAudience"))
                .posterUrl((String) contestData.get("posterUrl"))
                .externalUrl((String) contestData.get("externalUrl"))
                .createdBy(createdBy)
                .status("PENDING_AI_REVIEW")
                .build();

        Contest saved = contestRepository.save(contest);
        log.info("Contest submitted: {}", saved.getContestId());

        // Trigger AI fraud analysis asynchronously
        triggerFraudAnalysis(saved.getContestId(), saved.getTitle(), saved.getDescription());

        return saved;
    }

    @Async
    public void triggerFraudAnalysis(UUID contestId, String title, String description) {
        try {
            Map<String, String> payload = Map.of(
                    "contest_id", contestId.toString(),
                    "title", title,
                    "description", description
            );

            @SuppressWarnings("unchecked")
            Map<String, Object> result = restTemplate.postForObject(
                    aiServerUrl + "/ai/fraud/analyze", payload, Map.class);

            if (result != null) {
                double fraudScore = ((Number) result.get("fraud_score")).doubleValue();
                updateFraudScore(contestId, fraudScore, result.get("shap_highlights"));
            }
        } catch (Exception e) {
            log.error("AI fraud analysis failed for contest {}: {}", contestId, e.getMessage());
            // Move to human review on AI failure
            updateStatus(contestId, "PENDING_HUMAN_REVIEW");
        }
    }

    @Transactional
    public void updateFraudScore(UUID contestId, double fraudScore, Object shapHighlights) {
        Contest contest = contestRepository.findById(contestId)
                .orElseThrow(() -> new IllegalArgumentException("Contest not found: " + contestId));

        contest.setAiFraudScore(BigDecimal.valueOf(fraudScore));
        contest.setShapHighlights(shapHighlights);

        if (fraudScore >= FRAUD_AUTO_REJECT_THRESHOLD) {
            contest.setStatus("REJECTED");
            log.info("Contest {} auto-rejected (fraud_score={})", contestId, fraudScore);
        } else if (fraudScore <= FRAUD_AUTO_APPROVE_THRESHOLD) {
            contest.setStatus("APPROVED");
            contestRepository.save(contest);
            eventProducer.publishContestApproved(contestId);
            log.info("Contest {} auto-approved (fraud_score={})", contestId, fraudScore);
            return;
        } else {
            contest.setStatus("PENDING_HUMAN_REVIEW");
            log.info("Contest {} sent to human review (fraud_score={})", contestId, fraudScore);
        }

        contestRepository.save(contest);
    }

    @Transactional
    public Contest approveContest(UUID contestId, UUID reviewerId) {
        Contest contest = getContestOrThrow(contestId);
        contest.setStatus("APPROVED");
        contest.setReviewedBy(reviewerId);
        contest.setReviewedAt(Instant.now());
        Contest saved = contestRepository.save(contest);

        eventProducer.publishContestApproved(contestId);
        // Publish for embedding generation
        eventProducer.publishContestCreated(
                contestId, saved.getTitle(), saved.getDescription(), saved.getCategory());
        return saved;
    }

    @Transactional
    public Contest rejectContest(UUID contestId, UUID reviewerId) {
        Contest contest = getContestOrThrow(contestId);
        contest.setStatus("REJECTED");
        contest.setReviewedBy(reviewerId);
        contest.setReviewedAt(Instant.now());
        return contestRepository.save(contest);
    }

    @Transactional(readOnly = true)
    public Page<Contest> listApproved(String category, LocalDate beforeDeadline, Pageable pageable) {
        return contestRepository.findApprovedWithFilters(category, beforeDeadline, pageable);
    }

    @Transactional(readOnly = true)
    public Page<Contest> listPendingReview(Pageable pageable) {
        return contestRepository.findByStatusIn(
                List.of("PENDING_AI_REVIEW", "PENDING_HUMAN_REVIEW"), pageable);
    }

    @Transactional
    public Contest getContestWithViewIncrement(UUID contestId) {
        Contest contest = getContestOrThrow(contestId);
        contest.setViewCount(contest.getViewCount() + 1);
        return contestRepository.save(contest);
    }

    @Transactional
    public void updateStatus(UUID contestId, String status) {
        Contest contest = getContestOrThrow(contestId);
        contest.setStatus(status);
        contestRepository.save(contest);
    }

    private Contest getContestOrThrow(UUID contestId) {
        return contestRepository.findById(contestId)
                .orElseThrow(() -> new IllegalArgumentException("Contest not found: " + contestId));
    }
}
