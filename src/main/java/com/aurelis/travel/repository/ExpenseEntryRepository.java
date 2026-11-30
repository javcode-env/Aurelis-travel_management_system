package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ExpenseEntry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ExpenseEntryRepository extends JpaRepository<ExpenseEntry, Long> {

    Page<ExpenseEntry> findByClaim_IdOrderByExpenseDateAsc(Long claimId, Pageable pageable);

    boolean existsByClaim_Id(Long claimId);
}
