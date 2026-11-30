package com.aurelis.travel.exception;

public class DuplicateResourceException extends RuntimeException {
    public DuplicateResourceException(String resource, String key) {
        super(resource + " already exists: " + key);
    }
}
