package com.rankfirst.ats.repository;

import com.rankfirst.ats.entity.MasterProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MasterProfileRepository extends JpaRepository<MasterProfile, Long> {
    Optional<MasterProfile> findByUserId(Long userId);
}
