package com.aurelis.travel.controller.reporting;

import com.aurelis.travel.dto.reporting.ExpenseReportResponse;
import com.aurelis.travel.dto.reporting.TravelReportResponse;
import com.aurelis.travel.service.reporting.ReportingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/reports")
@Tag(name = "Reporting")
@SecurityRequirement(name = "bearerAuth")
public class ReportingController {
    private final ReportingService reporting;
    public ReportingController(ReportingService reporting) { this.reporting = reporting; }

    @GetMapping("/travel")
    @Operation(summary = "Get the authenticated employee's travel summary for a date range")
    public ResponseEntity<TravelReportResponse> travel(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(reporting.travelReport(from, to));
    }

    @GetMapping("/expenses")
    @Operation(summary = "Get the authenticated employee's expense summary for a date range")
    public ResponseEntity<ExpenseReportResponse> expenses(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(reporting.expenseReport(from, to));
    }
}
