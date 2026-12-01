package com.rankfirst.ats.service;

import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.security.InputSanitizer;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MasterProfileValidationService {

    private final InputSanitizer sanitizer;

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^\\+?[0-9\\s\\-()]{7,20}$");
    private static final Pattern LINKEDIN_PATTERN = Pattern.compile("^https?://([a-z0-9-]+\\.)?linkedin\\.com/(in|pub)/[A-Za-z0-9._%-]+/?$", Pattern.CASE_INSENSITIVE);
    private static final Pattern GITHUB_PATTERN = Pattern.compile("^https?://([a-z0-9-]+\\.)?github\\.com/[A-Za-z0-9._-]+/?$", Pattern.CASE_INSENSITIVE);
    private static final Pattern URL_PATTERN = Pattern.compile("^https?://[A-Za-z0-9.-]+\\.[A-Za-z]{2,}(/.*)?$", Pattern.CASE_INSENSITIVE);
    private static final Pattern LEETCODE_PATTERN = Pattern.compile("^https?://([a-z0-9-]+\\.)?leetcode\\.com/(u/)?[A-Za-z0-9._-]+/?$", Pattern.CASE_INSENSITIVE);

    public Map<String, String> validateAndSanitize(ResumeDtos.MasterProfileDto dto) {
        Map<String, String> errors = new LinkedHashMap<>();
        if (dto == null) {
            errors.put("profile", "Profile payload is required.");
            return errors;
        }

        ResumeDtos.PersonalInfo info = dto.getPersonalInfo();
        if (info != null) {
            info.setFullName(sanitizer.cleanText(info.getFullName()));
            info.setEmail(sanitizer.cleanText(info.getEmail()));
            info.setHeadline(sanitizer.cleanText(info.getHeadline()));
            info.setPhone(sanitizer.cleanText(info.getPhone()));
            info.setLocation(sanitizer.cleanText(info.getLocation()));
            info.setLinkedinUrl(sanitizer.cleanUrl(info.getLinkedinUrl()));
            info.setGithubUrl(sanitizer.cleanUrl(info.getGithubUrl()));
            info.setPortfolioUrl(sanitizer.cleanUrl(info.getPortfolioUrl()));
            info.setLeetcodeUrl(sanitizer.cleanUrl(info.getLeetcodeUrl()));

            if (notBlank(info.getFullName()) && info.getFullName().length() < 2) {
                errors.put("fullName", "Full name must be at least 2 characters.");
            }
            if (notBlank(info.getEmail()) && !EMAIL_PATTERN.matcher(info.getEmail()).matches()) {
                errors.put("email", "Enter a valid email address (e.g., name@domain.com).");
            }
            if (notBlank(info.getPhone())) {
                String digits = info.getPhone().replaceAll("[^0-9]", "");
                if (!PHONE_PATTERN.matcher(info.getPhone()).matches() || digits.length() < 7 || digits.length() > 15) {
                    errors.put("phone", "Enter a valid phone number with country code (7–15 digits, e.g., +91 1234567890).");
                }
            }
            if (notBlank(info.getLinkedinUrl()) && !LINKEDIN_PATTERN.matcher(info.getLinkedinUrl()).matches()) {
                errors.put("linkedinUrl", "LinkedIn URL must look like https://linkedin.com/in/your-username");
            }
            if (notBlank(info.getGithubUrl()) && !GITHUB_PATTERN.matcher(info.getGithubUrl()).matches()) {
                errors.put("githubUrl", "GitHub URL must look like https://github.com/your-username");
            }
            if (notBlank(info.getPortfolioUrl()) && !URL_PATTERN.matcher(info.getPortfolioUrl()).matches()) {
                errors.put("portfolioUrl", "Portfolio URL must start with https:// or http:// (e.g., https://yoursite.dev)");
            }
            if (notBlank(info.getLeetcodeUrl()) && !LEETCODE_PATTERN.matcher(info.getLeetcodeUrl()).matches()) {
                errors.put("leetcodeUrl", "LeetCode URL must look like https://leetcode.com/u/your-username");
            }
        }

        dto.setSummaryText(sanitizer.cleanText(dto.getSummaryText()));
        dto.setTargetRole(sanitizer.cleanText(dto.getTargetRole()));

        if (dto.getExperience() != null) {
            for (int i = 0; i < dto.getExperience().size(); i++) {
                var e = dto.getExperience().get(i);
                e.setTitle(sanitizer.cleanText(e.getTitle()));
                e.setCompany(sanitizer.cleanText(e.getCompany()));
                e.setLocation(sanitizer.cleanText(e.getLocation()));
                e.setStartDate(sanitizer.cleanText(e.getStartDate()));
                e.setEndDate(sanitizer.cleanText(e.getEndDate()));
                if (e.getBullets() != null) {
                    e.setBullets(e.getBullets().stream().map(sanitizer::cleanText).filter(b -> !b.isBlank()).collect(Collectors.toCollection(ArrayList::new)));
                }
            }
        }

        if (dto.getProjects() != null) {
            for (int i = 0; i < dto.getProjects().size(); i++) {
                var p = dto.getProjects().get(i);
                p.setName(sanitizer.cleanText(p.getName()));
                p.setRoleOrTechStack(sanitizer.cleanText(p.getRoleOrTechStack()));
                p.setLink(sanitizer.cleanUrl(p.getLink()));
                p.setDuration(sanitizer.cleanText(p.getDuration()));
                if (notBlank(p.getLink()) && !URL_PATTERN.matcher(p.getLink()).matches()) {
                    errors.put("projectLink_" + i, "Project #" + (i + 1) + " link must be a valid https:// URL.");
                }
                if (p.getBullets() != null) {
                    p.setBullets(p.getBullets().stream().map(sanitizer::cleanText).filter(b -> !b.isBlank()).collect(Collectors.toCollection(ArrayList::new)));
                }
            }
        }

        if (dto.getEducation() != null) {
            for (var ed : dto.getEducation()) {
                ed.setInstitution(sanitizer.cleanText(ed.getInstitution()));
                ed.setDegree(sanitizer.cleanText(ed.getDegree()));
                ed.setFieldOfStudy(sanitizer.cleanText(ed.getFieldOfStudy()));
                ed.setGpaOrScore(sanitizer.cleanText(ed.getGpaOrScore()));
            }
        }

        return errors;
    }

    public void validateOrThrow(ResumeDtos.MasterProfileDto dto) {
        Map<String, String> errors = validateAndSanitize(dto);
        if (!errors.isEmpty()) {
            String first = errors.values().iterator().next();
            throw new ApiException(HttpStatus.BAD_REQUEST, "PROFILE_VALIDATION_ERROR", first, errors);
        }
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
