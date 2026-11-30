package com.aurelis.travel.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.aurelis.travel.entity.*;
import com.aurelis.travel.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterAll;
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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import com.aurelis.travel.service.expense.storage.ReceiptStorageService;
import java.nio.file.Files;
import java.nio.file.Path;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Comparator;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpHeaders;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("flyway-test")
class ExpenseManagementIntegrationTest {
    private static final String PASSWORD = "Expense_Integration_Test_Only_2026!";
    private static final String TEST_DATABASE = "aurelis_travel_flyway_test";
    private static final Path RECEIPT_STORAGE_DIRECTORY = createReceiptStorageDirectory();

    @DynamicPropertySource
    static void receiptStorageProperties(DynamicPropertyRegistry registry) {
        registry.add("app.receipts.directory", () -> RECEIPT_STORAGE_DIRECTORY.toString());
    }

    @AfterAll
    static void cleanReceiptStorageDirectory() throws IOException {
        if (Files.exists(RECEIPT_STORAGE_DIRECTORY)) {
            try (var files = Files.walk(RECEIPT_STORAGE_DIRECTORY)) {
                for (Path path : files.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(path);
            }
        }
    }

    @LocalServerPort int port;
    @Autowired Environment environment;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired AppUserRepository users;
    @Autowired DepartmentRepository departments;
    @Autowired RoleRepository roles;
    @Autowired UserRoleRepository userRoles;
    @Autowired TravelRequestRepository travelRequests;
    @Autowired ExpenseClaimRepository claims;
    @Autowired ExpenseEntryRepository entries;
    @Autowired ReimbursementRepository reimbursements;
    @Autowired AuditEventRepository auditEvents;
    @Autowired ReceiptRepository receipts;
    @Autowired ReceiptStorageService receiptStorage;

    private final HttpClient client = HttpClient.newHttpClient();
    private final ObjectMapper json = new ObjectMapper();
    private Fixture f;
    private String suffix;

    @BeforeEach
    void createIsolatedFixtures() {
        assertTrue(Arrays.asList(environment.getActiveProfiles()).contains("flyway-test"));
        assertEquals("jdbc:mysql://127.0.0.1:3306/aurelis_travel_flyway_test?connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true",
                environment.getProperty("spring.datasource.url"));
        assertEquals(TEST_DATABASE, jdbc.queryForObject("SELECT DATABASE()", String.class),
                "Refusing to create expense fixtures outside the isolated test database");
        suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12).toLowerCase(Locale.ROOT);
        LocalDateTime now = LocalDateTime.now();
        Department department = departments.save(Department.create("EX-" + suffix, "Expense Integration " + suffix, null, true));
        AppUser employee = createUser("employee", department, "EMPLOYEE", now);
        AppUser otherEmployee = createUser("other-employee", department, "EMPLOYEE", now);
        AppUser finance = createUser("finance", department, "FINANCE", now);
        AppUser manager = createUser("manager", department, "MANAGER", now);
        AppUser admin = createUser("admin", department, "ADMIN", now);
        f = new Fixture(employee, otherEmployee, finance, manager, admin, department);
    }

