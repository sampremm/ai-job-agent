# Job AI Agent - Backend

The backend of the Job AI Agent is built with **Node.js, Express, and TypeScript**. It acts as the core engine that connects to the database, schedules scraping tasks, processes applications, and serves data to the frontend via REST and WebSockets.

## Features
- **TypeScript Engine:** Fully type-safe and modern architecture.
- **Prisma ORM:** Database connection and schema management.
- **Puppeteer Integration:** For headless browser automation and job scraping.
- **BullMQ / Redis:** Asynchronous background job queues.
- **Socket.io:** Real-time event streaming to the frontend.

## Installation

1. Install packages:
   ```bash
   npm install
   ```

2. Environment Variables:
   Ensure you have a `.env` file configured with the required keys (e.g., `DATABASE_URL`, `REDIS_URL`, API keys).

3. Database Setup:
   ```bash
   npm run db:push
   ```

## Running the Server

- **Development Mode:**
  ```bash
  npm run dev
  ```
  *(Uses nodemon and ts-node for live reloading)*

- **Production Mode:**
  ```bash
  npm run start
  ```

## Available Scripts
- `npm run dev` - Starts the development server.
- `npm run start` - Starts the server directly using ts-node.
- `npm run db:push` - Syncs the Prisma schema to the database.
- `npm run migrate` - Creates a new migration.
