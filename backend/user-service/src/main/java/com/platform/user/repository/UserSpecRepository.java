package com.platform.user.repository;

import com.platform.user.entity.UserSpec;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface UserSpecRepository extends JpaRepository<UserSpec, UUID> {
    List<UserSpec> findByUserUserId(UUID userId);
    List<UserSpec> findByUserUserIdAndVerificationStatus(UUID userId, String verificationStatus);
}
