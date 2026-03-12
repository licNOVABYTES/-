package com.platform.user.dto;

import java.util.UUID;

public record AuthResponse(
    UUID userId,
    String email,
    String nickname,
    String role,
    String planType,
    boolean onboardingDone,
    String accessToken,
    String refreshToken
) {}
