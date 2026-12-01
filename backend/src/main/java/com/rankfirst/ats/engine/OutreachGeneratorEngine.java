package com.rankfirst.ats.engine;

import com.rankfirst.ats.dto.ResumeDtos;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
public class OutreachGeneratorEngine {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OutreachRequest {
        private String targetJobTitle;
        private String targetCompany;
        private String jobDescriptionText;
        private List<String> matchedKeywords;
        private ResumeDtos.MasterProfileDto profile;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OutreachResponse {
        private String coverLetter;
        private String linkedInColdDm;
        private String referralEmail;
    }

    public OutreachResponse generate(OutreachRequest req) {
        ResumeDtos.MasterProfileDto p = req.getProfile() != null ? req.getProfile() : new ResumeDtos.MasterProfileDto();
        ResumeDtos.PersonalInfo info = p.getPersonalInfo() != null ? p.getPersonalInfo() : new ResumeDtos.PersonalInfo();

        String name = safe(info.getFullName(), "Candidate");
        String role = safe(req.getTargetJobTitle(), safe(p.getTargetRole(), "Software Engineer"));
        String company = safe(req.getTargetCompany(), "your engineering team");
        String email = safe(info.getEmail(), "candidate@email.com");
        String phone = safe(info.getPhone(), "");
        String linkedin = safe(info.getLinkedinUrl(), "");
        String github = safe(info.getGithubUrl(), "");

        List<String> skills = collectTopSkills(p, req.getMatchedKeywords());
        String skillsStr = String.join(", ", skills);

        String highlight = findTopHighlight(p);

        String coverLetter = String.format(
                """
                Dear Hiring Team at %s,

                I am writing to express my strong interest in the %s position at %s. With hands-on expertise across %s, I focus on engineering reliable, measurable systems that directly improve product velocity and user experience.

                Most recently, %s

                What excites me most about %s is the opportunity to contribute clean architecture, strong ownership, and rapid execution from day one. My attached ATS-aligned resume highlights additional production projects and technical benchmarks across %s.

                Thank you for your time and consideration. I would welcome the opportunity to discuss how my background aligns with your engineering roadmap.

                Sincerely,
                %s
                %s%s%s""",
                company, role, company, skillsStr,
                highlight,
                company, skillsStr,
                name,
                email,
                phone.isEmpty() ? "" : " | " + phone,
                linkedin.isEmpty() ? "" : "\n" + linkedin
        );

        String dm = String.format(
                "Hi! I just applied for the %s role at %s. I've built systems using %s (%s). Would love to connect and share my resume if your team is actively reviewing candidates!",
                role, company,
                String.join(", ", skills.stream().limit(4).toList()),
                github.isEmpty() ? "portfolio attached" : github.replaceFirst("^https?://", "")
        );
        if (dm.length() > 295) {
            dm = dm.substring(0, 292) + "...";
        }

        String referralEmail = String.format(
                """
                Subject: Referral Request: %s at %s — %s

                Hi [Name],

                I hope you're doing well! I noticed %s is hiring for a %s, and my background in %s aligns closely with the role's requirements.

                Quick snapshot of my work:
                • %s

                If you're open to it, I'd be grateful if you could refer me or pass my resume along to the hiring team. I've attached my tailored resume for convenience.

                Thanks so much,
                %s
                %s""",
                role, company, name,
                company, role, skillsStr,
                highlight,
                name,
                linkedin.isEmpty() ? email : linkedin
        );

        return OutreachResponse.builder()
                .coverLetter(coverLetter)
                .linkedInColdDm(dm)
                .referralEmail(referralEmail)
                .build();
    }

    private List<String> collectTopSkills(ResumeDtos.MasterProfileDto p, List<String> matched) {
        List<String> list = new ArrayList<>();
        if (matched != null && !matched.isEmpty()) {
            list.addAll(matched.stream().limit(6).toList());
        }
        if (list.isEmpty() && p.getTechnicalSkills() != null) {
            for (ResumeDtos.SkillGroup g : p.getTechnicalSkills()) {
                if (g.getSkills() != null) {
                    for (String s : g.getSkills()) {
                        if (list.size() < 6 && !list.contains(s)) list.add(s);
                    }
                }
            }
        }
        if (list.isEmpty()) list.addAll(List.of("Java", "Spring Boot", "MySQL", "React"));
        return list;
    }

    private String findTopHighlight(ResumeDtos.MasterProfileDto p) {
        if (p.getExperience() != null && !p.getExperience().isEmpty()
                && p.getExperience().get(0).getBullets() != null
                && !p.getExperience().get(0).getBullets().isEmpty()) {
            String b = p.getExperience().get(0).getBullets().get(0);
            return Character.toLowerCase(b.charAt(0)) + b.substring(1);
        }
        if (p.getProjects() != null && !p.getProjects().isEmpty()
                && p.getProjects().get(0).getBullets() != null
                && !p.getProjects().get(0).getBullets().isEmpty()) {
            String b = p.getProjects().get(0).getBullets().get(0);
            return "while building " + p.getProjects().get(0).getName() + ", I " + Character.toLowerCase(b.charAt(0)) + b.substring(1);
        }
        return "I engineered full-stack services with clean layered architecture and measurable latency gains.";
    }

    private String safe(String s, String fallback) {
        return (s != null && !s.isBlank()) ? s.trim() : fallback;
    }
}
