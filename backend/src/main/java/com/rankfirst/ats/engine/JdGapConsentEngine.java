package com.rankfirst.ats.engine;

import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.dto.ResumeDtos;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

@Component
@RequiredArgsConstructor
public class JdGapConsentEngine {

    private final DocumentTextExtractor documentTextExtractor;
    private final AtsScoringEngine atsScoringEngine;
    private final RoleAdvisorEngine roleAdvisorEngine;

    private record SkillMeta(String displayName, String category, String skillGroup, String bulletTemplate) {}

    private static final List<SkillMeta> TAXONOMY = List.of(
            // Mandatory Skills
            new SkillMeta("Java", "MANDATORY_SKILL", "Backend & Languages",
                    "Engineered robust object-oriented backend modules in Java 17+, improving service throughput by 30% across 5,000+ daily requests."),
            new SkillMeta("Spring Boot", "MANDATORY_SKILL", "Backend & Frameworks",
                    "Developed production-grade Spring Boot REST microservices with Bean Validation, cutting API response latency by 35%."),
            new SkillMeta("Spring Security", "MANDATORY_SKILL", "Backend & Frameworks",
                    "Implemented stateless JWT access/refresh authentication and RBAC authorization using Spring Security with 100% route protection."),
            new SkillMeta("Hibernate / JPA", "MANDATORY_SKILL", "Databases & ORM",
                    "Modeled normalized relational entities and tuned Spring Data JPA / Hibernate fetch joins, reducing DB query time by 40%."),
            new SkillMeta("MySQL", "MANDATORY_SKILL", "Databases & ORM",
                    "Designed indexed MySQL schemas and tuned slow queries, improving data retrieval throughput by 35%."),
            new SkillMeta("PostgreSQL", "MANDATORY_SKILL", "Databases & ORM",
                    "Architected transactional PostgreSQL data models with composite indexing, cutting p95 query latency by 42%."),
            new SkillMeta("React", "MANDATORY_SKILL", "Frontend Engineering",
                    "Built responsive React 18+ single-page workflows with reusable hooks and Axios interceptors, boosting Lighthouse score to 96+."),
            new SkillMeta("TypeScript", "MANDATORY_SKILL", "Frontend Engineering",
                    "Enforced end-to-end type safety across UI components and API contracts using TypeScript, cutting runtime UI bugs by 40%."),
            new SkillMeta("JavaScript", "MANDATORY_SKILL", "Frontend Engineering",
                    "Implemented modular ES6+ JavaScript state logic and async REST integrations, reducing client render blocking by 30%."),
            new SkillMeta("Python", "MANDATORY_SKILL", "Backend & Languages",
                    "Built automated data pipelines and RESTful backend services in Python, saving 6+ hrs/week of manual processing."),
            new SkillMeta("Node.js", "MANDATORY_SKILL", "Backend & Frameworks",
                    "Created non-blocking Node.js API services handling 2,000+ concurrent requests with sub-100ms response times."),
            new SkillMeta("SQL", "MANDATORY_SKILL", "Databases & ORM",
                    "Wrote complex SQL joins and window functions across 100k+ records, accelerating analytics reporting by 3x."),
            new SkillMeta("RESTful APIs", "MANDATORY_SKILL", "Architecture & APIs",
                    "Designed versioned RESTful Application Programming Interfaces (APIs) with standardized validation, cutting integration errors by 45%."),

            // Preferred Tools & DevOps
            new SkillMeta("Docker", "PREFERRED_TOOL", "DevOps & Cloud",
                    "Containerized application services and database dependencies using Docker, reducing environment setup time by 70%."),
            new SkillMeta("Kubernetes", "PREFERRED_TOOL", "DevOps & Cloud",
                    "Configured Kubernetes deployment manifests and horizontal pod autoscaling, maintaining 99.9% service uptime."),
            new SkillMeta("CI/CD", "PREFERRED_TOOL", "DevOps & Cloud",
                    "Automated build, test, and deployment workflows via CI/CD pipelines, cutting release cycle time by 60%."),
            new SkillMeta("AWS", "PREFERRED_TOOL", "DevOps & Cloud",
                    "Deployed and monitored scalable cloud workloads on Amazon Web Services (AWS) EC2, S3, and RDS with 99.9% availability."),
            new SkillMeta("Redis", "PREFERRED_TOOL", "Databases & Caching",
                    "Integrated Redis distributed caching for session and hot-read endpoints, cutting database load by 45%."),
            new SkillMeta("Kafka", "PREFERRED_TOOL", "Architecture & Messaging",
                    "Implemented asynchronous event streaming with Apache Kafka, processing 10,000+ events/min across decoupled services."),
            new SkillMeta("JUnit", "PREFERRED_TOOL", "Testing & Quality",
                    "Authored automated unit and integration test suites using JUnit 5 and Mockito, achieving 88%+ branch coverage."),
            new SkillMeta("Git", "PREFERRED_TOOL", "Developer Tooling",
                    "Managed collaborative feature branching, pull request reviews, and release tagging using Git across 50+ commits."),
            new SkillMeta("Tailwind CSS", "PREFERRED_TOOL", "Frontend Engineering",
                    "Styled accessible, responsive executive interfaces using Tailwind CSS, accelerating UI iteration speed by 40%."),
            new SkillMeta("GraphQL", "PREFERRED_TOOL", "Architecture & APIs",
                    "Exposed strongly-typed GraphQL schemas reducing over-fetching across client dashboards by 30%."),
            new SkillMeta("MongoDB", "PREFERRED_TOOL", "Databases & ORM",
                    "Modeled flexible document schemas and aggregation pipelines in MongoDB, speeding real-time queries by 35%."),
            new SkillMeta("Power BI", "PREFERRED_TOOL", "Analytics & BI",
                    "Built executive KPI dashboards and DAX data models in Power BI across 200k+ rows, saving 8 hrs/week."),
            new SkillMeta("Tableau", "PREFERRED_TOOL", "Analytics & BI",
                    "Created interactive Tableau workbooks visualizing funnel conversion, helping lift retention by 12%."),

            // Domain Concepts
            new SkillMeta("Microservices", "DOMAIN_CONCEPT", "Architecture & Concepts",
                    "Decomposed monolithic workflows into decoupled Microservices with fault-tolerant APIs, cutting deployment risk by 50%."),
            new SkillMeta("System Design", "DOMAIN_CONCEPT", "Architecture & Concepts",
                    "Applied scalable System Design principles including rate limiting and caching to support 5,000+ daily active users."),
            new SkillMeta("Data Structures & Algorithms", "DOMAIN_CONCEPT", "Computer Science Core",
                    "Applied optimal Data Structures & Algorithms to reduce request processing latency by 35%."),
            new SkillMeta("Agile / Scrum", "DOMAIN_CONCEPT", "Engineering Practices",
                    "Delivered 100% of sprint commitments in Agile / Scrum teams with structured peer code reviews."),
            new SkillMeta("Unit Testing", "DOMAIN_CONCEPT", "Testing & Quality",
                    "Enforced automated Unit Testing gates achieving 85%+ coverage and reducing production regressions by 50%."),
            new SkillMeta("Cloud Deployment", "DOMAIN_CONCEPT", "DevOps & Cloud",
                    "Executed repeatable Cloud Deployment pipelines with health monitoring and 99.9% uptime."),
            new SkillMeta("LLM / Generative AI", "DOMAIN_CONCEPT", "AI & Machine Learning",
                    "Integrated Large Language Model (LLM) semantic retrieval pipelines achieving 92% grounded relevance in <900ms.")
    );

