package com.platform.reward.controller;

import com.platform.reward.entity.Badge;
import com.platform.reward.entity.Reward;
import com.platform.reward.service.RewardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class RewardController {

    private final RewardService rewardService;

    @GetMapping("/users/{userId}/rewards")
    public ResponseEntity<List<Reward>> getRewards(@PathVariable UUID userId) {
        return ResponseEntity.ok(rewardService.getRewardHistory(userId));
    }

    @GetMapping("/users/{userId}/badges")
    public ResponseEntity<List<Badge>> getBadges(@PathVariable UUID userId) {
        return ResponseEntity.ok(rewardService.getBadges(userId));
    }

    @GetMapping("/users/{userId}/points")
    public ResponseEntity<Map<String, Integer>> getPoints(@PathVariable UUID userId) {
        return ResponseEntity.ok(Map.of("totalPoints", rewardService.getTotalPoints(userId)));
    }

    // Internal endpoint called by other services
    @PostMapping("/rewards/grant")
    public ResponseEntity<Reward> grantPoints(@RequestBody Map<String, String> body) {
        UUID userId = UUID.fromString(body.get("userId"));
        String reason = body.get("reason");
        UUID referenceId = body.get("referenceId") != null
                ? UUID.fromString(body.get("referenceId")) : null;
        return ResponseEntity.ok(rewardService.grantPoints(userId, reason, referenceId));
    }

    // Called after OCR spec verification
    @PostMapping("/rewards/spec-verified")
    public ResponseEntity<Void> onSpecVerified(@RequestBody Map<String, String> body) {
        rewardService.onSpecVerified(
                UUID.fromString(body.get("userId")),
                UUID.fromString(body.get("specId")),
                body.get("specType"),
                body.get("organization")
        );
        return ResponseEntity.ok().build();
    }
}
