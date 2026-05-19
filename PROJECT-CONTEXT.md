# Food Delivery App — Project Context & Decision Log

This file captures the full context of how this project was designed, built, and scaffolded. It serves as a reference for understanding every decision, trade-off, and architectural choice made during development.

---

## 1. Project Purpose

- **Goal**: Create a realistic 4-5 tier microservice application for practicing DevOps technologies.
- **Target user**: DevOps engineer who does not write application code but needs a realistic multi-service system to practice Docker, CI/CD, Kubernetes, observability, GitOps, and infrastructure automation.
- **Domain chosen**: Food Delivery — selected because it naturally requires multiple services, multiple databases, async events, real-time tracking, and role-based workflows (customer, restaurant owner, driver).

---

## 2. Architecture Decisions

### 2.1 Why multiple languages?

Each service uses a different language/framework intentionally:

| Service | Language | Reason |
|---|---|---|
| auth-service | Node.js (Express) | Lightweight, fast startup, common in microservices |
| restaurant-service | Python (Flask) | Different runtime, MongoDB integration |
| order-service | Java (Spring Boot) | Enterprise-grade, heaviest service, multi-stage Docker build practice |
| payment-service | Node.js (Express) | Kafka producer/consumer pattern in JS |
| delivery-service | Go (Gin) | Compiled binary, multi-stage build, WebSocket + Redis geo |
| notification-service | Python (FastAPI) | Async framework, Kafka consumer thread |
| customer-web | React (Vite) | SPA frontend with role-based dashboards |

**DevOps benefit**: Forces you to handle different Dockerfiles, build patterns, dependency management, and runtime characteristics — exactly what you face in real production environments.

### 2.2 Why these databases?

| Database | Used by | Reason |
|---|---|---|
| PostgreSQL 16 | auth, order, payment, delivery | Relational data with schemas, indexes, enums, foreign keys |
| MongoDB 7 | restaurant | Document model for menus (nested arrays), schema validation |
| Redis 7 | auth (session blacklist), delivery (driver geo locations) | In-memory speed, pub/sub capability |

**DevOps benefit**: Practice managing multiple database types, backup strategies, and data persistence across container restarts.

### 2.3 Why Kafka?

- Decouples order lifecycle from payment and notification processing.
- Services communicate asynchronously — if notification-service is down, order-service doesn't break.
- Kafka UI provides visual topic inspection at http://localhost:8080.
- Zookeeper is included as Kafka's metadata dependency (Confluent 7.6.0 image).

**Topics**: `order.placed`, `order.accepted`, `order.picked_up`, `order.delivered`, `order.cancelled`, `payment.completed`, `payment.refunded`

### 2.4 Why Nginx as API Gateway?

- Single entry point on port 80 for all API traffic.
- Strips path prefixes and proxies to backend services using Docker DNS.
- Handles WebSocket upgrade for live delivery tracking.
- Simple config file (`gateway/nginx.conf`) — easy to understand and modify.
- No application code needed — pure infrastructure config.

### 2.5 Why Docker Compose (not Kubernetes)?

- First step: get everything running locally with minimal tooling.
- Docker Compose is simpler to debug and iterate on.
- Kubernetes is the planned next step after local validation.
- Compose file structure maps closely to Kubernetes manifests, making migration straightforward.

---

## 3. Service Communication Map

```
UI (React) ──HTTP──► Nginx Gateway (:80)
                         │
        ┌────────────────┼────────────────────────┐
        │                │                        │
        ▼                ▼                        ▼
   auth-service    restaurant-service       order-service
     (REST)            (REST)              (REST + Kafka)
                                                │
                                    ┌───────────┼───────────┐
                                    ▼           ▼           ▼
                              payment-svc  delivery-svc  notification-svc
                              (Kafka)      (REST+WS)    (Kafka)
```

**Synchronous (REST)**: Client → Gateway → Service. Services can also call each other internally via Docker DNS (e.g., `http://auth-service:3001`).

**Asynchronous (Kafka)**: Order-service publishes events. Payment-service and notification-service consume independently. No direct coupling.

**Real-time (WebSocket)**: Delivery-service exposes `/ws/tracking/:orderId`. Gateway proxies WebSocket upgrade requests.

---

## 4. Database Schema Decisions

### PostgreSQL (init.sql creates all 4 databases in one script)

- **auth_db**: `users` table with bcrypt-hashed passwords, role enum (CUSTOMER, RESTAURANT_OWNER, DRIVER), timestamps.
- **order_db**: `orders` table with status enum state machine (PLACED → ACCEPTED → PREPARING → PICKED_UP → DELIVERED, or CANCELLED), `order_items` with foreign key to orders.
- **payment_db**: `payments` table linked to order_id, status enum (PENDING → COMPLETED → REFUNDED).
- **delivery_db**: `deliveries` table with driver assignment, status tracking, timestamps.

All databases use UUID primary keys via `uuid-ossp` extension. Init script runs only on first volume creation.

### MongoDB (init.js)

