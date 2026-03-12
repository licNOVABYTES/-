package com.platform.user.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_specs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserSpec {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "spec_id", updatable = false)
    private UUID specId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "spec_type", nullable = false)
    private String specType;

    @Column(name = "spec_name", nullable = false)
    private String specName;

    @Column(name = "spec_detail", columnDefinition = "TEXT")
    private String specDetail;

    @Column(name = "numeric_value", precision = 5, scale = 2)
    private BigDecimal numericValue;

    private String organization;
    private String grade;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name = "verification_status", nullable = false)
    @Builder.Default
    private String verificationStatus = "PENDING";

    @Column(name = "ocr_extracted_text", columnDefinition = "TEXT")
    private String ocrExtractedText;

    @Column(name = "verified_at")
    private Instant verifiedAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;
}
