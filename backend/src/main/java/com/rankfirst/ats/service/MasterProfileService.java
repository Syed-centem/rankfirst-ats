package com.rankfirst.ats.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.entity.MasterProfile;
import com.rankfirst.ats.entity.User;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.repository.MasterProfileRepository;
import com.rankfirst.ats.repository.UserRepository;
import com.rankfirst.ats.security.DataEncryptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MasterProfileService {

    private final MasterProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;
    private final MasterProfileValidationService validationService;
    private final DataEncryptionService encryptionService;

    public ResumeDtos.MasterProfileDto getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        MasterProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> createEmptyProfile(userId));
        return toDto(user, profile);
    }

    @Transactional
    public ResumeDtos.MasterProfileDto saveProfile(Long userId, ResumeDtos.MasterProfileDto dto) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));

        validationService.validateOrThrow(dto);

        if (dto.getPersonalInfo() != null && dto.getPersonalInfo().getFullName() != null
                && !dto.getPersonalInfo().getFullName().isBlank()) {
            user.setFullName(dto.getPersonalInfo().getFullName().trim());
        }
        if (dto.getTargetRole() != null && !dto.getTargetRole().isBlank()) {
            user.setTargetRole(dto.getTargetRole().trim());
        }
        if (dto.getExperienceLevel() != null && !dto.getExperienceLevel().isBlank()) {
            user.setExperienceLevel(dto.getExperienceLevel().trim());
        }
        userRepository.save(user);

        MasterProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> MasterProfile.builder().userId(userId).build());

        ResumeDtos.PersonalInfo info = dto.getPersonalInfo() != null
                ? dto.getPersonalInfo()
                : new ResumeDtos.PersonalInfo();

        profile.setHeadline(truncate(safeStr(info.getHeadline()), 200));
        profile.setPhone(encryptionService.encrypt(safeStr(info.getPhone())));
        profile.setLocation(truncate(safeStr(info.getLocation()), 120));
        profile.setLinkedinUrl(truncate(safeStr(info.getLinkedinUrl()), 255));
        profile.setGithubUrl(truncate(safeStr(info.getGithubUrl()), 255));
        profile.setPortfolioUrl(truncate(safeStr(info.getPortfolioUrl()), 255));
        profile.setLeetcodeUrl(truncate(safeStr(info.getLeetcodeUrl()), 255));
        profile.setSummaryText(encryptionService.encrypt(safeStr(dto.getSummaryText())));
        profile.setSkillsJson(encryptionService.encrypt(writeJson(dto.getTechnicalSkills())));
        profile.setEducationJson(encryptionService.encrypt(writeJson(dto.getEducation())));
        profile.setExperienceJson(encryptionService.encrypt(writeJson(dto.getExperience())));
        profile.setProjectsJson(encryptionService.encrypt(writeJson(dto.getProjects())));
        profile.setCertificationsJson(encryptionService.encrypt(writeJson(dto.getCertifications())));
        profile.setAchievementsJson(encryptionService.encrypt(writeJson(dto.getAchievements())));
        profile.setLanguagesJson(writeJson(dto.getLanguages()));
        profile.setSectionOrderJson(writeJson(dto.getSectionOrder()));

        MasterProfile saved = profileRepository.save(profile);
        return toDto(user, saved);
    }

    private MasterProfile createEmptyProfile(Long userId) {
        MasterProfile profile = MasterProfile.builder()
                .userId(userId)
                .skillsJson("[]")
                .educationJson("[]")
                .experienceJson("[]")
                .projectsJson("[]")
                .certificationsJson("[]")
                .achievementsJson("[]")
                .languagesJson("[]")
                .sectionOrderJson("[]")
                .build();
        return profileRepository.save(profile);
    }

    public ResumeDtos.MasterProfileDto toDto(User user, MasterProfile profile) {
        ResumeDtos.PersonalInfo info = ResumeDtos.PersonalInfo.builder()
                .fullName(user.getFullName())
                .email(user.getEmail())
                .headline(profile.getHeadline())
                .phone(encryptionService.decrypt(profile.getPhone()))
                .location(profile.getLocation())
                .linkedinUrl(profile.getLinkedinUrl())
                .githubUrl(profile.getGithubUrl())
                .portfolioUrl(profile.getPortfolioUrl())
                .leetcodeUrl(profile.getLeetcodeUrl())
                .build();

        return ResumeDtos.MasterProfileDto.builder()
                .personalInfo(info)
                .targetRole(user.getTargetRole())
                .experienceLevel(user.getExperienceLevel())
                .summaryText(encryptionService.decrypt(profile.getSummaryText()))
                .technicalSkills(readJsonList(encryptionService.decrypt(profile.getSkillsJson()), new TypeReference<>() {}))
                .education(readJsonList(encryptionService.decrypt(profile.getEducationJson()), new TypeReference<>() {}))
                .experience(readJsonList(encryptionService.decrypt(profile.getExperienceJson()), new TypeReference<>() {}))
                .projects(readJsonList(encryptionService.decrypt(profile.getProjectsJson()), new TypeReference<>() {}))
                .certifications(readJsonList(encryptionService.decrypt(profile.getCertificationsJson()), new TypeReference<>() {}))
                .achievements(readJsonList(encryptionService.decrypt(profile.getAchievementsJson()), new TypeReference<>() {}))
                .languages(readJsonList(profile.getLanguagesJson(), new TypeReference<>() {}))
                .sectionOrder(readJsonList(profile.getSectionOrderJson(), new TypeReference<>() {}))
                .updatedAt(profile.getUpdatedAt() != null ? profile.getUpdatedAt().toString() : null)
                .build();
    }

    private String safeStr(String s) {
        return s == null ? "" : s.trim();
    }

    private String truncate(String s, int maxLen) {
        if (s == null) return "";
        return s.length() <= maxLen ? s : s.substring(0, maxLen);
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj != null ? obj : List.of());
        } catch (Exception e) {
            return "[]";
        }
    }

    private <T> List<T> readJsonList(String json, TypeReference<List<T>> typeRef) {
        if (json == null || json.isBlank()) return new ArrayList<>();
        try {
            return objectMapper.readValue(json, typeRef);
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }
}
