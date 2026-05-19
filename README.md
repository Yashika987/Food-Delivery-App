# Food Delivery Microservices Platform

A local-first, DevOps practice application built with a multi-service architecture. This project is designed to help you practice containers, service communication, event-driven patterns, API gateway routing, and UI integration on a realistic domain.

## 1. Project Goals

- Build a 4-5 tier style application with independent deployable services.
- Practice local environment bootstrapping with Docker Compose.
- Practice service-to-service and event-driven architecture with Kafka.
- Practice role-based workflows with Customer, Restaurant Owner, and Driver personas.
- Build a strong base for next DevOps phases: CI/CD, Kubernetes, observability, and GitOps.

## 2. High-Level Architecture

```
┌──────────────┐
│ Customer UI  │  (React + Vite)  :5173
└──────┬───────┘
       │
┌──────▼───────┐
│  API Gateway │  (Nginx)         :80
└──┬──┬──┬──┬──┘
   │  │  │  │
   │  │  │  └──────────────────────────────────────────┐
   │  │  └──────────────────────┐                      │
   │  └────────────┐            │                      │
┌──▼────────┐ ┌────▼──────┐ ┌───▼──────────┐ ┌────────▼────────┐
│   Auth    │ │Restaurant │ │    Order     │ │    Delivery     │
│  Service  │ │  Service  │ │   Service    │ │    Service      │
│ (Node.js) │ │ (Flask)   │ │(Spring Boot) │ │   (Go/Gin)      │
│   :3001   │ │   :3002   │ │    :3003     │ │    :3005        │
└─────┬─────┘ └─────┬─────┘ └──┬───────┬──┘ └────────┬────────┘
      │             │          │       │              │
      │             │     ┌────▼──┐    │              │
      │             │     │Payment│    │              │
      │             │     │Service│    │              │
      │             │     │(Node) │    │              │
      │             │     │ :3004 │    │              │
      │             │     └───┬───┘    │              │
┌─────▼─────┐ ┌─────▼────┐   │   ┌────▼──────────┐   │
│PostgreSQL │ │ MongoDB  │   │   │    Kafka      │───┘
│  :5432    │ │  :27017  │   │   │    :9092      │
│           │ └──────────┘   │   └───────┬───────┘
│ auth_db   │                │           │
│ order_db  │                │   ┌───────▼───────┐
│ payment_db│                │   │ Notification  │
│delivery_db│                │   │   Service     │
└───────────┘                │   │  (FastAPI)    │
                             │   │    :3006      │
                      ┌──────▼─┐ └───────────────┘
                      │ Redis  │
                      │ :6379  │
                      └────────┘
```

Service tech stack summary:

| Service | Language | Framework | Database | Port |
|---|---|---|---|---|
| auth-service | Node.js 20 | Express | PostgreSQL (auth_db) | 3001 |
| restaurant-service | Python 3.11 | Flask | MongoDB (restaurant_db) | 3002 |
| order-service | Java 21 | Spring Boot | PostgreSQL (order_db) | 3003 |
| payment-service | Node.js 20 | Express | PostgreSQL (payment_db) | 3004 |
| delivery-service | Go 1.22 | Gin | PostgreSQL (delivery_db) + Redis | 3005 |
| notification-service | Python 3.11 | FastAPI | In-memory + Kafka consumer | 3006 |
| customer-web | JavaScript | React + Vite | N/A (browser) | 5173 |

Inter-service communication:
- Synchronous (REST): UI -> Gateway -> individual service. Services can call each other via internal Docker DNS (e.g., order-service calls auth-service).
- Asynchronous (Kafka): Order service publishes events (order.placed, order.accepted, etc.). Payment and notification services consume these events independently. This is the event-driven backbone of the app.
- Real-time (WebSocket): Delivery service exposes a WebSocket endpoint for live order tracking. Gateway proxies WebSocket upgrade requests.

Infrastructure:
- PostgreSQL
- MongoDB
- Redis
- Zookeeper
- Kafka
- Kafka UI

## 3. Repository Structure

- .env (runtime config — copy from .env.example if missing)
- .env.example (template with all required variables)
- docker-compose.yml
- gateway/
  - nginx.conf
- infra/
  - postgres/init.sql
  - mongo/init.js