- **restaurant_db**: `restaurants` collection with JSON schema validation enforcing required fields (name, owner, address, cuisine, menu array). Includes sample data for immediate testing.

### Redis

- No schema — used as key-value store.
- Auth service: JWT blacklist for logout (key = token, TTL = token expiry).
- Delivery service: driver locations stored with geo commands.

---

## 5. Docker Build Patterns

### Single-stage services (auth, restaurant, payment, notification, customer-web)
```
Base image → Install deps → Copy source → Expose port → CMD start
```

### Multi-stage services (order-service, delivery-service)

**order-service (Java)**:
```
Stage 1: maven:3-eclipse-temurin-21 → mvn package → produces JAR
Stage 2: eclipse-temurin:21-jre-alpine → copies JAR → java -jar
```
This is the largest build (~2-3 min first time) because Maven downloads the entire Spring Boot dependency tree.

**delivery-service (Go)**:
```
Stage 1: golang:1.22-alpine → go build → produces binary
Stage 2: alpine → copies binary → runs it
```
Final image is ~15 MB — smallest service image.

---

## 6. Code-Level Fixes Applied During Scaffolding

These are issues that were caught and fixed during development. Documented here so you understand the code is production-ready for local use:

| Issue | Service | Fix Applied |
|---|---|---|
| Jackson infinite recursion (Order ↔ OrderItems) | order-service | Added `@JsonManagedReference` / `@JsonBackReference` annotations |
| PostgreSQL enum type mismatch | order-service | Added `columnDefinition = "order_status"` to JPA `@Column` |
| JPA startup failure with `ddl-auto: validate` | order-service | Changed to `ddl-auto: none` (schema managed by init.sql) |
| Gateway double-path bug (`/api/auth/api/auth/`) | gateway | Changed from trailing-slash proxy_pass to explicit rewrite rules |
| Controller accepting raw JPA entity as request body | order-service | Refactored to use validated DTOs (CreateOrderRequest, UpdateOrderStatusRequest, etc.) |

---

## 7. Infrastructure Configuration Details

### docker-compose.yml structure

- **14 services** total: 6 infrastructure + 6 application + 1 gateway + 1 UI
- All on a single bridge network: `food-network`
- All container names prefixed with `fd-` for easy identification
- Health checks on all infrastructure services with `interval: 10s, timeout: 5s, retries: 5`
- Application services use `depends_on` with `condition: service_healthy` to ensure infrastructure is ready
- Two named volumes: `postgres_data`, `mongo_data` for data persistence
- All sensitive values pulled from `.env` file via `${VAR}` syntax

### .env variables

```
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres123
MONGO_USER=admin
MONGO_PASSWORD=admin123
REDIS_HOST=redis
REDIS_PORT=6379
KAFKA_BROKER=kafka:9092
JWT_SECRET=super-secret-jwt-key-for-food-delivery-app
JWT_EXPIRY=1h
JWT_REFRESH_EXPIRY=7d
```

### nginx.conf routing

| URL prefix | Rewrites to | Backend |
|---|---|---|
| `/api/auth/` | `/` (strip prefix) | `auth-service:3001` |
| `/api/restaurants/` | `/` (strip prefix) | `restaurant-service:3002` |
| `/api/orders/` | `/` (strip prefix) | `order-service:3003` |
| `/api/payments/` | `/` (strip prefix) | `payment-service:3004` |
| `/api/delivery/` | `/` (strip prefix) | `delivery-service:3005` |
| `/api/notifications/` | `/` (strip prefix) | `notification-service:3006` |
| `/ws/tracking/` | WebSocket upgrade | `delivery-service:3005` |
| `/health` | Returns 200 | Nginx directly |

---

## 8. Demo Data & Testing Assets

### Seed script (scripts/seed-demo.mjs)

Creates via API calls through the gateway:
1. **3 users**: customer@demo.local, owner@demo.local, driver@demo.local (all with password `Pass@123`)
2. **2 restaurants**: Created by owner user
3. **4 menu items**: Added to the restaurants

The script prints created IDs at the end — useful for Postman and smoke tests.

### Smoke test (scripts/api-smoke.sh)

Bash script using curl that tests:
- Auth registration and login
- Restaurant listing
- Order creation
- Delivery status

### Postman collection (postman/food-delivery-local.postman_collection.json)

- 9 requests covering all service endpoints
- Auto-saves `accessToken` and `customerId` from login response via test scripts
- Requires manual entry of `restaurantId`, `menuItemId`, `driverId` from seed output

---

## 9. UI Implementation

The React frontend (`ui/customer-web/`) has three role-based dashboards in a single app:

### Customer flow
Login → Browse restaurants → View menu → Add to cart → Checkout (creates order) → My Orders → Live tracking (WebSocket)

### Restaurant Owner flow
Login → Create restaurant → Toggle open/closed → Add menu items

### Driver flow
Login → Update GPS location → View assigned deliveries → Update delivery status (PICKED_UP → DELIVERED)

**Key libraries**: React 18, Vite 5, React Query (server state), React Router (SPA routing)

The UI communicates exclusively through the Nginx gateway on port 80 — never directly to backend services.

