package com.aurelis.travel.service.expense.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.unit.DataSize;

import java.nio.file.Path;
import java.util.Set;

@ConfigurationProperties(prefix = "app.receipts")
public class ReceiptStorageProperties {
    private Path directory = Path.of(System.getProperty("user.home"), ".aurelis", "private-receipts");
    private DataSize maxFileSize = DataSize.ofMegabytes(5);
    private DataSize maxRequestSize = DataSize.ofMegabytes(6);
    private Set<String> allowedContentTypes = Set.of("application/pdf", "image/jpeg", "image/png");

    public Path getDirectory() { return directory; }
    public void setDirectory(Path directory) { this.directory = directory; }
    public DataSize getMaxFileSize() { return maxFileSize; }
    public void setMaxFileSize(DataSize maxFileSize) { this.maxFileSize = maxFileSize; }
    public DataSize getMaxRequestSize() { return maxRequestSize; }
    public void setMaxRequestSize(DataSize maxRequestSize) { this.maxRequestSize = maxRequestSize; }
    public Set<String> getAllowedContentTypes() { return allowedContentTypes; }
    public void setAllowedContentTypes(Set<String> allowedContentTypes) { this.allowedContentTypes = Set.copyOf(allowedContentTypes); }
}