    public String extractJdTextFromFile(MultipartFile file) {
        return documentTextExtractor.extract(file).rawText();
    }

    public EngineDtos.JdAnalysisResponse analyze(EngineDtos.JdAnalyzeRequest request, ResumeDtos.MasterProfileDto profile) {
        String jdText = request.getJobDescriptionText() != null ? request.getJobDescriptionText() : "";
        String lowerJd = jdText.toLowerCase(Locale.ROOT);

        List<String> mandatory = new ArrayList<>();
        List<String> preferred = new ArrayList<>();
        List<String> concepts = new ArrayList<>();
        List<String> qualifications = extractExperienceQualifications(jdText);

        List<SkillMeta> matchedTaxonomyInJd = new ArrayList<>();
        for (SkillMeta meta : TAXONOMY) {
            if (matchesInJd(lowerJd, meta.displayName())) {
                matchedTaxonomyInJd.add(meta);
                switch (meta.category()) {
                    case "MANDATORY_SKILL" -> mandatory.add(meta.displayName());
                    case "PREFERRED_TOOL" -> preferred.add(meta.displayName());
                    default -> concepts.add(meta.displayName());
                }
            }
        }

        // Ensure sensible keywords even for short custom JDs
        if (matchedTaxonomyInJd.isEmpty()) {
            mandatory.addAll(List.of("RESTful APIs", "SQL", "Git"));
            concepts.add("System Design");
            matchedTaxonomyInJd.addAll(TAXONOMY.stream()
                    .filter(t -> Set.of("RESTful APIs", "SQL", "Git", "System Design").contains(t.displayName()))
                    .toList());
        }

        List<String> allJdKeywords = new ArrayList<>();
        allJdKeywords.addAll(mandatory);
        allJdKeywords.addAll(preferred);
        allJdKeywords.addAll(concepts);

        ResumeDtos.TailoredResumeContent baseResume = toTailoredContent(profile, request.getExperienceLevel(), request.getTargetJobTitle());
        EngineDtos.AtsScoreBreakdown currentScore = atsScoringEngine.score(baseResume, jdText, allJdKeywords);

        String profileFlatText = flattenProfile(profile).toLowerCase(Locale.ROOT);
        String anchorProject = findAnchorProjectName(profile);

        List<EngineDtos.MissingRequirementPrompt> prompts = new ArrayList<>();
        int idx = 1;
        for (SkillMeta meta : matchedTaxonomyInJd) {
            if (!atsScoringEngine.containsKeyword(profileFlatText, meta.displayName())) {
                String priority = "MANDATORY_SKILL".equals(meta.category()) ? "CRITICAL"
                        : ("PREFERRED_TOOL".equals(meta.category()) ? "HIGH" : "RECOMMENDED");
                String contextualBullet = tailorBulletToAnchor(meta.bulletTemplate(), anchorProject);
                String targetSection = (profile.getExperience() != null && !profile.getExperience().isEmpty())
                        ? "EXPERIENCE" : "PROJECTS";

                prompts.add(EngineDtos.MissingRequirementPrompt.builder()
                        .id("GAP-" + idx++)
                        .keyword(meta.displayName())
                        .category(meta.category())
                        .priorityLevel(priority)
                        .warningMessage("Warning: The company JD prioritizes " + meta.displayName()
                                + ", which is missing from your Master Profile. Without this, your resume will NOT receive #1 top-priority ranking in the company's ATS screening. Do you have knowledge/experience in this? Would you like me to add it to your resume?")
                        .suggestedSkillTag(meta.displayName())
                        .suggestedSkillCategory(meta.skillGroup())
                        .suggestedBullet(contextualBullet)
                        .targetSection(targetSection)
                        .estimatedScoreGain("CRITICAL".equals(priority) ? 7 : 5)
                        .build());
            }
        }

        int potentialGain = prompts.stream().mapToInt(EngineDtos.MissingRequirementPrompt::getEstimatedScoreGain).sum();
        int projectedMax = Math.min(99, Math.max(currentScore.getOverallScore(), currentScore.getOverallScore() + potentialGain));

        return EngineDtos.JdAnalysisResponse.builder()
                .targetJobTitle(request.getTargetJobTitle())
                .targetCompany(request.getTargetCompany())
                .jobDescriptionSource(request.getJobDescriptionSource() != null ? request.getJobDescriptionSource() : "TEXT")
                .extractedJdText(jdText)
                .mandatorySkills(mandatory)
                .preferredTools(preferred)
                .domainConcepts(concepts)
                .experienceQualifications(qualifications)
                .missingPrompts(prompts)
                .currentScore(currentScore)
                .projectedMaxScore(projectedMax)
                .build();
    }

