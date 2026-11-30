package com.aurelis.travel.service.expense;

import com.aurelis.travel.exception.BusinessRuleException;
import com.aurelis.travel.service.expense.storage.LocalReceiptStorageService;
import com.aurelis.travel.service.expense.storage.ReceiptFileValidator;
import com.aurelis.travel.service.expense.storage.ReceiptStorageProperties;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ReceiptStorageTest {
    @TempDir Path temporaryDirectory;

    @Test
    void acceptsPdfJpegAndPngSignatures() {
        ReceiptFileValidator validator = new ReceiptFileValidator(new ReceiptStorageProperties());
        assertEquals("application/pdf", validator.validate(upload("receipt.pdf", "application/pdf", pdf())).contentType());
        assertEquals("image/jpeg", validator.validate(upload("receipt.jpg", "image/jpeg", jpeg())).contentType());
        assertEquals("image/jpeg", validator.validate(upload("receipt.jpeg", "image/jpeg", jpeg())).contentType());
        assertEquals("image/png", validator.validate(upload("receipt.png", "image/png", png())).contentType());
    }

    @Test
    void rejectsUnsupportedExtensionMimeSignatureEmptyAndOversize() {
        ReceiptFileValidator validator = new ReceiptFileValidator(new ReceiptStorageProperties());
        assertThrows(BusinessRuleException.class, () -> validator.validate(upload("receipt.txt", "text/plain", pdf())));
        assertThrows(BusinessRuleException.class, () -> validator.validate(upload("receipt.pdf", "image/png", pdf())));
        assertThrows(BusinessRuleException.class, () -> validator.validate(upload("receipt.pdf", "application/pdf", new byte[]{1, 2, 3})));
        assertThrows(BusinessRuleException.class, () -> validator.validate(upload("receipt.pdf", "application/pdf", new byte[0])));
        assertThrows(BusinessRuleException.class, () -> validator.validate(upload("receipt.pdf", "application/pdf", new byte[5 * 1024 * 1024 + 1])));
    }

    @Test
    void localStorageRejectsPathTraversalAndOverwriteAndHidesMissingFiles() throws Exception {
        ReceiptStorageProperties properties = new ReceiptStorageProperties();
        properties.setDirectory(temporaryDirectory.resolve("private"));
        LocalReceiptStorageService storage = new LocalReceiptStorageService(properties);
        String key = UUID.randomUUID().toString();
        storage.store(key, new java.io.ByteArrayInputStream(pdf()));
        assertArrayEquals(pdf(), storage.open(key).readAllBytes());
        assertThrows(IOException.class, () -> storage.store(key, new java.io.ByteArrayInputStream(pdf())));
        assertThrows(IOException.class, () -> storage.open("..\\outside"));
        assertThrows(IOException.class, () -> storage.open(UUID.randomUUID().toString()));
        assertThrows(IOException.class, () -> storage.delete("../outside"));
        assertTrue(Files.isRegularFile(properties.getDirectory().resolve(key)));
    }

    @Test
    void sanitizesClientFilenameWithoutKeepingClientPath() {
        assertEquals("receipt.pdf", ReceiptFileValidator.sanitizeFilename("..\\private\\receipt.pdf"));
        assertFalse(ReceiptFileValidator.sanitizeFilename("C:/private/receipt.pdf").contains("/"));
    }

    private static MockMultipartFile upload(String name, String mime, byte[] bytes) {
        return new MockMultipartFile("file", name, mime, bytes);
    }
    static byte[] pdf() { return "%PDF-1.7\nreceipt".getBytes(java.nio.charset.StandardCharsets.US_ASCII); }
    static byte[] jpeg() { return new byte[]{(byte) 0xff, (byte) 0xd8, (byte) 0xff, 0x00, 0x01}; }
    static byte[] png() { return new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00}; }
}
