package com.aurelis.travel.service.travel;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.aurelis.travel.dto.travel.*;
import com.aurelis.travel.common.ConflictException;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.exception.*;
import com.aurelis.travel.repository.*;
import com.aurelis.travel.service.audit.AuditService;
import com.aurelis.travel.service.common.ServiceSecurityContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*; import java.util.*;

@Service
public class TravelAmendmentService {
 private static final Set<String> OPEN=Set.of("DRAFT","PENDING_MANAGER_APPROVAL","PENDING_ADMIN_APPROVAL");
 private final TravelAmendmentRepository amendments; private final TravelAmendmentDecisionRepository decisions;
 private final TravelItineraryVersionRepository versions; private final TravelRequestRepository requests;
 private final AppUserRepository users; private final ApprovalStepRepository approvals;
 private final TravelSegmentRepository segments; private final StayRepository stays;
 private final ExpenseClaimRepository claims; private final ExpenseEntryRepository entries;
 private final ServiceSecurityContext security; private final AuditService audit; private final ObjectMapper json=JsonMapper.builder().addModule(new JavaTimeModule()).build();
 public TravelAmendmentService(TravelAmendmentRepository amendments,TravelAmendmentDecisionRepository decisions,
  TravelItineraryVersionRepository versions,TravelRequestRepository requests,AppUserRepository users,ApprovalStepRepository approvals,
  TravelSegmentRepository segments,StayRepository stays,ExpenseClaimRepository claims,ExpenseEntryRepository entries,
  ServiceSecurityContext security,AuditService audit){
  this.amendments=amendments;this.decisions=decisions;this.versions=versions;this.requests=requests;this.users=users;this.approvals=approvals;
  this.segments=segments;this.stays=stays;this.claims=claims;this.entries=entries;this.security=security;this.audit=audit;
 }
 @Transactional public TravelAmendmentResponse create(Long requestId,TravelAmendmentCreateRequest input){
  security.requireEmployee(); Long actor=security.requireActorId(); TravelRequest r=requests.findByIdForUpdate(requestId).orElseThrow(()->new ResourceNotFoundException("Travel request",requestId));
  requireOwner(r,actor); requireAmendable(r); if(amendments.existsByTravelRequest_IdAndStatusIn(requestId,OPEN))throw new ConflictException("A draft or pending amendment already exists for this request");
  validate(input.proposedItinerary()); LocalDateTime now=LocalDateTime.now(); String snapshot=write(input.proposedItinerary());
  ensureBaseline(r,actor,now);
  TravelAmendment a=amendments.save(TravelAmendment.draft(r,users.findById(actor).orElseThrow(()->new ResourceNotFoundException("User",actor)),input.reason().trim(),(long)currentRevision(r),snapshot,now));
  audit.recordCurrentActor("TRAVEL_AMENDMENT_CREATED","travel_amendment",a.getId(),null,"DRAFT",details(requestId,"CREATE"),null); return response(a);
 }
 @Transactional(readOnly=true) public List<TravelAmendmentResponse> list(Long requestId){
  Long actor=security.requireActorId(); TravelRequest r=requests.findById(requestId).orElseThrow(()->new ResourceNotFoundException("Travel request",requestId));requireOwner(r,actor);
  return amendments.findByTravelRequest_IdOrderByCreatedAtDesc(requestId).stream().map(this::response).toList();
 }
 @Transactional(readOnly=true) public List<TravelItineraryVersionResponse> itineraryHistory(Long requestId){
  Long actor=security.requireActorId();TravelRequest r=requests.findById(requestId).orElseThrow(()->new ResourceNotFoundException("Travel request",requestId));
  if(!actor.equals(r.getEmployee().getId()))security.requireAdministrator();
  return versions.findByTravelRequest_IdOrderByRevisionAsc(requestId).stream().map(v->new TravelItineraryVersionResponse(v.getId(),requestId,v.getRevision(),v.getAmendment()==null?null:v.getAmendment().getId(),readSnapshot(v.getSnapshot()),v.getCreatedBy().getId(),v.getCreatedAt())).toList();
 }
 @Transactional(readOnly=true) public TravelAmendmentResponse get(Long id){TravelAmendment a=find(id);authorizeRead(a);return response(a);}
 @Transactional public TravelAmendmentResponse update(Long id,TravelAmendmentUpdateRequest input){
  TravelAmendment a=lock(id); requireOwner(a.getTravelRequest(),security.requireActorId()); if(!"DRAFT".equals(a.getStatus()))throw new BusinessRuleException("Only a draft amendment can be edited");
  validate(input.proposedItinerary()); a.setReason(input.reason().trim()); a.setProposedSnapshot(write(input.proposedItinerary()));a.setUpdatedAt(LocalDateTime.now());
  audit.recordCurrentActor("TRAVEL_AMENDMENT_UPDATED","travel_amendment",id,"DRAFT","DRAFT",details(a.getTravelRequest().getId(),"UPDATE"),null); return response(a);
 }
 @Transactional public TravelAmendmentResponse submit(Long id){
  TravelAmendment initial=find(id); TravelRequest r=requests.findByIdForUpdate(initial.getTravelRequest().getId()).orElseThrow(()->new ResourceNotFoundException("Travel request",initial.getTravelRequest().getId()));TravelAmendment a=lock(id);
  requireOwner(r,security.requireActorId()); requireAmendable(r); if(!"DRAFT".equals(a.getStatus()))throw new BusinessRuleException("Only draft amendments can be submitted");
  if(a.getBaseRequestVersion()!=currentRevision(r))throw new ConflictException("Effective itinerary changed; create a new amendment against the latest version");
  if(r.getEmployee().getManagerUser()==null||!Boolean.TRUE.equals(r.getEmployee().getManagerUser().getActive()))throw new BusinessRuleException("An active assigned Manager is required");
  validate(readSnapshot(a)); a.setStatus("PENDING_MANAGER_APPROVAL");a.setSubmittedAt(LocalDateTime.now());a.setUpdatedAt(a.getSubmittedAt());
  audit.recordCurrentActor("TRAVEL_AMENDMENT_SUBMITTED","travel_amendment",id,"DRAFT",a.getStatus(),details(r.getId(),"SUBMIT"),null);return response(a);
 }
 @Transactional public TravelAmendmentResponse cancel(Long id){TravelAmendment a=lock(id);requireOwner(a.getTravelRequest(),security.requireActorId());if(!"DRAFT".equals(a.getStatus()))throw new BusinessRuleException("Only an unsubmitted draft amendment can be cancelled");a.setStatus("CANCELLED");a.setUpdatedAt(LocalDateTime.now());audit.recordCurrentActor("TRAVEL_AMENDMENT_CANCELLED","travel_amendment",id,"DRAFT","CANCELLED",details(a.getTravelRequest().getId(),"CANCEL"),null);return response(a);}
 @Transactional(readOnly=true) public List<TravelAmendmentResponse> managerQueue(){security.requireManager();Long actor=security.requireActorId();return amendments.findByStatusOrderByCreatedAtAsc("PENDING_MANAGER_APPROVAL").stream().filter(a->managerAssigned(a,actor)).map(this::response).toList();}
 @Transactional(readOnly=true) public List<TravelAmendmentResponse> adminQueue(){security.requireAdministrator();return amendments.findByStatusOrderByCreatedAtAsc("PENDING_ADMIN_APPROVAL").stream().map(this::response).toList();}
 @Transactional public TravelAmendmentResponse managerDecision(Long id,TravelAmendmentDecisionRequest input){security.requireManager();return decide(id,"MANAGER",input);}
 @Transactional public TravelAmendmentResponse adminDecision(Long id,TravelAmendmentDecisionRequest input){security.requireAdministrator();return decide(id,"ADMIN",input);}
 private TravelAmendmentResponse decide(Long id,String stage,TravelAmendmentDecisionRequest input){
  TravelAmendment initial=find(id);TravelRequest r=requests.findByIdForUpdate(initial.getTravelRequest().getId()).orElseThrow(()->new ResourceNotFoundException("Travel request",initial.getTravelRequest().getId()));
  TravelAmendment a=lock(id);Long actorId=security.requireActorId();if(actorId.equals(r.getEmployee().getId()))throw new BusinessRuleException("Employees cannot approve their own amendments");
  String expected="MANAGER".equals(stage)?"PENDING_MANAGER_APPROVAL":"PENDING_ADMIN_APPROVAL";if(!expected.equals(a.getStatus()))throw new BusinessRuleException("Amendment is not awaiting a "+stage+" decision");
  if("MANAGER".equals(stage)&&!managerAssigned(a,actorId))throw new UnauthorizedOperationException("Amendment is outside the current Manager's assigned team");
  if("ADMIN".equals(stage)&&decisions.findByAmendment_IdOrderByDecidedAtAsc(id).stream().noneMatch(d->d.getStage().equals("MANAGER")&&d.getDecision().equals("APPROVED")))throw new BusinessRuleException("Admin review requires Manager approval");
  boolean approve="APPROVE".equals(input.decision());String reason=input.reason()==null?null:input.reason().trim();if(!approve&&(reason==null||reason.isBlank()))throw new BusinessRuleException("A rejection reason is required");
  LocalDateTime now=LocalDateTime.now();String prev=a.getStatus();decisions.save(new TravelAmendmentDecision(a,stage,approve?"APPROVED":"REJECTED",users.findById(actorId).orElseThrow(()->new ResourceNotFoundException("User",actorId)),reason,now));
  a.setStatus(!approve?"REJECTED":("MANAGER".equals(stage)?"PENDING_ADMIN_APPROVAL":"APPROVED"));a.setUpdatedAt(now);
  if(approve&&"ADMIN".equals(stage)){apply(a,r,actorId,now);}
  audit.recordCurrentActor("TRAVEL_AMENDMENT_"+stage+"_"+(approve?"APPROVED":"REJECTED"),"travel_amendment",id,prev,a.getStatus(),decisionDetails(r.getId(),stage,approve?"APPROVE":"REJECT",reason),null);return response(a);
 }
 private void apply(TravelAmendment a,TravelRequest r,Long actor,LocalDateTime now){
  requireAmendable(r);if(a.getBaseRequestVersion()!=currentRevision(r))throw new ConflictException("Effective itinerary changed while amendment was under review");
  TravelAmendmentSnapshot s=readSnapshot(a);validate(s);
  for(ExpenseClaim claim:claims.findByTravelRequest_Id(r.getId()).stream().toList())for(ExpenseEntry e:entries.findByClaim_IdOrderByExpenseDateAsc(claim.getId(),org.springframework.data.domain.Pageable.unpaged()).getContent())
   if(e.getExpenseDate().isBefore(s.startDate())||e.getExpenseDate().isAfter(s.endDate()))throw new BusinessRuleException("Amendment dates cannot invalidate an existing expense entry");
  int next=currentRevision(r)+1;String jsonSnapshot=write(s);
  // Prior revisions remain immutable; append only the newly effective snapshot.
  segments.findByTravelRequest_IdAndActiveTrueOrderByDepartureUtcAsc(r.getId()).forEach(x->x.setActive(false));
  stays.findByTravelRequest_IdAndActiveTrueOrderByCheckinUtcAsc(r.getId()).forEach(x->x.setActive(false));
  for(var x:s.segments())segments.save(TravelSegment.create(r,TravelSegment.Mode.valueOf(x.mode()),x.origin().trim(),x.destination().trim(),x.departureUtc(),x.arrivalUtc(),x.bookingReference(),now));
  for(var x:s.stays())stays.save(Stay.create(r,x.propertyName().trim(),x.address().trim(),x.checkinUtc(),x.checkoutUtc(),now));
  r.setDestination(s.destination().trim());r.setPurpose(s.purpose().trim());r.setStartDate(s.startDate());r.setEndDate(s.endDate());r.setTripTimezone(s.tripTimezone());r.setEstimatedBudget(s.estimatedBudget());r.setCurrency(s.currency()==null?"INR":s.currency());r.setTravelClass(s.travelClass());r.setUpdatedAt(now);
  versions.save(new TravelItineraryVersion(r,next,a,jsonSnapshot,users.findById(actor).orElseThrow(),now));
 }
 private void ensureBaseline(TravelRequest r,Long actor,LocalDateTime now){if(versions.countByTravelRequest_Id(r.getId())==0)versions.save(new TravelItineraryVersion(r,0,null,effectiveSnapshot(r),users.findById(actor).orElseThrow(),now));}
 private int currentRevision(TravelRequest r){long count=versions.countByTravelRequest_Id(r.getId());return count==0?0:(int)count-1;}
 private String effectiveSnapshot(TravelRequest r){return write(new TravelAmendmentSnapshot(r.getDestination(),r.getPurpose(),r.getStartDate(),r.getEndDate(),r.getTripTimezone(),r.getEstimatedBudget(),r.getCurrency(),r.getTravelClass(),segments.findByTravelRequest_IdAndActiveTrueOrderByDepartureUtcAsc(r.getId()).stream().map(x->new com.aurelis.travel.dto.itinerary.TravelSegmentRequest(x.getMode().name(),x.getOrigin(),x.getDestination(),x.getDepartureUtc(),x.getArrivalUtc(),x.getBookingReference())).toList(),stays.findByTravelRequest_IdAndActiveTrueOrderByCheckinUtcAsc(r.getId()).stream().map(x->new com.aurelis.travel.dto.itinerary.StayRequest(x.getPropertyName(),x.getAddress(),x.getCheckinUtc(),x.getCheckoutUtc())).toList()));}
 private TravelAmendmentSnapshot readSnapshot(TravelAmendment a){try{return json.treeToValue(json.readTree(a.getProposedSnapshot()),TravelAmendmentSnapshot.class);}catch(Exception e){throw new BusinessRuleException("Amendment snapshot is invalid");}}
 private TravelAmendmentSnapshot readSnapshot(String snapshot){try{return json.treeToValue(json.readTree(snapshot),TravelAmendmentSnapshot.class);}catch(Exception e){throw new BusinessRuleException("Itinerary history snapshot is invalid");}}
 private String write(Object o){try{return json.writeValueAsString(o);}catch(Exception e){throw new IllegalStateException("Could not serialize itinerary snapshot",e);}}
 private void validate(TravelAmendmentSnapshot s){if(s==null||s.startDate()==null||s.endDate()==null||s.endDate().isBefore(s.startDate())||s.endDate().isBefore(LocalDate.now()))throw new BusinessRuleException("Travel amendments require valid, non-completed travel dates");if(s.destination()==null||s.destination().isBlank()||s.purpose()==null||s.purpose().isBlank()||s.segments()==null||s.stays()==null)throw new BusinessRuleException("A complete itinerary snapshot is required");try{java.time.ZoneId.of(s.tripTimezone());}catch(RuntimeException e){throw new BusinessRuleException("Invalid travel timezone");}
  var segments=s.segments();for(int i=0;i<segments.size();i++){var x=segments.get(i);try{TravelSegment.Mode.valueOf(x.mode());}catch(RuntimeException e){throw new BusinessRuleException("Unsupported travel mode");}if(x.departureUtc()==null||x.arrivalUtc()==null||!x.arrivalUtc().isAfter(x.departureUtc())||x.departureUtc().toLocalDate().isBefore(s.startDate())||x.arrivalUtc().toLocalDate().isAfter(s.endDate()))throw new BusinessRuleException("Invalid segment time range or travel dates");for(int j=0;j<i;j++){var other=segments.get(j);if(x.departureUtc().isBefore(other.arrivalUtc())&&other.departureUtc().isBefore(x.arrivalUtc()))throw new BusinessRuleException("Travel segments cannot overlap");}}
  var stays=s.stays();for(int i=0;i<stays.size();i++){var x=stays.get(i);if(x.checkinUtc()==null||x.checkoutUtc()==null||!x.checkoutUtc().isAfter(x.checkinUtc())||x.checkinUtc().toLocalDate().isBefore(s.startDate())||x.checkoutUtc().toLocalDate().isAfter(s.endDate().plusDays(1)))throw new BusinessRuleException("Invalid stay time range or travel dates");for(int j=0;j<i;j++){var other=stays.get(j);if(x.checkinUtc().isBefore(other.checkoutUtc())&&other.checkinUtc().isBefore(x.checkoutUtc()))throw new BusinessRuleException("Accommodation stays cannot overlap");}}
 }
 private void requireAmendable(TravelRequest r){if(!Set.of("SUBMITTED","PENDING_ADMIN_APPROVAL","APPROVED").contains(r.getStatus()))throw new BusinessRuleException("Only submitted or approved travel may be amended");if(r.getEndDate()!=null&&r.getEndDate().isBefore(LocalDate.now()))throw new BusinessRuleException("Completed travel cannot be amended");}
 private boolean managerAssigned(TravelAmendment a,Long actor){return a.getTravelRequest().getEmployee().getManagerUser()!=null&&actor.equals(a.getTravelRequest().getEmployee().getManagerUser().getId());}
 private void authorizeRead(TravelAmendment a){Long actor=security.requireActorId();if(actor.equals(a.getCreatedBy().getId()))return;if(managerAssigned(a,actor)&&Set.of("PENDING_MANAGER_APPROVAL","PENDING_ADMIN_APPROVAL","APPROVED","REJECTED").contains(a.getStatus())){security.requireManager();return;}if(Set.of("PENDING_MANAGER_APPROVAL","PENDING_ADMIN_APPROVAL","APPROVED","REJECTED").contains(a.getStatus())){try{security.requireAdministrator();return;}catch(UnauthorizedOperationException ignored){}}throw new UnauthorizedOperationException("Amendment is not accessible to the current actor");}
 private void requireOwner(TravelRequest r,Long actor){if(r.getEmployee()==null||!actor.equals(r.getEmployee().getId()))throw new UnauthorizedOperationException("Travel request is not owned by the current actor");}
 private TravelAmendment find(Long id){return amendments.findById(id).orElseThrow(()->new ResourceNotFoundException("Travel amendment",id));}
 private TravelAmendment lock(Long id){return amendments.findByIdForUpdate(id).orElseThrow(()->new ResourceNotFoundException("Travel amendment",id));}
 private JsonNode details(Long requestId,String action){var n= com.fasterxml.jackson.databind.node.JsonNodeFactory.instance.objectNode();n.put("travelRequestId",requestId);n.put("action",action);return n;}
 private JsonNode decisionDetails(Long requestId,String stage,String action,String reason){var n=com.fasterxml.jackson.databind.node.JsonNodeFactory.instance.objectNode();n.put("travelRequestId",requestId);n.put("action",action);n.put("approvalStage",stage);if(reason==null)n.putNull("reason");else n.put("reason",reason);return n;}
 private TravelAmendmentResponse response(TravelAmendment a){return new TravelAmendmentResponse(a.getId(),a.getTravelRequest().getId(),a.getCreatedBy().getId(),a.getStatus(),a.getReason(),a.getBaseRequestVersion(),readSnapshot(a),a.getCreatedAt(),a.getUpdatedAt(),a.getSubmittedAt(),decisions.findByAmendment_IdOrderByDecidedAtAsc(a.getId()).stream().map(d->new TravelAmendmentResponse.Decision(d.getStage(),d.getDecision(),d.getActor().getId(),d.getReason(),d.getDecidedAt())).toList());}
}
