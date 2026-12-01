package com.rankfirst.ats.repository;

import com.rankfirst.ats.entity.TailoredResumeVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TailoredResumeVersionRepository extends JpaRepository<TailoredResumeVersion, Long> {
    List<TailoredResumeVersion> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<TailoredResumeVersion> findByIdAndUserId(Long id, Long userId);
}