- services/
  - auth-service/
  - restaurant-service/
  - order-service/
  - payment-service/
  - delivery-service/
  - notification-service/
- ui/
  - customer-web/
- scripts/
  - seed-demo.mjs
  - api-smoke.sh
- postman/
  - food-delivery-local.postman_collection.json

## 4. Service, Port, and Container Name Map

| Component | Port | Container Name | Purpose |
|---|---|---|---|
| API Gateway | 80 | fd-gateway | Routes all external traffic |
| Customer UI | 5173 | fd-customer-web | React frontend |
| auth-service | 3001 | fd-auth-service | User auth and JWT |
| restaurant-service | 3002 | fd-restaurant-service | Restaurant and menu CRUD |
| order-service | 3003 | fd-order-service | Order lifecycle and events |
| payment-service | 3004 | fd-payment-service | Payment processing |
| delivery-service | 3005 | fd-delivery-service | Driver tracking and delivery |
| notification-service | 3006 | fd-notification-service | Event-driven notifications |
| PostgreSQL | 5432 | fd-postgres | Relational data |
| MongoDB | 27017 | fd-mongodb | Document data |
| Redis | 6379 | fd-redis | Cache and driver locations |
| Zookeeper | 2181 | fd-zookeeper | Kafka dependency |
| Kafka | 9092 | fd-kafka | Event bus |
| Kafka UI | 8080 | fd-kafka-ui | Kafka topic browser |

To view logs for any container by name:

    docker logs -f fd-order-service

## 5. API Routing Through Gateway

All client API calls should go through gateway on port 80.

Routed prefixes:
- /api/auth/
- /api/restaurants/
- /api/orders/
- /api/payments/
- /api/delivery/
- /api/notifications/
- /ws/tracking/

Health check:
- GET /health on gateway returns gateway status.

## 6. Data Ownership

PostgreSQL databases:
- auth_db
- order_db
- payment_db
- delivery_db

MongoDB database:
- restaurant_db

Redis:
- Session and cache style usage
- Driver location state support

Kafka topics used in workflow:
- order.placed
- order.accepted
- order.picked_up
- order.delivered
- order.cancelled
- payment.completed
- payment.refunded

## 7. UI Features Implemented

Customer UI:
- Login and registration
- Restaurant discovery and menu view
- Cart and checkout
- My orders
- Live tracking page (WebSocket)

Owner UI:
- Create restaurant
- Toggle restaurant open or closed
- Add menu items

Driver UI:
- Update location
- Update delivery status

## 8. Demo Data Seeding

Seed script:
- scripts/seed-demo.mjs

What it creates:
- Demo users for CUSTOMER, RESTAURANT_OWNER, DRIVER
- Demo restaurants
- Demo menu items

Demo credentials:
- customer@demo.local / Pass@123
- owner@demo.local / Pass@123
- driver@demo.local / Pass@123

## 9. Quick Start

1. Verify .env file exists in project root. If missing, copy from template:

       cp .env.example .env

2. Start full stack (first run takes 5-10 minutes to download images and build):

       docker compose up -d --build

3. Wait for all containers to be healthy:

       docker compose ps

   Re-run until all services show healthy or running. Infrastructure services (postgres, redis, mongo, kafka) should be healthy before application services start accepting requests. This typically takes 30-60 seconds after containers are up.

4. Seed demo data:

       node scripts/seed-demo.mjs

   If seed fails, wait 15-20 seconds and retry. Services may still be initializing.

5. Open applications:
   - UI: http://localhost:5173
   - Gateway: http://localhost
   - Kafka UI: http://localhost:8080

## 10. Development Workflow

Recommended local flow:
- Bring up full stack with compose.
- Seed demo data.
- Validate auth -> browse -> cart -> checkout -> orders.
- Use owner and driver dashboards for role workflows.
- Inspect events in Kafka UI.

API validation options:
- Run scripted smoke checks with curl.
- Use Postman collection for manual/interactive API verification.

Useful commands:

- Start stack:
  docker compose up -d --build

- View status:
  docker compose ps

- Follow logs:
  docker compose logs -f

- Follow one service logs:
  docker compose logs -f order-service

- Run API smoke script:
  chmod +x scripts/api-smoke.sh
  ./scripts/api-smoke.sh

