package com.platform.reward.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "badges")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Badge {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "badge_id", updatable = false)
    private UUID badgeId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "badge_type", nullable = false)
    private String badgeType;

    @Column(name = "badge_level")
    private String badgeLevel;

    @Column(name = "spec_ref")
    private UUID specRef;

    @CreationTimestamp
    @Column(name = "granted_at", updatable = false)
    private Instant grantedAt;
}
