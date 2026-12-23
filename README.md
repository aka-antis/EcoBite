# EcoBite — Food Waste Reduction Platform (Task 4 Working Demo)

Full-stack implementation of EcoBite's **Place an Order** business flow (Task 3 → Task 4) using the architecture and tech stack from the presentation:
- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS (`frontend/`)
- **Backend:** Spring Boot 3.5 (Java) + Spring Security (JWT) + Spring Data JPA + Spring Cache + `@Scheduled` Order Timeout Scheduler + Event Notification Worker (SSE / RabbitMQ) + Actuator & Micrometer Prometheus (`backend/`)
- **Web Server & Production Stack:** Nginx reverse proxy + Docker Compose with PostgreSQL + PostGIS, Redis, RabbitMQ, Prometheus & Grafana (`docker-compose.yml`, `nginx/nginx.conf`, `monitoring/prometheus.yml`)
- **Task 4 Written Answers (Publishing, Costs & Monitoring):** See [TASK4_REPORT.md](./TASK4_REPORT.md)

---

## Quick Start (Local Zero-Config Demo — No Docker Required)

The backend runs out-of-the-box with embedded **H2 in PostgreSQL compatibility mode** and seeds all 6 Maadi restaurants, surplus listings, demo accounts, pending approvals, and complaints automatically.

### 1. Start the Spring Boot Backend (`http://localhost:8080`)
```powershell
cd backend
# Ensure Java 21+ is on PATH (or set JAVA_HOME to your JDK)
gradle bootRun
```

### 2. Start the React Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173** in your browser. Vite proxies `/api` and `/actuator` automatically to `http://localhost:8080`.

---

## Full Production-Like Stack (Docker Compose: PostgreSQL + PostGIS + Redis + RabbitMQ + Nginx + Prometheus + Grafana)
```powershell
docker compose up --build
```
- Web App (Nginx + React): `http://localhost`
- Spring Boot API: `http://localhost:8080`
- RabbitMQ Management UI: `http://localhost:15672` (`guest` / `guest`)
- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001` (`admin` / `admin`)

---

## Demo Accounts (Password: `password123`)
Use the **Customer / Business / Admin** quick-switcher in the top bar or sign in manually:
- **Customer:** `customer@ecobite.app` / `password123`
- **Restaurant (Approved — Healthy Eats Cafe):** `business@ecobite.app` / `password123`
- **Restaurant (Pending Admin Approval — BR8):** `pending@ecobite.app` / `password123`
- **Admin:** `admin@ecobite.app` / `password123`

---

## How to Run Unit & Integration Tests

### Backend (JUnit 5 + Mockito Unit Tests + `@SpringBootTest` MockMvc Integration Tests)
```powershell
cd backend
gradle test
```
Covers all 8 order scenarios (Normal lifecycle + BR7 rating, 401 unauthenticated, 409 insufficient stock + concurrent last-item rush, 402 payment rollback, restaurant rejection + refund, timeout scheduler expiry + refund, customer cancel + refund, 500 transactional rollback) plus BR8 approval and Actuator health/metrics.

### Frontend (Vitest + React Testing Library)
```powershell
cd frontend
npm test
```

---

## Live Demo Walkthrough (All 8 Order Scenarios)
1. **Scenario 1 (Normal Flow + BR7 Rating):** Sign in as **Customer** → pick *Mixed Mediterranean Bowl* → Checkout & Pay → switch to **Business** → click **Accept** → **Start Preparing** → **Mark Ready for Pickup** → **Confirm Picked Up** → switch back to **Customer** → Order Tracking → submit a **5-star rating**!
2. **Scenario 2 (Not Logged In):** Click **Out** to browse as Guest → select a meal → click **Continue to Checkout** → redirected to Login while your meal is preserved → sign in → returned straight to Checkout!
3. **Scenario 3 (Not Enough Stock — `409 Conflict`):** Increase quantity above available stock in Cart → Confirm Order → backend returns `409 Conflict { availableQuantity }` → click **Adjust quantity to X left**.
4. **Scenario 4 (Payment Fails — `402 Payment Required`):** Check **"Scenario 4: Simulate payment gateway decline"** in Checkout → Confirm Order → returns `402`, rolls back reserved stock, and creates no order.
5. **Scenario 5 (Restaurant Rejects):** Place an order → switch to **Business** → click **Decline** and enter a reason → stock returns to marketplace and Customer sees rejection reason + **REFUNDED** status.
6. **Scenario 6 (No Answer in Time — Timeout Scheduler):** Check **"Scenario 6: Use 15-second restaurant timeout"** at Checkout (or click **Simulate Timeout Now** on Order Tracking) → `OrderTimeoutScheduler` sets status `EXPIRED`, releases stock, and refunds payment.
7. **Scenario 7 (Customer Cancels):** While order is `PENDING`, click **Cancel Order & Refund** → stock is released and payment is refunded.
8. **Scenario 8 (System Error Rollback):** Verified automatically in `OrderFlowIntegrationTest.scenario8_unexpectedSystemError_rollsBackTransactionCompletely()`.
