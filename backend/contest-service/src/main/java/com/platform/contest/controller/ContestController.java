package com.platform.contest.controller;

import com.platform.contest.entity.Contest;
import com.platform.contest.service.ContestService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/contests")
@RequiredArgsConstructor
public class ContestController {

    private final ContestService contestService;

    @PostMapping
    public ResponseEntity<Contest> submit(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal String principalId) {
        UUID userId = UUID.fromString(principalId);
        Contest contest = contestService.submitContest(body, userId);
        return ResponseEntity.status(HttpStatus.CREATED).body(contest);
    }

    @GetMapping
    public ResponseEntity<Page<Contest>> list(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate beforeDeadline,
            @PageableDefault(size = 20, sort = "createdAt") Pageable pageable) {
        return ResponseEntity.ok(contestService.listApproved(category, beforeDeadline, pageable));
    }

    @GetMapping("/{contestId}")
    public ResponseEntity<Contest> getContest(@PathVariable UUID contestId) {
        return ResponseEntity.ok(contestService.getContestWithViewIncrement(contestId));
    }

    @PatchMapping("/{contestId}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Contest> approve(
            @PathVariable UUID contestId,
            @AuthenticationPrincipal String principalId) {
        return ResponseEntity.ok(contestService.approveContest(contestId, UUID.fromString(principalId)));
    }

    @PatchMapping("/{contestId}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Contest> reject(
            @PathVariable UUID contestId,
            @AuthenticationPrincipal String principalId) {
        return ResponseEntity.ok(contestService.rejectContest(contestId, UUID.fromString(principalId)));
    }

    @GetMapping("/admin/pending")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Page<Contest>> listPending(
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(contestService.listPendingReview(pageable));
    }
}
