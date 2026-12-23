# EcoBite — Task 4 Report: Implementation, Publishing, Expected Costs & Monitoring

**Course:** Software Architecture — Dr. Ayman Zaki  
**Team:** Ahmed Mohamed Ahmed · Noureldeen Saeed · Mostafa Farid  
**Chosen Business Flow (Task 3):** **Place an Order** (Customer → App Server → Database → Payment Gateway → RabbitMQ / Notification Worker → Business Portal)

---

## 1. Summary of Implemented Working Demo & Test Coverage

The working full-stack demo implements the exact tech stack from the Task 3 presentation:
- **Frontend:** React + TypeScript + Tailwind CSS (Customer Marketplace, Food Details, Checkout, Live Order Tracking, Business Portal, Admin Portal)
- **Web Server / Proxy:** Nginx (`nginx/nginx.conf`) serving the React build and forwarding `/api` and `/actuator` traffic
- **Backend App Server:** Spring Boot 3.5 (Java) with Spring Security (JWT + RBAC), Spring Data JPA (Hibernate), Spring Cache (`@Cacheable` / Redis), `@Scheduled` Order Timeout Scheduler, Payment Gateway Adapter, Event Publisher / Notification Worker (SSE + RabbitMQ profile), and Spring Boot Actuator + Micrometer Prometheus
- **Database & Infrastructure:** PostgreSQL + PostGIS (`docker-compose.yml` & `schema-postgres-postgis.sql`) for production/Docker, plus zero-config H2 (`MODE=PostgreSQL`) for instant local demo & fast CI testing

### Automated Test Coverage (All 8 Order Scenarios Covered)
| Layer | Test Suite | What Is Verified |
|---|---|---|
| **Backend Unit Tests** | `OrderServiceUnitTest`, `ListingServiceUnitTest` | Pure business logic with JUnit 5 & Mockito: pricing & 10% tax math, atomic stock reservation, `409 Conflict` remaining qty, `402 Payment Required` failure handling, reject/cancel/expire stock release & refund, state machine guards, BR7 rating recalculation, BR8 business approval gate, Haversine distance |
| **Backend Integration Tests** | `OrderFlowIntegrationTest` (`@SpringBootTest` + `MockMvc`) | Full HTTP → Spring Security → Controller → `@Transactional` Service → JPA DB → NotificationWorker → Scheduler covering all **8 order scenarios** (Normal lifecycle + rating, `401` unauthenticated, `409` insufficient stock, **2-thread concurrent last-item rush**, `402` payment rollback, restaurant reject + refund, timeout scheduler expiry + refund, customer cancel + refund, `500` unexpected error full rollback) + BR8 approval + `/actuator/health` & `/actuator/metrics` |
| **Frontend Tests** | `OrderFlow.test.tsx` (Vitest + React Testing Library) | Checkout submission, guest redirect preserving cart (Scenario 2), `409 Conflict` quantity adjustment UI (Scenario 3), `402 Payment Failed` retry UI (Scenario 4), rejection reason banner (Scenario 5), customer cancellation (Scenario 7), and 5-star rating submission (BR7) |

---

## 2. What Do You Need to Publish EcoBite to the World?

Moving EcoBite from a local demo to a publicly accessible, secure, production-ready service requires **7 core components**:

