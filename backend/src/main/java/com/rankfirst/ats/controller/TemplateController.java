package com.rankfirst.ats.controller;

import com.rankfirst.ats.entity.ResumeTemplate;
import com.rankfirst.ats.service.TemplateCatalogService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/templates")
@RequiredArgsConstructor
public class TemplateController {

    private final TemplateCatalogService templateCatalogService;

    @GetMapping
    public ResponseEntity<List<ResumeTemplate>> listTemplates(
            @RequestParam(value = "category", required = false) String category) {
        return ResponseEntity.ok(templateCatalogService.listTemplates(category));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ResumeTemplate> getTemplate(@PathVariable Long id) {
        return ResponseEntity.ok(templateCatalogService.getTemplateById(id));
    }
}
