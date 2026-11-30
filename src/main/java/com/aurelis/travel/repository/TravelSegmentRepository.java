package com.aurelis.travel.repository;

import com.aurelis.travel.entity.TravelSegment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TravelSegmentRepository extends JpaRepository<TravelSegment, Long> {

    Page<TravelSegment> findByTravelRequest_IdOrderByDepartureUtcAsc(Long travelRequestId, Pageable pageable);
    Page<TravelSegment> findByTravelRequest_IdAndActiveTrueOrderByDepartureUtcAsc(Long travelRequestId, Pageable pageable);
    java.util.List<TravelSegment> findByTravelRequest_IdAndActiveTrueOrderByDepartureUtcAsc(Long travelRequestId);
}
