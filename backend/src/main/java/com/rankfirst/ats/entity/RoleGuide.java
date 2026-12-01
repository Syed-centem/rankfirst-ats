package com.rankfirst.ats.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "role_guides")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RoleGuide {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 140)
    private String roleName;

    @Column(nullable = false, length = 50)
    private String experienceLevel;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String recommendedSectionOrderJson;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String mustHaveKeywordsJson;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String actionVerbsJson;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String bulletTemplatesJson;
}
