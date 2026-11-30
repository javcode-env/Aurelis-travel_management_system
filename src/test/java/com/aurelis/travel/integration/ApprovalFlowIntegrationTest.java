package com.aurelis.travel.integration;

import com.aurelis.travel.entity.*;
import com.aurelis.travel.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.env.Environment;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("flyway-test")
class ApprovalFlowIntegrationTest {
    private static final String DB_NAME = "aurelis_travel_flyway_test";
    private static final String PASSWORD = "Phase3_Test_Only_2026!";

    @LocalServerPort int port;
    @Autowired Environment environment;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired AppUserRepository users;
    @Autowired DepartmentRepository departments;
    @Autowired RoleRepository roles;
    @Autowired UserRoleRepository userRoles;
    @Autowired TravelRequestRepository requests;
    @Autowired ApprovalStepRepository approvalSteps;
    @Autowired AuditEventRepository auditEvents;
    @Autowired WorkflowDefinitionRepository workflowDefinitions;
    @Autowired WorkflowStageRepository workflowStages;

    private String runId;
    private Fixture fixture;
    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper json = new ObjectMapper();

    @BeforeEach
    void createIsolatedFixture() {
        assertTrue(environment.getActiveProfiles().length > 0);
        assertTrue(Arrays.asList(environment.getActiveProfiles()).contains("flyway-test"));
        assertEquals("jdbc:mysql://127.0.0.1:3306/aurelis_travel_flyway_test?connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true",
                environment.getProperty("spring.datasource.url"));
        assertEquals(DB_NAME, jdbc.queryForObject("SELECT DATABASE()", String.class),
                "Refusing to create fixtures outside the isolated Flyway test database");
        runId = UUID.randomUUID().toString().replace("-", "").substring(0, 12).toLowerCase(Locale.ROOT);
        LocalDateTime now = LocalDateTime.now();

        Department primary = departments.save(Department.create("P3-" + runId + "-A", "Phase 3 Test Team A", null, true));
        AppUser manager = createUser("manager", primary, null, "MANAGER", "EMPLOYEE", now);
        manager.setManagerUser(manager); // Its own travel request is used to assert the self-approval guard.
        manager = users.save(manager);
        primary.setManagerUser(manager);
        departments.save(primary);

        AppUser employee = createUser("employee", primary, manager, "EMPLOYEE", now);
        AppUser admin = createUser("admin", null, null, "ADMIN", now);
        AppUser finance = createUser("finance", null, null, "FINANCE", now);

        Department secondary = departments.save(Department.create("P3-" + runId + "-B", "Phase 3 Test Team B", null, true));
        AppUser otherManager = createUser("other-manager", secondary, null, "MANAGER", "EMPLOYEE", now);
        otherManager.setManagerUser(otherManager);
        otherManager = users.save(otherManager);
        secondary.setManagerUser(otherManager);
        departments.save(secondary);
        AppUser otherEmployee = createUser("other-employee", secondary, otherManager, "EMPLOYEE", now);

        WorkflowDefinition definition = workflowDefinitions.save(WorkflowDefinition.create(primary, true, now));
        workflowStages.saveAll(List.of(
                WorkflowStage.create(definition, 1, "MANAGER"),
                WorkflowStage.create(definition, 2, "ADMIN")
        ));
        WorkflowDefinition secondaryDefinition=workflowDefinitions.save(WorkflowDefinition.create(secondary,true,now));
        workflowStages.saveAll(List.of(WorkflowStage.create(secondaryDefinition,1,"MANAGER"),WorkflowStage.create(secondaryDefinition,2,"ADMIN")));
        fixture = new Fixture(primary, secondary, manager, employee, admin, finance, otherManager, otherEmployee);
    }

