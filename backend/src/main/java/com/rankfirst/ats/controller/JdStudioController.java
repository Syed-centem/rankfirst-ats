package com.rankfirst.ats.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.engine.JdGapConsentEngine;
import com.rankfirst.ats.security.UserPrincipal;
import com.rankfirst.ats.service.MasterProfileService;
import com.rankfirst.ats.service.TailoredResumeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/jd")
@RequiredArgsConstructor
public class JdStudioController {

    private final JdGapConsentEngine jdGapConsentEngine;
    private final MasterProfileService masterProfileService;
    private final TailoredResumeService tailoredResumeService;
    private final ObjectMapper objectMapper;

    @PostMapping("/analyze")
    public ResponseEntity<EngineDtos.JdAnalysisResponse> analyzeJd(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody EngineDtos.JdAnalyzeRequest request) {

        ResumeDtos.MasterProfileDto profile = resolveProfile(principal, request.getGuestProfile());
        return ResponseEntity.ok(jdGapConsentEngine.analyze(request, profile));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<EngineDtos.JdAnalysisResponse> uploadAndAnalyzeJd(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "targetJobTitle", required = false) String targetJobTitle,
            @RequestParam(value = "targetCompany", required = false) String targetCompany,
            @RequestParam(value = "experienceLevel", required = false) String experienceLevel,
            @RequestParam(value = "guestProfileJson", required = false) String guestProfileJson) {

        String extractedJdText = jdGapConsentEngine.extractJdTextFromFile(file);
        ResumeDtos.MasterProfileDto guestProfile = parseGuestProfile(guestProfileJson);
        ResumeDtos.MasterProfileDto profile = resolveProfile(principal, guestProfile);

        EngineDtos.JdAnalyzeRequest req = new EngineDtos.JdAnalyzeRequest(
                targetJobTitle,
                targetCompany,
                extractedJdText,
                "UPLOADED_FILE",
                experienceLevel,
                guestProfile
        );
        return ResponseEntity.ok(jdGapConsentEngine.analyze(req, profile));
    }

    @PostMapping("/build")
    public ResponseEntity<EngineDtos.TailorBuildResponse> buildTailoredResume(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody EngineDtos.TailorBuildRequest request) {

        Long userId = principal != null ? principal.getId() : null;
        return ResponseEntity.ok(tailoredResumeService.buildAndOptionallySave(userId, request));
    }

    private ResumeDtos.MasterProfileDto resolveProfile(UserPrincipal principal, ResumeDtos.MasterProfileDto guestProfile) {
        if (principal != null) {
            return masterProfileService.getProfile(principal.getId());
        }
        return guestProfile != null ? guestProfile : new ResumeDtos.MasterProfileDto();
    }

    private ResumeDtos.MasterProfileDto parseGuestProfile(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, ResumeDtos.MasterProfileDto.class);
        } catch (Exception e) {
            return null;
        }
    }
}
