package com.aurelis.travel.service.expense.storage;

import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.PosixFilePermission;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.UUID;
import java.util.Set;

@Service
public class LocalReceiptStorageService implements ReceiptStorageService {
    private final Path root;

    public LocalReceiptStorageService(ReceiptStorageProperties properties) {
        this.root = properties.getDirectory().toAbsolutePath().normalize();
    }

    @Override
    public void store(String storageKey, InputStream content) throws IOException {
        Path target = resolve(storageKey);
        Files.createDirectories(root);
        restrictPermissions(root, true);
        boolean created = false;
        try {
            var output = Files.newOutputStream(target, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            created = true;
            try (output) {
                content.transferTo(output);
            }
            restrictPermissions(target, false);
        } catch (IOException | RuntimeException exception) {
            if (created) try { Files.deleteIfExists(target); } catch (IOException ignored) { }
            throw exception;
        }
    }

    @Override
    public InputStream open(String storageKey) throws IOException {
        Path target = resolve(storageKey);
        if (!Files.isRegularFile(target, LinkOption.NOFOLLOW_LINKS)) throw new IOException("Receipt content is unavailable");
        return Files.newInputStream(target, StandardOpenOption.READ, LinkOption.NOFOLLOW_LINKS);
    }

    @Override
    public boolean verify(String storageKey, long expectedSize, String expectedContentType) throws IOException {
        if (expectedSize <= 0 || expectedSize > 5L * 1024 * 1024) return false;
        byte[] bytes;
        try (InputStream input = open(storageKey)) {
            bytes = input.readNBytes(Math.toIntExact(expectedSize) + 1);
        } catch (IOException exception) {
            return false;
        }
        return bytes.length == expectedSize && expectedContentType != null
                && expectedContentType.equals(ReceiptFileValidator.detectMime(bytes));
    }

    @Override
    public void delete(String storageKey) throws IOException {
        Files.deleteIfExists(resolve(storageKey));
    }

    private Path resolve(String storageKey) throws IOException {
        if (storageKey == null) throw new IOException("Invalid receipt key");
        try {
            UUID parsed = UUID.fromString(storageKey);
            if (!parsed.toString().equalsIgnoreCase(storageKey)) throw new IllegalArgumentException();
        } catch (IllegalArgumentException exception) {
            throw new IOException("Invalid receipt key", exception);
        }
        Path target = root.resolve(storageKey).normalize();
        if (!target.startsWith(root) || target.equals(root)) throw new IOException("Invalid receipt key");
        return target;
    }

    private static void restrictPermissions(Path path, boolean directory) throws IOException {
        Set<PosixFilePermission> permissions = directory
                ? PosixFilePermissions.fromString("rwx------")
                : PosixFilePermissions.fromString("rw-------");
        try { Files.setPosixFilePermissions(path, permissions); }
        catch (UnsupportedOperationException ignored) { }
    }
}
