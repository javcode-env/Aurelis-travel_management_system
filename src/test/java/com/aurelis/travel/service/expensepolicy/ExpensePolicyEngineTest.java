package com.aurelis.travel.service.expensepolicy;

import com.aurelis.travel.entity.ExpenseEntry;
import com.aurelis.travel.entity.ExpensePolicyRule;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ExpensePolicyEngineTest {
    private final ExpensePolicyEngine engine = new ExpensePolicyEngine();
    private final LocalDate day = LocalDate.of(2026, 10, 4);

    @Test
    void acceptsValidFoodAndTransportationEntriesAndFlagsPerEntryLimit() {
        var rules = List.of(rule("CAB_LIMIT", "MAX_PER_ENTRY", "TRANSPORT", "ENTRY", "100", "BLOCK"));
        var ok = List.of(entry(ExpenseEntry.Category.TRANSPORT, 1, "80"));
        assertTrue(engine.evaluate(ok, rules, Set.of(), new BigDecimal("80")).isEmpty());
        var tooHigh = entry(ExpenseEntry.Category.TRANSPORT, 1, "101");
        var finding = engine.evaluate(List.of(tooHigh), rules, Set.of(), new BigDecimal("101")).getFirst();
        assertEquals("BLOCK", finding.severity());
        assertEquals(new BigDecimal("100"), finding.configuredAmount());
    }

    @Test
    void aggregatesFoodAndTransportationByCalendarDay() {
        var rules = List.of(rule("MEALS_DAILY", "MAX_PER_DAY", "FOOD", "DAY", "50", "WARNING"));
        var findings = engine.evaluate(List.of(entry(ExpenseEntry.Category.FOOD, 1, "30"),
                entry(ExpenseEntry.Category.FOOD, 1, "25"), entry(ExpenseEntry.Category.FOOD, 2, "20")),
                rules, Set.of(), new BigDecimal("75"));
        assertEquals(1, findings.size());
        assertEquals(day, findings.getFirst().affectedDate());
        assertEquals(new BigDecimal("75"), findings.getFirst().observedAmount());
        assertEquals("WARNING", findings.getFirst().severity());
    }

    @Test
    void calculatesLodgingTotalFromNightCountAndRequiresPositiveNights() {
        var rules = List.of(rule("STAY_NIGHT", "MAX_PER_NIGHT", "STAY", "NIGHT", "30", "WARNING"));
        assertTrue(engine.evaluate(List.of(entry(ExpenseEntry.Category.STAY, 2, "60")), rules, Set.of(), new BigDecimal("60")).isEmpty());
        var above = engine.evaluate(List.of(entry(ExpenseEntry.Category.STAY, 2, "61")), rules, Set.of(), new BigDecimal("61"));
        assertEquals(new BigDecimal("30.50"), above.getFirst().observedAmount());
        var missing = engine.evaluate(List.of(entry(ExpenseEntry.Category.STAY, null, "60")), rules, Set.of(), new BigDecimal("60"));
        assertEquals("BLOCK", missing.getFirst().severity());
        assertEquals("STAY_NIGHT", missing.getFirst().ruleCode());
        assertTrue(missing.getFirst().explanation().contains("night count"));
    }

    @Test
    void evaluatesClaimTotalAndReceiptThresholdUsingVerifiedReceiptIds() {
        var claimRule = rule("CLAIM_MAX", "MAX_CLAIM", null, "CLAIM", "100", "BLOCK");
        var receiptRule = rule("FOOD_RECEIPT", "RECEIPT_REQUIRED_ABOVE", "FOOD", "ENTRY", "20", "BLOCK");
        ExpenseEntry entry = mock(ExpenseEntry.class);
        when(entry.getId()).thenReturn(51L);
        when(entry.getCategory()).thenReturn(ExpenseEntry.Category.FOOD);
        when(entry.getExpenseDate()).thenReturn(day);
        when(entry.getAmount()).thenReturn(new BigDecimal("25"));
        assertEquals(2, engine.evaluate(List.of(entry), List.of(claimRule, receiptRule), Set.of(), new BigDecimal("101")).size());
        assertEquals(1, engine.evaluate(List.of(entry), List.of(claimRule, receiptRule), Set.of(51L), new BigDecimal("101")).size());
    }

    private ExpenseEntry entry(ExpenseEntry.Category category, Integer nights, String amount) {
        return ExpenseEntry.create(null, category, day, nights, new BigDecimal(amount), "INR", null, LocalDateTime.now());
    }
    private ExpensePolicyRule rule(String code, String type, String category, String scope, String amount, String severity) {
        return ExpensePolicyRule.create(null, code, type, category, scope, new BigDecimal(amount), severity);
    }
}
