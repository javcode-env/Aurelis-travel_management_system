package com.aurelis.travel.repository;

import com.aurelis.travel.entity.Reimbursement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ReimbursementRepository extends JpaRepository<Reimbursement, Long> {

    Optional<Reimbursement> findByClaim_Id(Long claimId);

    Page<Reimbursement> findByActor_IdOrderByReimbursementDateDesc(Long actorId, Pageable pageable);

    Page<Reimbursement> findByClaim_TravelRequest_Employee_IdOrderByReimbursementDateDesc(Long employeeId, Pageable pageable);

    Page<Reimbursement> findAllByOrderByReimbursementDateDesc(Pageable pageable);
}