    public TailoredBuildResult applyDecisionsAndBuild(
            EngineDtos.TailorBuildRequest request,
            ResumeDtos.MasterProfileDto masterProfile) {

        ResumeDtos.MasterProfileDto workingProfile = deepCopyProfile(masterProfile);
        ResumeDtos.MasterProfileDto updatedMaster = deepCopyProfile(masterProfile);
        boolean masterModified = false;

        List<EngineDtos.GapConsentDecision> decisions = request.getDecisions() != null ? request.getDecisions() : List.of();
        for (EngineDtos.GapConsentDecision d : decisions) {
            if (d.getAction() == null || "SKIP".equalsIgnoreCase(d.getAction())) {
                continue;
            }
            boolean saveMaster = "ADD_RESUME_AND_MASTER".equalsIgnoreCase(d.getAction());
            if ("ADD_RESUME_ONLY".equalsIgnoreCase(d.getAction()) || saveMaster) {
                injectSkillAndBullet(workingProfile, d);
                if (saveMaster) {
                    injectSkillAndBullet(updatedMaster, d);
                    masterModified = true;
                }
            }
        }

        ResumeDtos.TailoredResumeContent tailored = toTailoredContent(
                workingProfile,
                request.getExperienceLevel(),
                request.getTargetJobTitle());

        // Re-analyze JD keywords for final scoring
        EngineDtos.JdAnalyzeRequest scoreReq = new EngineDtos.JdAnalyzeRequest(
                request.getTargetJobTitle(),
                request.getTargetCompany(),
                request.getJobDescriptionText(),
                request.getJobDescriptionSource(),
                request.getExperienceLevel(),
                workingProfile
        );
        List<String> allKeywords = extractAllKeywordsFromJd(request.getJobDescriptionText());
        EngineDtos.AtsScoreBreakdown finalScore = atsScoringEngine.score(tailored, request.getJobDescriptionText(), allKeywords);

        return new TailoredBuildResult(tailored, finalScore, updatedMaster, masterModified, decisions);
    }

