package com.aurelis.travel.repository;
import com.aurelis.travel.entity.TravelItineraryVersion; import org.springframework.data.jpa.repository.JpaRepository;
public interface TravelItineraryVersionRepository extends JpaRepository<TravelItineraryVersion,Long> { long countByTravelRequest_Id(Long id); java.util.List<TravelItineraryVersion> findByTravelRequest_IdOrderByRevisionAsc(Long id); }
