package com.rankfirst.ats.controller;

import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.security.UserPrincipal;
import com.rankfirst.ats.service.MasterProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
public class MasterProfileController {

    private final MasterProfileService masterProfileService;

    @GetMapping
    public ResponseEntity<ResumeDtos.MasterProfileDto> getProfile(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null || !principal.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED", "Verified email account required.");
        }
        return ResponseEntity.ok(masterProfileService.getProfile(principal.getId()));
    }

    @PutMapping
    public ResponseEntity<ResumeDtos.MasterProfileDto> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody ResumeDtos.MasterProfileDto profileDto) {
        if (principal == null || !principal.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED", "Please verify your email before saving your resume profile.");
        }
        return ResponseEntity.ok(masterProfileService.saveProfile(principal.getId(), profileDto));
    }
}
