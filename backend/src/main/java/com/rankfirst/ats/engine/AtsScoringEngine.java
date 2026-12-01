package com.rankfirst.ats.engine;

import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.dto.ResumeDtos;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Pattern;

@Component
public class AtsScoringEngine {

    private static final Pattern METRIC_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?%|\\d+x|\\$\\d+|₹\\d+|\\d+\\s*(?:ms|sec|s|users|requests|rps|records|k\\+|m\\+|hrs|days))", Pattern.CASE_INSENSITIVE);
    private static final Set<String> STRONG_ACTION_VERBS = Set.of(
            "architected", "engineered", "built", "designed", "implemented", "optimized", "reduced",
            "increased", "accelerated", "automated", "spearheaded", "launched", "deployed",
            "streamlined", "orchestrated", "containerized", "migrated", "refactored", "scaled", "delivered"
    );

    public EngineDtos.AtsScoreBreakdown score(
            ResumeDtos.TailoredResumeContent resume,
            String jdText,
            List<String> targetKeywords) {

        String resumeFullText = flattenResumeText(resume);
        String resumeBulletContext = flattenBulletContext(resume);
        String lowerResume = resumeFullText.toLowerCase(Locale.ROOT);
        String lowerBullets = resumeBulletContext.toLowerCase(Locale.ROOT);

        List<String> keywords = (targetKeywords == null || targetKeywords.isEmpty())
                ? List.of("Java", "Spring Boot", "MySQL", "REST API", "React", "Git")
                : targetKeywords;

        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();

        for (String kw : keywords) {
            if (containsKeyword(lowerResume, kw)) {
                matched.add(kw);
            } else {
                missing.add(kw);
            }
        }

        // 1. TF-IDF & Cosine Similarity Keyword Match (40% weight)
        double coverage = keywords.isEmpty() ? 1.0 : (double) matched.size() / keywords.size();
        double cosine = computeCosineSimilarity(resumeFullText, jdText != null ? jdText : String.join(" ", keywords));
        int keywordMatchScore = (int) Math.round(Math.min(100.0, (coverage * 0.72 + cosine * 0.28) * 100.0));
        if (matched.size() == keywords.size() && !keywords.isEmpty()) {
            keywordMatchScore = Math.max(keywordMatchScore, 96);
        }

        // 2. Impact & Quantification Score (25% weight)
        List<String> allBullets = collectAllBullets(resume);
        long quantifiedBullets = allBullets.stream().filter(b -> METRIC_PATTERN.matcher(b).find()).count();
        long actionVerbBullets = allBullets.stream().filter(b -> startsWithStrongVerb(b)).count();
        int impactScore;
        if (allBullets.isEmpty()) {
            impactScore = 35;
        } else {
            double quantRatio = Math.min(1.0, (double) quantifiedBullets / Math.max(2, allBullets.size() * 0.65));
            double verbRatio = Math.min(1.0, (double) actionVerbBullets / Math.max(2, allBullets.size() * 0.75));
            impactScore = (int) Math.round((quantRatio * 0.6 + verbRatio * 0.4) * 100.0);
            impactScore = Math.max(45, Math.min(100, impactScore));
        }

        // 3. Structural Parsability Score (20% weight)
        int parsability = 60;
        if (resume.getPersonalInfo() != null) {
            if (notBlank(resume.getPersonalInfo().getFullName())) parsability += 8;
            if (notBlank(resume.getPersonalInfo().getEmail())) parsability += 8;
            if (notBlank(resume.getPersonalInfo().getPhone())) parsability += 6;
            if (notBlank(resume.getPersonalInfo().getLinkedinUrl()) || notBlank(resume.getPersonalInfo().getGithubUrl())) parsability += 6;
        }
        if (notBlank(resume.getSummaryText())) parsability += 4;
        if (resume.getTechnicalSkills() != null && !resume.getTechnicalSkills().isEmpty()) parsability += 4;
        if ((resume.getExperience() != null && !resume.getExperience().isEmpty())
                || (resume.getProjects() != null && !resume.getProjects().isEmpty())) parsability += 4;
        parsability = Math.min(100, parsability);

        // 4. Semantic Context & Anti-Stuffing Check (15% weight)
        long contextualMatches = matched.stream().filter(kw -> containsKeyword(lowerBullets, kw)).count();
        double contextRatio = matched.isEmpty() ? 0.4 : (double) contextualMatches / matched.size();
        int semanticScore = (int) Math.round(Math.min(100.0, 45.0 + contextRatio * 55.0));

        int overall = (int) Math.round(
                keywordMatchScore * 0.40 +
                impactScore * 0.25 +
                parsability * 0.20 +
                semanticScore * 0.15
        );
        overall = Math.max(0, Math.min(100, overall));

        String tier = overall >= 85
                ? "#1_TOP_PRIORITY"
                : (overall >= 68 ? "STRONG_CONTENDER" : "NEEDS_OPTIMIZATION");

        List<String> recommendations = new ArrayList<>();
        if (!missing.isEmpty()) {
            recommendations.add("Add missing high-priority JD keywords (" + String.join(", ", missing.stream().limit(5).toList()) + ") if you have experience with them.");
        }
        if (quantifiedBullets < 3) {
            recommendations.add("Add measurable metrics (%, ms, latency, scale) to at least 3 project or experience bullets.");
        }
        if (contextRatio < 0.65 && !matched.isEmpty()) {
            recommendations.add("Prove your listed skills inside Experience/Project bullets to boost 2027 LLM semantic context scoring.");
        }
        if (recommendations.isEmpty()) {
            recommendations.add("Excellent alignment! Your resume meets #1 Top-Priority ATS and semantic ranker thresholds.");
        }

        return EngineDtos.AtsScoreBreakdown.builder()
                .overallScore(overall)
                .keywordMatchScore(keywordMatchScore)
                .impactScore(impactScore)
                .parsabilityScore(parsability)
                .semanticContextScore(semanticScore)
                .priorityRankTier(tier)
                .matchedKeywords(matched)
                .missingKeywords(missing)
                .recommendations(recommendations)
                .build();
    }

    public boolean containsKeyword(String textLower, String keyword) {
        if (textLower == null || keyword == null || keyword.isBlank()) return false;
        String kwLower = keyword.toLowerCase(Locale.ROOT).trim();
        if (textLower.contains(kwLower)) return true;
        // Handle parenthetical acronyms e.g. "Continuous Integration (CI/CD)"
        if (kwLower.contains("(") && kwLower.contains(")")) {
            String outside = kwLower.replaceAll("\\(.*?\\)", "").trim();
            String inside = kwLower.replaceAll(".*\\((.*?)\\).*", "$1").trim();
            return (!outside.isEmpty() && textLower.contains(outside))
                    || (!inside.isEmpty() && textLower.contains(inside));
        }
        return false;
    }

    private double computeCosineSimilarity(String docA, String docB) {
        Map<String, Integer> freqA = termFreq(docA);
        Map<String, Integer> freqB = termFreq(docB);
        if (freqA.isEmpty() || freqB.isEmpty()) return 0.5;

        double dot = 0.0, normA = 0.0, normB = 0.0;
        for (Map.Entry<String, Integer> e : freqA.entrySet()) {
            normA += e.getValue() * e.getValue();
            if (freqB.containsKey(e.getKey())) {
                dot += e.getValue() * freqB.get(e.getKey());
            }
        }
        for (Integer v : freqB.values()) {
            normB += v * v;
        }
        if (normA == 0 || normB == 0) return 0.0;
        return Math.min(1.0, (dot / (Math.sqrt(normA) * Math.sqrt(normB))) * 1.45);
    }

    private Map<String, Integer> termFreq(String text) {
        Map<String, Integer> map = new HashMap<>();
        if (text == null) return map;
        String[] tokens = text.toLowerCase(Locale.ROOT).split("[^a-z0-9+#.]+");
        for (String t : tokens) {
            if (t.length() >= 2 && !STOP_WORDS.contains(t)) {
                map.merge(t, 1, Integer::sum);
            }
        }
        return map;
    }

    private List<String> collectAllBullets(ResumeDtos.TailoredResumeContent resume) {
        List<String> bullets = new ArrayList<>();
        if (resume.getExperience() != null) {
            resume.getExperience().forEach(e -> {
                if (e.getBullets() != null) bullets.addAll(e.getBullets());
            });
        }
        if (resume.getProjects() != null) {
            resume.getProjects().forEach(p -> {
                if (p.getBullets() != null) bullets.addAll(p.getBullets());
            });
        }
        return bullets;
    }

    private boolean startsWithStrongVerb(String bullet) {
        if (bullet == null || bullet.isBlank()) return false;
        String firstWord = bullet.trim().split("\\s+")[0].toLowerCase(Locale.ROOT).replaceAll("[^a-z]", "");
        return STRONG_ACTION_VERBS.contains(firstWord);
    }

    private String flattenResumeText(ResumeDtos.TailoredResumeContent r) {
        StringBuilder sb = new StringBuilder();
        if (r.getPersonalInfo() != null) {
            sb.append(nullToEmpty(r.getPersonalInfo().getHeadline())).append(" ");
        }
        sb.append(nullToEmpty(r.getSummaryText())).append(" ");
        if (r.getTechnicalSkills() != null) {
            r.getTechnicalSkills().forEach(g -> {
                sb.append(nullToEmpty(g.getCategory())).append(" ");
                if (g.getSkills() != null) sb.append(String.join(" ", g.getSkills())).append(" ");
            });
        }
        sb.append(flattenBulletContext(r));
        if (r.getCertifications() != null) {
            r.getCertifications().forEach(c -> sb.append(nullToEmpty(c.getName())).append(" "));
        }
        return sb.toString();
    }

    private String flattenBulletContext(ResumeDtos.TailoredResumeContent r) {
        StringBuilder sb = new StringBuilder();
        if (r.getExperience() != null) {
            r.getExperience().forEach(e -> {
                sb.append(nullToEmpty(e.getTitle())).append(" ").append(nullToEmpty(e.getCompany())).append(" ");
                if (e.getBullets() != null) sb.append(String.join(" ", e.getBullets())).append(" ");
            });
        }
        if (r.getProjects() != null) {
            r.getProjects().forEach(p -> {
                sb.append(nullToEmpty(p.getName())).append(" ").append(nullToEmpty(p.getRoleOrTechStack())).append(" ");
                if (p.getBullets() != null) sb.append(String.join(" ", p.getBullets())).append(" ");
            });
        }
        return sb.toString();
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private String nullToEmpty(String s) {
        return s == null ? "" : s;
    }

    private static final Set<String> STOP_WORDS = Set.of(
            "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
            "will", "have", "has", "had", "you", "your", "our", "into", "using", "across"
    );
}
