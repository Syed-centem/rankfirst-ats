package com.rankfirst.ats.repository;

import com.rankfirst.ats.entity.RoleGuide;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RoleGuideRepository extends JpaRepository<RoleGuide, Long> {
    Optional<RoleGuide> findByRoleNameIgnoreCase(String roleName);
    List<RoleGuide> findAllByOrderByRoleNameAsc();
}
