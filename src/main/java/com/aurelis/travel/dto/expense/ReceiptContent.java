package com.aurelis.travel.dto.expense;

/** Internal download payload; never serialized as an API response. */
public record ReceiptContent(String originalName, String contentType, byte[] content) { }