    @Test
    @Timeout(150)
    void validatesSchemaAndAuthenticatedApprovalLifecycle() throws Exception {
        verifySchemaAndRelationships();
        String employeeToken = login(fixture.employee());
        String managerToken = login(fixture.manager());
        String adminToken = login(fixture.admin());
        String financeToken = login(fixture.finance());
        String otherManagerToken = login(fixture.otherManager());
        String otherEmployeeToken = login(fixture.otherEmployee());

        Map<String, Object> invalid = createRequest(employeeToken, Map.of("destination", ""));
        assertError(invalid, 400, "/api/v1/travel-requests");
        Map<String, Object> invalidDates = createRequest(employeeToken, requestBody(LocalDate.now().plusDays(5), LocalDate.now().plusDays(4)));
        assertError(invalidDates, 400, "/api/v1/travel-requests");

        long recommendedRequest = submitNew(employeeToken);
        assertEquals(200, request(managerToken, HttpMethod.GET, "/api/v1/approvals/manager/queue", null).getStatusCode().value());
        assertEquals(200, request(managerToken, HttpMethod.GET, "/api/v1/approvals/manager/requests/" + recommendedRequest, null).getStatusCode().value());
        ResponseEntity<Map> managerApproval = decide(managerToken, "manager", recommendedRequest, "APPROVE", "Team recommendation");
        assertEquals(200, managerApproval.getStatusCode().value());
        assertEquals("PENDING_ADMIN_APPROVAL", requests.findById(recommendedRequest).orElseThrow().getStatus());
        assertEquals(400, decide(managerToken, "manager", recommendedRequest, "APPROVE", "duplicate").getStatusCode().value());

        ResponseEntity<Map> adminQueue = request(adminToken, HttpMethod.GET, "/api/v1/approvals/admin/queue", null);
        assertEquals(200, adminQueue.getStatusCode().value());
        ResponseEntity<Map> adminReview = request(adminToken, HttpMethod.GET, "/api/v1/approvals/admin/requests/" + recommendedRequest, null);
        assertEquals(200, adminReview.getStatusCode().value());
        Map managerDecision = (Map) adminReview.getBody().get("managerDecision");
        assertEquals("APPROVED", managerDecision.get("status"));
        assertEquals(200, decide(adminToken, "admin", recommendedRequest, "APPROVE", "Final approval").getStatusCode().value());
        assertEquals("APPROVED", requests.findById(recommendedRequest).orElseThrow().getStatus());
        assertEquals(400,request(employeeToken,HttpMethod.PATCH,"/api/v1/travel-requests/"+recommendedRequest,Map.of("destination","No direct post-approval update")).getStatusCode().value());
        assertEquals(400, decide(adminToken, "admin", recommendedRequest, "APPROVE", "duplicate").getStatusCode().value());
        verifyAudit(recommendedRequest, fixture.manager(), "MANAGER", "APPROVE", "SUBMITTED", "PENDING_ADMIN_APPROVAL", "Team recommendation");
        verifyAudit(recommendedRequest, fixture.admin(), "ADMIN", "APPROVE", "PENDING_ADMIN_APPROVAL", "APPROVED", "Final approval");

        long rejectedRequest = submitNew(employeeToken);
        assertEquals(400, decide(managerToken, "manager", rejectedRequest, "REJECT", " ").getStatusCode().value());
        assertEquals(200, decide(managerToken, "manager", rejectedRequest, "REJECT", "Outside team policy").getStatusCode().value());
        assertEquals("MANAGER_REJECTED", requests.findById(rejectedRequest).orElseThrow().getStatus());
        assertEquals(400, decide(adminToken, "admin", rejectedRequest, "APPROVE", "Try override").getStatusCode().value());
        verifyAudit(rejectedRequest, fixture.manager(), "MANAGER", "REJECT", "SUBMITTED", "MANAGER_REJECTED", "Outside team policy");

        long adminRejectedRequest = submitNew(employeeToken);
        assertEquals(200, decide(managerToken, "manager", adminRejectedRequest, "APPROVE", "Recommended").getStatusCode().value());
        assertEquals(400, decide(adminToken, "admin", adminRejectedRequest, "REJECT", " ").getStatusCode().value());
        assertEquals(200, decide(adminToken, "admin", adminRejectedRequest, "REJECT", "Budget concern").getStatusCode().value());
        assertEquals("ADMIN_REJECTED", requests.findById(adminRejectedRequest).orElseThrow().getStatus());
        verifyAudit(adminRejectedRequest, fixture.admin(), "ADMIN", "REJECT", "PENDING_ADMIN_APPROVAL", "ADMIN_REJECTED", "Budget concern");

        long otherTeamRequest = submitNew(otherEmployeeToken);
        assertFalse(queueContains(managerToken, otherTeamRequest));
        assertEquals(403, request(managerToken, HttpMethod.GET, "/api/v1/approvals/manager/requests/" + otherTeamRequest, null).getStatusCode().value());
        assertEquals(200, request(otherManagerToken, HttpMethod.GET, "/api/v1/approvals/manager/requests/" + otherTeamRequest, null).getStatusCode().value());
        assertEquals(200,request(employeeToken,HttpMethod.GET,"/api/v1/workflows/"+fixture.primary().getId(),null).getStatusCode().value());
        assertEquals(403,request(employeeToken,HttpMethod.GET,"/api/v1/workflows/"+fixture.secondary().getId(),null).getStatusCode().value());
        assertEquals(200,request(adminToken,HttpMethod.GET,"/api/v1/workflows/"+fixture.secondary().getId(),null).getStatusCode().value());
        assertEquals(403,request(financeToken,HttpMethod.GET,"/api/v1/workflows/"+fixture.primary().getId(),null).getStatusCode().value());
        assertEquals(403,request(employeeToken,HttpMethod.GET,"/api/v1/policies?departmentId="+fixture.secondary().getId(),null).getStatusCode().value());
        assertEquals(200,request(employeeToken,HttpMethod.GET,"/api/v1/policies?departmentId="+fixture.primary().getId(),null).getStatusCode().value());
        assertEquals(403,request(financeToken,HttpMethod.GET,"/api/v1/policies?departmentId="+fixture.primary().getId(),null).getStatusCode().value());
        assertEquals(404, request(managerToken, HttpMethod.GET, "/api/v1/travel-requests/999999999", null).getStatusCode().value());

        long otherEmployeeDraft = createDraft(otherEmployeeToken);
        assertEquals(403, request(employeeToken, HttpMethod.POST, "/api/v1/travel-requests/" + otherEmployeeDraft + "/submit", null).getStatusCode().value());

        long selfRequest = submitNew(managerToken);
        assertEquals(400, decide(managerToken, "manager", selfRequest, "APPROVE", "Self").getStatusCode().value());

        long financeTarget = submitNew(employeeToken);
        assertEquals(403, request(financeToken, HttpMethod.GET, "/api/v1/approvals/manager/queue", null).getStatusCode().value());
        assertEquals(403, request(financeToken, HttpMethod.GET, "/api/v1/approvals/admin/queue", null).getStatusCode().value());
        assertEquals(403, decide(financeToken, "manager", financeTarget, "APPROVE", "Finance attempt").getStatusCode().value());
        assertEquals(403, decide(financeToken, "admin", financeTarget, "APPROVE", "Finance attempt").getStatusCode().value());

        long concurrentRequest = submitNew(employeeToken);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch start = new CountDownLatch(1);
            Callable<Integer> decision = () -> {
                ready.countDown();
                if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Concurrent start timed out");
                return decide(managerToken, "manager", concurrentRequest, "APPROVE", "Concurrent decision").getStatusCode().value();
            };
            Future<Integer> first = pool.submit(decision);
            Future<Integer> second = pool.submit(decision);
            assertTrue(ready.await(10, TimeUnit.SECONDS));
            start.countDown();
            List<Integer> statuses = List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS));
            assertEquals(1, statuses.stream().filter(code -> code == 200).count());
            assertEquals(1, statuses.stream().filter(code -> code == 400).count());
        } finally {
            pool.shutdownNow();
        }
        assertEquals("PENDING_ADMIN_APPROVAL", requests.findById(concurrentRequest).orElseThrow().getStatus());
        verifyAudit(concurrentRequest, fixture.manager(), "MANAGER", "APPROVE", "SUBMITTED", "PENDING_ADMIN_APPROVAL", "Concurrent decision");
    }

    @Test
    @Timeout(90)
    void amendmentRequiresManagerThenAdminAndPreservesPriorItinerary() throws Exception {
        String employeeToken=login(fixture.employee()), managerToken=login(fixture.manager()), adminToken=login(fixture.admin()), financeToken=login(fixture.finance());
        long requestId=submitNew(employeeToken);
        var directEdit=request(employeeToken,HttpMethod.POST,"/api/v1/travel-requests/"+requestId+"/segments",
                Map.of("mode","FLIGHT","origin","A","destination","B","departureUtc",LocalDateTime.now().plusDays(30).toString(),"arrivalUtc",LocalDateTime.now().plusDays(30).plusHours(2).toString()));
        assertEquals(400,directEdit.getStatusCode().value());
        Map<String,Object> snapshot=new LinkedHashMap<>(); snapshot.put("destination","Amended destination");snapshot.put("purpose","Approved controlled change");
        snapshot.put("startDate",LocalDate.now().plusDays(30).toString());snapshot.put("endDate",LocalDate.now().plusDays(32).toString());
        snapshot.put("tripTimezone","Asia/Kolkata");snapshot.put("estimatedBudget",new BigDecimal("3100.00"));snapshot.put("currency","INR");snapshot.put("travelClass","ECONOMY");snapshot.put("segments",List.of());snapshot.put("stays",List.of());
        Map<String,Object> createBody=Map.of("reason","Meeting location changed","proposedItinerary",snapshot);
        var created=request(employeeToken,HttpMethod.POST,"/api/v1/travel-requests/"+requestId+"/amendments",createBody);
        assertEquals(201,created.getStatusCode().value()); long amendmentId=((Number)created.getBody().get("id")).longValue();
        assertEquals(jdbc.queryForObject("SELECT COUNT(*)-1 FROM travel_itinerary_version WHERE travel_request_id=?",Integer.class,requestId).longValue(),
                ((Number)created.getBody().get("baseRequestVersion")).longValue(),"Amendment must capture the effective itinerary revision");
        assertEquals("SUBMITTED",requests.findById(requestId).orElseThrow().getStatus());
        assertEquals(409,request(employeeToken,HttpMethod.POST,"/api/v1/travel-requests/"+requestId+"/amendments",createBody).getStatusCode().value());
        assertEquals(403,request(financeToken,HttpMethod.POST,"/api/v1/approvals/manager/amendments/"+amendmentId+"/decision",Map.of("decision","APPROVE")).getStatusCode().value());
        assertEquals(400,request(adminToken,HttpMethod.POST,"/api/v1/approvals/admin/amendments/"+amendmentId+"/decision",Map.of("decision","APPROVE")).getStatusCode().value());
        var submittedAmendment=request(employeeToken,HttpMethod.POST,"/api/v1/travel-amendments/"+amendmentId+"/submit",null);
        assertEquals(200,submittedAmendment.getStatusCode().value(),String.valueOf(submittedAmendment.getBody()));
        assertEquals(400,request(adminToken,HttpMethod.POST,"/api/v1/approvals/admin/amendments/"+amendmentId+"/decision",Map.of("decision","APPROVE")).getStatusCode().value());
        List<Map> amendmentQueue=(List<Map>)request(managerToken,HttpMethod.GET,"/api/v1/approvals/manager/amendments/queue",null).getBody().get("items");
        assertTrue(amendmentQueue.stream().anyMatch(x->((Number)x.get("id")).longValue()==amendmentId));
        assertEquals(200,request(managerToken,HttpMethod.POST,"/api/v1/approvals/manager/amendments/"+amendmentId+"/decision",Map.of("decision","APPROVE")).getStatusCode().value());
        assertEquals("SUBMITTED",requests.findById(requestId).orElseThrow().getStatus());
        assertEquals(200,request(adminToken,HttpMethod.POST,"/api/v1/approvals/admin/amendments/"+amendmentId+"/decision",Map.of("decision","APPROVE")).getStatusCode().value());
        assertEquals("Amended destination",requests.findById(requestId).orElseThrow().getDestination());
        assertEquals(400,request(employeeToken,HttpMethod.PATCH,"/api/v1/travel-requests/"+requestId,Map.of("destination","Direct overwrite")).getStatusCode().value());
        String otherEmployeeToken=login(fixture.otherEmployee()),otherManagerToken=login(fixture.otherManager());
        assertEquals(403,request(otherEmployeeToken,HttpMethod.GET,"/api/v1/travel-amendments/"+amendmentId,null).getStatusCode().value());
        long anotherRequest=submitNew(otherEmployeeToken);
        Map<String,Object> rejectedSnapshot=new LinkedHashMap<>(snapshot);rejectedSnapshot.put("destination","Should remain unchanged");
        var otherCreated=request(otherEmployeeToken,HttpMethod.POST,"/api/v1/travel-requests/"+anotherRequest+"/amendments",Map.of("reason","Change request","proposedItinerary",rejectedSnapshot));
        long otherAmendment=((Number)otherCreated.getBody().get("id")).longValue();
        assertEquals(200,request(otherEmployeeToken,HttpMethod.POST,"/api/v1/travel-amendments/"+otherAmendment+"/submit",null).getStatusCode().value());
        assertEquals(403,request(managerToken,HttpMethod.POST,"/api/v1/approvals/manager/amendments/"+otherAmendment+"/decision",Map.of("decision","APPROVE")).getStatusCode().value());
        assertEquals(400,request(otherManagerToken,HttpMethod.POST,"/api/v1/approvals/manager/amendments/"+otherAmendment+"/decision",Map.of("decision","REJECT","reason"," ")).getStatusCode().value());
        assertEquals(200,request(otherManagerToken,HttpMethod.POST,"/api/v1/approvals/manager/amendments/"+otherAmendment+"/decision",Map.of("decision","REJECT","reason","No operational need")).getStatusCode().value());
        assertEquals("Phase 3 test destination",requests.findById(anotherRequest).orElseThrow().getDestination());
        Map<String,Object> concurrentSnapshot=new LinkedHashMap<>(snapshot);concurrentSnapshot.put("destination","Concurrent proposed itinerary");
        var concurrentCreated=request(employeeToken,HttpMethod.POST,"/api/v1/travel-requests/"+requestId+"/amendments",Map.of("reason","Second sequential itinerary change","proposedItinerary",concurrentSnapshot));
        long concurrentAmendment=((Number)concurrentCreated.getBody().get("id")).longValue();
        assertEquals(200,request(employeeToken,HttpMethod.POST,"/api/v1/travel-amendments/"+concurrentAmendment+"/submit",null).getStatusCode().value());
        ExecutorService decisionsPool=Executors.newFixedThreadPool(2);
        try{CountDownLatch ready=new CountDownLatch(2),start=new CountDownLatch(1);Callable<Integer> decide=()->{ready.countDown();if(!start.await(10,TimeUnit.SECONDS))throw new IllegalStateException("Concurrent amendment decision start timed out");return request(managerToken,HttpMethod.POST,"/api/v1/approvals/manager/amendments/"+concurrentAmendment+"/decision",Map.of("decision","APPROVE")).getStatusCode().value();};Future<Integer> d1=decisionsPool.submit(decide),d2=decisionsPool.submit(decide);assertTrue(ready.await(10,TimeUnit.SECONDS));start.countDown();List<Integer> results=List.of(d1.get(20,TimeUnit.SECONDS),d2.get(20,TimeUnit.SECONDS));assertEquals(1,results.stream().filter(x->x==200).count(),results.toString());assertEquals(1,results.stream().filter(x->x==400||x==409).count(),results.toString());}finally{decisionsPool.shutdownNow();}
        assertEquals(2,versionsCount(requestId));
        assertEquals("APPROVED",jdbc.queryForObject("SELECT status FROM travel_amendment WHERE id=?",String.class,amendmentId));
    }

    @Test
    @Timeout(60)
    void provisioningKeepsPublicRegistrationEmployeeOnlyAndAdminAssignmentsValidated() {
        String adminToken=login(fixture.admin()),employeeToken=login(fixture.employee());
        String id=UUID.randomUUID().toString().substring(0,10);
        var registered=request(null,HttpMethod.POST,"/api/v1/auth/register",Map.of("email","p9-register-"+id+"@example.test","password","Phase9_Test_Only_2026!","displayName","Phase 9 registration","role","ADMIN","departmentId",fixture.secondary().getId(),"managerUserId",fixture.otherManager().getId()));
        assertEquals(201,registered.getStatusCode().value());
        long registeredId=((Number)registered.getBody().get("id")).longValue();
        assertNull(registered.getBody().get("departmentId"));assertNull(registered.getBody().get("managerUserId"));
        assertTrue(userRoles.existsById_UserIdAndRole_Code(registeredId,"EMPLOYEE"));assertFalse(userRoles.existsById_UserIdAndRole_Code(registeredId,"ADMIN"));
        Map<String,Object> provision=Map.of("email","p9-admin-"+id+"@example.test","password","Phase9_Test_Only_2026!","displayName","Provisioned employee","departmentId",fixture.primary().getId(),"managerUserId",fixture.manager().getId());
        assertEquals(403,request(employeeToken,HttpMethod.POST,"/api/v1/users",provision).getStatusCode().value());
        var provisioned=request(adminToken,HttpMethod.POST,"/api/v1/users",provision);
        assertEquals(201,provisioned.getStatusCode().value());assertFalse(provisioned.getBody().containsKey("password"));assertFalse(provisioned.getBody().containsKey("passwordHash"));
        long provisionedId=((Number)provisioned.getBody().get("id")).longValue();assertTrue(userRoles.existsById_UserIdAndRole_Code(provisionedId,"EMPLOYEE"));
        assertEquals(400,request(adminToken,HttpMethod.POST,"/api/v1/users",Map.of("email","p9-invalid-"+id+"@example.test","password","Phase9_Test_Only_2026!","displayName","Invalid manager","departmentId",fixture.primary().getId(),"managerUserId",fixture.otherEmployee().getId())).getStatusCode().value());
    }

    private int versionsCount(long requestId){return jdbc.queryForObject("SELECT COUNT(*) FROM travel_itinerary_version WHERE travel_request_id=?",Integer.class,requestId);}

    private void verifySchemaAndRelationships() {
        List<Map<String, Object>> history = jdbc.queryForList("SELECT version, success FROM flyway_schema_history WHERE version IN ('1','2','3','4','5','6') ORDER BY installed_rank");
        assertEquals(List.of("1", "2", "3", "4", "5", "6"), history.stream().map(row -> String.valueOf(row.get("version"))).toList());
        assertTrue(history.stream().allMatch(row -> Boolean.TRUE.equals(row.get("success")) || ((Number) row.get("success")).intValue() == 1));
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND ((table_name='travel_segment' AND column_name='active') OR (table_name='stay' AND column_name='active'))",Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='travel_amendment'",Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='travel_amendment_decision'",Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='travel_itinerary_version'",Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(DISTINCT index_name) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='travel_amendment_decision' AND index_name='uk_amendment_decision_stage'",Integer.class));
        String clause = jdbc.queryForObject("SELECT cc.check_clause FROM information_schema.table_constraints tc JOIN information_schema.check_constraints cc ON cc.constraint_schema=tc.constraint_schema AND cc.constraint_name=tc.constraint_name WHERE tc.constraint_schema=DATABASE() AND tc.table_name='workflow_stage' AND tc.constraint_name='chk_workflow_stage_stage'", String.class);
        assertTrue(clause.contains("MANAGER"));
        assertTrue(clause.contains("ADMIN"));
        assertFalse(clause.contains("FINANCE"));
        assertEquals(4, jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.table_constraints WHERE constraint_schema=DATABASE() AND table_name='approval_step' AND constraint_type='FOREIGN KEY' AND constraint_name IN ('fk_approval_request','fk_approval_assigned_user','fk_approval_assigned_role','fk_approval_decision_actor')", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(DISTINCT index_name) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='approval_step' AND index_name='uk_approval_step_order'", Integer.class));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='travel_request' AND column_name IN ('status','version')", Integer.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='approval_step' AND column_name='version' AND data_type='bigint'", Integer.class));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(DISTINCT index_name) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='approval_step' AND index_name IN ('idx_approval_queue_user','idx_approval_queue_role')", Integer.class));
        List<Map<String, Object>> definitions = jdbc.queryForList("SELECT wd.id, GROUP_CONCAT(CONCAT(ws.step_order,':',ws.stage) ORDER BY ws.step_order SEPARATOR ',') AS stages FROM workflow_definition wd LEFT JOIN workflow_stage ws ON ws.workflow_definition_id=wd.id GROUP BY wd.id");
        for (Map<String, Object> row : definitions) assertEquals("1:MANAGER,2:ADMIN", row.get("stages"));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM workflow_stage ws LEFT JOIN workflow_definition wd ON wd.id=ws.workflow_definition_id WHERE wd.id IS NULL", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM approval_step a LEFT JOIN travel_request r ON r.id=a.travel_request_id WHERE r.id IS NULL", Integer.class));
    }

    private AppUser createUser(String kind, Department department, AppUser manager, String role, LocalDateTime now) {
        return createUser(kind, department, manager, new String[]{role}, now);
    }

    private AppUser createUser(String kind, Department department, AppUser manager, String role1, String role2, LocalDateTime now) {
        return createUser(kind, department, manager, new String[]{role1, role2}, now);
    }

    private AppUser createUser(String kind, Department department, AppUser manager, String[] roleCodes, LocalDateTime now) {
        String email = "phase3-" + runId + "-" + kind + "@example.test";
        AppUser user = users.save(AppUser.create(email, passwordEncoder.encode(PASSWORD), "Phase 3 " + kind,
                department, manager, now));
        for (String code : roleCodes) userRoles.save(UserRole.create(user, roles.findByCode(code).orElseThrow(), now));
        return user;
    }

    private String login(AppUser user) {
        ResponseEntity<Map> response = request(null, HttpMethod.POST, "/api/v1/auth/login", Map.of("email", user.getEmail(), "password", PASSWORD));
        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertEquals("Bearer", response.getBody().get("tokenType"));
        return (String) response.getBody().get("accessToken");
    }

    private long submitNew(String token) {
        long id = createDraft(token);
        ResponseEntity<Map> response = request(token, HttpMethod.POST, "/api/v1/travel-requests/" + id + "/submit", null);
        assertEquals(200, response.getStatusCode().value());
        return id;
    }

    private long createDraft(String token) {
        ResponseEntity<Map> response = request(token, HttpMethod.POST, "/api/v1/travel-requests", requestBody(LocalDate.now().plusDays(30), LocalDate.now().plusDays(31)));
        assertEquals(201, response.getStatusCode().value());
        return ((Number) response.getBody().get("id")).longValue();
    }

    private Map<String, Object> createRequest(String token, Map<String, Object> body) {
        ResponseEntity<Map> response = request(token, HttpMethod.POST, "/api/v1/travel-requests", body);
        return response.getBody();
    }

    private Map<String, Object> requestBody(LocalDate start, LocalDate end) {
        return Map.of("destination", "Phase 3 test destination", "purpose", "Isolated integration verification",
                "startDate", start.toString(), "endDate", end.toString(), "tripTimezone", "Asia/Kolkata",
                "estimatedBudget", new BigDecimal("2500.00"), "currency", "INR", "travelClass", "ECONOMY");
    }

    private ResponseEntity<Map> decide(String token, String stage, long requestId, String action, String reason) {
        return request(token, HttpMethod.POST, "/api/v1/approvals/" + stage + "/requests/" + requestId + "/decision",
                Map.of("status", action, "decisionComment", reason));
    }

    private ResponseEntity<Map> request(String token, HttpMethod method, String path, Object body) {
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(url(path))).header("Accept", "application/json");
            if (token != null) builder.header("Authorization", "Bearer " + token);
            if (body != null) builder.header("Content-Type", "application/json");
            String payload = body == null ? "" : json.writeValueAsString(body);
            HttpRequest httpRequest = method == HttpMethod.GET ? builder.GET().build()
                    : method == HttpMethod.PATCH ? builder.method("PATCH",HttpRequest.BodyPublishers.ofString(payload)).build()
                    : builder.POST(HttpRequest.BodyPublishers.ofString(payload)).build();
            HttpResponse<String> response = http.send(httpRequest, HttpResponse.BodyHandlers.ofString());
            Map parsed = response.body() == null || response.body().isBlank() ? null : json.readValue(response.body(), Map.class);
            return new ResponseEntity<>(parsed, HttpStatus.valueOf(response.statusCode()));
        } catch (Exception e) {
            throw new IllegalStateException("HTTP integration request failed for " + method + " " + path, e);
        }
    }

    private boolean queueContains(String token, long requestId) {
        Map body = request(token, HttpMethod.GET, "/api/v1/approvals/manager/queue", null).getBody();
        List<Map> items = (List<Map>) body.get("items");
        return items.stream().anyMatch(item -> ((Number) item.get("id")).longValue() == requestId);
    }

    private void assertError(Map body, int expectedStatus, String expectedPath) {
        assertNotNull(body);
        assertEquals(expectedStatus, ((Number) body.get("status")).intValue());
        assertEquals(expectedPath, body.get("path"));
        assertNotNull(body.get("message"));
    }

    private void verifyAudit(long requestId, AppUser actor, String stage, String action,
                             String previous, String next, String reason) {
        var event = auditEvents.findByEntityTypeAndEntityIdOrderByOccurredAtDesc("travel_request", requestId, PageRequest.of(0, 100))
                .getContent().stream()
                .filter(e -> e.getEventType().equals("TRAVEL_REQUEST_" + stage + ("APPROVE".equals(action) ? "_APPROVED" : "_REJECTED")))
                .findFirst().orElseThrow();
        assertEquals(actor.getId(), event.getActor().getId());
        assertEquals(previous, event.getBeforeStatus());
        assertEquals(next, event.getAfterStatus());
        assertEquals(stage, event.getDetailsJson().get("approvalStage").asText());
        assertEquals(action, event.getDetailsJson().get("action").asText());
        assertEquals(reason, event.getDetailsJson().get("reason").asText());
        ApprovalStep step = approvalSteps.findByTravelRequest_IdAndStage(requestId, stage).orElseThrow();
        assertEquals(actor.getId(), step.getDecisionActor().getId());
        assertEquals(reason, step.getDecisionComment());
    }

    private String url(String path) { return "http://127.0.0.1:" + port + path; }

    private record Fixture(Department primary, Department secondary, AppUser manager, AppUser employee,
                           AppUser admin, AppUser finance, AppUser otherManager, AppUser otherEmployee) { }
}
