package com.rankfirst.ats.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "resume_templates")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ResumeTemplate {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String templateCode;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 120)
    private String category;

    @Column(length = 500)
    private String description;

    @Column(nullable = false)
    private Integer atsScoreGuarantee;

    @Column(nullable = false, length = 80)
    private String fontFamily;

    @Column(nullable = false, length = 30)
    private String accentColor;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String layoutConfigJson;

    @Column(nullable = false)
    @Builder.Default
    private Boolean isFeatured = false;
}
