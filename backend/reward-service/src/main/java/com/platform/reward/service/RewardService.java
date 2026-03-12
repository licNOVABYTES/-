package com.platform.reward.service;

import com.platform.reward.entity.Badge;
import com.platform.reward.entity.Reward;
import com.platform.reward.repository.BadgeRepository;
import com.platform.reward.repository.RewardRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class RewardService {

    private final RewardRepository rewardRepository;
    private final BadgeRepository badgeRepository;

    // Points awarded per action
    private static final Map<String, Integer> POINTS_TABLE = Map.of(
            "CONTEST_REGISTRATION", 50,
            "SPEC_VERIFICATION", 100,
            "APPLICATION_PASS", 200,
            "REFERRAL", 30
    );

    @Transactional
    public Reward grantPoints(UUID userId, String reason, UUID referenceId) {
        int points = POINTS_TABLE.getOrDefault(reason, 10);
        Reward reward = Reward.builder()
                .userId(userId)
                .points(points)
                .reason(reason)
                .referenceId(referenceId)
                .build();
        Reward saved = rewardRepository.save(reward);
        log.info("Granted {} points to user {} for {}", points, userId, reason);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Reward> getRewardHistory(UUID userId) {
        return rewardRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    @Transactional(readOnly = true)
    public int getTotalPoints(UUID userId) {
        return rewardRepository.sumPointsByUserId(userId);
    }

    @Transactional
    public Badge grantBadge(UUID userId, String badgeType, String badgeLevel, UUID specRef) {
        Badge badge = Badge.builder()
                .userId(userId)
                .badgeType(badgeType)
                .badgeLevel(badgeLevel)
                .specRef(specRef)
                .build();
        Badge saved = badgeRepository.save(badge);
        log.info("Granted badge {} ({}) to user {}", badgeType, badgeLevel, userId);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Badge> getBadges(UUID userId) {
        return badgeRepository.findByUserId(userId);
    }

    /**
     * Called when a user's spec is verified via OCR.
     * Grants points and the appropriate badge based on spec type and organization authority.
     */
    @Transactional
    public void onSpecVerified(UUID userId, UUID specId, String specType, String organization) {
        grantPoints(userId, "SPEC_VERIFICATION", specId);

        String badgeLevel = determineBadgeLevel(organization);
        grantBadge(userId, "PROOF_OF_SPEC_" + specType, badgeLevel, specId);
    }

    private String determineBadgeLevel(String organization) {
        if (organization == null) return "BRONZE";
        String org = organization.toLowerCase();
        if (org.contains("정부") || org.contains("ministry") || org.contains("국가")) return "GOLD";
        if (org.contains("대학") || org.contains("university") || org.contains("삼성") || org.contains("lg")) return "SILVER";
        return "BRONZE";
    }
}
