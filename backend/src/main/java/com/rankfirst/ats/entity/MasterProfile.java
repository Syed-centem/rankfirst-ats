package com.rankfirst.ats.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "master_profiles")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MasterProfile {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private Long userId;

    @Column(length = 200)
    private String headline;

    @Column(length = 512)
    private String phone;

    @Column(length = 120)
    private String location;

    @Column(length = 255)
    private String linkedinUrl;

    @Column(length = 255)
    private String githubUrl;

    @Column(length = 255)
    private String portfolioUrl;

    @Column(length = 255)
    private String leetcodeUrl;

    @Column(columnDefinition = "TEXT")
    private String summaryText;

    @Column(columnDefinition = "TEXT")
    private String skillsJson;

    @Column(columnDefinition = "TEXT")
    private String educationJson;

    @Column(columnDefinition = "TEXT")
    private String experienceJson;

    @Column(columnDefinition = "TEXT")
    private String projectsJson;

    @Column(columnDefinition = "TEXT")
    private String certificationsJson;

    @Column(columnDefinition = "TEXT")
    private String achievementsJson;

    @Column(columnDefinition = "TEXT")
    private String languagesJson;

    @Column(columnDefinition = "TEXT")
    private String sectionOrderJson;

    @UpdateTimestamp
    private Instant updatedAt;
}
