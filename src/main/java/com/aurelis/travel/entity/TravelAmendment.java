package com.aurelis.travel.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name="travel_amendment", indexes=@Index(name="idx_amendment_request_status", columnList="travel_request_id,status,id"))
public class TravelAmendment {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="travel_request_id",nullable=false) private TravelRequest travelRequest;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="created_by",nullable=false) private AppUser createdBy;
    @Column(nullable=false,length=32) private String status;
    @Column(nullable=false,length=1000) private String reason;
    @Column(name="base_request_version",nullable=false) private Long baseRequestVersion;
    @Column(name="proposed_snapshot",nullable=false,columnDefinition="longtext") private String proposedSnapshot;
    @Column(name="created_at",nullable=false) private LocalDateTime createdAt;
    @Column(name="updated_at",nullable=false) private LocalDateTime updatedAt;
    @Column(name="submitted_at") private LocalDateTime submittedAt;
    @Version @Column(nullable=false) private Long version=0L;
    protected TravelAmendment() {}
    public static TravelAmendment draft(TravelRequest request, AppUser actor, String reason, Long baseVersion, String snapshot, LocalDateTime now) {
        TravelAmendment a=new TravelAmendment(); a.travelRequest=request; a.createdBy=actor; a.reason=reason; a.baseRequestVersion=baseVersion; a.proposedSnapshot=snapshot; a.status="DRAFT"; a.createdAt=now; a.updatedAt=now; return a;
    }
    public Long getId(){return id;} public TravelRequest getTravelRequest(){return travelRequest;} public AppUser getCreatedBy(){return createdBy;}
    public String getStatus(){return status;} public void setStatus(String s){status=s;} public String getReason(){return reason;} public void setReason(String s){reason=s;}
    public Long getBaseRequestVersion(){return baseRequestVersion;} public String getProposedSnapshot(){return proposedSnapshot;} public void setProposedSnapshot(String s){proposedSnapshot=s;}
    public LocalDateTime getCreatedAt(){return createdAt;} public LocalDateTime getUpdatedAt(){return updatedAt;} public void setUpdatedAt(LocalDateTime t){updatedAt=t;}
    public LocalDateTime getSubmittedAt(){return submittedAt;} public void setSubmittedAt(LocalDateTime t){submittedAt=t;} public Long getVersion(){return version;}
}
