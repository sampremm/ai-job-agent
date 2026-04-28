# Job AI Agent

Welcome to the Job AI Agent platform! This project automates the process of finding and applying for jobs using AI. It is split into two main components:
- **Backend (TypeScript & Node.js):** Manages the core scraping logic, database, API, and scheduled tasks.
- **Frontend (JavaScript & React):** Provides a clean, modern user interface for viewing and managing jobs.

## Project Structure

```
.
├── backend/    # TypeScript-based Express server
├── frontend/   # JavaScript-based React + Vite frontend
└── README.md   # Project documentation
```

## Setup Instructions

### Prerequisites
- Node.js (v18 or higher)
- PostgreSQL (or your database of choice)
- Redis (for background queues)

### 1. Backend Setup
Navigate to the `backend` directory and install the dependencies:
```bash
cd backend
npm install
```
Configure your `.env` file based on `.env.example` (or existing `.env`) and run the development server:
```bash
npm run dev
```
For more detailed instructions, please see the [Backend README](./backend/README.md).

### 2. Frontend Setup
Navigate to the `frontend` directory and install the dependencies:
```bash
cd frontend
npm install
```
Start the Vite development server:
```bash
npm run dev
```
For more detailed instructions, please see the [Frontend README](./frontend/README.md).

## Version Control

This project has been set up with Git. 
Run the following to initialize and push:
```bash
git init
git add .
git commit -m "Initial commit with TS backend and JS frontend"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```