---

## 10. What's NOT Included (By Design)

These are intentionally left out to keep the scaffold focused. They are the DevOps practice exercises:

| Not included | Why | Practice opportunity |
|---|---|---|
| CI/CD pipelines | DevOps should build these | GitHub Actions, GitLab CI, Jenkins |
| Kubernetes manifests | Next phase after Docker Compose | kubectl, Helm, Kustomize |
| Terraform / IaC | Infrastructure practice | Terraform, Pulumi, CloudFormation |
| Centralized logging | Observability practice | ELK stack, Loki + Grafana |
| Metrics / monitoring | Observability practice | Prometheus + Grafana |
| Distributed tracing | Observability practice | Jaeger, Zipkin, OpenTelemetry |
| TLS / HTTPS | Security practice | cert-manager, Let's Encrypt |
| Secrets management | Security practice | Vault, sealed-secrets, SOPS |
| Service mesh | Advanced networking | Istio, Linkerd |
| GitOps | Deployment practice | ArgoCD, Flux |
| Container registry | Image management | Docker Hub, ECR, GCR, Harbor |
| Automated tests | Testing practice | Integration tests, contract tests |
| Blue/green or canary deploys | Deployment strategy | Argo Rollouts, Flagger |

---

## 11. Suggested DevOps Practice Roadmap

```
Phase 1: Local Docker Compose (DONE — this project)
    ↓
Phase 2: CI/CD Pipeline
    - GitHub Actions or GitLab CI per service
    - Build Docker image → push to registry → run smoke tests
    ↓
Phase 3: Container Registry
    - Push images to Docker Hub or private registry
    - Tag images with git SHA or semver
    ↓
Phase 4: Kubernetes Migration
    - Write Deployments, Services, ConfigMaps, Secrets
    - Use Helm charts or Kustomize overlays
    - Deploy to local K8s (minikube, kind, Docker Desktop K8s)
    ↓
Phase 5: Observability
    - Prometheus + Grafana for metrics
    - Loki or ELK for centralized logs
    - Jaeger for distributed tracing
    ↓
Phase 6: GitOps
    - ArgoCD watching a Git repo for manifest changes
    - Automatic sync and rollback
    ↓
Phase 7: Infrastructure as Code
    - Terraform for cloud resources (EKS, RDS, ElastiCache)
    - State management and modules
    ↓
Phase 8: Security Hardening
    - TLS termination at ingress
    - Vault for secrets
    - Network policies in K8s
    - Image scanning (Trivy, Snyk)
    ↓
Phase 9: Advanced Deployments
    - Blue/green and canary strategies
    - Feature flags
    - Chaos engineering (Chaos Monkey, Litmus)
```

---

## 12. File Inventory

| File | Purpose | Modify as DevOps? |
|---|---|---|
| docker-compose.yml | All service definitions | Yes — add services, change resources |
| .env | Runtime configuration | Yes — change passwords, ports |
| .env.example | Template for .env | Reference only |
| gateway/nginx.conf | API routing | Yes — add routes, rate limiting, TLS |
| infra/postgres/init.sql | DB schemas | Rarely — only if adding tables |
| infra/mongo/init.js | MongoDB setup | Rarely |
| services/*/Dockerfile | Build instructions | Yes — optimize, add health checks |
| services/*/src/ | Application code | No — treat as black box |
| ui/customer-web/ | Frontend code | No — treat as black box |
| scripts/seed-demo.mjs | Demo data seeder | No — just run it |
| scripts/api-smoke.sh | API validation | Extend with more checks |
| postman/*.json | API collection | Import and use |
| README.md | Project documentation | Reference |
| local-setup-run | Setup guide | Follow step by step |
| PROJECT-CONTEXT.md | This file | Reference |

---

## 13. Port Allocation Summary

| Port | Service | Protocol |
|---|---|---|
| 80 | Nginx Gateway | HTTP |
| 2181 | Zookeeper | TCP |
| 3001 | auth-service | HTTP |
| 3002 | restaurant-service | HTTP |
| 3003 | order-service | HTTP |
| 3004 | payment-service | HTTP |
| 3005 | delivery-service | HTTP + WebSocket |
| 3006 | notification-service | HTTP |
| 5173 | customer-web (Vite) | HTTP |
| 5432 | PostgreSQL | TCP |
| 6379 | Redis | TCP |
| 8080 | Kafka UI | HTTP |
| 9092 | Kafka | TCP |
| 27017 | MongoDB | TCP |

---

## 14. Network Topology

All containers are on a single Docker bridge network: `food-delivery-app_food-network`

- Containers resolve each other by service name (e.g., `postgres`, `kafka`, `auth-service`)
- Only the gateway should be accessed from the host browser (port 80)
- Individual service ports (3001-3006) are also exposed for debugging but all client traffic should go through port 80
- Kafka advertises `kafka:9092` for internal container communication
- PostgreSQL accepts connections from any container using `postgres:5432`

---

*This file was generated during the initial project scaffolding session. It documents all design decisions and architectural choices for reference during DevOps practice.*
