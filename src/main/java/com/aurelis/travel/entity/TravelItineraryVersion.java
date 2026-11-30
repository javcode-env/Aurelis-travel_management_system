package com.aurelis.travel.entity;
import jakarta.persistence.*; import java.time.LocalDateTime;
@Entity @Table(name="travel_itinerary_version",uniqueConstraints=@UniqueConstraint(name="uk_itinerary_revision",columnNames={"travel_request_id","revision"}))
public class TravelItineraryVersion {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="travel_request_id",nullable=false) private TravelRequest travelRequest;
 @Column(nullable=false) private Integer revision;
 @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="amendment_id") private TravelAmendment amendment;
 @Column(nullable=false,columnDefinition="longtext") private String snapshot;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="created_by",nullable=false) private AppUser createdBy;
 @Column(name="created_at",nullable=false) private LocalDateTime createdAt;
 protected TravelItineraryVersion() {}
 public TravelItineraryVersion(TravelRequest r,Integer rev,TravelAmendment a,String s,AppUser actor,LocalDateTime t){travelRequest=r;revision=rev;amendment=a;snapshot=s;createdBy=actor;createdAt=t;}
 public Long getId(){return id;} public TravelRequest getTravelRequest(){return travelRequest;} public Integer getRevision(){return revision;} public TravelAmendment getAmendment(){return amendment;} public String getSnapshot(){return snapshot;} public AppUser getCreatedBy(){return createdBy;} public LocalDateTime getCreatedAt(){return createdAt;}
}
