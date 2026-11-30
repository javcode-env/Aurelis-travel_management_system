package com.aurelis.travel.entity;
import jakarta.persistence.*; import java.time.LocalDateTime;
@Entity @Table(name="travel_amendment_decision",uniqueConstraints=@UniqueConstraint(name="uk_amendment_decision_stage",columnNames={"amendment_id","stage"}))
public class TravelAmendmentDecision {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="amendment_id",nullable=false) private TravelAmendment amendment;
 @Column(nullable=false,length=16) private String stage; @Column(nullable=false,length=16) private String decision;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="actor_id",nullable=false) private AppUser actor;
 @Column(length=1000) private String reason; @Column(name="decided_at",nullable=false) private LocalDateTime decidedAt;
 protected TravelAmendmentDecision() {}
 public TravelAmendmentDecision(TravelAmendment a,String s,String d,AppUser u,String r,LocalDateTime t){amendment=a;stage=s;decision=d;actor=u;reason=r;decidedAt=t;}
 public Long getId(){return id;} public TravelAmendment getAmendment(){return amendment;} public String getStage(){return stage;} public String getDecision(){return decision;} public AppUser getActor(){return actor;} public String getReason(){return reason;} public LocalDateTime getDecidedAt(){return decidedAt;}
}