    public record TailoredBuildResult(
            ResumeDtos.TailoredResumeContent tailoredContent,
            EngineDtos.AtsScoreBreakdown scoreBreakdown,
            ResumeDtos.MasterProfileDto updatedMasterProfile,
            boolean masterModified,
            List<EngineDtos.GapConsentDecision> appliedDecisions
    ) {}

    public List<String> extractAllKeywordsFromJd(String jdText) {
        String lower = jdText == null ? "" : jdText.toLowerCase(Locale.ROOT);
        List<String> found = new ArrayList<>();
        for (SkillMeta meta : TAXONOMY) {
            if (matchesInJd(lower, meta.displayName())) {
                found.add(meta.displayName());
            }
        }
        if (found.isEmpty()) {
            found.addAll(List.of("RESTful APIs", "SQL", "Git", "System Design"));
        }
        return found;
    }

    private void injectSkillAndBullet(ResumeDtos.MasterProfileDto profile, EngineDtos.GapConsentDecision d) {
        String skill = (d.getSkillTag() != null && !d.getSkillTag().isBlank()) ? d.getSkillTag().trim() : d.getKeyword();
        String category = (d.getSkillCategory() != null && !d.getSkillCategory().isBlank())
                ? d.getSkillCategory() : "Role-Aligned Skills";

        if (profile.getTechnicalSkills() == null) {
            profile.setTechnicalSkills(new ArrayList<>());
        }
        Optional<ResumeDtos.SkillGroup> groupOpt = profile.getTechnicalSkills().stream()
                .filter(g -> g.getCategory().equalsIgnoreCase(category))
                .findFirst();

        if (groupOpt.isPresent()) {
            List<String> skills = groupOpt.get().getSkills();
            if (skills.stream().noneMatch(s -> s.equalsIgnoreCase(skill))) {
                skills.add(skill);
            }
        } else {
            List<String> newSkills = new ArrayList<>();
            newSkills.add(skill);
            profile.getTechnicalSkills().add(ResumeDtos.SkillGroup.builder()
                    .category(category)
                    .skills(newSkills)
                    .build());
        }

        String bullet = d.getCustomBullet();
        if (bullet != null && !bullet.isBlank()) {
            if ("EXPERIENCE".equalsIgnoreCase(d.getTargetSection())
                    && profile.getExperience() != null && !profile.getExperience().isEmpty()) {
                List<String> bullets = profile.getExperience().get(0).getBullets();
                if (!bullets.contains(bullet)) bullets.add(bullet);
            } else if (profile.getProjects() != null && !profile.getProjects().isEmpty()) {
                List<String> bullets = profile.getProjects().get(0).getBullets();
                if (!bullets.contains(bullet)) bullets.add(bullet);
            } else if (profile.getExperience() != null && !profile.getExperience().isEmpty()) {
                profile.getExperience().get(0).getBullets().add(bullet);
            }
        }
    }

