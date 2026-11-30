package com.aurelis.travel.service.expensepolicy;

import com.aurelis.travel.entity.ExpenseEntry;
import com.aurelis.travel.entity.ExpensePolicyRule;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

/** Pure rule evaluator: no database, clock, or security dependencies. */
public class ExpensePolicyEngine {
    public List<Finding> evaluate(List<ExpenseEntry> entries, List<ExpensePolicyRule> rules,
                                  Set<Long> validReceiptEntryIds, BigDecimal claimTotal) {
        List<Finding> findings = new ArrayList<>();
        for (ExpensePolicyRule rule : rules) {
            switch (rule.getRuleType()) {
                case "MAX_PER_ENTRY" -> entries.stream().filter(e -> matches(rule, e))
                        .filter(e -> e.getAmount().compareTo(rule.getConfiguredAmount()) > 0)
                        .forEach(e -> findings.add(finding(rule, e, e.getExpenseDate(), e.getAmount(), rule.getConfiguredAmount(),
                                e.getCategory().name() + " entry exceeds the configured per-entry maximum.", "Reduce the entry amount or split/correct the expense.")));
                case "MAX_PER_DAY" -> entries.stream().filter(e -> matches(rule, e))
                        .collect(java.util.stream.Collectors.groupingBy(ExpenseEntry::getExpenseDate, TreeMap::new,
                                java.util.stream.Collectors.toList()))
                        .forEach((date, daily) -> {
                            BigDecimal total = daily.stream().map(ExpenseEntry::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
                            if (total.compareTo(rule.getConfiguredAmount()) > 0)
                                findings.add(finding(rule, null, date, total, rule.getConfiguredAmount(),
                                        rule.getCategory() + " daily total exceeds the configured maximum.", "Correct or explain the expenses for this date."));
                        });
                case "MAX_PER_NIGHT" -> entries.stream().filter(e -> matches(rule, e)).forEach(e -> {
                    if (e.getNights() == null || e.getNights() <= 0) {
                        findings.add(new Finding(rule.getRuleCode(), "BLOCK", e.getCategory().name(), e, e.getExpenseDate(),
                                e.getAmount(), rule.getConfiguredAmount(), "A positive night count is required for this lodging rule.",
                                "Enter the number of nights for this STAY expense."));
                    } else {
                        BigDecimal allowedTotal = rule.getConfiguredAmount().multiply(BigDecimal.valueOf(e.getNights()));
                        if (e.getAmount().compareTo(allowedTotal) > 0) {
                            BigDecimal perNight = e.getAmount().divide(BigDecimal.valueOf(e.getNights()), 2, RoundingMode.HALF_UP);
                            findings.add(finding(rule, e, e.getExpenseDate(), perNight, rule.getConfiguredAmount(),
                                    "STAY amount per night exceeds the configured maximum.", "Correct the night count or expense amount."));
                        }
                    }
                });
                case "RECEIPT_REQUIRED_ABOVE" -> entries.stream().filter(e -> matches(rule, e))
                        .filter(e -> e.getAmount().compareTo(rule.getConfiguredAmount()) > 0)
                        .filter(e -> !validReceiptEntryIds.contains(e.getId()))
                        .forEach(e -> findings.add(finding(rule, e, e.getExpenseDate(), e.getAmount(), rule.getConfiguredAmount(),
                                "A valid receipt is required above the configured threshold.", "Upload a valid receipt for this expense entry.")));
                case "MAX_CLAIM" -> {
                    if (claimTotal.compareTo(rule.getConfiguredAmount()) > 0)
                        findings.add(finding(rule, null, null, claimTotal, rule.getConfiguredAmount(),
                                "Claim total exceeds the configured maximum.", "Correct the claim total or review the expenses."));
                }
                default -> throw new IllegalArgumentException("Unsupported persisted expense policy rule type");
            }
        }
        findings.sort(Comparator.comparing(Finding::ruleCode)
                .thenComparing(f -> f.affectedDate() == null ? LocalDate.MIN : f.affectedDate())
                .thenComparing(f -> f.expenseEntry() == null || f.expenseEntry().getId() == null ? 0L : f.expenseEntry().getId()));
        return List.copyOf(findings);
    }

    private static boolean matches(ExpensePolicyRule rule, ExpenseEntry entry) {
        return rule.getCategory() != null && entry.getCategory() != null
                && rule.getCategory().equals(entry.getCategory().name());
    }

    private static Finding finding(ExpensePolicyRule rule, ExpenseEntry entry, LocalDate date,
                                   BigDecimal observed, BigDecimal configured, String explanation, String correction) {
        return new Finding(rule.getRuleCode(), rule.getEnforcementLevel(), rule.getCategory(), entry, date,
                observed, configured, explanation, correction);
    }

    public record Finding(String ruleCode, String severity, String category, ExpenseEntry expenseEntry,
                          LocalDate affectedDate, BigDecimal observedAmount, BigDecimal configuredAmount,
                          String explanation, String suggestedCorrection) { }
}
