package com.platform.contest.repository;

import com.platform.contest.entity.Contest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.UUID;

@Repository
public interface ContestRepository extends JpaRepository<Contest, UUID> {

    Page<Contest> findByStatus(String status, Pageable pageable);

    Page<Contest> findByCategoryAndStatus(String category, String status, Pageable pageable);

    @Query("SELECT c FROM Contest c WHERE c.status = 'APPROVED' " +
           "AND (:category IS NULL OR c.category = :category) " +
           "AND (:beforeDeadline IS NULL OR c.deadline <= :beforeDeadline) " +
           "ORDER BY c.createdAt DESC")
    Page<Contest> findApprovedWithFilters(
            @Param("category") String category,
            @Param("beforeDeadline") LocalDate beforeDeadline,
            Pageable pageable);

    Page<Contest> findByStatusIn(java.util.List<String> statuses, Pageable pageable);
}
