package com.platform.contest.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "contests")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Contest {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "contest_id", updatable = false)
    private UUID contestId;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private String category;

    @Column(nullable = false)
    private String organizer;

    @Column(name = "organizer_type")
    private String organizerType;

    private String prize;

    private LocalDate deadline;

    @Column(name = "target_audience")
    private String targetAudience;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "required_specs", columnDefinition = "jsonb")
    private Map<String, Object> requiredSpecs;

    @Column(name = "poster_url")
    private String posterUrl;

    @Column(name = "external_url")
    private String externalUrl;

    @Column(name = "ai_fraud_score", precision = 5, scale = 4)
    private BigDecimal aiFraudScore;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "shap_highlights", columnDefinition = "jsonb")
    private Object shapHighlights;

    @Column(nullable = false)
    @Builder.Default
    private String status = "PENDING_AI_REVIEW";

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "view_count")
    @Builder.Default
    private Integer viewCount = 0;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Instant updatedAt;
}
