package com.rankfirst.ats.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

public class EngineDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DiagnosticIssue {
        private String code;
        private String severity; // CRITICAL, HIGH, MEDIUM, INFO
        private String title;
        private String detail;
        private String fixApplied;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RescueAuditResponse {
        private String fileName;
        private String rawExtractedText;
        private int legacyAtsScore;
        private int rescuedProjectedScore;
        private String parserRiskSummary;
        @Builder.Default
        private List<DiagnosticIssue> issues = new ArrayList<>();
        private ResumeDtos.MasterProfileDto parsedProfile;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RoleBlueprintRequest {
        @NotBlank(message = "Target role is required")
        private String targetRole;
        private String experienceLevel; // STUDENT_FRESHER, EARLY_CAREER_1_3_YRS, SENIOR_3_PLUS_YRS
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RoleBlueprintResponse {
        private String roleName;
        private String experienceLevel;
        private String rationale;
        @Builder.Default
        private List<String> recommendedSectionOrder = new ArrayList<>();
        @Builder.Default
        private List<String> mustHaveKeywords = new ArrayList<>();
        @Builder.Default
        private List<String> acronymPairs = new ArrayList<>();
        @Builder.Default
        private List<String> actionVerbs = new ArrayList<>();
        @Builder.Default
        private List<String> bulletTemplates = new ArrayList<>();
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JdAnalyzeRequest {
        private String targetJobTitle;
        private String targetCompany;
        @NotBlank(message = "Job description text is required")
        private String jobDescriptionText;
        private String jobDescriptionSource; // TEXT or UPLOADED_FILE
        private String experienceLevel;
        private ResumeDtos.MasterProfileDto guestProfile;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MissingRequirementPrompt {
        private String id;
        private String keyword;
        private String category; // MANDATORY_SKILL, PREFERRED_TOOL, DOMAIN_CONCEPT, EXPERIENCE_QUALIFICATION
        private String priorityLevel; // CRITICAL, HIGH, RECOMMENDED
        private String warningMessage;
        private String suggestedSkillTag;
        private String suggestedSkillCategory;
        private String suggestedBullet;
        private String targetSection; // PROJECTS or EXPERIENCE
        private int estimatedScoreGain;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AtsScoreBreakdown {
        private int overallScore;
        private int keywordMatchScore;      // 40% weight
        private int impactScore;            // 25% weight
        private int parsabilityScore;       // 20% weight
        private int semanticContextScore;   // 15% weight
        private String priorityRankTier;    // #1_TOP_PRIORITY, STRONG_CONTENDER, NEEDS_OPTIMIZATION
        @Builder.Default
        private List<String> matchedKeywords = new ArrayList<>();
        @Builder.Default
        private List<String> missingKeywords = new ArrayList<>();
        @Builder.Default
        private List<String> recommendations = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class JdAnalysisResponse {
        private String targetJobTitle;
        private String targetCompany;
        private String jobDescriptionSource;
        private String extractedJdText;
        @Builder.Default
        private List<String> mandatorySkills = new ArrayList<>();
        @Builder.Default
        private List<String> preferredTools = new ArrayList<>();
        @Builder.Default
        private List<String> domainConcepts = new ArrayList<>();
        @Builder.Default
        private List<String> experienceQualifications = new ArrayList<>();
        @Builder.Default
        private List<MissingRequirementPrompt> missingPrompts = new ArrayList<>();
        private AtsScoreBreakdown currentScore;
        private int projectedMaxScore;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GapConsentDecision {
        private String promptId;
        private String keyword;
        private String action; // ADD_RESUME_ONLY, ADD_RESUME_AND_MASTER, SKIP
        private String customBullet;
        private String skillTag;
        private String skillCategory;
        private String targetSection;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TailorBuildRequest {
        private Long templateId;
        private String versionTitle;
        private String targetJobTitle;
        private String targetCompany;
        private String jobDescriptionSource;
        @NotBlank(message = "Job description text is required")
        private String jobDescriptionText;
        private String experienceLevel;
        private List<GapConsentDecision> decisions = new ArrayList<>();
        private ResumeDtos.MasterProfileDto guestProfile;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TailorBuildResponse {
        private Long versionId;
        private boolean savedToVault;
        private Long templateId;
        private String templateCode;
        private String versionTitle;
        private String targetJobTitle;
        private String targetCompany;
        private AtsScoreBreakdown scoreBreakdown;
        private ResumeDtos.TailoredResumeContent tailoredContent;
        private ResumeDtos.MasterProfileDto updatedMasterProfile;
        @Builder.Default
        private List<GapConsentDecision> appliedDecisions = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TailoredResumeVersionDto {
        private Long id;
        private Long templateId;
        private String templateCode;
        private String templateName;
        private String versionTitle;
        private String targetJobTitle;
        private String targetCompany;
        private String jobDescriptionSource;
        private String jobDescriptionText;
        private int atsOverallScore;
        private int keywordMatchScore;
        private int impactScore;
        private int parsabilityScore;
        private int semanticScore;
        private String priorityRankTier;
        private ResumeDtos.TailoredResumeContent tailoredContent;
        @Builder.Default
        private List<GapConsentDecision> missingGapDecisions = new ArrayList<>();
        private String createdAt;
    }
}
