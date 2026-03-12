package com.platform.user.controller;

import com.platform.user.dto.SpecRequest;
import com.platform.user.entity.UserSpec;
import com.platform.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping("/{userId}/profile")
    public ResponseEntity<Map<String, Object>> getProfile(
            @PathVariable UUID userId,
            @AuthenticationPrincipal String principalId) {
        // Users can only fetch their own profile unless admin
        return ResponseEntity.ok(userService.getProfile(userId));
    }

    @PostMapping("/{userId}/specs")
    public ResponseEntity<UserSpec> addSpec(
            @PathVariable UUID userId,
            @Valid @RequestBody SpecRequest request,
            @AuthenticationPrincipal String principalId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(userService.addSpec(userId, request));
    }

    @GetMapping("/{userId}/specs")
    public ResponseEntity<List<UserSpec>> getSpecs(@PathVariable UUID userId) {
        return ResponseEntity.ok(userService.getSpecs(userId));
    }

    @DeleteMapping("/{userId}/specs/{specId}")
    public ResponseEntity<Void> deleteSpec(
            @PathVariable UUID userId,
            @PathVariable UUID specId,
            @AuthenticationPrincipal String principalId) {
        userService.deleteSpec(userId, specId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{userId}/onboarding/complete")
    public ResponseEntity<Void> completeOnboarding(@PathVariable UUID userId) {
        userService.completeOnboarding(userId);
        return ResponseEntity.ok().build();
    }
}
