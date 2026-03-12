package com.platform.user.service;

import com.platform.user.dto.*;
import com.platform.user.entity.User;
import com.platform.user.entity.UserSpec;
import com.platform.user.repository.UserRepository;
import com.platform.user.repository.UserSpecRepository;
import com.platform.user.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final UserSpecRepository specRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByEmail(req.email())) {
            throw new IllegalArgumentException("Email already in use: " + req.email());
        }

        User user = User.builder()
                .email(req.email())
                .passwordHash(passwordEncoder.encode(req.password()))
                .nickname(req.nickname())
                .build();
        userRepository.save(user);
        log.info("Registered new user: {}", user.getUserId());

        return buildAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.email())
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        return buildAuthResponse(user);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getProfile(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        List<UserSpec> specs = specRepository.findByUserUserId(userId);

        return Map.of(
                "userId", user.getUserId(),
                "email", user.getEmail(),
                "nickname", user.getNickname(),
                "role", user.getRole(),
                "planType", user.getPlanType(),
                "totalPoints", user.getTotalPoints(),
                "onboardingDone", user.getOnboardingDone(),
                "specsCount", specs.size()
        );
    }

    @Transactional
    public UserSpec addSpec(UUID userId, SpecRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));

        UserSpec spec = UserSpec.builder()
                .user(user)
                .specType(req.specType())
                .specName(req.specName())
                .specDetail(req.specDetail())
                .numericValue(req.numericValue())
                .organization(req.organization())
                .grade(req.grade())
                .imageUrl(req.imageUrl())
                .build();

        return specRepository.save(spec);
    }

    @Transactional(readOnly = true)
    public List<UserSpec> getSpecs(UUID userId) {
        return specRepository.findByUserUserId(userId);
    }

    @Transactional
    public void deleteSpec(UUID userId, UUID specId) {
        UserSpec spec = specRepository.findById(specId)
                .orElseThrow(() -> new IllegalArgumentException("Spec not found: " + specId));
        if (!spec.getUser().getUserId().equals(userId)) {
            throw new SecurityException("Spec does not belong to user");
        }
        specRepository.delete(spec);
    }

    @Transactional
    public void completeOnboarding(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        user.setOnboardingDone(true);
        userRepository.save(user);
    }

    @Transactional
    public void addPoints(UUID userId, int points) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
        user.setTotalPoints(user.getTotalPoints() + points);
        userRepository.save(user);
    }

    private AuthResponse buildAuthResponse(User user) {
        String accessToken = tokenProvider.generateAccessToken(
                user.getUserId().toString(), user.getEmail(), user.getRole());
        String refreshToken = tokenProvider.generateRefreshToken(user.getUserId().toString());

        return new AuthResponse(
                user.getUserId(),
                user.getEmail(),
                user.getNickname(),
                user.getRole(),
                user.getPlanType(),
                user.getOnboardingDone(),
                accessToken,
                refreshToken
        );
    }
}
