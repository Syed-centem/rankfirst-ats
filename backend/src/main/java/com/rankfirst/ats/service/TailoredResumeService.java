package com.rankfirst.ats.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.engine.JdGapConsentEngine;
import com.rankfirst.ats.entity.ResumeTemplate;
import com.rankfirst.ats.entity.TailoredResumeVersion;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.repository.TailoredResumeVersionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TailoredResumeService {

    private final TailoredResumeVersionRepository versionRepository;
    private final MasterProfileService masterProfileService;
    private final TemplateCatalogService templateCatalogService;
    private final JdGapConsentEngine jdGapConsentEngine;
    private final ObjectMapper objectMapper;

    @Transactional
    public EngineDtos.TailorBuildResponse buildAndOptionallySave(Long userId, EngineDtos.TailorBuildRequest request) {
        ResumeDtos.MasterProfileDto sourceProfile;
        if (userId != null) {
            sourceProfile = masterProfileService.getProfile(userId);
        } else if (request.getGuestProfile() != null) {
            sourceProfile = request.getGuestProfile();
        } else {
            sourceProfile = new ResumeDtos.MasterProfileDto();
        }

        ResumeTemplate template = request.getTemplateId() != null
                ? templateCatalogService.getTemplateById(request.getTemplateId())
                : templateCatalogService.getDefaultTemplate();

        JdGapConsentEngine.TailoredBuildResult result = jdGapConsentEngine.applyDecisionsAndBuild(request, sourceProfile);

        if (userId != null && result.masterModified()) {
            masterProfileService.saveProfile(userId, result.updatedMasterProfile());
        }

        Long savedVersionId = null;
        String versionTitle = (request.getVersionTitle() != null && !request.getVersionTitle().isBlank())
                ? request.getVersionTitle().trim()
                : buildDefaultVersionTitle(request.getTargetJobTitle(), request.getTargetCompany());

        if (userId != null) {
            TailoredResumeVersion entity = TailoredResumeVersion.builder()
                    .userId(userId)
                    .templateId(template.getId())
                    .versionTitle(versionTitle)
                    .targetJobTitle(request.getTargetJobTitle())
                    .targetCompany(request.getTargetCompany())
                    .jobDescriptionSource(request.getJobDescriptionSource() != null ? request.getJobDescriptionSource() : "TEXT")
                    .jobDescriptionText(request.getJobDescriptionText())
                    .tailoredContentJson(writeJson(result.tailoredContent()))
                    .missingGapDecisionsJson(writeJson(result.appliedDecisions()))
                    .atsOverallScore(result.scoreBreakdown().getOverallScore())
                    .keywordMatchScore(result.scoreBreakdown().getKeywordMatchScore())
                    .impactScore(result.scoreBreakdown().getImpactScore())
                    .parsabilityScore(result.scoreBreakdown().getParsabilityScore())
                    .semanticScore(result.scoreBreakdown().getSemanticContextScore())
                    .priorityRankTier(result.scoreBreakdown().getPriorityRankTier())
                    .build();
            entity = versionRepository.save(entity);
            savedVersionId = entity.getId();
        }

        return EngineDtos.TailorBuildResponse.builder()
                .versionId(savedVersionId)
                .savedToVault(savedVersionId != null)
                .templateId(template.getId())
                .templateCode(template.getTemplateCode())
                .versionTitle(versionTitle)
                .targetJobTitle(request.getTargetJobTitle())
                .targetCompany(request.getTargetCompany())
                .scoreBreakdown(result.scoreBreakdown())
                .tailoredContent(result.tailoredContent())
                .updatedMasterProfile(result.updatedMasterProfile())
                .appliedDecisions(result.appliedDecisions())
                .build();
    }

    public List<EngineDtos.TailoredResumeVersionDto> listUserVersions(Long userId) {
        return versionRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toDto)
                .toList();
    }

    public EngineDtos.TailoredResumeVersionDto getUserVersion(Long userId, Long versionId) {
        TailoredResumeVersion entity = versionRepository.findByIdAndUserId(versionId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "Tailored resume version not found."));
        return toDto(entity);
    }

    public TailoredResumeVersion getEntityForUser(Long userId, Long versionId) {
        return versionRepository.findByIdAndUserId(versionId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "Tailored resume version not found."));
    }

    @Transactional
    public void deleteVersion(Long userId, Long versionId) {
        TailoredResumeVersion entity = getEntityForUser(userId, versionId);
        versionRepository.delete(entity);
    }

    public ResumeDtos.TailoredResumeContent parseContent(String json) {
        try {
            return objectMapper.readValue(json, ResumeDtos.TailoredResumeContent.class);
        } catch (Exception e) {
            return new ResumeDtos.TailoredResumeContent();
        }
    }

    private EngineDtos.TailoredResumeVersionDto toDto(TailoredResumeVersion v) {
        ResumeTemplate tpl = null;
        try {
            tpl = templateCatalogService.getTemplateById(v.getTemplateId());
        } catch (Exception ignored) {}

        return EngineDtos.TailoredResumeVersionDto.builder()
                .id(v.getId())
                .templateId(v.getTemplateId())
                .templateCode(tpl != null ? tpl.getTemplateCode() : "TPL-01")
                .templateName(tpl != null ? tpl.getName() : "ATS Classic")
                .versionTitle(v.getVersionTitle())
                .targetJobTitle(v.getTargetJobTitle())
                .targetCompany(v.getTargetCompany())
                .jobDescriptionSource(v.getJobDescriptionSource())
                .jobDescriptionText(v.getJobDescriptionText())
                .atsOverallScore(v.getAtsOverallScore())
                .keywordMatchScore(v.getKeywordMatchScore())
                .impactScore(v.getImpactScore())
                .parsabilityScore(v.getParsabilityScore())
                .semanticScore(v.getSemanticScore())
                .priorityRankTier(v.getPriorityRankTier())
                .tailoredContent(parseContent(v.getTailoredContentJson()))
                .missingGapDecisions(readDecisions(v.getMissingGapDecisionsJson()))
                .createdAt(v.getCreatedAt() != null ? v.getCreatedAt().toString() : null)
                .build();
    }

    private String buildDefaultVersionTitle(String jobTitle, String company) {
        String title = (jobTitle != null && !jobTitle.isBlank()) ? jobTitle.trim() : "Target Role";
        String comp = (company != null && !company.isBlank()) ? " @ " + company.trim() : "";
        return title + comp;
    }

    private String writeJson(Object o) {
        try {
            return objectMapper.writeValueAsString(o);
        } catch (Exception e) {
            return "{}";
        }
    }

    private List<EngineDtos.GapConsentDecision> readDecisions(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
