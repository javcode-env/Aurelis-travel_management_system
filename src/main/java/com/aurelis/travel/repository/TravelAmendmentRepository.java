package com.aurelis.travel.repository;
import com.aurelis.travel.entity.TravelAmendment; import jakarta.persistence.LockModeType; import org.springframework.data.jpa.repository.*; import org.springframework.data.repository.query.Param; import java.util.*;
public interface TravelAmendmentRepository extends JpaRepository<TravelAmendment,Long> {
 @Lock(LockModeType.PESSIMISTIC_WRITE) @Query("select a from TravelAmendment a where a.id=:id") Optional<TravelAmendment> findByIdForUpdate(@Param("id") Long id);
 List<TravelAmendment> findByTravelRequest_IdOrderByCreatedAtDesc(Long requestId);
 boolean existsByTravelRequest_IdAndStatusIn(Long requestId,Collection<String> statuses);
 List<TravelAmendment> findByStatusOrderByCreatedAtAsc(String status);
}
