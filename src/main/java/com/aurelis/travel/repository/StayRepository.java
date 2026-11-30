package com.aurelis.travel.repository;

import com.aurelis.travel.entity.Stay;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StayRepository extends JpaRepository<Stay, Long> {

    Page<Stay> findByTravelRequest_IdOrderByCheckinUtcAsc(Long travelRequestId, Pageable pageable);
    Page<Stay> findByTravelRequest_IdAndActiveTrueOrderByCheckinUtcAsc(Long travelRequestId, Pageable pageable);
    java.util.List<Stay> findByTravelRequest_IdAndActiveTrueOrderByCheckinUtcAsc(Long travelRequestId);
}
