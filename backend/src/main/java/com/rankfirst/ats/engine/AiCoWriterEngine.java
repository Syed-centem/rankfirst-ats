package com.rankfirst.ats.engine;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
@RequiredArgsConstructor
public class AiCoWriterEngine {

    private final LlmAssistantClient llmClient;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SummaryWizardRequest {
        private String targetRole;
        private String educationOrStage; // e.g. Final-Year CSE Student / Fresher
        private String topSkills;
        private String highlightProject;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SummaryOption {
        private String style; // Technical Focus, Project-Driven, Career Objective
        private String text;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SummaryWizardResponse {
        private String mode; // LLM or DETERMINISTIC_ENGINE
        private List<SummaryOption> options;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExpandNotesRequest {
        private String roughNotes;
        private String targetRole;
        private String targetJd;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExpandNotesResponse {
        private String mode;
        private List<String> bullets;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SkillSuggestRequest {
        private String targetRole;
        private String projectText;
        private List<String> existingSkills;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SkillSuggestResponse {
        private Map<String, List<String>> categorizedSuggestions;
        private List<String> recommendedCoursework;
    }

    public SummaryWizardResponse generateSummaries(SummaryWizardRequest req) {
        String role = safe(req.getTargetRole(), "Software Development Engineer");
        String stage = safe(req.getEducationOrStage(), "Final-Year Computer Science Student");
        String skills = safe(req.getTopSkills(), "Java, Spring Boot, React, MySQL");
        String project = safe(req.getHighlightProject(), "a full-stack production web platform");

        Optional<String> llmRaw = llmClient.completePrompt(
                "You are an expert ATS resume writer. Output exactly 3 concise professional summaries separated by '---', labeled: Technical Focus, Project-Driven, Career Objective. Never invent fake metrics.",
                "Role: " + role + "\nStage: " + stage + "\nTop Skills: " + skills + "\nHighlight Project: " + project
        );

        if (llmRaw.isPresent()) {
            String[] parts = llmRaw.get().split("---");
            if (parts.length >= 3) {
                return SummaryWizardResponse.builder()
                        .mode("LLM")
                        .options(List.of(
                                new SummaryOption("Technical Focus", cleanLabel(parts[0])),
                                new SummaryOption("Project-Driven", cleanLabel(parts[1])),
                                new SummaryOption("Career Objective", cleanLabel(parts[2]))
                        ))
                        .build();
            }
        }

        List<SummaryOption> options = List.of(
                SummaryOption.builder()
                        .style("Technical Focus")
                        .text(stage + " targeting " + role + " roles with hands-on proficiency in " + skills
                                + ". Experienced in engineering clean, modular APIs, indexed relational databases, and responsive user interfaces aligned with modern ATS and production engineering standards.")
                        .build(),
                SummaryOption.builder()
                        .style("Project-Driven")
                        .text("Builder-minded " + stage + " specializing in " + skills
                                + ". Recently architected " + project + ", applying RESTful system design, authentication, and automated testing to deliver reliable, measurable user outcomes.")
                        .build(),
                SummaryOption.builder()
                        .style("Career Objective")
                        .text("Motivated " + stage + " seeking an entry-level " + role + " position to apply strong fundamentals in "
                                + skills + " and end-to-end delivery experience from " + project + " toward scalable engineering teams.")
                        .build()
        );

        return SummaryWizardResponse.builder()
                .mode("DETERMINISTIC_ENGINE")
                .options(options)
                .build();
    }

    public ExpandNotesResponse expandRoughNotes(ExpandNotesRequest req) {
        String notes = safe(req.getRoughNotes(), "Built a full-stack web application using React and Spring Boot");
        String role = safe(req.getTargetRole(), "Software Developer");

        Optional<String> llmRaw = llmClient.completePrompt(
                "Turn the user's rough project notes into 4 concise ATS resume bullets using Google's XYZ formula (Accomplished [X] as measured by [Y], by doing [Z]). Use [Insert Metric] where numbers are missing—never fabricate numbers. Return one bullet per line.",
                "Role: " + role + "\nNotes: " + notes
        );

        if (llmRaw.isPresent()) {
            List<String> lines = Arrays.stream(llmRaw.get().split("\\R"))
                    .map(l -> l.replaceAll("^[•\\-*\\d.)]+\\s*", "").trim())
                    .filter(l -> l.length() > 20)
                    .limit(4)
                    .toList();
            if (lines.size() >= 2) {
                return ExpandNotesResponse.builder().mode("LLM").bullets(lines).build();
            }
        }

        List<String> detectedTech = extractTechMentions(notes);
        String techStr = detectedTech.isEmpty() ? "modern full-stack frameworks" : String.join(", ", detectedTech);
        String cleanSubject = notes.replaceAll("\\s+", " ").trim();
        if (cleanSubject.length() > 95) cleanSubject = cleanSubject.substring(0, 95) + "...";

        List<String> bullets = new ArrayList<>();
        bullets.add("Architected and shipped core workflows (" + cleanSubject + ") utilizing " + techStr
                + ", serving [Insert Metric, e.g., 200+ active users] with [Insert Latency, e.g., <150ms] response times.");
        bullets.add("Engineered RESTful API endpoints, input validation, and relational persistence in " + techStr
                + ", reducing manual workflow friction by [Insert Metric, e.g., 40%].");
        bullets.add("Implemented role-based authentication and automated regression checks, maintaining [Insert Metric, e.g., 99.9%] reliability across local and cloud builds.");
        if (notes.toLowerCase(Locale.ROOT).contains("payment") || notes.toLowerCase(Locale.ROOT).contains("razorpay") || notes.toLowerCase(Locale.ROOT).contains("stripe")) {
            bullets.add("Integrated secure payment gateway checkout and idempotent webhook verification, processing [Insert Metric] test/live orders with zero duplicate charges.");
        } else {
            bullets.add("Optimized database queries and frontend state updates, cutting page load time by [Insert Metric, e.g., 35%].");
        }

        return ExpandNotesResponse.builder()
                .mode("DETERMINISTIC_ENGINE")
                .bullets(bullets)
                .build();
    }

    public SkillSuggestResponse suggestSkills(SkillSuggestRequest req) {
        String role = safe(req.getTargetRole(), "Java Full Stack Developer").toLowerCase(Locale.ROOT);
        String proj = safe(req.getProjectText(), "").toLowerCase(Locale.ROOT);
        Set<String> existing = new HashSet<>();
        if (req.getExistingSkills() != null) {
            req.getExistingSkills().forEach(s -> existing.add(s.toLowerCase(Locale.ROOT).trim()));
        }

        Map<String, List<String>> map = new LinkedHashMap<>();
        List<String> langs = new ArrayList<>();
        List<String> frameworks = new ArrayList<>();
        List<String> dbs = new ArrayList<>();
        List<String> tools = new ArrayList<>();
        List<String> coursework = new ArrayList<>();

        if (role.contains("data") || role.contains("analyst") || role.contains("ml") || role.contains("ai")) {
            addIfMissing(langs, existing, "Python", "SQL", "R");
            addIfMissing(frameworks, existing, "Pandas", "NumPy", "Scikit-Learn", "PyTorch", "FastAPI", "LangChain");
            addIfMissing(dbs, existing, "PostgreSQL", "MySQL", "BigQuery", "Snowflake");
            addIfMissing(tools, existing, "Power BI", "Tableau", "Excel", "Jupyter", "Git", "Docker");
            coursework.addAll(List.of("Probability & Statistics", "Database Management Systems", "Machine Learning", "Data Warehousing"));
        } else if (role.contains("react") || role.contains("frontend")) {
            addIfMissing(langs, existing, "TypeScript", "JavaScript (ES6+)", "HTML5", "CSS3");
            addIfMissing(frameworks, existing, "React 18", "Next.js", "Tailwind CSS", "Framer Motion", "Redux Toolkit");
            addIfMissing(dbs, existing, "RESTful APIs", "GraphQL", "Firebase");
            addIfMissing(tools, existing, "Vite", "Jest / Vitest", "Playwright", "Git", "Figma");
            coursework.addAll(List.of("Web Technologies", "Human-Computer Interaction", "Software Engineering", "Data Structures & Algorithms"));
        } else if (role.contains("devops") || role.contains("cloud")) {
            addIfMissing(langs, existing, "Bash / Shell", "Python", "Go", "YAML");
            addIfMissing(frameworks, existing, "Terraform", "Ansible", "Helm");
            addIfMissing(dbs, existing, "PostgreSQL", "Redis", "Prometheus");
            addIfMissing(tools, existing, "Docker", "Kubernetes", "AWS", "GitHub Actions", "Linux", "Grafana");
            coursework.addAll(List.of("Operating Systems", "Computer Networks", "Cloud Computing", "Distributed Systems"));
        } else {
            addIfMissing(langs, existing, "Java 17+", "SQL", "JavaScript", "TypeScript", "Python");
            addIfMissing(frameworks, existing, "Spring Boot", "Spring Security", "Hibernate / JPA", "React", "Tailwind CSS");
            addIfMissing(dbs, existing, "MySQL", "PostgreSQL", "Redis", "MongoDB");
            addIfMissing(tools, existing, "Docker", "Git & GitHub", "CI/CD", "JUnit 5", "Maven", "Postman");
            coursework.addAll(List.of("Data Structures & Algorithms", "Object-Oriented Programming", "Database Management Systems (DBMS)", "Operating Systems", "Computer Networks"));
        }

        if (proj.contains("docker")) addIfMissing(tools, existing, "Docker");
        if (proj.contains("aws")) addIfMissing(tools, existing, "AWS");
        if (proj.contains("redis")) addIfMissing(dbs, existing, "Redis");

        map.put("Languages", langs);
        map.put("Frameworks", frameworks);
        map.put("Databases", dbs);
        map.put("Tools & DevOps", tools);

        return SkillSuggestResponse.builder()
                .categorizedSuggestions(map)
                .recommendedCoursework(coursework)
                .build();
    }

    private void addIfMissing(List<String> target, Set<String> existing, String... candidates) {
        for (String c : candidates) {
            if (!existing.contains(c.toLowerCase(Locale.ROOT))) {
                target.add(c);
            }
        }
    }

    private List<String> extractTechMentions(String text) {
        String lower = text.toLowerCase(Locale.ROOT);
        List<String> known = List.of("React", "Spring Boot", "Java", "MySQL", "PostgreSQL", "Docker", "Redis",
                "Node.js", "Python", "FastAPI", "TypeScript", "Tailwind CSS", "AWS", "MongoDB", "Razorpay", "Stripe", "JWT");
        List<String> found = new ArrayList<>();
        for (String k : known) {
            if (lower.contains(k.toLowerCase(Locale.ROOT))) found.add(k);
        }
        return found;
    }

    private String cleanLabel(String s) {
        return s.replaceAll("^(?:Technical Focus|Project-Driven|Career Objective)\\s*:?\\s*", "").trim();
    }

    private String safe(String s, String fallback) {
        return (s != null && !s.isBlank()) ? s.trim() : fallback;
    }
}
