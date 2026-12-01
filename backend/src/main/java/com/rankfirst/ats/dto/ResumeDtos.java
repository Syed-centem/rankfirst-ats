package com.rankfirst.ats.dto;

import lombok.*;
import java.util.ArrayList;
import java.util.List;

public class ResumeDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PersonalInfo {
        private String fullName;
        private String email;
        private String headline;
        private String phone;
        private String location;
        private String linkedinUrl;
        private String githubUrl;
        private String portfolioUrl;
        private String leetcodeUrl;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SkillGroup {
        private String category;
        @Builder.Default
        private List<String> skills = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EducationItem {
        private String institution;
        private String degree;
        private String fieldOfStudy;
        private String location;
        private String startDate;
        private String endDate;
        private String gpaOrScore;
        @Builder.Default
        private List<String> coursework = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExperienceItem {
        private String company;
        private String title;
        private String location;
        private String startDate;
        private String endDate;
        private boolean current;
        @Builder.Default
        private List<String> bullets = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProjectItem {
        private String name;
        private String roleOrTechStack;
        private String link;
        private String duration;
        @Builder.Default
        private List<String> bullets = new ArrayList<>();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CertificationItem {
        private String name;
        private String issuer;
        private String date;
        private String credentialUrl;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MasterProfileDto {
        private PersonalInfo personalInfo;
        private String targetRole;
        private String experienceLevel;
        private String summaryText;
        @Builder.Default
        private List<SkillGroup> technicalSkills = new ArrayList<>();
        @Builder.Default
        private List<EducationItem> education = new ArrayList<>();
        @Builder.Default
        private List<ExperienceItem> experience = new ArrayList<>();
        @Builder.Default
        private List<ProjectItem> projects = new ArrayList<>();
        @Builder.Default
        private List<CertificationItem> certifications = new ArrayList<>();
        @Builder.Default
        private List<String> achievements = new ArrayList<>();
        @Builder.Default
        private List<String> languages = new ArrayList<>();
        @Builder.Default
        private List<String> sectionOrder = new ArrayList<>();
        private String updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TailoredResumeContent {
        private PersonalInfo personalInfo;
        private String summaryText;
        @Builder.Default
        private List<String> sectionOrder = new ArrayList<>();
        @Builder.Default
        private List<SkillGroup> technicalSkills = new ArrayList<>();
        @Builder.Default
        private List<ExperienceItem> experience = new ArrayList<>();
        @Builder.Default
        private List<ProjectItem> projects = new ArrayList<>();
        @Builder.Default
        private List<EducationItem> education = new ArrayList<>();
        @Builder.Default
        private List<CertificationItem> certifications = new ArrayList<>();
        @Builder.Default
        private List<String> achievements = new ArrayList<>();
        @Builder.Default
        private List<String> languages = new ArrayList<>();
    }
}
