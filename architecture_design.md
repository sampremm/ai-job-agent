# 🏗️ Job AI Agent Architecture Design

This document provides a deep technical dive into the distributed architecture, data flow, and engineering decisions behind the Job AI Agent ecosystem.

## 1. System Overview

The Job AI Agent is a multi-service platform designed for high-concurrency job scanning and AI-powered evaluation. It follows a **Saga Pattern** orchestrated via Kafka and Temporal to ensure data consistency across distributed boundaries.

```mermaid
graph TD
    User((User)) -->|HTTPS/WSS| Gateway[API Gateway]
    Gateway -->|START_SCRAPE| Kafka{Kafka Backbone}
    
    Kafka -->|START_SCRAPE| Scraper[Scraper Service]
    Scraper -->|Upsert Jobs| VectorDB[(Vector DB: vector schema)]
    Scraper -->|SCRAPE_COMPLETED| Kafka
    
    Kafka -->|SCRAPE_COMPLETED| AIService[AI Service]
    AIService -->|Generate Pitch| VectorDB
    AIService -->|EMBEDDINGS_GENERATED| Kafka
    
    Kafka -->|SCRAPE_COMPLETED| Hub[Gateway Real-time Hub]
    Hub -->|stats:update| User
```

## 2. Microservices Catalog

| Service | Responsibility | Key Technologies |
| :--- | :--- | :--- |
| **API Gateway** | Auth, REST API, WebSocket Hub, Kafka Bridge | Express, Socket.io, JWT |
| **Scraper Service** | Web Extraction (LinkedIn, Indeed, Naukri) | Puppeteer-cluster, Bright Data |
| **AI Service** | Semantic Analysis, Embeddings, Pitch Gen | Gemini Pro, pgvector |
| **Matching Service** | Hybrid Scoring & Ranking | Prisma, Vector Similarity |
| **Orchestrator** | Long-running Workflow Management | Temporal.io |

## 3. Database Strategy: Multi-Schema Neon

We utilize a single Neon Cloud PostgreSQL instance partitioned into two isolated schemas to maintain a clean separation of concerns:

### `identity` Schema
- **Models**: `User`, `Account`, `Session`, `ResumeVariant`
- **Purpose**: Handles all PII (Personally Identifiable Information) and authentication.
- **Access**: Only the API Gateway and Identity Worker have access.

### `vector` Schema
- **Models**: `Job`, `AgentRun`, `Application`
- **Purpose**: High-volume job data storage and `pgvector` operations.
- **Access**: Scraper, AI, and Matching services interact here.

## 4. Kafka Event Registry

Services communicate via the `job-events` topic using the following key-value pairs:

| Event Key | Source | Target | Payload Highlights |
| :--- | :--- | :--- | :--- |
| `START_SCRAPE` | API Gateway | Scraper | `userId`, `role`, `location` |
| `SCRAPE_COMPLETED` | Scraper | AI / Gateway | `userId`, `jobIds` |
| `GENERATE_EMBEDDINGS` | Orchestrator | AI Service | `jobId`, `text` |
| `MATCH_SUCCESS` | Matching | Orchestrator | `jobId`, `score` |

## 5. Resilient Scraping Engine

The `scraper-service` implements several stealth techniques to ensure high success rates:
- **Browser Fingerprinting**: Randomized User-Agents and viewport sizes.
- **Stealth Delays**: Exponential backoff between search result navigations.
- **Bright Data Proxy**: All LinkedIn requests are routed through residential proxy networks to avoid IP-based blocking.
- **Selector Auto-Healing**: Key CSS selectors are targeted via flexible attribute matching (e.g., `div[class*="job-card"]`).

## 6. Real-time Telemetry (The "Hub")

To avoid constant polling, the `api-gateway` operates a **Kafka Hub**. 
1. The Hub subscribes to `SCRAPE_COMPLETED`.
2. It performs a fast `COUNT` aggregation on the Vector DB.
3. It pushes the result over the established Socket.io connection to the specific `user:{userId}` room.
4. This results in a "Live" feel where the dashboard updates the moment the scraper hits the database.

## 7. Scaling Considerations

- **Consumer Groups**: Multiple instances of the `scraper-service` can join the same Kafka consumer group to parallelize job extraction across different geographical regions.
- **Prisma Connection Pooling**: Using the `@prisma/adapter-pg` with a connection pooler allows the system to scale to thousands of concurrent database connections without saturating the Postgres backend.