- Run API smoke script against custom base URL:
  API_BASE_URL=http://localhost ./scripts/api-smoke.sh

- Stop stack:
  docker compose down

- Stop and remove volumes:
  docker compose down -v

## 11. Environment Variables

Primary env file:
- .env

Important entries:
- POSTGRES_USER
- POSTGRES_PASSWORD
- MONGO_USER
- MONGO_PASSWORD
- REDIS_HOST
- REDIS_PORT
- KAFKA_BROKER
- JWT_SECRET
- JWT_EXPIRY
- JWT_REFRESH_EXPIRY

## 12. Docker Compose Structure (DevOps Reference)

The docker-compose.yml defines 14 services organized in layers:

**Infrastructure layer** (no Dockerfile — uses official images directly):
- postgres, mongodb, redis, zookeeper, kafka, kafka-ui
- These use `image:` directly (e.g., `postgres:16-alpine`)
- Init scripts run automatically on first container start only:
  - `infra/postgres/init.sql` → mounted to `/docker-entrypoint-initdb.d/` → creates 4 databases, tables, indexes, enum types
  - `infra/mongo/init.js` → mounted to `/docker-entrypoint-initdb.d/` → creates collection with schema validation and sample data
  - These scripts do NOT re-run on restart. Only on fresh volume (after `docker compose down -v`)

**Application layer** (each has its own Dockerfile):
- auth-service, restaurant-service, order-service, payment-service, delivery-service, notification-service
- Each Dockerfile follows a standard pattern: base image → install dependencies → copy source → expose port → start command
- order-service uses a multi-stage Maven build (largest build, ~2-3 min first time)
- You never need to modify source code. Dockerfiles handle everything.

**Gateway layer**:
- gateway/ uses `nginx:alpine` with a custom `nginx.conf` mounted in
- Routes `/api/{service}/` to the correct backend container using Docker DNS names

**UI layer**:
- customer-web/ builds with Node.js and serves via Vite dev server

### Key docker-compose concepts used

| Concept | Where | What it does |
|---|---|---|
| `depends_on` + `condition: service_healthy` | All app services | Ensures DB/Kafka are healthy before app starts |
| `healthcheck` | All infra + some app services | Docker monitors container health automatically |
| Named volumes (`postgres_data`, `mongo_data`) | Bottom of compose file | Data persists across `docker compose down` (but NOT `down -v`) |
| `networks: food-network` | All services | All containers share one bridge network and resolve each other by service name |
| `${VAR}` syntax | Throughout | Values pulled from `.env` file in project root |
| `build: ./services/auth-service` | App services | Docker builds the Dockerfile in that directory |
| `container_name: fd-*` | All services | Predictable names for `docker logs`, `docker exec`, etc. |

### Volume persistence rules

| Command | Data survives? | Init scripts re-run? |
|---|---|---|
| `docker compose stop` | Yes | No |
| `docker compose down` | Yes | No |
| `docker compose down -v` | No (volumes deleted) | Yes (on next `up`) |
| `docker compose restart <svc>` | Yes | No |

## 13. Kafka Event Flow (DevOps Reference)

Kafka is the async communication backbone. You don't need to understand the code — just know which service produces/consumes which topic:

```
                    PRODUCERS                         CONSUMERS
                    ─────────                         ─────────
order-service  ──►  order.placed          ──►  payment-service, notification-service
order-service  ──►  order.accepted        ──►  notification-service
order-service  ──►  order.picked_up       ──►  notification-service
order-service  ──►  order.delivered       ──►  notification-service
order-service  ──►  order.cancelled       ──►  payment-service, notification-service
payment-service──►  payment.completed     ──►  notification-service
payment-service──►  payment.refunded      ──►  notification-service
```

To inspect events:
- Open Kafka UI at http://localhost:8080
- Click Topics → select a topic → Messages tab
- You can see the exact JSON payload each service published

To verify Kafka is working:
1. Place an order through the UI
2. Check Kafka UI → topic `order.placed` → a new message should appear
3. Check `docker compose logs -f payment-service` → should show it consumed the event

## 14. Dockerfile Patterns (DevOps Reference)

You don't need to write or modify these, but understanding the pattern helps when debugging build failures:

