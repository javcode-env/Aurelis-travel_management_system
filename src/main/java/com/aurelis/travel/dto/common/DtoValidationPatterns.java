package com.aurelis.travel.dto.common;

/** Shared exact-value patterns that mirror constrained database values. */
public final class DtoValidationPatterns {

    public static final String INR_CURRENCY = "INR";
    public static final String TRAVEL_CLASS = "ECONOMY|PREMIUM_ECONOMY|BUSINESS";
    public static final String EXPENSE_CATEGORY = "FOOD|STAY|TRANSPORT";
    public static final String TRAVEL_SEGMENT_MODE = "FLIGHT|TRAIN|BUS|CAB";
    public static final String WORKFLOW_STAGE = "MANAGER|ADMIN";

    private DtoValidationPatterns() {
    }
}
