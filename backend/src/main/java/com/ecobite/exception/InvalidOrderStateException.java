package com.ecobite.exception;

public class InvalidOrderStateException extends RuntimeException {
    private final String currentStatus;

    public InvalidOrderStateException(String message, String currentStatus) {
        super(message);
        this.currentStatus = currentStatus;
    }

    public String getCurrentStatus() {
        return currentStatus;
    }
}
