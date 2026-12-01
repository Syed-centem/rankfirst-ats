package com.rankfirst.ats.repository;

import com.rankfirst.ats.entity.ResumeTemplate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ResumeTemplateRepository extends JpaRepository<ResumeTemplate, Long> {
    Optional<ResumeTemplate> findByTemplateCode(String templateCode);
    List<ResumeTemplate> findByCategoryOrderByTemplateCodeAsc(String category);
    List<ResumeTemplate> findAllByOrderByTemplateCodeAsc();
}
