package com.rankfirst.ats.engine;

import com.rankfirst.ats.dto.ResumeDtos;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class InterviewPrepEngine {

    private final LlmAssistantClient llmClient;

    public InterviewPrepEngine() {
        this.llmClient = null;
    }

    @Autowired
    public InterviewPrepEngine(LlmAssistantClient llmClient) {
        this.llmClient = llmClient;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InterviewPrepRequest {
        private String targetRole;
        private String targetCompany;
        private String jobDescriptionText;
        private List<String> missingKeywords;
        private ResumeDtos.TailoredResumeContent resumeContent;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InterviewQuestion {
        private String category; // Project Deep-Dive, Technical Core, JD Gap Defense, Behavioral STAR
        private String question;
        private String whatInterviewerTests;
        private String answerFramework;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InterviewPrepResponse {
        private String targetRole;
        private List<InterviewQuestion> questions;
    }

    public InterviewPrepResponse generate(InterviewPrepRequest req) {
        String role = (req.getTargetRole() != null && !req.getTargetRole().isBlank())
                ? req.getTargetRole().trim() : "Software Engineer";
        String company = (req.getTargetCompany() != null && !req.getTargetCompany().isBlank())
                ? req.getTargetCompany().trim() : "the company";

        ResumeDtos.TailoredResumeContent content = req.getResumeContent() != null
                ? req.getResumeContent() : new ResumeDtos.TailoredResumeContent();

        List<InterviewQuestion> llmQuestions = tryLlmPrep(role, company, content, req.getMissingKeywords());
        if (llmQuestions != null && !llmQuestions.isEmpty()) {
            return InterviewPrepResponse.builder()
                    .targetRole(role)
                    .questions(llmQuestions)
                    .build();
        }

        List<InterviewQuestion> questions = new ArrayList<>();

        // 1. Project Deep-Dive anchored to their actual top project
        if (content.getProjects() != null && !content.getProjects().isEmpty()) {
            ResumeDtos.ProjectItem p = content.getProjects().get(0);
            questions.add(InterviewQuestion.builder()
                    .category("Project Deep-Dive")
                    .question("Walk me through the architecture of \"" + p.getName() + "\" (" + safe(p.getRoleOrTechStack(), "your stack") + "). What bottleneck did you solve and what would you redesign at 100x traffic?")
                    .whatInterviewerTests("Real ownership vs. tutorial copy-paste; database indexing, caching, and API design trade-offs.")
                    .answerFramework("Explain: 1) User problem & data model, 2) Auth/API boundary, 3) Exact bottleneck & fix, 4) Scaling upgrade (Redis, async queues, read replicas).")
                    .build());
        }

        // 2. Experience Deep-Dive anchored to their internship/job
        if (content.getExperience() != null && !content.getExperience().isEmpty()) {
            ResumeDtos.ExperienceItem e = content.getExperience().get(0);
            questions.add(InterviewQuestion.builder()
                    .category("Experience Deep-Dive")
                    .question("During your time as " + e.getTitle() + " at " + e.getCompany() + ", how did you measure the performance/latency improvements listed on your resume?")
                    .whatInterviewerTests("Verification of resume metrics and understanding of profiling/SQL EXPLAIN/APM tools.")
                    .answerFramework("Cite the before/after baseline, how you profiled it (SQL EXPLAIN, browser DevTools, logs), and the exact code/query change.")
                    .build());
        }

        // 3. Technical Core Questions tailored to listed skills
        List<String> skills = new ArrayList<>();
        if (content.getTechnicalSkills() != null) {
            content.getTechnicalSkills().forEach(g -> {
                if (g.getSkills() != null) skills.addAll(g.getSkills());
            });
        }
        String joinedSkills = String.join(" ", skills).toLowerCase(Locale.ROOT);

        if (joinedSkills.contains("spring") || joinedSkills.contains("java")) {
            questions.add(InterviewQuestion.builder()
                    .category("Technical Core")
                    .question("How does stateless JWT authentication work inside a Spring Security filter chain, and how do you handle token revocation and CORS safely?")
                    .whatInterviewerTests("Backend security fundamentals, FilterOrder, stateless sessions, and password/signing hygiene.")
                    .answerFramework("Cover OncePerRequestFilter, SecurityContextHolder, BCrypt password hashing, refresh token rotation/tokenVersion revocation.")
                    .build());
        }
        if (joinedSkills.contains("sql") || joinedSkills.contains("mysql") || joinedSkills.contains("postgres")) {
            questions.add(InterviewQuestion.builder()
                    .category("Technical Core")
                    .question("How do composite B-Tree indexes speed up relational queries, and when can an index actually slow down your service?")
                    .whatInterviewerTests("Database internals, leftmost prefix rule, write amplification on INSERT/UPDATE.")
                    .answerFramework("Explain leftmost prefix matching, covering indexes, EXPLAIN scan types, and write overhead vs read speedup.")
                    .build());
        }
        if (joinedSkills.contains("react")) {
            questions.add(InterviewQuestion.builder()
                    .category("Technical Core")
                    .question("What causes unnecessary re-renders in React, and how do you optimize large interactive forms or live previews?")
                    .whatInterviewerTests("React rendering lifecycle, state colocation, memoization, and debounced API updates.")
                    .answerFramework("Discuss component boundaries, useMemo/useCallback, debouncing auto-save calls, and avoiding stale closures.")
                    .build());
        }

        // 4. JD Gap Defense based on missing keywords
        if (req.getMissingKeywords() != null && !req.getMissingKeywords().isEmpty()) {
            String gap = req.getMissingKeywords().get(0);
            questions.add(InterviewQuestion.builder()
                    .category("JD Gap Defense")
                    .question("Our " + role + " team at " + company + " uses " + gap + " daily, which wasn't prominent on your profile. How quickly can you ramp up on it?")
                    .whatInterviewerTests("Self-awareness, transferable fundamentals, and honesty without bluffing.")
                    .answerFramework("Acknowledge honestly, connect to the closest concept you already built, and explain a concrete 1-week ramp-up plan.")
                    .build());
        }

        // 5. Behavioral STAR Questions
        questions.add(InterviewQuestion.builder()
                .category("Behavioral STAR")
                .question("Tell me about a time a production bug or tight deadline blocked your team. How did you debug and resolve it?")
                .whatInterviewerTests("Ownership under pressure, systematic root-cause analysis, and clear communication.")
                .answerFramework("Use STAR: Situation (15%), Task (15%), Action you personally took (50%), Measurable Result (20%).")
                .build());

        questions.add(InterviewQuestion.builder()
                .category("Behavioral STAR")
                .question("Why " + company + ", and why this specific " + role + " position?")
                .whatInterviewerTests("Role preparation, product curiosity, and alignment with team priorities.")
                .answerFramework("Connect 1 technical challenge " + company + " solves + 1 matching project/skill from your resume.")
                .build());

        return InterviewPrepResponse.builder()
                .targetRole(role)
                .questions(questions)
                .build();
    }

    private List<InterviewQuestion> tryLlmPrep(String role, String company, ResumeDtos.TailoredResumeContent content, List<String> missingKeywords) {
        if (llmClient == null || !llmClient.isConfigured()) return null;
        String topProject = (content.getProjects() != null && !content.getProjects().isEmpty())
                ? content.getProjects().get(0).getName() : "Primary Project";
        String gaps = (missingKeywords != null && !missingKeywords.isEmpty()) ? String.join(", ", missingKeywords) : "None";
        String sys = "You are a senior technical interviewer. Output exactly 5 realistic interview questions for this candidate separated by '---'. Format each block with 4 pipe-separated fields: Category | Question | What Interviewer Tests | Winning Answer Framework.";
        String usr = "Target Role: " + role + " at " + company + "\nTop Project: " + topProject
                + "\nSummary: " + safe(content.getSummaryText(), "") + "\nJD Gaps: " + gaps;
        Optional<String> raw = llmClient.completePrompt(sys, usr);
        if (raw.isEmpty()) return null;
        List<InterviewQuestion> list = new ArrayList<>();
        for (String block : raw.get().split("---")) {
            String[] cols = block.trim().split("\\|");
            if (cols.length >= 4) {
                list.add(InterviewQuestion.builder()
                        .category(cols[0].trim())
                        .question(cols[1].trim())
                        .whatInterviewerTests(cols[2].trim())
                        .answerFramework(cols[3].trim())
                        .build());
            }
        }
        return list.size() >= 3 ? list : null;
    }

    private String safe(String s, String fallback) {
        return (s != null && !s.isBlank()) ? s.trim() : fallback;
    }
}
