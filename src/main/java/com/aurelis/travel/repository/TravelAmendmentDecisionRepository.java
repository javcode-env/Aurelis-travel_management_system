package com.aurelis.travel.repository;
import com.aurelis.travel.entity.TravelAmendmentDecision; import org.springframework.data.jpa.repository.JpaRepository; import java.util.List;
public interface TravelAmendmentDecisionRepository extends JpaRepository<TravelAmendmentDecision,Long> { List<TravelAmendmentDecision> findByAmendment_IdOrderByDecidedAtAsc(Long id); }
