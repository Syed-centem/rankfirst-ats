package com.rankfirst.ats.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.entity.MasterProfile;
import com.rankfirst.ats.entity.User;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.repository.MasterProfileRepository;
import com.rankfirst.ats.repository.UserRepository;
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

        profile.setHeadline(safeStr(info.getHeadline()));
        profile.setPhone(safeStr(info.getPhone()));
        profile.setLocation(safeStr(info.getLocation()));
        profile.setLinkedinUrl(safeStr(info.getLinkedinUrl()));
        profile.setGithubUrl(safeStr(info.getGithubUrl()));
        profile.setPortfolioUrl(safeStr(info.getPortfolioUrl()));
        profile.setLeetcodeUrl(safeStr(info.getLeetcodeUrl()));
        profile.setSummaryText(safeStr(dto.getSummaryText()));
        profile.setSkillsJson(writeJson(dto.getTechnicalSkills()));
        profile.setEducationJson(writeJson(dto.getEducation()));
        profile.setExperienceJson(writeJson(dto.getExperience()));
        profile.setProjectsJson(writeJson(dto.getProjects()));
        profile.setCertificationsJson(writeJson(dto.getCertifications()));
        profile.setAchievementsJson(writeJson(dto.getAchievements()));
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
                .phone(profile.getPhone())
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
                .summaryText(profile.getSummaryText())
                .technicalSkills(readJsonList(profile.getSkillsJson(), new TypeReference<>() {}))
                .education(readJsonList(profile.getEducationJson(), new TypeReference<>() {}))
                .experience(readJsonList(profile.getExperienceJson(), new TypeReference<>() {}))
                .projects(readJsonList(profile.getProjectsJson(), new TypeReference<>() {}))
                .certifications(readJsonList(profile.getCertificationsJson(), new TypeReference<>() {}))
                .achievements(readJsonList(profile.getAchievementsJson(), new TypeReference<>() {}))
                .languages(readJsonList(profile.getLanguagesJson(), new TypeReference<>() {}))
                .sectionOrder(readJsonList(profile.getSectionOrderJson(), new TypeReference<>() {}))
                .updatedAt(profile.getUpdatedAt() != null ? profile.getUpdatedAt().toString() : null)
                .build();
    }

    private String safeStr(String s) {
        return s == null ? "" : s.trim();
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
