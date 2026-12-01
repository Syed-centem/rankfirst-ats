package com.rankfirst.ats.service;

import com.rankfirst.ats.entity.ResumeTemplate;
import com.rankfirst.ats.exception.ApiException;
import com.rankfirst.ats.repository.ResumeTemplateRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class TemplateCatalogService {

    private final ResumeTemplateRepository templateRepository;

    public List<ResumeTemplate> listTemplates(String category) {
        List<ResumeTemplate> list = (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category))
                ? templateRepository.findByCategoryOrderByTemplateCodeAsc(category)
                : templateRepository.findAllByOrderByTemplateCodeAsc();
        return list.stream()
                .sorted(Comparator.comparingInt(t -> parseCodeNumber(t.getTemplateCode())))
                .toList();
    }

    private int parseCodeNumber(String code) {
        if (code == null) return Integer.MAX_VALUE;
        try {
            return Integer.parseInt(code.replaceAll("[^0-9]", ""));
        } catch (NumberFormatException e) {
            return Integer.MAX_VALUE;
        }
    }

    public ResumeTemplate getTemplateById(Long id) {
        return templateRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TEMPLATE_NOT_FOUND", "Resume template not found."));
    }

    public ResumeTemplate getDefaultTemplate() {
        return templateRepository.findByTemplateCode("TPL-01")
                .orElseGet(() -> templateRepository.findAllByOrderByTemplateCodeAsc().stream()
                        .findFirst()
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NO_TEMPLATES", "No templates seeded")));
    }
}
