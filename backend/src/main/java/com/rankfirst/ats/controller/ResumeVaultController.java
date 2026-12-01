package com.rankfirst.ats.controller;

import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.entity.ResumeTemplate;
import com.rankfirst.ats.entity.TailoredResumeVersion;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.security.UserPrincipal;
import com.rankfirst.ats.service.MultiFormatExportService;
import com.rankfirst.ats.service.TailoredResumeService;
import com.rankfirst.ats.service.TemplateCatalogService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/resumes")
@RequiredArgsConstructor
public class ResumeVaultController {

    private final TailoredResumeService tailoredResumeService;
    private final TemplateCatalogService templateCatalogService;
    private final MultiFormatExportService exportService;

    @Data
    public static class DirectExportRequest {
        private Long templateId;
        private String accentColor;
        private String fontFamily;
        private String density;
        private String layoutConfigJson;
        private ResumeDtos.TailoredResumeContent content;
    }

    @GetMapping
    public ResponseEntity<List<EngineDtos.TailoredResumeVersionDto>> listVersions(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(tailoredResumeService.listUserVersions(principal.getId()));
    }

    @GetMapping("/{versionId}")
    public ResponseEntity<EngineDtos.TailoredResumeVersionDto> getVersion(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long versionId) {
        return ResponseEntity.ok(tailoredResumeService.getUserVersion(principal.getId(), versionId));
    }

    @DeleteMapping("/{versionId}")
    public ResponseEntity<Void> deleteVersion(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long versionId) {
        tailoredResumeService.deleteVersion(principal.getId(), versionId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{versionId}/export/{format}")
    public ResponseEntity<byte[]> exportSavedVersion(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long versionId,
            @PathVariable String format) {

        TailoredResumeVersion entity = tailoredResumeService.getEntityForUser(principal.getId(), versionId);
        ResumeDtos.TailoredResumeContent content = tailoredResumeService.parseContent(entity.getTailoredContentJson());
        ResumeTemplate template = templateCatalogService.getTemplateById(entity.getTemplateId());
        String baseName = sanitizeFilename(entity.getVersionTitle());
        return buildExportResponse(format, content, template, baseName);
    }

    @PostMapping("/preview-export/{format}")
    public ResponseEntity<byte[]> exportLivePreview(
            @PathVariable String format,
            @RequestBody DirectExportRequest request) {

        ResumeTemplate baseTemplate = request.getTemplateId() != null
                ? templateCatalogService.getTemplateById(request.getTemplateId())
                : templateCatalogService.getDefaultTemplate();
        ResumeTemplate template = ResumeTemplate.builder()
                .id(baseTemplate.getId())
                .templateCode(baseTemplate.getTemplateCode())
                .name(baseTemplate.getName())
                .category(baseTemplate.getCategory())
                .atsScoreGuarantee(baseTemplate.getAtsScoreGuarantee())
                .fontFamily(request.getFontFamily() != null && !request.getFontFamily().isBlank()
                        ? request.getFontFamily() : baseTemplate.getFontFamily())
                .accentColor(request.getAccentColor() != null && !request.getAccentColor().isBlank()
                        ? request.getAccentColor() : baseTemplate.getAccentColor())
                .layoutConfigJson(request.getLayoutConfigJson() != null && !request.getLayoutConfigJson().isBlank()
                        ? request.getLayoutConfigJson() : baseTemplate.getLayoutConfigJson())
                .build();
        ResumeDtos.TailoredResumeContent content = request.getContent() != null
                ? request.getContent()
                : new ResumeDtos.TailoredResumeContent();
        String name = (content.getPersonalInfo() != null && content.getPersonalInfo().getFullName() != null)
                ? sanitizeFilename(content.getPersonalInfo().getFullName() + "-Resume")
                : "RankFirst-Resume";
        return buildExportResponse(format, content, template, name);
    }

    private ResponseEntity<byte[]> buildExportResponse(
            String format,
            ResumeDtos.TailoredResumeContent content,
            ResumeTemplate template,
            String baseName) {

        String fmt = format.toLowerCase(Locale.ROOT);
        byte[] bytes;
        MediaType mediaType;
        String ext;

        switch (fmt) {
            case "pdf" -> {
                bytes = exportService.exportPdf(content, template);
                mediaType = MediaType.APPLICATION_PDF;
                ext = "pdf";
            }
            case "docx" -> {
                bytes = exportService.exportDocx(content, template);
                mediaType = MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
                ext = "docx";
            }
            case "txt" -> {
                bytes = exportService.exportPlainText(content);
                mediaType = MediaType.TEXT_PLAIN;
                ext = "txt";
            }
            case "tex" -> {
                bytes = exportService.exportLatex(content);
                mediaType = MediaType.TEXT_PLAIN;
                ext = "tex";
            }
            case "json" -> {
                bytes = exportService.exportJsonResume(content);
                mediaType = MediaType.APPLICATION_JSON;
                ext = "json";
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_EXPORT_FORMAT",
                    "Supported export formats: pdf, docx, txt, tex, json");
        }

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + baseName + "." + ext + "\"")
                .contentType(mediaType)
                .body(bytes);
    }

    private String sanitizeFilename(String s) {
        if (s == null || s.isBlank()) return "RankFirst-Resume";
        return s.replaceAll("[^a-zA-Z0-9._-]+", "-").replaceAll("^-+|-+$", "");
    }
}
