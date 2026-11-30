package com.aurelis.travel.service.expense.storage;

import com.aurelis.travel.exception.BusinessRuleException;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Locale;

@Component
public class ReceiptFileValidator {
    private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a};
    private final ReceiptStorageProperties properties;

    public ReceiptFileValidator(ReceiptStorageProperties properties) { this.properties = properties; }

    public ValidatedReceipt validate(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BusinessRuleException("Receipt file must not be empty");
        long maxBytes = properties.getMaxFileSize().toBytes();
        if (maxBytes <= 0) throw new IllegalStateException("Receipt maximum size must be positive");
        if (file.getSize() > maxBytes) throw new BusinessRuleException("Receipt exceeds the maximum upload size");
        String name = sanitizeFilename(file.getOriginalFilename());
        String extension = extension(name);
        String expectedMime = switch (extension) {
            case "pdf" -> "application/pdf";
            case "jpg", "jpeg" -> "image/jpeg";
            case "png" -> "image/png";
            default -> throw new BusinessRuleException("Only PDF, JPG, JPEG and PNG receipts are supported");
        };
        String declaredMime = file.getContentType();
        if (declaredMime == null || !expectedMime.equalsIgnoreCase(declaredMime.trim()))
            throw new BusinessRuleException("Declared content type does not match the receipt extension");
        if (!properties.getAllowedContentTypes().contains(expectedMime))
            throw new BusinessRuleException("Receipt content type is not enabled");
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException exception) {
            throw new BusinessRuleException("Receipt file could not be read");
        }
        if (bytes.length == 0) throw new BusinessRuleException("Receipt file must not be empty");
        if (bytes.length > maxBytes) throw new BusinessRuleException("Receipt exceeds the maximum upload size");
        String actualMime = detectMime(bytes);
        if (!expectedMime.equals(actualMime)) throw new BusinessRuleException("Receipt file signature does not match its extension and content type");
        return new ValidatedReceipt(name, actualMime, bytes);
    }

    public static String sanitizeFilename(String input) {
        if (input == null || input.isBlank()) throw new BusinessRuleException("Receipt filename is required");
        String leaf = input.replace('\\', '/');
        leaf = leaf.substring(leaf.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}]", "").trim();
        leaf = leaf.replaceAll("[^\\p{L}\\p{N}._ -]", "_");
        if (leaf.isBlank() || leaf.equals(".") || leaf.equals("..")) throw new BusinessRuleException("Receipt filename is invalid");
        if (leaf.length() > 255) leaf = leaf.substring(0, 255);
        return leaf;
    }

    private static String extension(String filename) {
        int dot = filename.lastIndexOf('.');
        return dot < 0 ? "" : filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    public static String detectMime(byte[] bytes) {
        if (startsWith(bytes, new byte[]{'%', 'P', 'D', 'F', '-'})) return "application/pdf";
        if (bytes.length >= 3 && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff)
            return "image/jpeg";
        if (startsWith(bytes, PNG_SIGNATURE)) return "image/png";
        return "application/octet-stream";
    }

    private static boolean startsWith(byte[] bytes, byte[] prefix) {
        if (bytes.length < prefix.length) return false;
        for (int i = 0; i < prefix.length; i++) if (bytes[i] != prefix[i]) return false;
        return true;
    }

    public record ValidatedReceipt(String originalName, String contentType, byte[] content) { }
}
