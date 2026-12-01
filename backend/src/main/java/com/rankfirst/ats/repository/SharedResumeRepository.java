package com.rankfirst.ats.repository;

import com.rankfirst.ats.entity.SharedResume;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SharedResumeRepository extends JpaRepository<SharedResume, Long> {
    Optional<SharedResume> findBySlugAndActiveTrue(String slug);
    Optional<SharedResume> findByIdAndUserId(Long id, Long userId);
    List<SharedResume> findByUserIdOrderByUpdatedAtDesc(Long userId);
    boolean existsBySlug(String slug);
}