    public ResumeDtos.TailoredResumeContent toTailoredContent(
            ResumeDtos.MasterProfileDto profile,
            String experienceLevel,
            String targetJobTitle) {

        String level = experienceLevel != null && !experienceLevel.isBlank()
                ? experienceLevel : profile.getExperienceLevel();
        EngineDtos.RoleBlueprintResponse blueprint = roleAdvisorEngine.advise(
                targetJobTitle != null && !targetJobTitle.isBlank() ? targetJobTitle : profile.getTargetRole(),
                level
        );

        ResumeDtos.PersonalInfo info = profile.getPersonalInfo() != null
                ? ResumeDtos.PersonalInfo.builder()
                .fullName(profile.getPersonalInfo().getFullName())
                .email(profile.getPersonalInfo().getEmail())
                .headline(targetJobTitle != null && !targetJobTitle.isBlank()
                        ? targetJobTitle : profile.getPersonalInfo().getHeadline())
                .phone(profile.getPersonalInfo().getPhone())
                .location(profile.getPersonalInfo().getLocation())
                .linkedinUrl(profile.getPersonalInfo().getLinkedinUrl())
                .githubUrl(profile.getPersonalInfo().getGithubUrl())
                .portfolioUrl(profile.getPersonalInfo().getPortfolioUrl())
                .leetcodeUrl(profile.getPersonalInfo().getLeetcodeUrl())
                .build()
                : new ResumeDtos.PersonalInfo();

        List<String> order = (profile.getSectionOrder() != null && !profile.getSectionOrder().isEmpty())
                ? profile.getSectionOrder()
                : blueprint.getRecommendedSectionOrder();

        return ResumeDtos.TailoredResumeContent.builder()
                .personalInfo(info)
                .summaryText(profile.getSummaryText())
                .sectionOrder(order)
                .technicalSkills(profile.getTechnicalSkills() != null ? profile.getTechnicalSkills() : List.of())
                .experience(profile.getExperience() != null ? profile.getExperience() : List.of())
                .projects(profile.getProjects() != null ? profile.getProjects() : List.of())
                .education(profile.getEducation() != null ? profile.getEducation() : List.of())
                .certifications(profile.getCertifications() != null ? profile.getCertifications() : List.of())
                .achievements(profile.getAchievements() != null ? profile.getAchievements() : List.of())
                .languages(profile.getLanguages() != null ? profile.getLanguages() : List.of())
                .build();
    }

    private boolean matchesInJd(String lowerJd, String skillName) {
        String lower = skillName.toLowerCase(Locale.ROOT);
        if (lower.equals("java")) {
            return lowerJd.matches("(?s).*\\bjava\\b.*");
        }
        if (lower.equals("git")) {
            return lowerJd.matches("(?s).*\\bgit\\b.*");
        }
        if (lower.equals("sql")) {
            return lowerJd.matches("(?s).*\\bsql\\b.*") || lowerJd.contains("mysql") || lowerJd.contains("postgresql");
        }
        if (lower.contains(" / ")) {
            for (String part : lower.split("/")) {
                if (lowerJd.contains(part.trim())) return true;
            }
            return false;
        }
        if (lower.equals("restful apis")) {
            return lowerJd.contains("rest") || lowerJd.contains("api");
        }
        if (lower.equals("ci/cd")) {
            return lowerJd.contains("ci/cd") || lowerJd.contains("cicd") || lowerJd.contains("github actions") || lowerJd.contains("jenkins");
        }
        if (lower.equals("llm / generative ai")) {
            return lowerJd.contains("llm") || lowerJd.contains("generative ai") || lowerJd.contains("openai") || lowerJd.contains("langchain");
        }
        return lowerJd.contains(lower);
    }

    private List<String> extractExperienceQualifications(String jdText) {
        List<String> quals = new ArrayList<>();
        for (String line : jdText.split("\\R")) {
            String l = line.toLowerCase(Locale.ROOT);
            if (l.contains("year") || l.contains("b.tech") || l.contains("bachelor") || l.contains("degree") || l.contains("fresher") || l.contains("experience")) {
                String clean = line.replaceAll("^[•\\-*]+\\s*", "").trim();
                if (clean.length() >= 12 && clean.length() <= 160) {
                    quals.add(clean);
                }
            }
        }
        if (quals.isEmpty()) {
            quals.add("Bachelor's degree in Computer Science, Engineering, or demonstrated equivalent project portfolio.");
        }
        return quals.stream().limit(5).toList();
    }

    private String findAnchorProjectName(ResumeDtos.MasterProfileDto profile) {
        if (profile.getProjects() != null && !profile.getProjects().isEmpty()) {
            return profile.getProjects().get(0).getName();
        }
        if (profile.getExperience() != null && !profile.getExperience().isEmpty()) {
            return profile.getExperience().get(0).getCompany();
        }
        return "production application";
    }

