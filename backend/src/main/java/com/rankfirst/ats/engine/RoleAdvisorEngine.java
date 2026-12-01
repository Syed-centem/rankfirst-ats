package com.rankfirst.ats.engine;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.entity.RoleGuide;
import com.rankfirst.ats.repository.RoleGuideRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class RoleAdvisorEngine {

    private final RoleGuideRepository roleGuideRepository;
    private final ObjectMapper objectMapper;

    public List<EngineDtos.RoleBlueprintResponse> listAllRoleGuides() {
        return roleGuideRepository.findAllByOrderByRoleNameAsc().stream()
                .map(g -> buildFromGuide(g, g.getExperienceLevel()))
                .toList();
    }

    public EngineDtos.RoleBlueprintResponse advise(String targetRole, String experienceLevel) {
        String level = normalizeLevel(experienceLevel);
        String role = targetRole == null || targetRole.isBlank() ? "Java Full Stack Developer" : targetRole.trim();

        Optional<RoleGuide> exact = roleGuideRepository.findByRoleNameIgnoreCase(role);
        if (exact.isPresent()) {
            return buildFromGuide(exact.get(), level);
        }

        Optional<RoleGuide> fuzzy = roleGuideRepository.findAll().stream()
                .filter(g -> g.getRoleName().toLowerCase(Locale.ROOT).contains(role.toLowerCase(Locale.ROOT))
                        || role.toLowerCase(Locale.ROOT).contains(g.getRoleName().toLowerCase(Locale.ROOT)))
                .findFirst();

        if (fuzzy.isPresent()) {
            return buildFromGuide(fuzzy.get(), level);
        }

        return buildDynamicBlueprint(role, level);
    }

    private EngineDtos.RoleBlueprintResponse buildFromGuide(RoleGuide guide, String level) {
        List<String> sectionOrder = determineOrderByExperience(level, readList(guide.getRecommendedSectionOrderJson()));
        List<String> mustHave = readList(guide.getMustHaveKeywordsJson());
        List<String> verbs = readList(guide.getActionVerbsJson());
        List<String> bullets = readList(guide.getBulletTemplatesJson());

        return EngineDtos.RoleBlueprintResponse.builder()
                .roleName(guide.getRoleName())
                .experienceLevel(level)
                .rationale(buildRationale(level))
                .recommendedSectionOrder(sectionOrder)
                .mustHaveKeywords(mustHave)
                .acronymPairs(generateAcronymPairs(mustHave))
                .actionVerbs(verbs)
                .bulletTemplates(bullets)
                .build();
    }

    private EngineDtos.RoleBlueprintResponse buildDynamicBlueprint(String role, String level) {
        List<String> sectionOrder = determineOrderByExperience(level, List.of());
        List<String> keywords = List.of(
                role, "RESTful APIs", "System Design", "Git & CI/CD", "Agile / Scrum",
                "Unit Testing", "Cloud Deployment", "Database Optimization", "SQL", "Problem Solving"
        );
        List<String> verbs = List.of("Engineered", "Architected", "Automated", "Optimized", "Spearheaded", "Reduced", "Accelerated", "Delivered");
        List<String> bullets = List.of(
                "Engineered core " + role + " workflows, reducing processing latency by X% across Y daily requests.",
                "Architected modular services with automated unit & integration tests achieving 90%+ code coverage.",
                "Collaborated across product and QA teams using Agile CI/CD pipelines to ship features X% faster."
        );

        return EngineDtos.RoleBlueprintResponse.builder()
                .roleName(role)
                .experienceLevel(level)
                .rationale(buildRationale(level))
                .recommendedSectionOrder(sectionOrder)
                .mustHaveKeywords(keywords)
                .acronymPairs(generateAcronymPairs(keywords))
                .actionVerbs(verbs)
                .bulletTemplates(bullets)
                .build();
    }

    public List<String> determineOrderByExperience(String level, List<String> fallback) {
        if ("STUDENT_FRESHER".equals(level)) {
            return List.of("SUMMARY", "TECHNICAL_SKILLS", "PROJECTS", "EXPERIENCE", "EDUCATION", "CERTIFICATIONS", "ACHIEVEMENTS");
        } else if ("SENIOR_3_PLUS_YRS".equals(level)) {
            return List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "EDUCATION", "CERTIFICATIONS");
        }
        if (fallback != null && !fallback.isEmpty()) {
            return fallback;
        }
        return List.of("SUMMARY", "EXPERIENCE", "TECHNICAL_SKILLS", "PROJECTS", "EDUCATION", "CERTIFICATIONS");
    }

    private String buildRationale(String level) {
        return switch (level) {
            case "STUDENT_FRESHER" ->
                    "For Students & Freshers, ATS and technical recruiters scan Technical Skills & Hands-on Projects before internships. Education & verified certifications reinforce fundamentals.";
            case "SENIOR_3_PLUS_YRS" ->
                    "For Senior Engineers (3+ Years), Work Experience & measurable architecture impact take top priority right beneath the Executive Summary.";
            default ->
                    "For Early-Career Professionals (1–3 Years), Experience leads immediately after Summary, backed tightly by Technical Skills and Production Projects.";
        };
    }

    private List<String> generateAcronymPairs(List<String> keywords) {
        List<String> pairs = new ArrayList<>();
        String joined = String.join(" ", keywords).toLowerCase(Locale.ROOT);
        if (joined.contains("aws")) pairs.add("Amazon Web Services (AWS)");
        if (joined.contains("api") || joined.contains("rest")) pairs.add("RESTful Application Programming Interfaces (APIs)");
        if (joined.contains("ci/cd")) pairs.add("Continuous Integration & Continuous Deployment (CI/CD)");
        if (joined.contains("sql")) pairs.add("Structured Query Language (SQL)");
        if (joined.contains("jpa")) pairs.add("Java Persistence API (JPA)");
        if (joined.contains("jwt")) pairs.add("JSON Web Tokens (JWT)");
        if (joined.contains("k8s") || joined.contains("kubernetes")) pairs.add("Kubernetes (K8s)");
        if (joined.contains("ml") || joined.contains("ai")) pairs.add("Machine Learning (ML) & Artificial Intelligence (AI)");
        if (pairs.isEmpty()) {
            pairs.add("RESTful Application Programming Interfaces (APIs)");
            pairs.add("Continuous Integration & Continuous Deployment (CI/CD)");
        }
        return pairs;
    }

    private String normalizeLevel(String level) {
        if (level == null) return "STUDENT_FRESHER";
        return switch (level.toUpperCase(Locale.ROOT)) {
            case "EARLY_CAREER_1_3_YRS", "SENIOR_3_PLUS_YRS", "STUDENT_FRESHER" -> level.toUpperCase(Locale.ROOT);
            default -> "STUDENT_FRESHER";
        };
    }

    private List<String> readList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
