package com.ecobite.payment;

import java.math.BigDecimal;

public interface PaymentGatewayClient {

    record PaymentResult(boolean success, String reference, String failureReason) {}

    PaymentResult charge(String orderNumber, BigDecimal amount, String paymentMethod, boolean simulateDecline);

    PaymentResult refund(String paymentReference, BigDecimal amount);
}
