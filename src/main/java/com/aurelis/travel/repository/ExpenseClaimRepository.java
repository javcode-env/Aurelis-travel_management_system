package com.aurelis.travel.repository;

import com.aurelis.travel.entity.ExpenseClaim;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ExpenseClaimRepository extends JpaRepository<ExpenseClaim, Long> {

    Optional<ExpenseClaim> findByTravelRequest_Id(Long travelRequestId);

    Page<ExpenseClaim> findByStatus(String status, Pageable pageable);

    Page<ExpenseClaim> findByTravelRequest_Employee_IdOrderBySubmittedAtDesc(Long employeeId, Pageable pageable);

    Page<ExpenseClaim> findByStatusOrderBySubmittedAtAsc(String status, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from ExpenseClaim c where c.id = :id")
    Optional<ExpenseClaim> findByIdForUpdate(@Param("id") Long id);
}
