package com.rankfirst.ats.engine;

import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.dto.ResumeDtos;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Interactive AI Career & Resume Assistant powered by optional BYOK LLM (Gemini / OpenAI)
 * with an intelligent deterministic ATS coach fallback grounded in the user's live resume profile.
 */
@Component
@RequiredArgsConstructor
public class AssistantChatEngine {

    private final LlmAssistantClient llmClient;
    private final BulletImpactEngine bulletImpactEngine;
    private final AiCoWriterEngine coWriterEngine;
    private final AtsScoringEngine atsScoringEngine;

    private static final Pattern METRIC_PATTERN = Pattern.compile(
            "(\\d+(?:\\.\\d+)?\\s*%|\\d+(?:\\.\\d+)?x|\\$\\s*\\d+|₹\\s*\\d+|\\b\\d+\\+?\\s*(?:ms|sec|users|requests|rps|records|k\\+|m\\+)\\b)",
            Pattern.CASE_INSENSITIVE
    );

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ChatTurn {
        private String role; // "user" or "assistant"
        private String text;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AssistantRequest {
        private String message;
        private String activeView;
        private ResumeDtos.MasterProfileDto profile;
        private List<ChatTurn> history;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AssistantResponse {
        private String reply;
        private String providerUsed;
        private List<String> quickPrompts;
        private String suggestedActionView;
        private String suggestedActionLabel;
    }

    public AssistantResponse chat(AssistantRequest req) {
        String userMessage = req != null && req.getMessage() != null ? req.getMessage().trim() : "";
        if (userMessage.isBlank()) {
            userMessage = "Review my current resume and tell me the top 3 improvements I should make.";
        }

        ResumeDtos.MasterProfileDto profile = req != null ? req.getProfile() : null;
        String activeView = req != null && req.getActiveView() != null ? req.getActiveView() : "rescue";
        String lowerMsg = userMessage.toLowerCase(Locale.ROOT);

        ActionHint actionHint = inferNavigationAction(lowerMsg, activeView);
        List<String> followUps = buildContextualPrompts(lowerMsg, profile);

        String profileContext = summarizeProfileContext(profile, activeView);
        String historyText = formatHistory(req != null ? req.getHistory() : null);

        String systemPrompt = """
                You are RankFirst AI Assistant, a sharp executive ATS & Career Coach inside the RankFirst ATS web platform.
                RankFirst ATS modules: Rescue Scanner ('rescue'), Master Profile Studio ('master-profile'), JD Gap & Consent Studio ('jd-studio'), 100 ATS Templates ('templates'), Resume Vault ('vault'), and Job Application Tracker ('kanban').
                Be concise, specific, encouraging, and practical. Use clean bullet points.
                Base every observation strictly on the user's real live resume snapshot below—never invent fake degrees, employers, dates, or fake numbers; suggest [Insert Metric] placeholders where numbers are missing.
                """;

        String fullPrompt = "LIVE USER CONTEXT:\n" + profileContext
                + (historyText.isBlank() ? "" : "\nRECENT CHAT:\n" + historyText)
                + "\nUSER QUESTION:\n" + userMessage;

        Optional<String> llmReply = llmClient.completePrompt(systemPrompt, fullPrompt);
        if (llmReply.isPresent()) {
            String prov = llmClient.getActiveProviderName();
            String label = "GEMINI".equals(prov) ? "Google Gemini 2.0 Flash" : "OpenAI GPT-4o-mini";
            return AssistantResponse.builder()
                    .reply(llmReply.get().trim())
                    .providerUsed(label)
                    .quickPrompts(followUps)
                    .suggestedActionView(actionHint.view())
                    .suggestedActionLabel(actionHint.label())
                    .build();
        }

        String deterministicReply = generateSmartDeterministicReply(userMessage, lowerMsg, profile, activeView);
        return AssistantResponse.builder()
                .reply(deterministicReply)
                .providerUsed("RankFirst Built-In ATS AI")
                .quickPrompts(followUps)
                .suggestedActionView(actionHint.view())
                .suggestedActionLabel(actionHint.label())
                .build();
    }

    private String generateSmartDeterministicReply(
            String rawMsg,
            String lowerMsg,
            ResumeDtos.MasterProfileDto profile,
            String activeView) {

        // 1. Direct Bullet Rewrite Request ("rewrite ...", "improve bullet ...", "xyz ...")
        if (containsAny(lowerMsg, "rewrite", "bullet", "xyz", "stronger", "action verb")) {
            String candidateBullet = extractQuotedOrColonSegment(rawMsg);
            if (candidateBullet.isBlank()) {
                candidateBullet = findFirstWeakBullet(profile);
            }
            if (candidateBullet.isBlank()) {
                candidateBullet = "Built REST APIs for user management and fixed database slow queries";
            }
            String role = profile != null && notBlank(profile.getTargetRole()) ? profile.getTargetRole() : "Software Engineer";
            BulletImpactEngine.BulletRewriteResponse rw = bulletImpactEngine.rewrite(
                    BulletImpactEngine.BulletRewriteRequest.builder()
                            .bullet(candidateBullet)
                            .targetRole(role)
                            .build()
            );
            StringBuilder sb = new StringBuilder();
            sb.append("Here are 3 ATS-optimized Google XYZ rewrites for:\n> \"").append(candidateBullet).append("\"\n\n");
            if (rw.getVariants() != null) {
                for (BulletImpactEngine.BulletVariant v : rw.getVariants()) {
                    sb.append("• **").append(v.getStyle()).append(":** ").append(v.getRewritten()).append("\n");
                }
            }
            sb.append("\nReplace any `[Insert Metric]` bracket with your real numbers (%, ms latency, users, or scale).");
            return sb.toString();
        }

        // 2. Summary Generator ("summary", "objective", "intro", "about me")
        if (containsAny(lowerMsg, "summary", "objective", "bio", "about me", "profile intro")) {
            String role = profile != null && notBlank(profile.getTargetRole()) ? profile.getTargetRole() : "Software Engineer";
            String stage = profile != null && notBlank(profile.getExperienceLevel()) ? profile.getExperienceLevel() : "STUDENT_FRESHER";
            String skills = flattenSkillsCsv(profile);
            String topProject = (profile != null && profile.getProjects() != null && !profile.getProjects().isEmpty())
                    ? profile.getProjects().get(0).getName()
                    : "a full-stack application";

            var res = coWriterEngine.generateSummaries(new AiCoWriterEngine.SummaryWizardRequest(role, stage, skills, topProject));
            StringBuilder sb = new StringBuilder();
            sb.append("Here are 3 tailored ATS summaries built from your **").append(role).append("** profile:\n\n");
            for (var opt : res.getOptions()) {
                sb.append("• **").append(opt.getStyle()).append(":** ").append(opt.getText()).append("\n\n");
            }
            sb.append("Paste your favorite directly into the Summary box in **Master Profile**.");
            return sb.toString().trim();
        }

        // 3. Skill Gaps & Suggestions ("skill", "tech stack", "keywords", "missing")
        if (containsAny(lowerMsg, "skill", "keyword", "stack", "technology", "learn", "missing")) {
            String role = profile != null && notBlank(profile.getTargetRole()) ? profile.getTargetRole() : "Java Full Stack Developer";
            List<String> existing = flattenSkillsList(profile);
            String projectCtx = summarizeProjectsAndExpText(profile);
            var suggest = coWriterEngine.suggestSkills(new AiCoWriterEngine.SkillSuggestRequest(role, projectCtx, existing));

            StringBuilder sb = new StringBuilder();
            sb.append("Based on your target role (**").append(role).append("**) and current ").append(existing.size()).append(" skills:\n\n");
            suggest.getCategorizedSuggestions().forEach((cat, list) -> {
                List<String> fresh = list.stream().filter(s -> existing.stream().noneMatch(e -> e.equalsIgnoreCase(s))).toList();
                if (!fresh.isEmpty()) {
                    sb.append("• **").append(cat).append(" to add:** ").append(String.join(", ", fresh)).append("\n");
                }
            });
            if (suggest.getRecommendedCoursework() != null && !suggest.getRecommendedCoursework().isEmpty()) {
                sb.append("• **Core Coursework:** ").append(String.join(", ", suggest.getRecommendedCoursework())).append("\n");
            }
            sb.append("\nTip: Only add skills you can defend in technical interviews, and weave top keywords directly into your bullet points via **JD Gap & Consent**.");
            return sb.toString();
        }

        // 4. Print / Export / 1-Page Help / App How-To
        if (containsAny(lowerMsg, "print", "pdf", "1 page", "one page", "template", "margin", "fit", "export")) {
            return """
                    To get an exact 1:1 1-page print or vector PDF in RankFirst ATS:
                    • **Same-Page Print Fit:** In **Master Profile** or **100 ATS Templates**, keep **Auto-Fit** ON (scales cleanly so all content fits one A4 page without disappearing text or awkward empty bottom whitespace).
                    • **Exact Print Layout:** Click **Print / Browser PDF** — the print view preserves your active skeleton layout, accent colors, and margins with zero watermark headers or footers.
                    • **Need ATS-Parseable Text?** Also export `.docx` or vector `.pdf` in **5 Formats** for Workday, Greenhouse, iCIMS, and Taleo parsers.""";
        }

        // 5. Interview / Recruiter Outreach / Job Search Advice
        if (containsAny(lowerMsg, "interview", "prepare", "question", "recruiter", "linkedin", "dm", "cover letter", "cold email")) {
            String role = profile != null && notBlank(profile.getTargetRole()) ? profile.getTargetRole() : "Software Engineer";
            String name = profile != null && profile.getPersonalInfo() != null && notBlank(profile.getPersonalInfo().getFullName())
                    ? profile.getPersonalInfo().getFullName() : "Candidate";
            String project = (profile != null && profile.getProjects() != null && !profile.getProjects().isEmpty())
                    ? profile.getProjects().get(0).getName() : "your flagship project";

            return """
                    For **%s**, focus your interview & outreach preparation on these high-impact steps:
                    • **Project Deep-Dive:** Be ready to diagram **%s** end-to-end — explain schema choices, bottleneck fixes, and why you chose your stack.
                    • **Cold LinkedIn DM (<300 chars):** *"Hi [Name], I'm %s (%s). I recently built %s using %s. Saw your team's opening for %s—would love a quick chat or referral if my profile fits!"*
                    • **Interactive Q&A:** Open the **JD Gap & Consent Studio** and click **Interview Prep** to generate tailored technical + STAR behavioral questions from your exact resume."""
                    .formatted(role, project, name, role, project, firstFewSkills(profile), role);
        }

        // 6. Default: Live Holistic Resume Review & Score Coaching
        return buildLiveResumeAuditCoaching(profile, activeView);
    }

    private String buildLiveResumeAuditCoaching(ResumeDtos.MasterProfileDto profile, String activeView) {
        if (profile == null) {
            return """
                    Welcome to **RankFirst AI Assistant**! Here is how I can help you right now:
                    • Paste or upload an old resume in **Rescue Scanner** for an instant multi-factor score & fix report.
                    • Fill in your **Master Profile** and ask me *"Review my resume"*, *"Write my summary"*, or *"Rewrite weak bullets"*.
                    • Paste a target job in **JD Gap Studio** to see exact keyword matches and cover letters.""";
        }

        ResumeDtos.TailoredResumeContent content = ResumeDtos.TailoredResumeContent.builder()
                .personalInfo(profile.getPersonalInfo())
                .summaryText(profile.getSummaryText())
                .technicalSkills(profile.getTechnicalSkills())
                .experience(profile.getExperience())
                .projects(profile.getProjects())
                .education(profile.getEducation())
                .certifications(profile.getCertifications())
                .achievements(profile.getAchievements())
                .languages(profile.getLanguages())
                .build();

        EngineDtos.AtsScoreBreakdown breakdown = atsScoringEngine.score(content, null, flattenSkillsList(profile));
        List<String> gaps = new ArrayList<>();

        ResumeDtos.PersonalInfo info = profile.getPersonalInfo();
        if (info == null || !notBlank(info.getEmail())) gaps.add("Add a valid professional email in Contact Header.");
        if (info == null || !notBlank(info.getPhone())) gaps.add("Add a phone number with country code (e.g., +91 / +1).");
        if (info == null || (!notBlank(info.getLinkedinUrl()) && !notBlank(info.getGithubUrl()))) {
            gaps.add("Include LinkedIn or GitHub profile URLs so technical recruiters can verify work.");
        }
        if (!notBlank(profile.getSummaryText())) {
            gaps.add("Add a crisp 2–3 line Professional Summary (ask me: *\"Write a strong summary\"*).");
        }
        int skillCount = flattenSkillsList(profile).size();
        if (skillCount < 6) {
            gaps.add("Expand Technical Skills (currently " + skillCount + "; target 10–18 categorized skills).");
        }

        int totalBullets = 0;
        int unquantified = 0;
        if (profile.getExperience() != null) {
            for (var e : profile.getExperience()) {
                if (e.getBullets() != null) {
                    for (String b : e.getBullets()) {
                        totalBullets++;
                        if (!METRIC_PATTERN.matcher(b).find()) unquantified++;
                    }
                }
            }
        }
        if (profile.getProjects() != null) {
            for (var p : profile.getProjects()) {
                if (p.getBullets() != null) {
                    for (String b : p.getBullets()) {
                        totalBullets++;
                        if (!METRIC_PATTERN.matcher(b).find()) unquantified++;
                    }
                }
            }
        }
        if (totalBullets == 0) {
            gaps.add("Add at least 2–3 Experience or Project entries with measurable bullet achievements.");
        } else if (unquantified > 0) {
            gaps.add(unquantified + " of your " + totalBullets + " bullets lack measurable numbers (%, ms, x, scale) — ask me *\"Rewrite my weak bullets\"*.");
        }

        StringBuilder sb = new StringBuilder();
        sb.append("**Live Resume Diagnostic (`").append(breakdown.getOverallScore()).append("/100`) — ")
          .append(breakdown.getPriorityRankTier().replace("_", " "))
          .append("**\n")
          .append("• Impact: **").append(breakdown.getImpactScore()).append("/100** | Parsability: **")
          .append(breakdown.getParsabilityScore()).append("/100** | Semantic Context: **")
          .append(breakdown.getSemanticContextScore()).append("/100**\n\n");

        if (gaps.isEmpty()) {
            sb.append("Your core structure is strong! Next high-ROI step: paste a specific company JD in **JD Gap & Consent Studio** to close role keywords and generate tailored outreach.");
        } else {
            sb.append("**Top Action Items Right Now:**\n");
            gaps.stream().limit(4).forEach(g -> sb.append("• ").append(g).append("\n"));
        }
        return sb.toString().trim();
    }

    private ActionHint inferNavigationAction(String lowerMsg, String activeView) {
        if (containsAny(lowerMsg, "jd", "job description", "match", "cover letter", "gap", "consent")) {
            return new ActionHint("jd-studio", "Open JD Gap Studio");
        }
        if (containsAny(lowerMsg, "template", "layout", "design", "ivy", "column")) {
            return new ActionHint("templates", "Browse 100 Templates");
        }
        if (containsAny(lowerMsg, "vault", "saved", "export", "version")) {
            return new ActionHint("vault", "Open Resume Vault");
        }
        if (containsAny(lowerMsg, "kanban", "track", "application")) {
            return new ActionHint("kanban", "Open Job Tracker");
        }
        if (containsAny(lowerMsg, "scan", "upload", "old resume")) {
            return new ActionHint("rescue", "Open Rescue Scanner");
        }
        if (!"master-profile".equals(activeView)) {
            return new ActionHint("master-profile", "Edit Master Profile");
        }
        return new ActionHint("jd-studio", "Match Against a Job JD");
    }

    private List<String> buildContextualPrompts(String lowerMsg, ResumeDtos.MasterProfileDto profile) {
        List<String> prompts = new ArrayList<>();
        if (!lowerMsg.contains("review")) prompts.add("Review my live resume score");
        if (!lowerMsg.contains("bullet") && !lowerMsg.contains("rewrite")) prompts.add("Rewrite my weak bullets with XYZ impact");
        if (!lowerMsg.contains("summary")) prompts.add("Write 3 ATS summaries for my profile");
        if (!lowerMsg.contains("skill")) prompts.add("Suggest missing high-demand skills");
        if (!lowerMsg.contains("interview")) prompts.add("Give me top interview questions & LinkedIn DM");
        return prompts.stream().limit(4).toList();
    }

    private String summarizeProfileContext(ResumeDtos.MasterProfileDto p, String activeView) {
        if (p == null) return "Active view: " + activeView + ", profile is empty.";
        String name = p.getPersonalInfo() != null && notBlank(p.getPersonalInfo().getFullName()) ? p.getPersonalInfo().getFullName() : "Unfilled Name";
        String role = notBlank(p.getTargetRole()) ? p.getTargetRole() : "Software Engineer";
        String email = p.getPersonalInfo() != null && notBlank(p.getPersonalInfo().getEmail()) ? p.getPersonalInfo().getEmail() : "missing";
        String skills = flattenSkillsCsv(p);
        String firstExp = (p.getExperience() != null && !p.getExperience().isEmpty())
                ? p.getExperience().get(0).getTitle() + " @ " + p.getExperience().get(0).getCompany()
                : "none";
        String firstProj = (p.getProjects() != null && !p.getProjects().isEmpty())
                ? p.getProjects().get(0).getName()
                : "none";
        return "Active View: " + activeView
                + "\nCandidate: " + name + " | Target Role: " + role + " | Level: " + p.getExperienceLevel()
                + "\nEmail: " + email
                + "\nSummary: " + (notBlank(p.getSummaryText()) ? p.getSummaryText() : "missing")
                + "\nSkills: " + (skills.isBlank() ? "none" : skills)
                + "\nTop Experience: " + firstExp
                + "\nTop Project: " + firstProj;
    }

    private String formatHistory(List<ChatTurn> history) {
        if (history == null || history.isEmpty()) return "";
        int start = Math.max(0, history.size() - 6);
        StringBuilder sb = new StringBuilder();
        for (int i = start; i < history.size(); i++) {
            ChatTurn turn = history.get(i);
            if (turn != null && notBlank(turn.getText())) {
                sb.append(turn.getRole()).append(": ").append(turn.getText()).append("\n");
            }
        }
        return sb.toString().trim();
    }

    private String findFirstWeakBullet(ResumeDtos.MasterProfileDto p) {
        if (p == null) return "";
        List<String> all = new ArrayList<>();
        if (p.getExperience() != null) {
            p.getExperience().forEach(e -> { if (e.getBullets() != null) all.addAll(e.getBullets()); });
        }
        if (p.getProjects() != null) {
            p.getProjects().forEach(pr -> { if (pr.getBullets() != null) all.addAll(pr.getBullets()); });
        }
        return all.stream()
                .filter(b -> !METRIC_PATTERN.matcher(b).find())
                .findFirst()
                .orElse(all.isEmpty() ? "" : all.get(0));
    }

    private String extractQuotedOrColonSegment(String raw) {
        Matcher m = Pattern.compile("\"([^\"]{10,})\"").matcher(raw);
        if (m.find()) return m.group(1).trim();
        int idx = raw.indexOf(':');
        if (idx >= 0 && raw.length() - idx > 12) {
            return raw.substring(idx + 1).trim();
        }
        return "";
    }

    private String flattenSkillsCsv(ResumeDtos.MasterProfileDto p) {
        List<String> list = flattenSkillsList(p);
        return list.isEmpty() ? "" : String.join(", ", list.stream().limit(15).toList());
    }

    private String firstFewSkills(ResumeDtos.MasterProfileDto p) {
        List<String> list = flattenSkillsList(p);
        return list.isEmpty() ? "modern full-stack tools" : String.join(", ", list.stream().limit(4).toList());
    }

    private List<String> flattenSkillsList(ResumeDtos.MasterProfileDto p) {
        if (p == null || p.getTechnicalSkills() == null) return List.of();
        List<String> list = new ArrayList<>();
        for (var g : p.getTechnicalSkills()) {
            if (g.getSkills() != null) list.addAll(g.getSkills());
        }
        return list;
    }

    private String summarizeProjectsAndExpText(ResumeDtos.MasterProfileDto p) {
        if (p == null) return "";
        StringBuilder sb = new StringBuilder();
        if (p.getProjects() != null) {
            p.getProjects().forEach(pr -> sb.append(pr.getName()).append(" ").append(pr.getRoleOrTechStack()).append(" "));
        }
        if (p.getExperience() != null) {
            p.getExperience().forEach(e -> sb.append(e.getTitle()).append(" "));
        }
        return sb.toString();
    }

    private boolean containsAny(String text, String... needles) {
        for (String n : needles) {
            if (text.contains(n)) return true;
        }
        return false;
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private record ActionHint(String view, String label) {}
}