| Service | Base Image | Build Type | Key Detail |
|---|---|---|---|
| auth-service | node:20-alpine | Single stage | `npm install` then `node server.js` |
| restaurant-service | python:3.11-slim | Single stage | `pip install` then `python app.py` |
| order-service | maven:3-eclipse-temurin-21 → eclipse-temurin:21-jre-alpine | Multi-stage | Stage 1: Maven builds JAR. Stage 2: Slim JRE runs it. Largest build. |
| payment-service | node:20-alpine | Single stage | Same as auth-service |
| delivery-service | golang:1.22-alpine → alpine | Multi-stage | Stage 1: Go compiles binary. Stage 2: Minimal alpine runs it. |
| notification-service | python:3.11-slim | Single stage | `pip install` then `uvicorn` |
| customer-web | node:20-alpine | Single stage | Vite dev server |

Common build failure causes:
- Network timeout during `npm install` / `pip install` / `mvn package` → retry `docker compose up -d --build`
- Cached layer issues → `docker compose build --no-cache <service-name>`

## 15. Reading Logs (DevOps Reference)

As a DevOps engineer, logs are your primary debugging tool. Here's how to read them:

```bash
# All services (very noisy — use sparingly)
docker compose logs -f

# Single service (most useful)
docker compose logs -f order-service

# Last 50 lines of a service
docker compose logs --tail 50 order-service

# Multiple services
docker compose logs -f auth-service order-service payment-service

# By container name
docker logs -f fd-order-service
```

What to look for in logs:

| Log message pattern | Meaning |
|---|---|
| `listening on port 300X` | Service started successfully |
| `Connected to database` / `Connected to MongoDB` | DB connection OK |
| `Kafka consumer connected` / `subscribed to topics` | Kafka consumer ready |
| `ECONNREFUSED` | Service can't reach a dependency (DB/Kafka not ready yet) |
| `relation "xxx" does not exist` | Postgres init.sql didn't run (volume issue) |
| `authentication failed` | Wrong DB credentials (check .env) |
| `address already in use` | Port conflict on host machine |

## 16. Known Scope and Next Steps

Current scope:
- Local MVP scaffold with multi-language services and UI.
- Seeded data and role dashboards for manual testing.

Suggested next upgrades:
- Add automated smoke tests for happy path.
- Add distributed tracing and centralized logs.
- Add CI pipelines per service.
- Add Kubernetes manifests or Helm charts.
- Add Terraform for reproducible infrastructure.

Current manual testing assets:
- scripts/api-smoke.sh
- postman/food-delivery-local.postman_collection.json

Postman quick usage:
1. Import postman/food-delivery-local.postman_collection.json into Postman.
2. Run "Auth Login Customer" request first. This auto-saves accessToken and customerId.
3. Run "List Restaurants" to find a restaurantId. Copy one from the response.
4. Set these collection variables manually (click collection name -> Variables tab):
   - restaurantId: paste from list restaurants response (the id field)
   - menuItemId: paste from restaurant menu array (an item's id field)
   - driverId: register or seed a driver user and copy their user id
5. Run remaining requests in order from top to bottom.

To find IDs after seeding:
- Run seed script. It prints customerId, ownerId, driverId at the end.
- GET /api/restaurants/ returns restaurant objects with id and menu[].id fields.

## 17. Core Files to Check First (DevOps Focus)

Infrastructure and config (start here):
- docker-compose.yml — all 14 service definitions, networking, volumes, health checks
- .env / .env.example — all environment variables
- gateway/nginx.conf — API routing rules
- infra/postgres/init.sql — database schema (4 databases, tables, indexes)
- infra/mongo/init.js — MongoDB collection setup and sample data

Operational scripts:
- scripts/seed-demo.mjs — creates demo users, restaurants, menu items
- scripts/api-smoke.sh — automated curl-based API health verification
- postman/food-delivery-local.postman_collection.json — interactive API testing

Dockerfiles (one per service — review for build understanding):
- services/auth-service/Dockerfile
- services/order-service/Dockerfile (multi-stage, most complex)
- services/delivery-service/Dockerfile (multi-stage Go build)
- services/restaurant-service/Dockerfile
- services/payment-service/Dockerfile
- services/notification-service/Dockerfile
- ui/customer-web/Dockerfile

## 18. License and Usage

This repository is intended for personal learning and DevOps practice.
