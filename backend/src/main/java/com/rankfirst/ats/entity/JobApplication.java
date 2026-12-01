package com.rankfirst.ats.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "job_applications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JobApplication {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false, length = 160)
    private String company;

    @Column(nullable = false, length = 160)
    private String roleTitle;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = "SAVED"; // SAVED, APPLIED, INTERVIEWING, OFFER

    private Long resumeVersionId;

    @Column(length = 180)
    private String resumeVersionTitle;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String coverLetterText;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(length = 40)
    private String appliedDate;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;
}
