<div align="center">

# Clever Attendance OS

### Autonomous Multi-Agent Customer Support System

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Azure OpenAI](https://img.shields.io/badge/Azure_OpenAI-GPT--4o-0078D4?style=for-the-badge&logo=microsoftazure&logoColor=white)](https://azure.microsoft.com/en-us/products/ai-services/openai-service)
[![Semantic Kernel](https://img.shields.io/badge/Semantic_Kernel-Microsoft-5C2D91?style=for-the-badge&logo=microsoft&logoColor=white)](https://learn.microsoft.com/en-us/semantic-kernel/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docs.docker.com/compose/)

<br />

**Hermes OS** is a production-style, multi-agent AI system that autonomously resolves customer support tickets using a 6-agent pipeline powered by Microsoft Semantic Kernel and Azure OpenAI. It features multi-tenant configuration, a real-time React dashboard for human agents, and a fully containerized 4-service architecture.

<br />

[Architecture](#architecture) &bull; [Agent Pipeline](#agent-pipeline) &bull; [Tech Stack](#tech-stack) &bull; [Getting Started](#getting-started) &bull; [Multi-Tenant Configuration](#multi-tenant-configuration) &bull; [Project Structure](#project-structure)

</div>

---

## Key Highlights

- **6 specialized AI agents** orchestrated through a structured pipeline with up to 8 internal reasoning iterations
- **Multi-tenant architecture** &mdash; a single deployment serves multiple companies, each with its own actions, policies, knowledge base, and API routes defined in a JSON config
- **Human-in-the-loop escalation** &mdash; cases the AI cannot resolve are automatically escalated with a structured summary so human agents can pick up seamlessly
- **Real-time dashboard** &mdash; React frontend with a ticket queue, AI context panel, response drafting, and quick actions for human agents
- **Fully containerized** &mdash; 4 Docker services (PocketBase, Express API, React/nginx, Python backend) orchestrated with Docker Compose

---

## Architecture

```
                        Customer
                           |
                    [React Frontend]
                     localhost:3000
                           |
                    [Express API]
                     localhost:3001
                           |
                      [PocketBase]          <-- Real-time DB
                     localhost:8090
                           |
                   [Python Backend]         <-- Polling loop
                           |
            +--------------+--------------+
            |         Agent Pipeline       |
            |                              |
            |  Receiver -> Orchestrator    |
            |       -> ActionSupervisor    |
            |       -> ActionCommander     |
            |       -> HumanHandoff        |
            |       -> Summarizer          |
            +--------------+--------------+
                           |
                    [Azure OpenAI]
                      GPT-4o mini
```

**Data flow:** A customer sends a message through the React UI. The Express API writes it to PocketBase with status `pendiente`. The Python backend polls for pending messages, routes each through the 6-agent pipeline, and writes the structured response back. The frontend picks up the update in real time.

---

## Agent Pipeline

The pipeline processes each customer message through a chain of specialized agents. The **Orchestrator** acts as a router, deciding which agent runs next based on the evolving case state, for up to **8 internal iterations**.

```
                         User Message
                              |
                              v
                    +--------------------+
                    |     Receiver       |  Extract intent, entities, missing params
                    +--------------------+
                              |
                       Handoff JSON ready?
                       /              \
                     No                Yes
                     |                  |
              (respond to user     +----v-----------------+
               conversationally)   |    Orchestrator       |  Route to next agent
                                   +----+-----------------+
                                        |
                         +--------------+--------------+
                         |              |              |
                         v              v              v
                 +-------------+ +-------------+ +-------------+
                 | Action      | | Action      | | Human       |
                 | Supervisor  | | Commander   | | Handoff     |
                 +-------------+ +-------------+ +-------------+
                 Validate action  Execute action   Escalate + notify
                 against policy   via tenant API   human agent
                         |              |              |
                         v              v              v
                    Back to        +----------+   +-----------+
                    Orchestrator   |   DONE   |   | Summarizer|
                                   +----------+   +-----------+
                                   Resolved        Generate structured
                                                   case summary for
                                                   human agent dashboard
```

| Agent | Role | Key Behavior |
|-------|------|--------------|
| **Receiver** | Intent extraction | Identifies intent, extracts parameters, asks clarifying questions if data is missing |
| **Orchestrator** | Pipeline router | Evaluates `case_state` and decides `next_agent` (up to 8 iterations) |
| **ActionSupervisor** | Policy validation | Checks the proposed action against tenant-defined policies before execution |
| **ActionCommander** | Action execution | Calls the tenant's API (or mock API) and returns the result to the user |
| **HumanHandoff** | Escalation | Packages case context and notifies a human agent when AI resolution fails |
| **Summarizer** | Case summarization | Generates a structured summary (intent, emotional state, actions taken) for the human agent dashboard |

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **AI / LLM** | Microsoft Semantic Kernel, Azure OpenAI (GPT-4o mini) | Agent orchestration and LLM inference |
| **Backend** | Python 3.11+, asyncio | Autonomous polling loop, pipeline engine |
| **Database** | PocketBase | Real-time SQLite-based backend with REST API |
| **API Gateway** | Node.js, Express | Config serving, health checks, CORS proxy |
| **Frontend** | React 18, Vite, Tailwind CSS, shadcn/ui | Customer chat UI and human agent dashboard |
| **Infrastructure** | Docker, Docker Compose, nginx | Container orchestration and static serving |

---

## Getting Started

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/)
- An [Azure OpenAI](https://azure.microsoft.com/en-us/products/ai-services/openai-service) resource with a deployed model (e.g., `gpt-4o-mini`)

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/hermes-os.git
cd hermes-os
```

### 2. Configure environment variables

Create a `.env` file in the project root:

```env
AZURE_OPENAI_ENDPOINT=https://<your-resource>.openai.azure.com/
AZURE_OPENAI_API_KEY=<your-api-key>
AZURE_OPENAI_API_VERSION=2024-02-15-preview
AZURE_OPENAI_DEPLOYMENT_NAME=gpt-4o-mini
```

### 3. Start all services

```bash
docker compose up --build
```

This launches all four services:

| Service | URL | Description |
|---------|-----|-------------|
| **Frontend** | [http://localhost:3000](http://localhost:3000) | Customer chat UI + agent dashboard |
| **API** | [http://localhost:3001](http://localhost:3001) | Express API gateway |
| **PocketBase** | [http://localhost:8090](http://localhost:8090) | Database admin panel |
| **Backend** | *(no HTTP port)* | Python polling loop (internal) |

### 4. Set up PocketBase

Open [http://localhost:8090/_/](http://localhost:8090/_/) and create the `mensajes_entrantes` collection with these fields:

| Field | Type | Description |
|-------|------|-------------|
| `contenido` | Text | Inbound customer message |
| `conversation_id` | Text | Groups messages into a thread |
| `role` | Text | `user` or `assistant` |
| `estado` | Text | `pendiente` / `procesando` / `resuelto` / `requiere_humano` |
| `respuesta_contenido` | JSON | Structured AI response |
| `tenant_config` | Text | Path to tenant config (e.g., `config/ejemploinfo.json`) |

---

## Multi-Tenant Configuration

Hermes OS supports multiple companies from a single deployment. Each tenant is defined by a JSON config file in the `config/` directory that specifies:

- **Available actions** (e.g., check order status, cancel subscription, schedule appointment)
- **Business policies** (e.g., refund rules, escalation triggers)
- **Knowledge base articles** for the AI to reference
- **API endpoints** the ActionCommander can call

### Included Demo Tenants

| Config File | Industry | Example Actions |
|-------------|----------|----------------|
| `config/ejemploinfo.json` | E-commerce (ACME Shop) | Order lookup, returns, cancellations |
| `config/clinica_salud.json` | Healthcare | Appointment scheduling, medical records |
| `config/microsoft_support.json` | Tech Support | License management, technical diagnostics |

### Mock API Mode

When a tenant config sets `api.base_url` to `"https://mock.api"`, the ActionCommander returns simulated responses instead of calling a real API. This enables full end-to-end demos without any external dependencies.

---

## Project Structure

```
hermes-os/
|-- main.py                          # Entry point: polling loop
|-- pipeline/
|   |-- engine.py                    # Core pipeline engine, AgentBundle, process_message()
|-- agents/
|   |-- receiver_agent.py            # Intent extraction agent
|   |-- orchestrator_agent.py        # Pipeline routing agent
|   |-- action_supervisor_agent.py   # Policy validation agent
|   |-- action_commander_agent.py    # Action execution agent
|   |-- human_handoff_agent.py       # Escalation agent
|   |-- summarizer_agent.py          # Case summarization agent
|-- plugins/
|   |-- tenant_tools.py              # Tenant config reader (Semantic Kernel plugin)
|   |-- policy_tools.py              # Policy validation (Semantic Kernel plugin)
|   |-- action_tools.py              # Action execution (Semantic Kernel plugin)
|-- config/
|   |-- ejemploinfo.json             # E-commerce demo tenant
|   |-- clinica_salud.json           # Healthcare demo tenant
|   |-- microsoft_support.json       # Tech support demo tenant
|-- database/
|   |-- pb_client.py                 # Async PocketBase client
|-- frontend/
|   |-- apps/
|   |   |-- web/src/                 # React app (Vite + Tailwind + shadcn/ui)
|   |   |   |-- pages/
|   |   |   |   |-- SmartCommandHub.jsx    # Customer-facing chat UI
|   |   |   |   |-- HermesDashboard.jsx    # Human agent dashboard
|   |   |   |-- components/
|   |   |       |-- hub/             # Chat UI components
|   |   |       |-- dashboard/       # Dashboard components (ticket queue, AI context, etc.)
|   |   |-- api/src/                 # Express API gateway
|   |   |-- pocketbase/              # PocketBase Dockerfile
|   |-- Dockerfile.web               # React build + nginx
|-- docker-compose.yml               # 4-service orchestration
|-- Dockerfile.backend               # Python backend image
|-- requirements.txt                 # Python dependencies
```

---

## Design Decisions

- **Polling over WebSockets:** The Python backend uses an async polling loop instead of WebSocket subscriptions. This simplifies deployment and makes the system resilient to PocketBase restarts without requiring reconnection logic.

- **Semantic Kernel as the orchestration framework:** Microsoft Semantic Kernel provides a structured way to define agents with system prompts, register plugins (tools), and invoke them with chat history. This avoids building custom LLM call wrappers.

- **AgentBundle caching:** Agent bundles are cached per tenant config path. A new message for the same tenant reuses the existing kernel and agents, avoiding redundant initialization on every request.

- **Conversation memory via PocketBase:** Instead of keeping conversation state in memory, prior turns are reconstructed from the database on each message. This makes the backend stateless and horizontally scalable.

- **Closure detection shortcut:** Simple satisfaction replies ("gracias", "todo bien") are detected with regex patterns and resolved immediately without invoking the full pipeline, reducing latency and API costs.

---

<div align="center">

Built with Microsoft Semantic Kernel and Azure OpenAI

</div>
