# 🚀 Job AI Agent SaaS (Professional Edition)

An advanced, production-grade AI agent that autonomously scans the web for jobs, evaluates fit using hybrid semantic ranking (`pgvector`), generates personalized pitches via Gemini AI, and streams live telemetry to a high-performance React dashboard.

## 🌟 Feature Showcase

- **Autopilot Job Discovery**: Resilient scrapers for LinkedIn, Indeed, and Naukri.
- **AI Matching Engine**: Uses `pgvector` and Gemini Pro to calculate a "Match Score" based on your unique profile and resumes.
- **Smart Pitch Generation**: Automatically crafts personalized cover letters and "application pitches" for every job.
- **Live Activity Feed**: Real-time Vercel-style log streaming via Socket.io.
- **Multi-Resume Support**: Manage multiple resume variants (e.g., Backend, DevOps, Frontend) and track which one works best.
- **Enterprise Architecture**: Fully decoupled microservices with Kafka event-bus and Neon Cloud PostgreSQL.

## 🏗️ Technical Architecture

The project is built as a **Monorepo** using NPM Workspaces, following a distributed, event-driven philosophy.

### 🛠️ The Tech Stack
- **Frontend**: Vite, React, TailwindCSS, Framer Motion, Lucide Icons.
- **API Gateway**: Node.js, Express, Socket.io (Real-time Bridge).
- **Data Backbone**: Managed **Aiven for Apache Kafka**, Redis (Local).
- **Storage**: **Neon Cloud PostgreSQL** (Serverless, `pgvector` enabled).
- **ORM**: Prisma (Multi-schema implementation).
- **AI Engine**: Google Gemini 1.5 Pro/Flash.
- **Web Automation**: Puppeteer-cluster + Bright Data Proxies.

### 📂 Project Map
```text
job-ai-agent/
├── apps/
│   ├── frontend/                 # React UI Dashboard
│   ├── api-gateway/              # API Hub & Socket.io Hub
│   ├── scraper-service/          # Distributed Scraper Workers
│   ├── ai-service/               # LLM & Embedding Generator
│   ├── matching-service/         # Ranking & Score Calculator
│   └── orchestrator-service/     # Temporal Workflow Coordinator
├── packages/
│   ├── shared/                   # Kafka client, logger, common types
│   ├── db-identity/              # Prisma schema for User Data
│   └── db-vector/                # Prisma schema for Job Data (vector)
└── architecture_design.md        # Technical deep-dive
```

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** v20.x or higher
- **Docker** (for local Redis/Temporal)
- **Neon Postgres** Account (with 2 schemas: `identity` and `vector`)
- **Aiven Kafka** Cluster

### 2. Installation
```bash
# Install root and workspace dependencies
npm install
```

### 3. Database Initialization
This project uses a dual-client Prisma setup for schema isolation.
```bash
# Initialize Identity DB (Users/Profiles)
cd packages/db-identity
npx prisma generate

# Initialize Vector DB (Jobs/AI Scoring)
cd ../db-vector
npx prisma generate
```

### 4. Running the Stack
Launch all microservices, the API, and the Frontend simultaneously:
```bash
npm run dev:all
```

## 📡 Kafka Event Registry

The system communicates over the `job-events` topic:
- `START_SCRAPE`: Triggered by API Gateway to start job search.
- `SCRAPE_COMPLETED`: Emitted by Scraper when new jobs are persisted.
- `GENERATE_EMBEDDINGS`: Request for AI Service to vectorize job text.
- `PITCH_GENERATED`: AI Service returns a personalized job pitch.

## 🛡️ Database Isolation Strategy

We use **Neon Multi-Schema** support to separate sensitive User data from high-volume Job data:
- **`identity` schema**: Strictly handles `User`, `ResumeVariant`, and `Auth`.
- **`vector` schema**: Handles `Job`, `AgentRun`, and `pgvector` cosine similarity searches.

## 🤝 Documentation
For a full deep-dive into the engineering principles, SOLID compliance, and system diagrams, please refer to:
- [Architecture Design Docs](architecture_design.md)
- [Project Wiki](packages/shared/README.md)