    @Test
    @Timeout(120)
    void employeeClaimLifecycleValidationsAndOwnership() throws Exception {
        String employeeToken = login(f.employee());
        String otherToken = login(f.otherEmployee());
        TravelRequest approved = travel(f.employee(), "APPROVED", LocalDate.now().minusDays(2), LocalDate.now().plusDays(2));
        TravelRequest others = travel(f.otherEmployee(), "APPROVED", LocalDate.now().minusDays(2), LocalDate.now().plusDays(2));
        TravelRequest pending = travel(f.employee(), "PENDING_ADMIN_APPROVAL", LocalDate.now().minusDays(2), LocalDate.now().plusDays(2));

        ApiResponse created = call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims", Map.of("travelRequestId", approved.getId()));
        assertEquals(201, created.status());
        long claimId = number(created.body().get("id"));
        assertEquals("DRAFT", created.body().get("status"));
        assertEquals(403, call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims", Map.of("travelRequestId", others.getId())).status());
        assertEquals(400, call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims", Map.of("travelRequestId", pending.getId())).status());
        assertEquals(409, call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims", Map.of("travelRequestId", approved.getId())).status());
        assertEquals(403, call(otherToken, HttpMethod.GET, "/api/v1/expense-claims/" + claimId, null).status());

        assertError(call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims/" + claimId + "/submit", null), 400);
        assertEquals(400, addEntry(employeeToken, claimId, "FOOD", "0.00", LocalDate.now(), "INR").status());
        assertEquals(400, addEntry(employeeToken, claimId, "FOOD", "25.00", LocalDate.now(), "USD").status());
        assertEquals(400, addEntry(employeeToken, claimId, "OTHER", "25.00", LocalDate.now(), "INR").status());
        assertEquals(400, addEntry(employeeToken, claimId, "FOOD", "25.00", LocalDate.now().minusDays(3), "INR").status());
        assertEquals(400, addEntry(employeeToken, claimId, "FOOD", "25.00", LocalDate.now().plusDays(3), "INR").status());
        assertEquals(201, addEntry(employeeToken, claimId, "FOOD", "120.00", LocalDate.now(), "INR").status());
        assertEquals(201, addEntry(employeeToken, claimId, "TRANSPORT", "80.00", LocalDate.now(), "INR").status());
        assertEquals(0, new BigDecimal(createdClaim(employeeToken, claimId).body().get("totalAmount").toString()).compareTo(new BigDecimal("200.00")));

        ApiResponse submitted = call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims/" + claimId + "/submit", null);
        assertEquals(200, submitted.status());
        assertEquals("PENDING_FINANCE_REVIEW", submitted.body().get("status"));
        Map evaluation = (Map) submitted.body().get("expensePolicyEvaluation");
        assertEquals("WARNING", evaluation.get("outcome"));
        assertTrue(((List<Map>) evaluation.get("violations")).stream().anyMatch(v -> "NO_APPLICABLE_POLICY".equals(v.get("ruleCode"))));
        assertNotNull(submitted.body().get("firstSubmittedAt"));
        assertNotNull(submitted.body().get("submittedAt"));
        assertEquals(400, addEntry(employeeToken, claimId, "FOOD", "10.00", LocalDate.now(), "INR").status());
        assertEquals(200, call(employeeToken, HttpMethod.GET, "/api/v1/expense-claims", null).status());
        assertError(call(employeeToken, HttpMethod.GET, "/api/v1/travel-requests/999999999/expense-claim", null), 404);
        assertEquals("PENDING_FINANCE_REVIEW", claims.findById(claimId).orElseThrow().getStatus());
    }

    @Test
    @Timeout(120)
    void applicablePolicyRouteReturnsNoPolicyWarning() throws Exception {
        String employeeToken = login(f.employee());
        TravelRequest request = travel(f.employee(), "APPROVED", LocalDate.now(), LocalDate.now().plusDays(1));
        ApiResponse response = call(employeeToken, HttpMethod.GET,
                "/api/v1/expense-policies/applicable?travelRequestId=" + request.getId(), null);
        assertEquals(200, response.status(), String.valueOf(response.body()));
        assertEquals("NO_APPLICABLE_POLICY", response.body().get("warningCode"));
    }

    @Test
    void openApiDocumentsRequireAuthenticationAndDescribeBearerSecurity() throws Exception {
        String employeeToken = login(f.employee());
        HttpResponse<String> unauthenticated = client.send(HttpRequest.newBuilder(URI.create(
                "http://127.0.0.1:" + port + "/v3/api-docs")).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertEquals(401, unauthenticated.statusCode());
        HttpResponse<String> docs = client.send(HttpRequest.newBuilder(URI.create(
                "http://127.0.0.1:" + port + "/v3/api-docs")).header("Authorization", "Bearer " + employeeToken).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertEquals(200, docs.statusCode());
        var openApi = json.readTree(docs.body());
        assertEquals("http", openApi.at("/components/securitySchemes/bearerAuth/type").asText());
        assertEquals("bearer", openApi.at("/components/securitySchemes/bearerAuth/scheme").asText());
        assertTrue(openApi.at("/paths/~1api~1v1~1expense-policies~1applicable").isObject());
        assertTrue(openApi.at("/paths/~1api~1v1~1expense-claims~1{claimId}~1submit/post/responses/422").isObject());
        assertTrue(openApi.at("/paths/~1api~1v1~1expense-entries~1{entryId}~1receipt/post/responses/413").isObject());
        HttpResponse<String> swagger = client.send(HttpRequest.newBuilder(URI.create(
                "http://127.0.0.1:" + port + "/swagger-ui/index.html")).header("Authorization", "Bearer " + employeeToken).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertTrue(swagger.statusCode() == 200 || swagger.statusCode() == 302, "Swagger UI status=" + swagger.statusCode());
    }

    @Test
    @Timeout(120)
    void applicablePolicyRouteReturnsActiveDepartmentPolicy() throws Exception {
        String employeeToken = login(f.employee());
        String adminToken = login(f.admin());
        String financeToken = login(f.finance());
        String managerToken = login(f.manager());
        String otherEmployeeToken = login(f.otherEmployee());
        LocalDate tripStart;
        Map globalRule = Map.of("ruleCode", "GLOBAL_FOOD_TEST", "ruleType", "MAX_PER_ENTRY", "category", "FOOD",
                "limitScope", "ENTRY", "configuredAmount", new BigDecimal("900.00"), "currency", "INR", "enforcementLevel", "WARNING");
        ApiResponse policyList = call(adminToken, HttpMethod.GET, "/api/v1/admin/expense-policies?size=200", null);
        Long globalPolicyId = items(policyList.body()).stream().filter(item -> item.get("departmentId") == null)
                .map(item -> number(item.get("id"))).findFirst().orElse(null);
        if(globalPolicyId==null){ApiResponse globalPolicy=call(adminToken,HttpMethod.POST,"/api/v1/admin/expense-policies",Map.of("name","Global policy "+suffix));assertEquals(201,globalPolicy.status(),String.valueOf(globalPolicy.body()));globalPolicyId=number(globalPolicy.body().get("id"));}
        tripStart=firstAvailableGlobalPolicyDate(globalPolicyId);
        ApiResponse globalDraft = call(adminToken, HttpMethod.POST, "/api/v1/admin/expense-policies/" + globalPolicyId + "/versions",
                Map.of("effectiveFrom", tripStart.minusDays(1).toString(), "effectiveTo", tripStart.plusDays(5).toString(), "rules", List.of(globalRule)));
        assertEquals(201, globalDraft.status(), String.valueOf(globalDraft.body()));
        long globalVersionId = number(globalDraft.body().get("id"));
        ApiResponse globalActivated = call(adminToken, HttpMethod.POST,
                "/api/v1/admin/expense-policies/" + globalPolicyId + "/versions/" + globalVersionId + "/activate", null);
        assertEquals(200, globalActivated.status(), String.valueOf(globalActivated.body()));
        ApiResponse createdPolicy = call(adminToken, HttpMethod.POST, "/api/v1/admin/expense-policies",
                Map.of("name", "Department policy " + suffix, "departmentId", f.department().getId()));
        assertEquals(201, createdPolicy.status(), String.valueOf(createdPolicy.body()));
        long policyId = number(createdPolicy.body().get("id"));
        Map<String, Object> rule = Map.of("ruleCode", "FOOD_ENTRY_TEST", "ruleType", "MAX_PER_ENTRY", "category", "FOOD",
                "limitScope", "ENTRY", "configuredAmount", new BigDecimal("50.00"), "currency", "INR", "enforcementLevel", "BLOCK");
        ApiResponse draft = call(adminToken, HttpMethod.POST, "/api/v1/admin/expense-policies/" + policyId + "/versions",
                Map.of("effectiveFrom", tripStart.minusDays(1).toString(), "effectiveTo", tripStart.plusDays(1).toString(), "rules", List.of(rule)));
        assertEquals(201, draft.status(), String.valueOf(draft.body()));
        long versionId = number(draft.body().get("id"));
        ApiResponse editable = call(adminToken, HttpMethod.PATCH,
                "/api/v1/admin/expense-policies/" + policyId + "/versions/" + versionId,
                Map.of("effectiveTo", tripStart.plusDays(2).toString()));
        assertEquals(200, editable.status(), String.valueOf(editable.body()));
        ApiResponse history = call(adminToken, HttpMethod.GET, "/api/v1/admin/expense-policies/" + policyId + "/versions", null);
        assertEquals(200, history.status());
        assertEquals(1, ((List) history.body().get("_value")).size());
        assertEquals(200, call(adminToken, HttpMethod.POST,
                "/api/v1/admin/expense-policies/" + policyId + "/versions/" + versionId + "/activate", null).status());
        assertEquals(400, call(adminToken, HttpMethod.PATCH,
                "/api/v1/admin/expense-policies/" + policyId + "/versions/" + versionId,
                Map.of("effectiveTo", tripStart.plusDays(3).toString())).status());
        ApiResponse overlappingDraft = call(adminToken, HttpMethod.POST, "/api/v1/admin/expense-policies/" + policyId + "/versions",
                Map.of("effectiveFrom", tripStart.toString(), "effectiveTo", tripStart.plusDays(1).toString(), "rules", List.of(rule)));
        assertEquals(201, overlappingDraft.status());
        assertEquals(400, call(adminToken, HttpMethod.POST,
                "/api/v1/admin/expense-policies/" + policyId + "/versions/" + number(overlappingDraft.body().get("id")) + "/activate", null).status());
        LocalDateTime now = LocalDateTime.now();
        TravelRequest request = TravelRequest.draft(f.employee(), now);
        request.setDestination("Department policy integration trip");
        request.setPurpose("Policy resolution fixture");
        request.setStartDate(tripStart);
        request.setEndDate(tripStart.plusDays(1));
        request.setEstimatedBudget(new BigDecimal("5000.00"));
        request.setDepartmentSnapshot(f.department());
        request.setDepartmentCodeSnapshot(f.department().getCode());
        request.setDepartmentNameSnapshot(f.department().getName());
        request.setStatus("APPROVED");
        request.setSubmittedAt(now);
        request = travelRequests.save(request);
        ApiResponse response = call(employeeToken, HttpMethod.GET,
                "/api/v1/expense-policies/applicable?travelRequestId=" + request.getId(), null);
        assertEquals(200, response.status(), String.valueOf(response.body()));
        assertEquals(policyId, number(((Map) response.body().get("policy")).get("id")));
        assertEquals(versionId, number(((Map) response.body().get("version")).get("id")));
        ApiResponse createdClaim = call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims", Map.of("travelRequestId", request.getId()));
        long blockedClaimId = number(createdClaim.body().get("id"));
        assertEquals(201, addEntry(employeeToken, blockedClaimId, "FOOD", "75.00", tripStart, "INR").status());
        ApiResponse blockedSubmission = call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims/" + blockedClaimId + "/submit", null);
        assertEquals(422, blockedSubmission.status(), String.valueOf(blockedSubmission.body()));
        assertEquals("BLOCK", blockedSubmission.body().get("outcome"));
        assertEquals("DRAFT", claims.findById(blockedClaimId).orElseThrow().getStatus());
        assertEquals(404, call(financeToken, HttpMethod.GET,
                "/api/v1/finance/expense-claims/" + blockedClaimId, null).status(),
                "Finance cannot inspect a draft claim, including a claim blocked at submission");
        String ownPath = "/api/v1/expense-policies/applicable?travelRequestId=" + request.getId();
        assertEquals(403, call(otherEmployeeToken, HttpMethod.GET, ownPath, null).status());
        assertEquals(200, call(financeToken, HttpMethod.GET, ownPath, null).status());
        assertEquals(403, call(managerToken, HttpMethod.GET, ownPath, null).status());
        assertEquals(403, call(financeToken, HttpMethod.POST, "/api/v1/admin/expense-policies",
                Map.of("name", "Unauthorized Finance policy")).status());
        assertEquals(403, call(employeeToken, HttpMethod.POST, "/api/v1/admin/expense-policies",
                Map.of("name", "Unauthorized Employee policy")).status());
        assertEquals(403, call(managerToken, HttpMethod.POST, "/api/v1/admin/expense-policies",
                Map.of("name", "Unauthorized Manager policy")).status());
        assertEquals(401, call(null, HttpMethod.GET, ownPath, null).status());
        assertEquals(400, call(employeeToken, HttpMethod.GET, "/api/v1/expense-policies/applicable", null).status());
        assertEquals(400, call(employeeToken, HttpMethod.GET, "/api/v1/expense-policies/applicable?travelRequestId=invalid", null).status());
        assertEquals(404, call(employeeToken, HttpMethod.GET, "/api/v1/expense-policies/applicable?travelRequestId=999999999", null).status());

        assertEquals(200, call(adminToken, HttpMethod.POST,
                "/api/v1/admin/expense-policies/" + policyId + "/versions/" + versionId + "/deactivate", null).status());
        ApiResponse inactiveFallback = call(employeeToken, HttpMethod.GET, ownPath, null);
        assertEquals(200, inactiveFallback.status(), String.valueOf(inactiveFallback.body()));
        assertEquals(globalPolicyId, number(((Map) inactiveFallback.body().get("policy")).get("id")));
        LocalDate expiredStart = tripStart.minusDays(10);
        ApiResponse expiredDraft = call(adminToken, HttpMethod.POST, "/api/v1/admin/expense-policies/" + policyId + "/versions",
                Map.of("effectiveFrom", expiredStart.toString(), "effectiveTo", tripStart.minusDays(1).toString(), "rules", List.of(rule)));
        assertEquals(201, expiredDraft.status(), String.valueOf(expiredDraft.body()));
        long expiredVersionId = number(expiredDraft.body().get("id"));
        assertEquals(200, call(adminToken, HttpMethod.POST,
                "/api/v1/admin/expense-policies/" + policyId + "/versions/" + expiredVersionId + "/activate", null).status());
        ApiResponse expiredFallback = call(employeeToken, HttpMethod.GET, ownPath, null);
        assertEquals(200, expiredFallback.status(), String.valueOf(expiredFallback.body()));
        assertEquals(globalPolicyId, number(((Map) expiredFallback.body().get("policy")).get("id")));
    }

    private LocalDate firstAvailableGlobalPolicyDate(Long policyId){
        for(int year=1980;year<=2200;year++){LocalDate candidate=LocalDate.of(year,6,1);Integer overlaps=jdbc.queryForObject("SELECT COUNT(*) FROM expense_policy_version WHERE policy_id=? AND status='ACTIVE' AND effective_from<=? AND (effective_to IS NULL OR effective_to>=?)",Integer.class,policyId,candidate.plusDays(5),candidate.minusDays(1));if(overlaps==0)return candidate;}
        throw new IllegalStateException("No free global policy test date found");
    }

    @Test
    @Timeout(120)
    void financeDecisionsCorrectionAdminOversightAndAudit() throws Exception {
        String employeeToken = login(f.employee());
        String financeToken = login(f.finance());
        String managerToken = login(f.manager());
        String adminToken = login(f.admin());
        long claimId = submittedClaim(employeeToken, f.employee(), new BigDecimal("75.00"));

        ApiResponse queue = call(financeToken, HttpMethod.GET, "/api/v1/finance/expense-claims?size=200", null);
        assertEquals(200, queue.status());
        assertTrue(items(queue.body()).stream().anyMatch(item -> number(item.get("id")) == claimId));
        assertEquals(200, call(financeToken, HttpMethod.GET, "/api/v1/finance/expense-claims/" + claimId, null).status());
        assertEquals(403, call(managerToken, HttpMethod.GET, "/api/v1/finance/expense-claims", null).status());
        assertEquals(403, call(managerToken, HttpMethod.POST, decisionPath(claimId), decision("APPROVE", null)).status());
        assertEquals(403, call(adminToken, HttpMethod.POST, decisionPath(claimId), decision("APPROVE", null)).status());
        assertEquals(200, call(adminToken, HttpMethod.GET, "/api/v1/admin/expense-claims/" + claimId, null).status());
        assertEquals(200, call(adminToken, HttpMethod.GET, "/api/v1/audit?entityType=expense_claim&entityId=" + claimId, null).status());

        ApiResponse noReason = call(financeToken, HttpMethod.POST, decisionPath(claimId), decision("REJECT", "  "));
        assertError(noReason, 400);
        assertError(call(financeToken, HttpMethod.POST, decisionPath(claimId), Map.of("decision", "APPROVE")), 400);
        assertError(call(financeToken, HttpMethod.POST, decisionPath(claimId),
                Map.of("decision", "APPROVE", "acknowledgeWarnings", true)), 400);
        ApiResponse rejected = call(financeToken, HttpMethod.POST, decisionPath(claimId), decision("REJECT", "Missing business purpose"));
        assertEquals(200, rejected.status());
        assertEquals("REJECTED", rejected.body().get("status"));
        verifyAudit(claimId, "EXPENSE_CLAIM_REJECTED", f.finance(), "PENDING_FINANCE_REVIEW", "REJECTED", "REJECT", "Missing business purpose");

        ApiResponse reopened = call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims/" + claimId + "/reopen", null);
        assertEquals(200, reopened.status());
        assertEquals("DRAFT", reopened.body().get("status"));
        Object firstSubmit = reopened.body().get("firstSubmittedAt");
        assertNotNull(firstSubmit);
        assertNull(reopened.body().get("submittedAt"));
        assertEquals(201, addEntry(employeeToken, claimId, "STAY", "25.00", LocalDate.now(), "INR").status());
        ApiResponse resubmitted = call(employeeToken, HttpMethod.POST, "/api/v1/expense-claims/" + claimId + "/submit", null);
        assertEquals(200, resubmitted.status());
        assertEquals(firstSubmit, resubmitted.body().get("firstSubmittedAt"));
        assertNotNull(resubmitted.body().get("submittedAt"));
        ApiResponse approved = call(financeToken, HttpMethod.POST, decisionPath(claimId), decision("APPROVE", "Verified"));
        assertEquals(200, approved.status());
        assertEquals("APPROVED", approved.body().get("status"));
        ApiResponse approvedDetails = call(financeToken, HttpMethod.GET, "/api/v1/finance/expense-claims/" + claimId, null);
        Map policyEvaluation = (Map) approvedDetails.body().get("expensePolicyEvaluation");
        Map acknowledgement = (Map) policyEvaluation.get("warningAcknowledgement");
        assertEquals(f.finance().getId(), number(acknowledgement.get("actorId")));
        assertTrue(acknowledgement.get("explanation").toString().contains("Reviewed"));
        assertEquals(400, call(financeToken, HttpMethod.POST, decisionPath(claimId), decision("APPROVE", null)).status());
        verifyAudit(claimId, "EXPENSE_CLAIM_APPROVED", f.finance(), "PENDING_FINANCE_REVIEW", "APPROVED", "APPROVE", "Verified");
        ApiResponse history = call(financeToken, HttpMethod.GET, "/api/v1/finance/expense-decisions", null);
        assertEquals(200, history.status());
        assertTrue(items(history.body()).stream().anyMatch(item -> number(item.get("entityId")) == claimId));
    }

    @Test
    @Timeout(120)
    void fullReimbursementAuditAndRoleAccess() throws Exception {
        String employeeToken = login(f.employee());
        String financeToken = login(f.finance());
        String adminToken = login(f.admin());
        String managerToken = login(f.manager());
        long claimId = submittedClaim(employeeToken, f.employee(), new BigDecimal("300.00"));
        assertEquals(200, call(financeToken, HttpMethod.POST, decisionPath(claimId), decision("APPROVE", "Reviewed" )).status());

        assertEquals(400, call(financeToken, HttpMethod.POST, reimbursementPath(claimId), reimbursement("299.99")).status());
        ApiResponse reimbursed = call(financeToken, HttpMethod.POST, reimbursementPath(claimId), reimbursement("300.00"));
        assertEquals(200, reimbursed.status());
        assertEquals(0, new BigDecimal(reimbursed.body().get("amount").toString()).compareTo(new BigDecimal("300.00")));
        assertEquals("REIMBURSED", claims.findById(claimId).orElseThrow().getStatus());
        assertEquals(409, call(financeToken, HttpMethod.POST, reimbursementPath(claimId), reimbursement("300.00")).status());

        Reimbursement record = reimbursements.findByClaim_Id(claimId).orElseThrow();
        assertEquals(f.finance().getId(), record.getActor().getId());
        verifyAudit(claimId, "REIMBURSEMENT_RECORDED", f.finance(), "APPROVED", "REIMBURSED", "REIMBURSE", null);
        ApiResponse ownerHistory = call(employeeToken, HttpMethod.GET, "/api/v1/expense-claims/" + claimId + "/reimbursement", null);
        assertEquals(200, ownerHistory.status());
        assertEquals(200, call(employeeToken, HttpMethod.GET, "/api/v1/reimbursements/mine", null).status());
        assertEquals(200, call(financeToken, HttpMethod.GET, "/api/v1/finance/reimbursements", null).status());
        ApiResponse adminReview = call(adminToken, HttpMethod.GET, "/api/v1/admin/expense-claims/" + claimId, null);
        assertEquals(200, adminReview.status());
        assertNotNull(adminReview.body().get("reimbursement"));
        assertEquals(403, call(adminToken, HttpMethod.POST, reimbursementPath(claimId), reimbursement("300.00")).status());
        assertEquals(403, call(managerToken, HttpMethod.POST, reimbursementPath(claimId), reimbursement("300.00")).status());
    }

    @Test
    @Timeout(120)
    void concurrentFinanceDecisionsAndReimbursementsAreSerialized() throws Exception {
        String employeeToken = login(f.employee());
        String financeToken = login(f.finance());
        long claimId = submittedClaim(employeeToken, f.employee(), new BigDecimal("90.00"));
        List<Integer> decisions = concurrently(
                () -> call(financeToken, HttpMethod.POST, decisionPath(claimId), decision("APPROVE", "Concurrent" )).status(),
                () -> call(financeToken, HttpMethod.POST, decisionPath(claimId), decision("REJECT", "Concurrent" )).status());
        assertEquals(1, decisions.stream().filter(status -> status == 200).count());
        assertEquals(1, decisions.stream().filter(status -> status == 400).count());
        ExpenseClaim decided = claims.findById(claimId).orElseThrow();
        assertTrue(Set.of("APPROVED", "REJECTED").contains(decided.getStatus()));
        long decisionAuditCount = auditEvents.findByEntityTypeAndEntityIdOrderByOccurredAtDesc("expense_claim", claimId, PageRequest.of(0, 100))
                .getContent().stream().filter(event -> Set.of("EXPENSE_CLAIM_APPROVED", "EXPENSE_CLAIM_REJECTED").contains(event.getEventType())).count();
        assertEquals(1, decisionAuditCount);

        long paymentClaim = submittedClaim(employeeToken, f.employee(), new BigDecimal("45.00"));
        assertEquals(200, call(financeToken, HttpMethod.POST, decisionPath(paymentClaim), decision("APPROVE", null)).status());
        List<Integer> payments = concurrently(
                () -> call(financeToken, HttpMethod.POST, reimbursementPath(paymentClaim), reimbursement("45.00")).status(),
                () -> call(financeToken, HttpMethod.POST, reimbursementPath(paymentClaim), reimbursement("45.00")).status());
        assertEquals(1, payments.stream().filter(status -> status == 200).count());
        assertEquals(1, payments.stream().filter(status -> status == 400 || status == 409).count(), "Concurrent duplicate response statuses: " + payments);
        assertEquals(1, reimbursements.findByClaim_Id(paymentClaim).stream().count());
        long paymentAudits = auditEvents.findByEntityTypeAndEntityIdOrderByOccurredAtDesc("expense_claim", paymentClaim, PageRequest.of(0, 100))
                .getContent().stream().filter(event -> "REIMBURSEMENT_RECORDED".equals(event.getEventType())).count();
        assertEquals(1, paymentAudits);
    }

    @Test
    @Timeout(120)
    void receiptUploadValidationOwnershipDownloadAuthorizationAndAudit() throws Exception {
        String employeeToken = login(f.employee());
        String otherToken = login(f.otherEmployee());
        String financeToken = login(f.finance());
        String managerToken = login(f.manager());
        String adminToken = login(f.admin());

        EntryFixture pdfEntry = createDraftEntry(employeeToken, f.employee());
        ApiResponse pdf = multipart(employeeToken, pdfEntry.entryId(), "receipt.pdf", "application/pdf", pdf());
        assertEquals(201, pdf.status());
        assertFalse(pdf.body().containsKey("storageKey"));
        long receiptId = number(pdf.body().get("id"));
        assertEquals(200, call(employeeToken, HttpMethod.GET, "/api/v1/expense-entries/" + pdfEntry.entryId() + "/receipt", null).status());
        assertEquals(403, multipart(otherToken, pdfEntry.entryId(), "receipt.pdf", "application/pdf", pdf()).status());
        assertEquals(403, multipart(financeToken, pdfEntry.entryId(), "receipt.pdf", "application/pdf", pdf()).status());
        assertEquals(403, multipart(managerToken, pdfEntry.entryId(), "receipt.pdf", "application/pdf", pdf()).status());
        DownloadResponse ownerDownload = download(employeeToken, pdfEntry.entryId());
        assertEquals(200, ownerDownload.status());
        assertArrayEquals(pdf(), ownerDownload.content());
        assertEquals("application/pdf", ownerDownload.headers().firstValue("content-type").orElseThrow());
        assertTrue(ownerDownload.headers().firstValue("content-disposition").orElseThrow().contains("attachment"));
        DownloadResponse otherDownload = download(otherToken, pdfEntry.entryId());
        assertEquals(403, otherDownload.status(), otherDownload.errorBody());
        assertEquals(403, download(managerToken, pdfEntry.entryId()).status());
        assertEquals(200, download(adminToken, pdfEntry.entryId()).status());

        assertEquals(200, call(employeeToken, HttpMethod.POST,
                "/api/v1/expense-claims/" + pdfEntry.claimId() + "/submit", null).status());
        assertEquals(200, download(financeToken, pdfEntry.entryId()).status());
        assertEquals(400, multipart(employeeToken, pdfEntry.entryId(), "second.pdf", "application/pdf", pdf()).status());
        AuditEvent upload = auditEvents.findByEntityTypeAndEntityIdOrderByOccurredAtDesc("receipt", receiptId, PageRequest.of(0, 20))
                .getContent().stream().filter(event -> "RECEIPT_UPLOADED".equals(event.getEventType())).findFirst().orElseThrow();
        assertEquals(f.employee().getId(), upload.getActor().getId());
        assertEquals(pdfEntry.entryId(), upload.getDetailsJson().get("expenseEntryId").asLong());
        assertTrue(auditEvents.findByEntityTypeAndEntityIdOrderByOccurredAtDesc("receipt", receiptId, PageRequest.of(0, 20))
                .getContent().stream().anyMatch(event -> "RECEIPT_DOWNLOADED".equals(event.getEventType())));

        EntryFixture jpegEntry = createDraftEntry(employeeToken, f.employee());
        assertEquals(201, multipart(employeeToken, jpegEntry.entryId(), "receipt.jpeg", "image/jpeg", jpeg()).status());
        EntryFixture pngEntry = createDraftEntry(employeeToken, f.employee());
        assertEquals(201, multipart(employeeToken, pngEntry.entryId(), "receipt.png", "image/png", png()).status());

        EntryFixture lockedEntry = createDraftEntry(employeeToken, f.employee());
        assertEquals(200, call(employeeToken, HttpMethod.POST,
                "/api/v1/expense-claims/" + lockedEntry.claimId() + "/submit", null).status());
        assertEquals(400, multipart(employeeToken, lockedEntry.entryId(), "receipt.pdf", "application/pdf", pdf()).status());
    }

    @Test
    @Timeout(120)
    void receiptValidationMissingStorageAndLegacyMetadataRemainSafe() throws Exception {
        String employeeToken = login(f.employee());
        EntryFixture fixture = createDraftEntry(employeeToken, f.employee());
        String path = "/api/v1/expense-entries/" + fixture.entryId() + "/receipt";
        assertEquals(400, multipart(employeeToken, fixture.entryId(), "receipt.txt", "text/plain", pdf()).status());
        assertEquals(400, multipart(employeeToken, fixture.entryId(), "receipt.pdf", "image/png", pdf()).status());
        assertEquals(400, multipart(employeeToken, fixture.entryId(), "receipt.pdf", "application/pdf", new byte[]{1, 2, 3}).status());
        assertEquals(400, multipart(employeeToken, fixture.entryId(), "receipt.pdf", "application/pdf", new byte[0]).status());
        int oversize = multipart(employeeToken, fixture.entryId(), "receipt.pdf", "application/pdf", new byte[5 * 1024 * 1024 + 1]).status();
        assertTrue(oversize == 400 || oversize == 413, "Oversized upload response: " + oversize);

        ApiResponse uploaded = multipart(employeeToken, fixture.entryId(), "..\\receipts\\safe.pdf", "application/pdf", pdf());
        assertEquals(201, uploaded.status());
        assertEquals("safe.pdf", uploaded.body().get("originalName"));
        assertFalse(uploaded.body().containsKey("storageKey"));
        assertEquals(200, call(employeeToken, HttpMethod.GET, "/api/v1/expense-entries/" + fixture.entryId() + "/receipt", null).status());
        Receipt receipt = receipts.findByExpenseEntry_Id(fixture.entryId()).orElseThrow();
        receiptStorage.delete(receipt.getStorageKey());
        DownloadResponse missingDownload = download(employeeToken, fixture.entryId());
        assertEquals(404, missingDownload.status(), missingDownload.errorBody());
        assertEquals(404, call(employeeToken, HttpMethod.GET, path + "/content", null).status());
    }

    private AppUser createUser(String kind, Department department, String roleCode, LocalDateTime now) {
        AppUser user = users.save(AppUser.create("exp-" + suffix + "-" + kind + "@example.test",
                passwordEncoder.encode(PASSWORD), "Expense test " + kind, department, null, now));
        userRoles.save(UserRole.create(user, roles.findByCode(roleCode).orElseThrow(), now));
        return user;
    }

    private TravelRequest travel(AppUser owner, String status, LocalDate start, LocalDate end) {
        LocalDateTime now = LocalDateTime.now();
        TravelRequest request = TravelRequest.draft(owner, now);
        request.setDestination("Expense test trip");
        request.setPurpose("Expense management integration fixture");
        request.setStartDate(start);
        request.setEndDate(end);
        request.setEstimatedBudget(new BigDecimal("5000.00"));
        request.setStatus(status);
        if ("APPROVED".equals(status)) request.setSubmittedAt(now);
        return travelRequests.save(request);
    }

    private long submittedClaim(String token, AppUser employee, BigDecimal amount) throws Exception {
        TravelRequest request = travel(employee, "APPROVED", LocalDate.now().minusDays(1), LocalDate.now().plusDays(1));
        ApiResponse claim = call(token, HttpMethod.POST, "/api/v1/expense-claims", Map.of("travelRequestId", request.getId()));
        assertEquals(201, claim.status());
        long id = number(claim.body().get("id"));
        assertEquals(201, addEntry(token, id, "FOOD", amount.toPlainString(), LocalDate.now(), "INR").status());
        assertEquals(200, call(token, HttpMethod.POST, "/api/v1/expense-claims/" + id + "/submit", null).status());
        return id;
    }

    private EntryFixture createDraftEntry(String token, AppUser employee) throws Exception {
        TravelRequest request = travel(employee, "APPROVED", LocalDate.now().minusDays(1), LocalDate.now().plusDays(1));
        ApiResponse claim = call(token, HttpMethod.POST, "/api/v1/expense-claims", Map.of("travelRequestId", request.getId()));
        assertEquals(201, claim.status());
        long claimId = number(claim.body().get("id"));
        ApiResponse entry = addEntry(token, claimId, "FOOD", "12.00", LocalDate.now(), "INR");
        assertEquals(201, entry.status());
        return new EntryFixture(claimId, number(entry.body().get("id")));
    }

    private ApiResponse multipart(String token, long entryId, String filename, String contentType, byte[] bytes) throws Exception {
        String boundary = "----AurelisReceipt" + UUID.randomUUID().toString().replace("-", "");
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        body.write(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + filename
                + "\"\r\nContent-Type: " + contentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        body.write(bytes);
        body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port
                + "/api/v1/expense-entries/" + entryId + "/receipt"))
                .header("Accept", "application/json")
                .header("Content-Type", "multipart/form-data; boundary=" + boundary);
        if (token != null) builder.header("Authorization", "Bearer " + token);
        HttpResponse<String> response = client.send(builder.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build(),
                HttpResponse.BodyHandlers.ofString());
        Map parsed = null;
        if (response.body() != null && !response.body().isBlank()) {
            Object decoded = json.readValue(response.body(), Object.class);
            parsed = decoded instanceof Map map ? map : Map.of("_value", decoded);
        }
        return new ApiResponse(response.statusCode(), parsed);
    }

    private DownloadResponse download(String token, long entryId) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port
                        + "/api/v1/expense-entries/" + entryId + "/receipt/content"))
                .header("Accept", "*/*");
        if (token != null) builder.header("Authorization", "Bearer " + token);
        HttpResponse<byte[]> response = client.send(builder.GET().build(), HttpResponse.BodyHandlers.ofByteArray());
        String errorBody = response.statusCode() >= 400 ? new String(response.body(), StandardCharsets.UTF_8) : "";
        return new DownloadResponse(response.statusCode(), response.headers(), response.body(), errorBody);
    }

    private static byte[] pdf() { return "%PDF-1.7\nreceipt".getBytes(StandardCharsets.US_ASCII); }
    private static byte[] jpeg() { return new byte[]{(byte) 0xff, (byte) 0xd8, (byte) 0xff, 0x00, 0x01}; }
    private static byte[] png() { return new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0}; }

    private static Path createReceiptStorageDirectory() {
        try { return Files.createTempDirectory("aurelis-receipt-integration-"); }
        catch (IOException exception) { throw new ExceptionInInitializerError(exception); }
    }

    private ApiResponse addEntry(String token, long claimId, String category, String amount, LocalDate date, String currency) throws Exception {
        return call(token, HttpMethod.POST, "/api/v1/expense-entries", Map.of("claimId", claimId, "category", category,
                "expenseDate", date.toString(), "amount", new BigDecimal(amount), "currency", currency, "description", "Integration fixture"));
    }

    private Map<String, Object> decision(String action, String reason) {
        Map<String, Object> body = new HashMap<>();
        body.put("decision", action);
        body.put("reason", reason);
        if ("APPROVE".equals(action)) {
            body.put("acknowledgeWarnings", true);
            body.put("acknowledgementExplanation", "Reviewed the expense policy warning in the integration fixture.");
        }
        return body;
    }

    private Map<String, Object> reimbursement(String amount) {
        return Map.of("amount", new BigDecimal(amount), "reference", "EXP-" + suffix + "-PAY",
                "reimbursementDate", LocalDate.now().toString());
    }

    private String login(AppUser user) throws Exception {
        ApiResponse response = call(null, HttpMethod.POST, "/api/v1/auth/login", Map.of("email", user.getEmail(), "password", PASSWORD));
        assertEquals(200, response.status());
        assertEquals("Bearer", response.body().get("tokenType"));
        return response.body().get("accessToken").toString();
    }

    private ApiResponse call(String token, HttpMethod method, String path, Object body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).header("Accept", "application/json");
        if (token != null) builder.header("Authorization", "Bearer " + token);
        if (body != null) builder.header("Content-Type", "application/json");
        String payload = body == null ? "" : json.writeValueAsString(body);
        HttpRequest request = method == HttpMethod.GET ? builder.GET().build()
                : builder.method(method.name(), HttpRequest.BodyPublishers.ofString(payload)).build();
        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        Map parsed = null;
        if (response.body() != null && !response.body().isBlank()) {
            Object decoded = json.readValue(response.body(), Object.class);
            parsed = decoded instanceof Map map ? map : Map.of("_value", decoded);
        }
        return new ApiResponse(response.statusCode(), parsed);
    }

    private List<Integer> concurrently(Callable<Integer> one, Callable<Integer> two) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        Callable<Integer> synchronizedCallOne = () -> {
            ready.countDown();
            if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Concurrent start timed out");
            return one.call();
        };
        Callable<Integer> synchronizedCallTwo = () -> {
            ready.countDown();
            if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Concurrent start timed out");
            return two.call();
        };
        try {
            Future<Integer> a = pool.submit(synchronizedCallOne);
            Future<Integer> b = pool.submit(synchronizedCallTwo);
            assertTrue(ready.await(10, TimeUnit.SECONDS));
            start.countDown();
            return List.of(a.get(20, TimeUnit.SECONDS), b.get(20, TimeUnit.SECONDS));
        } finally {
            pool.shutdownNow();
        }
    }

