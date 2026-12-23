package com.ecobite;

import com.ecobite.model.FoodListing;
import com.ecobite.model.Order;
import com.ecobite.model.OrderStatus;
import com.ecobite.payment.PaymentGatewayClient;
import com.ecobite.repository.FoodListingRepository;
import com.ecobite.repository.NotificationRepository;
import com.ecobite.repository.OrderRepository;
import com.ecobite.service.OrderTimeoutScheduler;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Full-stack integration tests covering all 8 "Place an Order" scenarios from Slides 15–19,
 * concurrent last-item stock safety (Slide 11 & 12), BR8 Admin approval, and Actuator health/metrics.
 */
@SpringBootTest
@AutoConfigureMockMvc
class OrderFlowIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private FoodListingRepository listingRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private OrderTimeoutScheduler timeoutScheduler;

    @MockitoSpyBean
    private PaymentGatewayClient paymentGatewaySpy;

    private String loginAndGetToken(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
            .andExpect(status().isOk())
            .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    @Test
    void scenario1_normalOrderLifecycleAndRating() throws Exception {
        String customerToken = loginAndGetToken("customer@ecobite.app", "password123");
        String businessToken = loginAndGetToken("business@ecobite.app", "password123");

        FoodListing bowl = listingRepository.findAll().stream()
            .filter(l -> l.getName().contains("Mediterranean Bowl")).findFirst().orElseThrow();
        int stockBefore = bowl.getAvailableQuantity();

        // 1. Place order
        MvcResult createRes = mockMvc.perform(post("/api/orders")
                .header("Authorization", "Bearer " + customerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"listingId": %d, "quantity": 1, "paymentMethod": "CARD", "simulatePaymentFailure": false}
                    """.formatted(bowl.getId())))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andExpect(jsonPath("$.paymentStatus").value("CHARGED"))
            .andReturn();

        long orderId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();
        assertThat(listingRepository.findById(bowl.getId()).orElseThrow().getAvailableQuantity())
            .isEqualTo(stockBefore - 1);

        // Notification worker pushed ORDER_PLACED to restaurant owner
        assertThat(notificationRepository.findTop30ByRecipientEmailIgnoreCaseOrderByCreatedAtDesc("business@ecobite.app"))
            .anyMatch(n -> orderId == n.getOrderId() && "ORDER_PLACED".equals(n.getEventType()));

        // 2. Restaurant accepts -> preparing -> ready -> picked up
        mockMvc.perform(post("/api/orders/{id}/accept", orderId)
                .header("Authorization", "Bearer " + businessToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ACCEPTED"));

        mockMvc.perform(patch("/api/orders/{id}/status", orderId)
                .header("Authorization", "Bearer " + businessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"PREPARING\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PREPARING"));

        mockMvc.perform(patch("/api/orders/{id}/status", orderId)
                .header("Authorization", "Bearer " + businessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"READY_FOR_PICKUP\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("READY_FOR_PICKUP"));

        mockMvc.perform(patch("/api/orders/{id}/status", orderId)
                .header("Authorization", "Bearer " + businessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"PICKED_UP\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PICKED_UP"));

        // 3. Customer rates the restaurant (BR7)
        mockMvc.perform(post("/api/orders/{id}/rating", orderId)
                .header("Authorization", "Bearer " + customerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"score\":5,\"comment\":\"Great surplus meal!\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.rated").value(true));
    }

    @Test
    void scenario2_notLoggedIn_returns401Unauthorized() throws Exception {
        mockMvc.perform(post("/api/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"listingId\":1,\"quantity\":1,\"paymentMethod\":\"CARD\"}"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
    }

    @Test
    void scenario3_notEnoughStock_returns409WithRemainingQuantity() throws Exception {
        String customerToken = loginAndGetToken("customer@ecobite.app", "password123");
        FoodListing pasta = listingRepository.findAll().stream()
            .filter(l -> l.getName().contains("Pasta")).findFirst().orElseThrow();
        int available = pasta.getAvailableQuantity();

        mockMvc.perform(post("/api/orders")
                .header("Authorization", "Bearer " + customerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"listingId": %d, "quantity": %d, "paymentMethod": "CARD"}
                    """.formatted(pasta.getId(), available + 5)))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.error").value("INSUFFICIENT_STOCK"))
            .andExpect(jsonPath("$.availableQuantity").value(available));

        // Stock must remain completely untouched
        assertThat(listingRepository.findById(pasta.getId()).orElseThrow().getAvailableQuantity())
            .isEqualTo(available);
    }

    @Test
    void scenario3b_concurrentLastItemRush_preventsOverselling() throws Exception {
        String customerToken = loginAndGetToken("customer@ecobite.app", "password123");
        FoodListing burger = listingRepository.findAll().stream()
            .filter(l -> l.getName().contains("Burger")).findFirst().orElseThrow();
        burger.setAvailableQuantity(1);
        listingRepository.saveAndFlush(burger);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch startGate = new CountDownLatch(1);
        List<Future<Integer>> futures = new ArrayList<>();

        for (int i = 0; i < 2; i++) {
            futures.add(pool.submit(() -> {
                startGate.await();
                return mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                            {"listingId": %d, "quantity": 1, "paymentMethod": "CARD"}
                            """.formatted(burger.getId())))
                    .andReturn().getResponse().getStatus();
            }));
        }
        startGate.countDown();
        List<Integer> statuses = List.of(futures.get(0).get(10, TimeUnit.SECONDS), futures.get(1).get(10, TimeUnit.SECONDS));
        pool.shutdownNow();

        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
        assertThat(listingRepository.findById(burger.getId()).orElseThrow().getAvailableQuantity()).isEqualTo(0);

        // Restore stock for other tests (reload fresh entity after atomic update)
        FoodListing freshBurger = listingRepository.findById(burger.getId()).orElseThrow();
        freshBurger.setAvailableQuantity(2);
        listingRepository.saveAndFlush(freshBurger);
    }

    @Test
    void scenario4_paymentFails_returns402AndRollsBackReservedStock() throws Exception {
        String customerToken = loginAndGetToken("customer@ecobite.app", "password123");
        FoodListing sandwich = listingRepository.findAll().stream()
            .filter(l -> l.getName().contains("Sandwich")).findFirst().orElseThrow();
        int stockBefore = sandwich.getAvailableQuantity();
        long ordersBefore = orderRepository.count();

        mockMvc.perform(post("/api/orders")
                .header("Authorization", "Bearer " + customerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"listingId": %d, "quantity": 2, "paymentMethod": "CARD", "simulatePaymentFailure": true}
                    """.formatted(sandwich.getId())))
            .andExpect(status().isPaymentRequired())
            .andExpect(jsonPath("$.error").value("PAYMENT_FAILED"));

        // Transactional rollback: stock intact and no order created
        assertThat(listingRepository.findById(sandwich.getId()).orElseThrow().getAvailableQuantity())
            .isEqualTo(stockBefore);
        assertThat(orderRepository.count()).isEqualTo(ordersBefore);
    }

    @Test
    void scenario5_restaurantRejects_releasesStockAndRefundsPayment() throws Exception {
        String customerToken = loginAndGetToken("customer@ecobite.app", "password123");
        String businessToken = loginAndGetToken("business@ecobite.app", "password123");
        FoodListing salad = listingRepository.findAll().stream()
            .filter(l -> l.getName().contains("Salad")).findFirst().orElseThrow();
        int stockBefore = salad.getAvailableQuantity();

        MvcResult placed = mockMvc.perform(post("/api/orders")
                .header("Authorization", "Bearer " + customerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"listingId": %d, "quantity": 2, "paymentMethod": "CARD"}
                    """.formatted(salad.getId())))
            .andExpect(status().isCreated())
            .andReturn();
        long orderId = objectMapper.readTree(placed.getResponse().getContentAsString()).get("id").asLong();
        assertThat(listingRepository.findById(salad.getId()).orElseThrow().getAvailableQuantity())
            .isEqualTo(stockBefore - 2);

        mockMvc.perform(post("/api/orders/{id}/reject", orderId)
                .header("Authorization", "Bearer " + businessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"Kitchen closed early\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("REJECTED"))
            .andExpect(jsonPath("$.paymentStatus").value("REFUNDED"))
            .andExpect(jsonPath("$.rejectionReason").value("Kitchen closed early"));

        assertThat(listingRepository.findById(salad.getId()).orElseThrow().getAvailableQuantity())
            .isEqualTo(stockBefore);
    }

    @Test
    void scenario6_noAnswerInTime_schedulerExpiresOrderReleasesStockAndRefunds() throws Exception {
        String customerToken = loginAndGetToken("customer@ecobite.app", "password123");
        FoodListing asian = listingRepository.findAll().stream()
            .filter(l -> l.getName().contains("Asian")).findFirst().orElseThrow();
        int stockBefore = asian.getAvailableQuantity();

        MvcResult placed = mockMvc.perform(post("/api/orders")
                .header("Authorization", "Bearer " + customerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"listingId": %d, "quantity": 1, "paymentMethod": "CARD", "timeoutSeconds": 10}
                    """.formatted(asian.getId())))
            .andExpect(status().isCreated())
            .andReturn();
        long orderId = objectMapper.readTree(placed.getResponse().getContentAsString()).get("id").asLong();

        // Simulate deadline elapsed and trigger OrderTimeoutScheduler sweep
        Order order = orderRepository.findById(orderId).orElseThrow();
        order.setExpiresAt(Instant.now().minusSeconds(5));
        orderRepository.saveAndFlush(order);

        timeoutScheduler.sweepExpiredOrders();

        Order expired = orderRepository.findById(orderId).orElseThrow();
        assertThat(expired.getStatus()).isEqualTo(OrderStatus.EXPIRED);
        assertThat(expired.getPaymentStatus().name()).isEqualTo("REFUNDED");
        assertThat(listingRepository.findById(asian.getId()).orElseThrow().getAvailableQuantity())
            .isEqualTo(stockBefore);
    }

    @Test
    void scenario7_customerCancelsBeforeAcceptance_releasesStockAndRefunds() throws Exception {
        String customerToken = loginAndGetToken("customer@ecobite.app", "password123");
        FoodListing sandwich = listingRepository.findAll().stream()
            .filter(l -> l.getName().contains("Sandwich")).findFirst().orElseThrow();
        int stockBefore = sandwich.getAvailableQuantity();

        MvcResult placed = mockMvc.perform(post("/api/orders")
                .header("Authorization", "Bearer " + customerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"listingId": %d, "quantity": 1, "paymentMethod": "CARD"}
                    """.formatted(sandwich.getId())))
            .andExpect(status().isCreated())
            .andReturn();
        long orderId = objectMapper.readTree(placed.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/orders/{id}/cancel", orderId)
                .header("Authorization", "Bearer " + customerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"))
            .andExpect(jsonPath("$.paymentStatus").value("REFUNDED"));

        assertThat(listingRepository.findById(sandwich.getId()).orElseThrow().getAvailableQuantity())
            .isEqualTo(stockBefore);
    }

    @Test
    void scenario8_unexpectedSystemError_rollsBackTransactionCompletely() throws Exception {
        String customerToken = loginAndGetToken("customer@ecobite.app", "password123");
        FoodListing sandwich = listingRepository.findAll().stream()
            .filter(l -> l.getName().contains("Sandwich")).findFirst().orElseThrow();
        int stockBefore = sandwich.getAvailableQuantity();
        long ordersBefore = orderRepository.count();

        try {
            doThrow(new RuntimeException("Simulated downstream gateway crash"))
                .when(paymentGatewaySpy).charge(anyString(), any(), anyString(), anyBoolean());

            mockMvc.perform(post("/api/orders")
                    .header("Authorization", "Bearer " + customerToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("""
                        {"listingId": %d, "quantity": 1, "paymentMethod": "CARD"}
                        """.formatted(sandwich.getId())))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error").value("SYSTEM_ERROR"));

            assertThat(listingRepository.findById(sandwich.getId()).orElseThrow().getAvailableQuantity())
                .isEqualTo(stockBefore);
            assertThat(orderRepository.count()).isEqualTo(ordersBefore);
        } finally {
            reset(paymentGatewaySpy);
        }
    }

    @Test
    void adminApprovalAndActuatorHealthWorkEndToEnd() throws Exception {
        // Pending business cannot post listings (BR8)
        String pendingBizToken = loginAndGetToken("pending@ecobite.app", "password123");
        mockMvc.perform(post("/api/restaurant/listings")
                .header("Authorization", "Bearer " + pendingBizToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"name":"Test Meal","originalPrice":300,"discountedPrice":100,"availableQuantity":3,"pickupWindow":"6 PM - 8 PM"}
                    """))
            .andExpect(status().isForbidden());

        // Actuator health & Prometheus metrics are exposed for monitoring (Task 4)
        mockMvc.perform(get("/actuator/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/actuator/metrics/ecobite.orders.placed"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.name").value("ecobite.orders.placed"));
    }
}
