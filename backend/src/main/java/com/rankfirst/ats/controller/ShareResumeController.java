package com.rankfirst.ats.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.entity.ResumeTemplate;
import com.rankfirst.ats.entity.SharedResume;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.repository.SharedResumeRepository;
import com.rankfirst.ats.security.InputSanitizer;
import com.rankfirst.ats.security.UserPrincipal;
import com.rankfirst.ats.service.MultiFormatExportService;
import com.rankfirst.ats.service.TemplateCatalogService;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

@RestController
@RequiredArgsConstructor
public class ShareResumeController {

    private final SharedResumeRepository sharedRepo;
    private final ObjectMapper objectMapper;
    private final MultiFormatExportService exportService;
    private final TemplateCatalogService templateCatalogService;
    private final InputSanitizer sanitizer;
    private static final SecureRandom RANDOM = new SecureRandom();

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PublishShareRequest {
        private String title;
        private String templateCode;
        private String templateConfigJson;
        private ResumeDtos.TailoredResumeContent content;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SharedResumeDto {
        private Long id;
        private String slug;
        private String title;
        private String templateCode;
        private String templateConfigJson;
        private ResumeDtos.TailoredResumeContent content;
        private long viewCount;
        private long downloadCount;
        private String lastViewedAt;
        private boolean active;
        private String createdAt;
    }

    @GetMapping("/api/share")
    public ResponseEntity<List<SharedResumeDto>> listMyShared(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(sharedRepo.findByUserIdOrderByUpdatedAtDesc(principal.getId()).stream()
                .map(this::toDto)
                .toList());
    }

    @PostMapping("/api/share")
    public ResponseEntity<SharedResumeDto> publish(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody PublishShareRequest req) {
        if (principal == null || !principal.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED", "Verified account required to publish shareable links.");
        }
        String nameBase = (req.getContent() != null && req.getContent().getPersonalInfo() != null
                && req.getContent().getPersonalInfo().getFullName() != null)
                ? req.getContent().getPersonalInfo().getFullName()
                : "candidate";
        String slugBase = nameBase.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        if (slugBase.isBlank()) slugBase = "resume";
        String slug = slugBase + "-" + Integer.toString(1000 + RANDOM.nextInt(9000));
        while (sharedRepo.existsBySlug(slug)) {
            slug = slugBase + "-" + Integer.toString(1000 + RANDOM.nextInt(9000));
        }

        String contentJson;
        try {
            contentJson = objectMapper.writeValueAsString(req.getContent());
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONTENT", "Could not serialize resume content.");
        }

        SharedResume saved = sharedRepo.save(SharedResume.builder()
                .userId(principal.getId())
                .slug(slug)
                .title(sanitizer.cleanText(req.getTitle() != null && !req.getTitle().isBlank()
                        ? req.getTitle() : nameBase + " — Live Resume"))
                .templateCode(req.getTemplateCode() != null ? req.getTemplateCode() : "TPL-01")
                .templateConfigJson(req.getTemplateConfigJson())
                .contentJson(contentJson)
                .active(true)
                .build());

        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(saved));
    }

    @DeleteMapping("/api/share/{id}")
    public ResponseEntity<Void> revoke(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        SharedResume sr = sharedRepo.findByIdAndUserId(id, principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Shared resume not found."));
        sharedRepo.delete(sr);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/public/resume/{slug}")
    public ResponseEntity<SharedResumeDto> getPublicResume(@PathVariable String slug) {
        SharedResume sr = sharedRepo.findBySlugAndActiveTrue(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SHARED_RESUME_NOT_FOUND", "This shared resume link does not exist or was revoked."));
        sr.setViewCount(sr.getViewCount() + 1);
        sr.setLastViewedAt(Instant.now());
        sharedRepo.save(sr);
        return ResponseEntity.ok(toDto(sr));
    }

    @GetMapping("/api/public/resume/{slug}/download")
    public ResponseEntity<byte[]> downloadPublicPdf(@PathVariable String slug) {
        SharedResume sr = sharedRepo.findBySlugAndActiveTrue(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SHARED_RESUME_NOT_FOUND", "Shared resume not found."));
        sr.setDownloadCount(sr.getDownloadCount() + 1);
        sharedRepo.save(sr);

        ResumeDtos.TailoredResumeContent content = parseContent(sr.getContentJson());
        ResumeTemplate tpl = templateCatalogService.getDefaultTemplate();
        byte[] pdf = exportService.exportPdf(content, tpl);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + slug + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }

    private SharedResumeDto toDto(SharedResume sr) {
        return SharedResumeDto.builder()
                .id(sr.getId())
                .slug(sr.getSlug())
                .title(sr.getTitle())
                .templateCode(sr.getTemplateCode())
                .templateConfigJson(sr.getTemplateConfigJson())
                .content(parseContent(sr.getContentJson()))
                .viewCount(sr.getViewCount())
                .downloadCount(sr.getDownloadCount())
                .lastViewedAt(sr.getLastViewedAt() != null ? sr.getLastViewedAt().toString() : null)
                .active(sr.isActive())
                .createdAt(sr.getCreatedAt() != null ? sr.getCreatedAt().toString() : null)
                .build();
    }

    private ResumeDtos.TailoredResumeContent parseContent(String json) {
        try {
            return objectMapper.readValue(json, ResumeDtos.TailoredResumeContent.class);
        } catch (Exception e) {
            return new ResumeDtos.TailoredResumeContent();
        }
    }
}
