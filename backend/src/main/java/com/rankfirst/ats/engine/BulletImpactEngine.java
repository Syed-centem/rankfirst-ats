package com.rankfirst.ats.engine;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Pattern;

@Component
public class BulletImpactEngine {

    private final LlmAssistantClient llmClient;

    public BulletImpactEngine() {
        this.llmClient = null;
    }

    @Autowired
    public BulletImpactEngine(LlmAssistantClient llmClient) {
        this.llmClient = llmClient;
    }

    private static final Pattern WEAK_OPENERS = Pattern.compile(
            "^(worked on|helped with|helped|responsible for|assisted in|assisted with|handled|did|made|tasked with|participated in|involved in)\\b\\s*",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern ACTION_OPENERS = Pattern.compile(
            "^(engineered|architected|built|designed|developed|implemented|optimized|reduced|increased|accelerated|automated|spearheaded|launched|deployed|streamlined|orchestrated|containerized|migrated|refactored|scaled|delivered|created|managed|configured|authored|integrated|enforced|wrote|styled)\\b\\s*",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern METRIC_PATTERN = Pattern.compile(
            "(\\d+(?:\\.\\d+)?%|\\d+x|\\$\\d+|₹\\d+|\\d+\\s*(?:ms|sec|s|users|requests|rps|records|k\\+|m\\+|hrs|days))",
            Pattern.CASE_INSENSITIVE
    );

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BulletRewriteRequest {
        private String bullet;
        private String targetRole;
        private String techContext;
        private String tone; // WRITE_FOR_ME, MAKE_STRONGER, SHORTEN, TAILOR_TO_JD
        private String jdKeywords;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BulletVariant {
        private String style;
        private String rewritten;
        private String rationale;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BulletRewriteResponse {
        private String originalBullet;
        private int originalScore;
        private boolean hasQuantification;
        private boolean hasWeakOpener;
        private List<String> detectedIssues;
        private List<BulletVariant> variants;
    }

    public BulletRewriteResponse rewrite(BulletRewriteRequest req) {
        String original = req.getBullet() != null ? req.getBullet().trim() : "";
        String rawTech = req.getTechContext() != null ? req.getTechContext().trim() : "";
        boolean looksLikeTitle = rawTech.toLowerCase(Locale.ROOT).matches(".*\\b(intern|engineer|developer|manager|analyst|architect|lead)\\b.*");
        String tech = (!rawTech.isBlank() && !looksLikeTitle)
                ? rawTech
                : inferTechFromRole(req.getTargetRole());

        boolean hasMetric = METRIC_PATTERN.matcher(original).find();
        boolean hasWeak = WEAK_OPENERS.matcher(original).find();
        List<String> issues = new ArrayList<>();
        int score = 78;

        if (hasWeak) {
            issues.add("Starts with a passive/weak phrase instead of a high-impact action verb.");
            score -= 24;
        }
        if (!hasMetric) {
            issues.add("Missing measurable quantification — replace [Insert Metric] placeholders with your real numbers (never fabricate stats).");
            score -= 22;
        }
        if (original.length() < 45) {
            issues.add("Too brief for 2027 LLM semantic rankers — expand using Google's XYZ formula: Accomplished [X] as measured by [Y], by doing [Z].");
            score -= 12;
        }
        if (original.matches("(?i).*\\b(i|my|me|we|our)\\b.*")) {
            issues.add("Contains first-person pronouns (I/my/we); ATS best practice uses implied first-person.");
            score -= 8;
        }

        String coreAction = cleanCorePhrase(original);
        String tone = req.getTone() != null ? req.getTone().toUpperCase(Locale.ROOT) : "MAKE_STRONGER";
        String jdHint = (req.getJdKeywords() != null && !req.getJdKeywords().isBlank())
                ? req.getJdKeywords().trim() : tech;

        List<BulletVariant> variants = tryLlmRewrite(original, req.getTargetRole(), tech, tone, jdHint);
        if (variants == null) {
            if ("SHORTEN".equals(tone)) {
            variants = List.of(
                    BulletVariant.builder()
                            .style("Concise 1-Line XYZ")
                            .rewritten("Engineered " + coreAction + " with " + tech + ", improving throughput by [Insert Metric] across [Insert Scale] requests.")
                            .rationale("Tight single-line bullet preserving action verb, tech stack, and anti-hallucination metric slots.")
                            .build(),
                    BulletVariant.builder()
                            .style("High-Impact Executive")
                            .rewritten("Reduced latency by [Insert Metric] by re-architecting " + coreAction + " using " + tech + ".")
                            .rationale("Leads directly with the measurable outcome [Y] first for 6-second recruiter scanning.")
                            .build(),
                    BulletVariant.builder()
                            .style("Skill-Dense Minimal")
                            .rewritten("Delivered " + coreAction + " leveraging " + tech + " with [Insert Metric]% automated test coverage.")
                            .rationale("Compact phrasing ideal for fitting strict 1-page campus or SDE-1 limits.")
                            .build()
            );
        } else if ("TAILOR_TO_JD".equals(tone)) {
            variants = List.of(
                    BulletVariant.builder()
                            .style("JD Keyword Aligned (XYZ)")
                            .rewritten("Accomplished [Insert Outcome, e.g., 35% faster API response] as measured by [Insert Metric] by engineering " + coreAction + " with " + jdHint + ".")
                            .rationale("Directly mirrors target JD skills (" + jdHint + ") inside Google's XYZ impact structure.")
                            .build(),
                    BulletVariant.builder()
                            .style("Architecture & JD Fit")
                            .rewritten("Architected production-ready " + coreAction + " integrating " + jdHint + ", achieving [Insert Uptime/Latency Metric] across [Insert User Scale].")
                            .rationale("Proves target JD competencies in context to maximize 2027 LLM semantic context scoring.")
                            .build(),
                    BulletVariant.builder()
                            .style("Cross-Team Delivery")
                            .rewritten("Accelerated delivery by [Insert Metric] on " + coreAction + " by adopting " + jdHint + " best practices and CI/CD validation.")
                            .rationale("Highlights engineering velocity and target stack alignment without inventing fake numbers.")
                            .build()
            );
        } else {
            variants = List.of(
                    BulletVariant.builder()
                            .style("Google XYZ Formula (Performance)")
                            .rewritten("Improved [Insert Outcome, e.g., processing speed] by [Insert Metric] by engineering " + coreAction + " with " + tech + " for [Insert Scale, e.g., 500+ users].")
                            .rationale("Follows Google's XYZ pattern (Accomplished [X] as measured by [Y], by doing [Z]) with safe [Insert Metric] prompts.")
                            .build(),
                    BulletVariant.builder()
                            .style("Architecture & Reliability (XYZ)")
                            .rewritten("Architected modular " + coreAction + " using " + tech + ", achieving [Insert Metric, e.g., 99.9% uptime] and reducing defects by [Insert Metric].")
                            .rationale("Signals production-grade ownership and quality engineering without fabricating statistics.")
                            .build(),
                    BulletVariant.builder()
                            .style("Speed & Ownership (XYZ)")
                            .rewritten("Spearheaded end-to-end delivery of " + coreAction + " leveraging " + tech + ", cutting turnaround time by [Insert Metric] across [Insert Team/Sprint Scope].")
                            .rationale("Highlights execution ownership and velocity — replace [Insert Metric] with your verified figure.")
                            .build()
            );
        }
        }

        return BulletRewriteResponse.builder()
                .originalBullet(original)
                .originalScore(Math.max(18, Math.min(98, score)))
                .hasQuantification(hasMetric)
                .hasWeakOpener(hasWeak)
                .detectedIssues(issues)
                .variants(variants)
                .build();
    }

    private List<BulletVariant> tryLlmRewrite(String original, String role, String tech, String tone, String jdHint) {
        if (llmClient == null || !llmClient.isConfigured()) return null;
        String sys = "You are an anti-hallucination ATS resume coach. Rewrite the candidate's bullet into exactly 3 distinct one-sentence variants using Google's XYZ formula (Accomplished [X] as measured by [Y], by doing [Z]). NEVER invent fake statistics or numbers—if numbers are missing, insert [Insert Metric]. Return strictly 3 lines separated by '---'.";
        String usr = "Tone: " + tone + "\nRole: " + (role != null ? role : "Software Engineer")
                + "\nTech Stack: " + tech + "\nJD Focus: " + jdHint + "\nOriginal Bullet: " + original;
        Optional<String> llmRaw = llmClient.completePrompt(sys, usr);
        if (llmRaw.isEmpty()) return null;
        String[] parts = llmRaw.get().split("---");
        if (parts.length < 3) return null;
        String[] labels = {"AI Live · Google XYZ Impact", "AI Live · Architecture & Reliability", "AI Live · Recruiter Scannable"};
        List<BulletVariant> list = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            String line = parts[i].replaceAll("^[•\\-*\\d.)]+\\s*", "").trim();
            if (!line.isBlank()) {
                list.add(BulletVariant.builder()
                        .style(labels[i])
                        .rewritten(line)
                        .rationale("Generated live via your configured LLM key (" + llmClient.getActiveProviderName() + ") with anti-hallucination guardrails.")
                        .build());
            }
        }
        return list.size() >= 2 ? list : null;
    }

    private String cleanCorePhrase(String original) {
        if (original.isBlank()) return "scalable backend APIs and data workflows";
        String stripped = WEAK_OPENERS.matcher(original).replaceFirst("").trim();
        stripped = ACTION_OPENERS.matcher(stripped).replaceFirst("").trim();
        stripped = stripped.replaceAll("^[•\\-*]+\\s*", "").replaceAll("\\.$", "").trim();
        stripped = stripped.replaceAll("(?i)\\b(i|my|me)\\b\\s*", "").trim();
        if (stripped.isEmpty()) return "core application modules";
        return Character.toLowerCase(stripped.charAt(0)) + stripped.substring(1);
    }

    private String inferTechFromRole(String role) {
        if (role == null) return "Java, Spring Boot & MySQL";
        String lower = role.toLowerCase(Locale.ROOT);
        if (lower.contains("react") || lower.contains("frontend")) return "React, TypeScript & Tailwind CSS";
        if (lower.contains("data") || lower.contains("analyst")) return "SQL, Python & Power BI";
        if (lower.contains("devops") || lower.contains("cloud")) return "Docker, Kubernetes & AWS CI/CD";
        if (lower.contains("python")) return "Python, FastAPI & PostgreSQL";
        return "Java, Spring Boot & MySQL";
    }
}
