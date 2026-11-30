package com.aurelis.travel.dto.travel;
import java.time.LocalDateTime; import java.util.List;
public record TravelAmendmentResponse(Long id,Long travelRequestId,Long createdById,String status,String reason,Long baseRequestVersion,TravelAmendmentSnapshot proposedItinerary,LocalDateTime createdAt,LocalDateTime updatedAt,LocalDateTime submittedAt,List<Decision> decisions) {
 public record Decision(String stage,String decision,Long actorId,String reason,LocalDateTime decidedAt){}
}
