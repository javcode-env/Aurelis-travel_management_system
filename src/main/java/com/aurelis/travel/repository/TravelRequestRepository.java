package com.aurelis.travel.repository;

import com.aurelis.travel.entity.TravelRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface TravelRequestRepository extends JpaRepository<TravelRequest, Long> {

    Page<TravelRequest> findByEmployee_Id(Long employeeId, Pageable pageable);

    Page<TravelRequest> findByStatus(String status, Pageable pageable);

    Page<TravelRequest> findByEmployee_IdAndStatus(Long employeeId, String status, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from TravelRequest r where r.id = :id")
    Optional<TravelRequest> findByIdForUpdate(@Param("id") Long id);

    @Query("select r from TravelRequest r where r.employee.managerUser.id = :managerId and r.status in :statuses")
    Page<TravelRequest> findTeamRequests(@Param("managerId") Long managerId, @Param("statuses") java.util.Collection<String> statuses, Pageable pageable);
}