    private void verifyAudit(long claimId, String eventType, AppUser actor, String before, String after,
                             String action, String reason) {
        AuditEvent event = auditEvents.findByEntityTypeAndEntityIdOrderByOccurredAtDesc("expense_claim", claimId, PageRequest.of(0, 100))
                .getContent().stream().filter(item -> eventType.equals(item.getEventType())).findFirst().orElseThrow();
        assertEquals(actor.getId(), event.getActor().getId());
        assertEquals(before, event.getBeforeStatus());
        assertEquals(after, event.getAfterStatus());
        assertEquals(action, event.getDetailsJson().get("action").asText());
        if (reason != null) assertEquals(reason, event.getDetailsJson().get("reason").asText());
    }

    private ApiResponse createdClaim(String token, long claimId) throws Exception {
        return call(token, HttpMethod.GET, "/api/v1/expense-claims/" + claimId, null);
    }

    private static String decisionPath(long claimId) { return "/api/v1/finance/expense-claims/" + claimId + "/decision"; }
    private static String reimbursementPath(long claimId) { return "/api/v1/finance/expense-claims/" + claimId + "/reimbursement"; }
    private static long number(Object value) { return ((Number) value).longValue(); }
    private static List<Map> items(Map body) { return (List<Map>) body.get("items"); }
    private static void assertError(ApiResponse response, int status) {
        assertEquals(status, response.status());
        assertNotNull(response.body());
        assertEquals(status, number(response.body().get("status")));
        assertNotNull(response.body().get("message"));
    }

    private record ApiResponse(int status, Map body) { }
    private record DownloadResponse(int status, HttpHeaders headers, byte[] content, String errorBody) { }
    private record EntryFixture(long claimId, long entryId) { }
    private record Fixture(AppUser employee, AppUser otherEmployee, AppUser finance, AppUser manager, AppUser admin,
                           Department department) { }
}
