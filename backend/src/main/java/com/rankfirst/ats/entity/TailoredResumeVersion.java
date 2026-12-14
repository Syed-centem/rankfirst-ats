package com.rankfirst.ats.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "tailored_resume_versions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TailoredResumeVersion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Long templateId;

    @Column(nullable = false, length = 180)
    private String versionTitle;

    @Column(length = 150)
    private String targetJobTitle;

    @Column(length = 150)
    private String targetCompany;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String jobDescriptionSource = "TEXT";

    @Column(columnDefinition = "TEXT")
    private String jobDescriptionText;

    @Column(columnDefinition = "TEXT")
    private String tailoredContentJson;

    @Column(columnDefinition = "TEXT")
    private String missingGapDecisionsJson;

    @Column(nullable = false)
    private Integer atsOverallScore;

    @Column(nullable = false)
    private Integer keywordMatchScore;

    @Column(nullable = false)
    private Integer impactScore;

    @Column(nullable = false)
    private Integer parsabilityScore;

    @Column(nullable = false)
    @Builder.Default
    private Integer semanticScore = 85;

    @Column(nullable = false, length = 40)
    private String priorityRankTier;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;
}