1. **Domain Name, DNS & HTTPS/TLS Termination**
   - Purchase a domain (e.g., `ecobite.app` / `ecobite.eg`) and configure DNS (`A`/`CNAME` records via **Cloudflare** or Route 53).
   - Enable automatic **TLS/HTTPS certificates** (Let's Encrypt via Certbot/Caddy or Cloudflare Full Strict SSL) so all client traffic to Nginx is encrypted (Slide 8 & 9).
2. **Compute & Container Hosting (Nginx + React + Spring Boot + Notification Worker)**
   - Containerize the React/Nginx web layer and Spring Boot backend (already provided in `frontend/Dockerfile`, `backend/Dockerfile`, and `docker-compose.yml`).
   - Deploy to a cloud VPS/PaaS (**DigitalOcean App Platform / Droplets**, **AWS ECS Fargate / EC2**, **Railway**, or **Hetzner Cloud**).
   - At Year 1 peak load (~1,000 concurrent users, Slide 10 & 12 #3), run **2 stateless Spring Boot instances behind Nginx / Cloud Load Balancer** so deployments have zero downtime and lunch/closing-time traffic spikes are balanced.
3. **Managed Stateful Services (Database, Cache, Message Broker)**
   - **PostgreSQL 16 + PostGIS** (e.g., AWS RDS, Neon, Supabase, or DigitalOcean Managed PostgreSQL) with automated daily backups, point-in-time recovery, and a GiST spatial index for nearby search (Slide 11 & 12 #1).
   - **Managed Redis** (Upstash / DigitalOcean Managed Redis / AWS ElastiCache) for `@Cacheable("nearbyListings")` area caching and rate limiting.
   - **Managed RabbitMQ** (CloudAMQP or Amazon MQ) to decouple order placement from push notification delivery (Slide 8 & 9).
4. **Object Storage + CDN for Food Photos**
   - Store uploaded restaurant meal photos in **Cloudflare R2** or **AWS S3** behind a CDN (Slide 11 & 12 #4) with WebP/AVIF compression and lazy loading — never store binary images in PostgreSQL rows.
5. **Real External Service Integrations & Legal Compliance**
   - **Payment Gateway:** Replace `SimulatedPaymentGateway` with a PCI-DSS compliant Egyptian/international gateway such as **Paymob** (supports Egyptian cards, Meeza, Vodafone Cash, Apple Pay) or **Stripe**, using webhook signature verification and idempotency keys.
   - **Push Notifications & Transactional Email:** Connect `NotificationWorker` to **Firebase Cloud Messaging (FCM)** for Android/web push and **Resend / Amazon SES** for email receipts and password resets.
   - **Privacy Policy, Terms of Service, Food Safety Disclaimer & Business Verification (KYC)** for restaurant onboarding (BR8).
6. **Security Hardening & Secrets Management**
   - Move `JWT_SECRET`, database passwords, and payment gateway API keys into environment variables / a secret manager (AWS Secrets Manager, Doppler, or GitHub Actions Secrets).
   - Restrict `/actuator/prometheus` to internal VPC IPs only (never public internet), enable strict CORS allowlist for `https://ecobite.app`, add Nginx rate limiting on `/api/auth/**` and `/api/orders`, and enforce database migrations with **Flyway**.
7. **CI/CD Pipeline**
   - Configure **GitHub Actions** to run `./gradlew test`, `npm test`, and `npm run build` on every pull request, build versioned Docker images, and deploy automatically to staging → production on merge to `main`.

---

## 3. Expected Costs to Run It (Monthly Estimates)

Aligned with the capacity planning on **Slide 10** (*Pilot launch: ~2,000 customers & 100 businesses; Year 1 scale: ~20,000 customers, 500 businesses, up to 1,000 concurrent users at lunch/closing peaks*):

### Tier A — Pilot / Launch Phase (1 City: 2,000 Customers, 100 Businesses)
| Component | Recommended Provider / Tier | Est. Monthly Cost (USD) |
|---|---|---|
| **Domain Name** (`ecobite.app`) | Cloudflare Registrar / Namecheap (~$15/yr) | \$1.25 |
| **DNS, TLS/SSL & DDoS Protection** | Cloudflare Free Plan | \$0.00 |
| **React Frontend + Nginx** | Cloudflare Pages / Vercel (or co-hosted on VPS) | \$0.00 |
| **Spring Boot App Server + Worker** | 1× 2 vCPU / 4 GB RAM Cloud VPS or PaaS (DigitalOcean / Hetzner / Railway) | \$20 – \$24 |
| **Managed PostgreSQL + PostGIS** | DigitalOcean Managed PG (1 vCPU / 1 GB) or Supabase Pro | \$15 – \$25 |
| **Managed Redis Cache** | Upstash Redis / Managed Redis (250 MB) | \$0 – \$10 |
| **Managed RabbitMQ** | CloudAMQP Little Lemur (Free) or Tiger | \$0 – \$19 |
| **Object Storage + CDN (Food Photos)** | Cloudflare R2 (10 GB free storage, \$0 egress) | \$0 – \$2 |
| **Push Notifications & Email** | Firebase Cloud Messaging (Free) + Resend Free Tier | \$0.00 |
| **Monitoring & Error Tracking** | Grafana Cloud Free Tier + Sentry Developer Free Tier | \$0.00 |
| **Total Fixed Infrastructure (Pilot)** | | **~\$36 – \$81 / month** |

### Tier B — Year 1 Growth Phase (20,000 Customers, 500 Businesses, ~1,000 Concurrent Peak Users)
| Component | Recommended Spec | Est. Monthly Cost (USD) |
|---|---|---|
| **Load Balancer + TLS** | Managed Cloud Load Balancer (in front of 2× App instances) | \$12 – \$18 |
| **Spring Boot App Servers (2× HA)** | 2× 2 vCPU / 4 GB RAM containers (zero-downtime rolling deploys) | \$48 – \$60 |
| **Notification Worker** | 1× 1 vCPU / 1 GB RAM container | \$10 – \$12 |
| **Managed PostgreSQL + PostGIS** | 2 vCPU / 4 GB RAM + automated backups (+ optional Read Replica later) | \$60 – \$120 |
| **Managed Redis Cache** | 1 GB HA Redis | \$15 – \$30 |
| **Managed RabbitMQ** | Dedicated RabbitMQ tier | \$19 – \$49 |
| **Object Storage + CDN** | Cloudflare R2 / S3 + CloudFront (~100 GB photos & traffic) | \$5 – \$15 |
| **Monitoring, Logs & Error Tracking** | Grafana Cloud / Datadog + Sentry Team | \$26 – \$50 |
| **Total Fixed Infrastructure (Year 1)** | | **~\$195 – \$354 / month** |

### Variable Transaction Costs (Both Tiers)
- **Payment Gateway Fees:** Paymob Egypt charges roughly **~2.75% + 3 EGP** per card transaction (or Stripe ~2.9% + \$0.30 internationally). This scales directly with order volume and is covered by EcoBite's platform commission (e.g., 10–15% per rescued meal).

---

## 4. How to Monitor EcoBite in Production

Monitoring follows the **Four Golden Signals** (Latency, Traffic, Errors, Saturation) plus **EcoBite-specific business KPIs**, built directly on top of the **Spring Boot Actuator + Micrometer Prometheus** instrumentation already wired into our backend:

### A. Health Checks & Synthetic Uptime Monitoring
- **Built-in Endpoints:**
  - `GET /actuator/health` (verifies application liveness, PostgreSQL connectivity, disk space, Redis & RabbitMQ connectivity in Docker/prod profile).
- **External Uptime Probes:** Configure **Better Stack / UptimeRobot** to ping `https://ecobite.app` and `/actuator/health` every 60 seconds from multiple regions, alerting via Slack/PagerDuty/SMS if 2 consecutive checks fail.

### B. Metrics Collection & Dashboards (Prometheus + Grafana)
Already configured in `monitoring/prometheus.yml` and `docker-compose.yml` scraping `/actuator/prometheus` every 15 seconds:
1. **Infrastructure & JVM Metrics (automatic via Micrometer):**
   - HTTP request rate, **p50 / p95 / p99 latency** per endpoint (`http_server_requests_seconds` — watch `GET /api/listings` and `POST /api/orders` during lunch/closing peaks!)
   - HTTP `4xx` / `5xx` error rates
   - **HikariCP DB connection pool utilization** (`hikaricp_connections_active` vs `max` — directly guards Slide 12 Bottleneck #3!)
   - JVM heap memory, GC pause duration, CPU usage
   - Redis cache hit/miss ratio & RabbitMQ queue depth (alerts if `NotificationWorker` falls behind!)
2. **Custom Business & Flow Metrics (already instrumented in `OrderService`!):**
   - `ecobite_orders_placed_total` — live order throughput
   - `ecobite_orders_accepted_total` vs `ecobite_orders_rejected_total` — restaurant acceptance rate
   - `ecobite_orders_expired_total` — tracks **Scenario 6** timeouts (high spike = restaurants not seeing push notifications or Push Provider outage!)
   - `ecobite_orders_payment_failed_total` — tracks **Scenario 4** gateway declines (high spike = Payment Gateway incident!)
   - `ecobite_orders_cancelled_total` — tracks **Scenario 7** customer cancellations

### C. Centralized Structured Logging & Error Tracking
- **Structured JSON Logs:** Ship Spring Boot & Nginx logs to **Grafana Loki** or **ELK Stack** with a `correlationId` / `orderNumber` MDC tag so any order can be traced end-to-end across Nginx → Spring Boot → Payment Gateway → RabbitMQ → Notification Worker.
- **Exception & Frontend Crash Tracking:** Integrate **Sentry** in both React (JS runtime errors, failed API calls, Core Web Vitals: LCP, INP, CLS) and Spring Boot (unhandled `500 SYSTEM_ERROR` stack traces).

### D. Actionable Alerting Rules (SLOs)
| Alert | Trigger Condition | Action |
|---|---|---|
| **API Down** | `/actuator/health` non-200 for > 2 min | Page on-call engineer; auto-restart container |
| **High 5xx Rate** | > 1% of requests return `5xx` over 5 min | Inspect Sentry + DB rollback logs immediately |
| **Order API Slow** | `POST /api/orders` p95 latency > 1.5s for 5 min | Check HikariCP pool & PostgreSQL slow queries |
| **Payment Gateway Spike** | `ecobite_orders_payment_failed_total` > 15% of orders in 5 min | Check Paymob/Stripe status page; notify users |
| **Order Timeout Spike** | `ecobite_orders_expired_total` > 10% in 15 min | Check RabbitMQ queue depth & FCM push worker |
| **DB Pool Exhaustion** | HikariCP active connections > 85% for 3 min | Scale read replica / increase pool or app replicas |
