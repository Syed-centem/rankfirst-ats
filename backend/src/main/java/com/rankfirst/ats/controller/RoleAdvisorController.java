package com.rankfirst.ats.controller;

import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.engine.RoleAdvisorEngine;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/roles")
@RequiredArgsConstructor
public class RoleAdvisorController {

    private final RoleAdvisorEngine roleAdvisorEngine;

    @GetMapping
    public ResponseEntity<List<EngineDtos.RoleBlueprintResponse>> listRoleGuides() {
        return ResponseEntity.ok(roleAdvisorEngine.listAllRoleGuides());
    }

    @PostMapping("/blueprint")
    public ResponseEntity<EngineDtos.RoleBlueprintResponse> getBlueprint(
            @Valid @RequestBody EngineDtos.RoleBlueprintRequest request) {
        return ResponseEntity.ok(roleAdvisorEngine.advise(request.getTargetRole(), request.getExperienceLevel()));
    }
}
