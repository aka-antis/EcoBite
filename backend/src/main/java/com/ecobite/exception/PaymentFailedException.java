package com.ecobite.exception;

public class PaymentFailedException extends RuntimeException {
    private final String reason;

    public PaymentFailedException(String message, String reason) {
        super(message);
        this.reason = reason;
    }

    public String getReason() {
        return reason;
    }
}
