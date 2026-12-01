package com.rankfirst.ats.controller;

import com.rankfirst.ats.entity.JobApplication;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.repository.JobApplicationRepository;
import com.rankfirst.ats.security.InputSanitizer;
import com.rankfirst.ats.security.UserPrincipal;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/applications")
@RequiredArgsConstructor
public class KanbanController {

    private final JobApplicationRepository appRepo;
    private final InputSanitizer sanitizer;
    private static final Set<String> VALID_STATUSES = Set.of("SAVED", "APPLIED", "INTERVIEWING", "OFFER");

    @Data
    public static class ApplicationRequest {
        private String company;
        private String roleTitle;
        private String status;
        private Long resumeVersionId;
        private String resumeVersionTitle;
        private String coverLetterText;
        private String notes;
        private String appliedDate;
    }

    @GetMapping
    public ResponseEntity<List<JobApplication>> list(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(appRepo.findByUserIdOrderByUpdatedAtDesc(principal.getId()));
    }

    @PostMapping
    public ResponseEntity<JobApplication> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody ApplicationRequest req) {
        String company = sanitizer.cleanText(req.getCompany());
        String role = sanitizer.cleanText(req.getRoleTitle());
        if (company.isBlank() || role.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_APPLICATION", "Company and Role Title are required.");
        }
        String status = normalizeStatus(req.getStatus());

        JobApplication saved = appRepo.save(JobApplication.builder()
                .userId(principal.getId())
                .company(company)
                .roleTitle(role)
                .status(status)
                .resumeVersionId(req.getResumeVersionId())
                .resumeVersionTitle(sanitizer.cleanText(req.getResumeVersionTitle()))
                .coverLetterText(sanitizer.cleanText(req.getCoverLetterText()))
                .notes(sanitizer.cleanText(req.getNotes()))
                .appliedDate(sanitizer.cleanText(req.getAppliedDate()))
                .build());
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<JobApplication> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody ApplicationRequest req) {
        JobApplication app = appRepo.findByIdAndUserId(id, principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "APPLICATION_NOT_FOUND", "Job application not found."));
        if (req.getStatus() != null) app.setStatus(normalizeStatus(req.getStatus()));
        if (req.getCompany() != null && !req.getCompany().isBlank()) app.setCompany(sanitizer.cleanText(req.getCompany()));
        if (req.getRoleTitle() != null && !req.getRoleTitle().isBlank()) app.setRoleTitle(sanitizer.cleanText(req.getRoleTitle()));
        if (req.getNotes() != null) app.setNotes(sanitizer.cleanText(req.getNotes()));
        if (req.getCoverLetterText() != null) app.setCoverLetterText(sanitizer.cleanText(req.getCoverLetterText()));
        if (req.getResumeVersionId() != null) app.setResumeVersionId(req.getResumeVersionId());
        if (req.getResumeVersionTitle() != null) app.setResumeVersionTitle(sanitizer.cleanText(req.getResumeVersionTitle()));
        if (req.getAppliedDate() != null) app.setAppliedDate(sanitizer.cleanText(req.getAppliedDate()));

        return ResponseEntity.ok(appRepo.save(app));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        JobApplication app = appRepo.findByIdAndUserId(id, principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "APPLICATION_NOT_FOUND", "Job application not found."));
        appRepo.delete(app);
        return ResponseEntity.noContent().build();
    }

    private String normalizeStatus(String s) {
        if (s == null) return "SAVED";
        String up = s.trim().toUpperCase();
        return VALID_STATUSES.contains(up) ? up : "SAVED";
    }
}
