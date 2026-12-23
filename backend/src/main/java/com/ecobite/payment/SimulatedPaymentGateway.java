package com.ecobite.payment;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Simulated external Payment Gateway adapter (Slide 8 & Slide 17-19).
 * Supports normal charges, deterministic payment decline (Scenario 4 -> 402), and automatic refunds (Scenarios 5-7).
 */
@Component
public class SimulatedPaymentGateway implements PaymentGatewayClient {

    private static final Logger log = LoggerFactory.getLogger(SimulatedPaymentGateway.class);

    @Override
    public PaymentResult charge(String orderNumber, BigDecimal amount, String paymentMethod, boolean simulateDecline) {
        if (simulateDecline || "DECLINED_TEST_CARD".equalsIgnoreCase(paymentMethod)) {
            log.warn("Payment declined by gateway for order {} (amount={} EGP)", orderNumber, amount);
            return new PaymentResult(false, null, "Card declined by payment gateway (insufficient funds or test decline).");
        }
        String ref = "PAY-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        log.info("Payment charged successfully: ref={}, order={}, amount={} EGP, method={}",
            ref, orderNumber, amount, paymentMethod);
        return new PaymentResult(true, ref, null);
    }

    @Override
    public PaymentResult refund(String paymentReference, BigDecimal amount) {
        String refundRef = "REF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        log.info("Refund issued: refundRef={}, originalRef={}, amount={} EGP", refundRef, paymentReference, amount);
        return new PaymentResult(true, refundRef, null);
    }
}
