package com.aurelis.travel.service.expense.storage;

import java.io.IOException;
import java.io.InputStream;

/** Private object storage abstraction. Keys are opaque server-generated identifiers. */
public interface ReceiptStorageService {
    void store(String storageKey, InputStream content) throws IOException;
    InputStream open(String storageKey) throws IOException;
    /** Checks object presence, exact recorded size, and supported file signature without revealing a path/key. */
    boolean verify(String storageKey, long expectedSize, String expectedContentType) throws IOException;
    void delete(String storageKey) throws IOException;
}