    private String tailorBulletToAnchor(String template, String anchorName) {
        if (anchorName == null || anchorName.isBlank()) return template;
        return template.replace("application services", anchorName + " services")
                .replace("core", anchorName);
    }

    private String flattenProfile(ResumeDtos.MasterProfileDto p) {
        if (p == null) return "";
        StringBuilder sb = new StringBuilder();
        sb.append(p.getSummaryText() != null ? p.getSummaryText() : "").append(" ");
        if (p.getTechnicalSkills() != null) {
            p.getTechnicalSkills().forEach(g -> {
                if (g.getSkills() != null) sb.append(String.join(" ", g.getSkills())).append(" ");
            });
        }
        if (p.getExperience() != null) {
            p.getExperience().forEach(e -> {
                sb.append(e.getTitle()).append(" ");
                if (e.getBullets() != null) sb.append(String.join(" ", e.getBullets())).append(" ");
            });
        }
        if (p.getProjects() != null) {
            p.getProjects().forEach(pr -> {
                sb.append(pr.getName()).append(" ").append(pr.getRoleOrTechStack()).append(" ");
                if (pr.getBullets() != null) sb.append(String.join(" ", pr.getBullets())).append(" ");
            });
        }
        if (p.getCertifications() != null) {
            p.getCertifications().forEach(c -> sb.append(c.getName()).append(" "));
        }
        return sb.toString();
    }

    private ResumeDtos.MasterProfileDto deepCopyProfile(ResumeDtos.MasterProfileDto src) {
        if (src == null) return new ResumeDtos.MasterProfileDto();
        List<ResumeDtos.SkillGroup> skillsCopy = new ArrayList<>();
        if (src.getTechnicalSkills() != null) {
            for (ResumeDtos.SkillGroup g : src.getTechnicalSkills()) {
                skillsCopy.add(ResumeDtos.SkillGroup.builder()
                        .category(g.getCategory())
                        .skills(g.getSkills() != null ? new ArrayList<>(g.getSkills()) : new ArrayList<>())
                        .build());
            }
        }
        List<ResumeDtos.ExperienceItem> expCopy = new ArrayList<>();
        if (src.getExperience() != null) {
            for (ResumeDtos.ExperienceItem e : src.getExperience()) {
                expCopy.add(ResumeDtos.ExperienceItem.builder()
                        .company(e.getCompany()).title(e.getTitle()).location(e.getLocation())
                        .startDate(e.getStartDate()).endDate(e.getEndDate()).current(e.isCurrent())
                        .bullets(e.getBullets() != null ? new ArrayList<>(e.getBullets()) : new ArrayList<>())
                        .build());
            }
        }
        List<ResumeDtos.ProjectItem> projCopy = new ArrayList<>();
        if (src.getProjects() != null) {
            for (ResumeDtos.ProjectItem p : src.getProjects()) {
                projCopy.add(ResumeDtos.ProjectItem.builder()
                        .name(p.getName()).roleOrTechStack(p.getRoleOrTechStack())
                        .link(p.getLink()).duration(p.getDuration())
                        .bullets(p.getBullets() != null ? new ArrayList<>(p.getBullets()) : new ArrayList<>())
                        .build());
            }
        }
        return ResumeDtos.MasterProfileDto.builder()
                .personalInfo(src.getPersonalInfo())
                .targetRole(src.getTargetRole())
                .experienceLevel(src.getExperienceLevel())
                .summaryText(src.getSummaryText())
                .technicalSkills(skillsCopy)
                .education(src.getEducation() != null ? new ArrayList<>(src.getEducation()) : new ArrayList<>())
                .experience(expCopy)
                .projects(projCopy)
                .certifications(src.getCertifications() != null ? new ArrayList<>(src.getCertifications()) : new ArrayList<>())
                .achievements(src.getAchievements() != null ? new ArrayList<>(src.getAchievements()) : new ArrayList<>())
                .languages(src.getLanguages() != null ? new ArrayList<>(src.getLanguages()) : new ArrayList<>())
                .sectionOrder(src.getSectionOrder() != null ? new ArrayList<>(src.getSectionOrder()) : new ArrayList<>())
                .updatedAt(src.getUpdatedAt())
                .build();
    }
}
