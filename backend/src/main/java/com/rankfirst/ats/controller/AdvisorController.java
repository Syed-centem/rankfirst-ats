package com.rankfirst.ats.controller;

import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.engine.AtsParserSimulatorEngine;
import com.rankfirst.ats.engine.BulletImpactEngine;
import com.rankfirst.ats.engine.OutreachGeneratorEngine;
import com.rankfirst.ats.security.UserPrincipal;
import com.rankfirst.ats.service.MasterProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/advisor")
@RequiredArgsConstructor
public class AdvisorController {

    private final BulletImpactEngine bulletImpactEngine;
    private final AtsParserSimulatorEngine simulatorEngine;
    private final OutreachGeneratorEngine outreachEngine;
    private final MasterProfileService masterProfileService;

    @PostMapping("/rewrite-bullet")
    public ResponseEntity<BulletImpactEngine.BulletRewriteResponse> rewriteBullet(
            @RequestBody BulletImpactEngine.BulletRewriteRequest request) {
        return ResponseEntity.ok(bulletImpactEngine.rewrite(request));
    }

    @PostMapping("/simulate-ats")
    public ResponseEntity<AtsParserSimulatorEngine.AtsSimulationResponse> simulateAts(
            @RequestBody ResumeDtos.TailoredResumeContent content) {
        return ResponseEntity.ok(simulatorEngine.simulate(content));
    }

    @PostMapping("/generate-outreach")
    public ResponseEntity<OutreachGeneratorEngine.OutreachResponse> generateOutreach(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody OutreachGeneratorEngine.OutreachRequest request) {
        if (principal != null && (request.getProfile() == null || request.getProfile().getPersonalInfo() == null)) {
            request.setProfile(masterProfileService.getProfile(principal.getId()));
        }
        return ResponseEntity.ok(outreachEngine.generate(request));
    }
}
