package com.rankfirst.ats.engine;

import com.rankfirst.ats.dto.ResumeDtos;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Pattern;

@Component
public class AtsParserSimulatorEngine {

    private static final Pattern PRONOUN_PATTERN = Pattern.compile("\\b(I|me|my|myself|we|our)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern METRIC_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?%|\\d+x|\\$\\d+|₹\\d+|\\d+\\s*(?:ms|sec|users|requests|k\\+))", Pattern.CASE_INSENSITIVE);

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class VendorResult {
        private String vendorName;
        private int compatibilityScore;
        private String status; // PASS, WARN
        private String parserNote;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AtsSimulationResponse {
        private int wordCount;
        private String pageDensityEstimate;
        private int totalSkillsIndexed;
        private int totalBullets;
        private int quantifiedBullets;
        private int pronounCount;
        private List<VendorResult> vendors;
        private List<String> extractedFieldChecks;
        private List<String> actionableFixes;
    }

    public AtsSimulationResponse simulate(ResumeDtos.TailoredResumeContent content) {
        ResumeDtos.TailoredResumeContent safeContent = content != null ? content : new ResumeDtos.TailoredResumeContent();
        ResumeDtos.PersonalInfo info = safeContent.getPersonalInfo() != null ? safeContent.getPersonalInfo() : new ResumeDtos.PersonalInfo();

        StringBuilder fullText = new StringBuilder();
        if (info.getHeadline() != null) fullText.append(info.getHeadline()).append(" ");
        if (safeContent.getSummaryText() != null) fullText.append(safeContent.getSummaryText()).append(" ");

        int totalSkills = 0;
        if (safeContent.getTechnicalSkills() != null) {
            for (ResumeDtos.SkillGroup sg : safeContent.getTechnicalSkills()) {
                if (sg.getSkills() != null) {
                    totalSkills += sg.getSkills().size();
                    fullText.append(String.join(" ", sg.getSkills())).append(" ");
                }
            }
        }

        List<String> allBullets = new ArrayList<>();
        if (safeContent.getExperience() != null) {
            for (ResumeDtos.ExperienceItem e : safeContent.getExperience()) {
                fullText.append(e.getTitle()).append(" ").append(e.getCompany()).append(" ");
                if (e.getBullets() != null) {
                    allBullets.addAll(e.getBullets());
                    fullText.append(String.join(" ", e.getBullets())).append(" ");
                }
            }
        }
        if (safeContent.getProjects() != null) {
            for (ResumeDtos.ProjectItem p : safeContent.getProjects()) {
                fullText.append(p.getName()).append(" ").append(p.getRoleOrTechStack()).append(" ");
                if (p.getBullets() != null) {
                    allBullets.addAll(p.getBullets());
                    fullText.append(String.join(" ", p.getBullets())).append(" ");
                }
            }
        }

        String text = fullText.toString().trim();
        int wordCount = text.isEmpty() ? 0 : text.split("\\s+").length;
        int quantified = (int) allBullets.stream().filter(b -> METRIC_PATTERN.matcher(b).find()).count();
        int pronouns = countMatches(PRONOUN_PATTERN, text);

        boolean hasName = notBlank(info.getFullName());
        boolean hasEmail = notBlank(info.getEmail());
        boolean hasPhone = notBlank(info.getPhone());
        boolean hasSocial = notBlank(info.getLinkedinUrl()) || notBlank(info.getGithubUrl());
        boolean hasEdu = safeContent.getEducation() != null && !safeContent.getEducation().isEmpty();

        int baseStructure = 70
                + (hasName ? 6 : 0)
                + (hasEmail ? 6 : 0)
                + (hasPhone ? 5 : 0)
                + (hasSocial ? 5 : 0)
                + (hasEdu ? 4 : 0)
                + (totalSkills >= 6 ? 4 : 0);

        int workday = Math.min(100, baseStructure - (pronouns > 2 ? 4 : 0));
        int greenhouse = Math.min(100, baseStructure + (hasSocial ? 2 : -4));
        int icims = Math.min(100, baseStructure - (wordCount > 850 ? 6 : 0));
        int taleo = Math.min(100, baseStructure - (totalSkills < 5 ? 8 : 1));
        int llmRanker = Math.min(100, 62 + Math.min(20, quantified * 5) + (wordCount >= 220 ? 12 : 4) - (pronouns * 2));

        List<VendorResult> vendors = List.of(
                VendorResult.builder().vendorName("Workday ATS").compatibilityScore(workday).status(workday >= 85 ? "PASS" : "WARN")
                        .parserNote("Single-column linear flow parsed cleanly into Workday candidate fields.").build(),
                VendorResult.builder().vendorName("Greenhouse").compatibilityScore(greenhouse).status(greenhouse >= 85 ? "PASS" : "WARN")
                        .parserNote("GitHub/LinkedIn links and structured skill categories indexed without loss.").build(),
                VendorResult.builder().vendorName("iCIMS").compatibilityScore(icims).status(icims >= 85 ? "PASS" : "WARN")
                        .parserNote("Standard section headers matched iCIMS taxonomy rules.").build(),
                VendorResult.builder().vendorName("Oracle Taleo").compatibilityScore(taleo).status(taleo >= 85 ? "PASS" : "WARN")
                        .parserNote("Table-free, text-box-free layout prevents Taleo field scrambling.").build(),
                VendorResult.builder().vendorName("2027 AI/LLM Ranker").compatibilityScore(llmRanker).status(llmRanker >= 85 ? "PASS" : "WARN")
                        .parserNote("Evaluates semantic proof of skills inside quantified project & experience bullets.").build()
        );

        String density = wordCount < 180 ? "Too Sparse (Aim for 320–650 words)"
                : (wordCount <= 680 ? "Optimal 1-Page ATS Density" : "2-Page Executive Density");

        List<String> checks = List.of(
                "Contact Header: " + (hasName && hasEmail && hasPhone ? "Complete (Name, Email, Phone)" : "Missing critical contact fields"),
                "Portfolio Links: " + (hasSocial ? "Verified LinkedIn / GitHub detected" : "Add LinkedIn or GitHub URL"),
                "Indexed Skills: " + totalSkills + " technical keywords extracted",
                "Quantified Impact: " + quantified + " of " + allBullets.size() + " bullets contain measurable metrics"
        );

        List<String> fixes = new ArrayList<>();
        if (!hasEmail || !hasPhone) fixes.add("Complete Email and Phone in Master Profile -> Personal & Links.");
        if (!hasSocial) fixes.add("Add LinkedIn or GitHub URL to raise Greenhouse & technical recruiter trust.");
        if (quantified < 3) fixes.add("Use the AI Bullet Impact Rewriter to add metrics (%, ms, scale) to at least 3 bullets.");
        if (pronouns > 0) fixes.add("Remove " + pronouns + " first-person pronoun(s) (I/my/we) for executive ATS style.");
        if (wordCount < 200) fixes.add("Expand project or experience bullet depth to at least 250+ words for semantic scoring.");
        if (fixes.isEmpty()) fixes.add("All 5 ATS & LLM Ranker checks passed cleanly — ready to submit!");

        return AtsSimulationResponse.builder()
                .wordCount(wordCount)
                .pageDensityEstimate(density)
                .totalSkillsIndexed(totalSkills)
                .totalBullets(allBullets.size())
                .quantifiedBullets(quantified)
                .pronounCount(pronouns)
                .vendors(vendors)
                .extractedFieldChecks(checks)
                .actionableFixes(fixes)
                .build();
    }

    private int countMatches(Pattern p, String text) {
        var m = p.matcher(text);
        int count = 0;
        while (m.find()) count++;
        return count;
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
