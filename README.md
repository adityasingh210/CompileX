<div align="center">

# ⚡ CompileX

### A distributed, real-time competitive programming platform

*Run code. Submit code. Watch verdicts arrive live — no polling, no refreshing.*

[![Node.js](https://img.shields.io/badge/Node.js-18.x-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![MongoDB](https://img.shields.io/badge/MongoDB-6.0-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com)
[![Redis](https://img.shields.io/badge/Redis-7.x-DC382D?style=flat-square&logo=redis&logoColor=white)](https://redis.io)
[![Kafka](https://img.shields.io/badge/Apache_Kafka-3.x-231F20?style=flat-square&logo=apachekafka&logoColor=white)](https://kafka.apache.org)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com)
[![Judge0](https://img.shields.io/badge/Judge0-Self--Hosted-orange?style=flat-square)](https://judge0.com)
[![License](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](#-license)

[Overview](#-overview) •
[Architecture](#-architecture) •
[Tech Stack](#-tech-stack) •
[Getting Started](#-getting-started) •
[API Flow](#-execution-pipelines) •
[Deployment](#-deployment)

</div>

---

## 📖 Overview

**CompileX** is a full-stack, distributed competitive-programming platform in the spirit of LeetCode / HackerRank — but built the way a real engineering team would build one, not the way a tutorial would.

CompileX deliberately runs **two different execution paths** rather than forcing every code run through the same pipeline. Quick iteration ("Run Code") talks to Judge0 synchronously, because the user is actively waiting on a handful of visible testcases and any queueing would just add latency. Final grading ("Submit Code") is fully event-driven — dispatched to a self-hosted Judge0 cluster, streamed back through a webhook, decoupled via Kafka, and pushed to the client in real time over WebSockets — because grading against hidden testcases doesn't need to hold an HTTP connection open, and durability matters more than raw latency there.

The platform also ships an **admin authoring pipeline** that turns a function signature into boilerplate, wrapper, and driver code for four languages without hand-written glue code per problem — and validates every problem against its own reference solution before it's allowed to go live.

> **Why this project exists:** most "LeetCode clone" projects fake the execution layer or run everything in a single request/response cycle. CompileX exists to demonstrate what the execution and realtime layers actually look like when you design for throughput, backpressure, and failure isolation.

---

## ✨ Feature Highlights

<table>
<tr>
<td width="33%" valign="top">

### 🏃 Execution
- Dual-mode execution: **Run** (sync, visible testcases) vs **Submit** (async, full pipeline)
- Live, testcase-by-testcase streaming over WebSockets
- Self-hosted Judge0 — no third-party execution dependency

</td>
<td width="33%" valign="top">

### 🧠 Authoring
- Signature-driven boilerplate/wrapper/driver generation
- Reference-solution validation pipeline before publish
- 4 supported languages: C++, Java, JavaScript, Python

</td>
<td width="33%" valign="top">

### 🔐 Platform
- JWT access/refresh auth + Google OAuth
- Redis-backed logout blacklisting
- Rate-limited execution endpoints
- Context-aware AI doubt solver per problem

</td>
</tr>
</table>

---

## 🧱 Tech Stack

### Frontend

| Technology | Purpose |
|---|---|
| **React 18** | Component-driven UI |
| **Redux Toolkit** | Global state — auth session, submission status, live testcase results |
| **React Router** | Client-side routing |
| **React Hook Form + Zod** | Form state and schema validation |
| **Tailwind CSS** | Utility-first styling |
| **Socket.IO Client** | Realtime testcase/verdict streaming |

### Backend API

| Technology | Purpose |
|---|---|
| **Node.js + Express** | REST API layer |
| **MongoDB + Mongoose** | Primary data store — users, problems, submissions |
| **Redis** | Token blacklisting, Socket.IO pub/sub adapter |
| **Kafka** | Decoupled async processing of Judge0 callbacks |
| **Judge0 (self-hosted)** | Sandboxed multi-language code execution |
| **Socket.IO** | Bi-directional realtime channel to clients |
| **JWT** | Stateless authentication (access + refresh tokens) |

### Infrastructure

| Technology | Purpose |
|---|---|
| **Docker** | Containerized services for local + prod parity |
| **Microsoft Azure VM** | Hosts self-managed Judge0 and Kafka clusters |

---

## 🏗️ Architecture

### System Overview

```mermaid
flowchart TB
    subgraph Client["🖥️ Client"]
        UI[React SPA]
    end

    subgraph Edge["Edge / API Layer"]
        API[Express REST API]
        WS[Socket.IO Server]
    end

    subgraph Data["Data Layer"]
        Mongo[(MongoDB)]
        Redis[(Redis)]
    end

    subgraph Execution["Execution Layer — Azure VM"]
        Judge0[Judge0 Cluster]
    end

    subgraph Streaming["Streaming Layer — Azure VM"]
        Kafka[[Kafka Topic]]
        Consumer[Kafka Consumer]
    end

    UI <-->|REST + JWT| API
    UI <-->|WebSocket| WS
    API --> Mongo
    API -->|"Run Code: sync batch (bypasses Kafka entirely)"| Judge0
    Judge0 -.->|Visible testcase results, returned directly| API
    API -.->|Stream results over socket| WS
    API -->|Submit Code: async dispatch| Judge0
    Judge0 -->|Webhook callback| API
    API -->|Publish result| Kafka
    Kafka --> Consumer
    Consumer -->|Persist verdict| Mongo
    Consumer -->|Publish event| Redis
    Redis -->|Pub/Sub| WS
    WS -->|Realtime push| UI

    style Judge0 fill:#f97316,color:#fff
    style Kafka fill:#231f20,color:#fff
    style Redis fill:#dc382d,color:#fff
    style Mongo fill:#47a248,color:#fff
```

<details>
<summary><strong>Why this shape, not a monolith?</strong></summary>

<br>

Each box above is independently scalable and independently replaceable. Note that the **dashed lines** are the Run Code path — it talks to Judge0 directly and streams results back over the socket without ever touching Kafka. The **solid lines** through Kafka are exclusively the Submit Code path. Only Submit Code is asynchronous; Run Code is intentionally synchronous end-to-end because it's a short-lived, low-volume feedback loop where queueing would only hurt perceived latency.

</details>

---

## ⚙️ Execution Pipelines

CompileX intentionally separates **"Run Code"** (fast feedback loop) from **"Submit Code"** (authoritative, durable verdict). They are not the same code path.

### Run Code — Synchronous Batch

Used while iterating on a solution. The user is actively watching, so the platform optimizes for latency over durability.

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant J as Judge0

    U->>F: Click "Run Code"
    F->>B: POST /run (code + visible testcases)
    B->>J: Batch Submission Request
    J-->>B: Batch Execution Results
    B-->>F: Return Visible Testcase Results
    F-->>U: Display Testcase Verdicts
```

Only **visible** testcases run here — hidden testcases never leave the server, so a client can't discover them by watching network traffic.

> [!IMPORTANT]
> **Kafka is not part of the Run Code path, on purpose.** Run Code only executes a handful of visible testcases while the user is actively watching the screen. Routing that through a Kafka topic would mean waiting on producer/consumer scheduling before execution even starts — pure added latency with no durability benefit, since a Run Code result isn't persisted as a graded verdict anyway. The backend talks to Judge0 directly and streams each result to the frontend over Socket.IO as it arrives.

### Submit Code — Asynchronous, Event-Driven

Used for the final, graded attempt. This path is designed to survive a slow or momentarily overloaded Judge0 without holding an HTTP connection open.

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant J as Judge0
    participant K as Kafka
    participant C as Kafka Consumer
    participant M as MongoDB
    participant R as Redis
    participant W as Socket.IO

    U->>F: Click "Submit"
    F->>B: POST /submit
    B->>J: Dispatch execution (visible + hidden testcases)
    B-->>F: 202 Accepted (submission queued)

    loop For each testcase
        J->>B: Webhook callback (single testcase result)
        B->>K: Publish callback event
        K->>C: Consume event
        C->>C: Process testcase result

        alt Visible testcase
            C->>R: Publish testcase update
            R->>W: Redis Pub/Sub
            W-->>F: Live visible testcase result
            F-->>U: Render testcase verdict
        else Hidden testcase
            Note over C: Result stored internally only
        end
    end

    C->>C: All testcases completed?
    C->>M: Persist final submission
    C->>R: Publish final verdict
    R->>W: Redis Pub/Sub
    W-->>F: Final verdict
    F-->>U: Display overall result
```

> [!NOTE]
> The frontend never polls for the submission result. The moment the consumer finishes processing, the verdict is pushed — the user's tab could be one of many replicas of the frontend, and every one of them receives the update because the fan-out happens through Redis pub/sub, not server memory.

<details>
<summary><strong>Why not just process the webhook directly and skip Kafka?</strong></summary>

<br>

Because the webhook handler's only job is to receive Judge0's callback as fast as possible and acknowledge it — it does **not** do the actual verdict computation, persistence, or notification fan-out inline. Putting Kafka between the webhook and the processing logic buys four things:

| Property | Without Kafka | With Kafka |
|---|---|---|
| **Reliability** | A crash mid-processing loses the result | Message stays in the topic until acknowledged |
| **Scalability** | Webhook handler does all the work itself | Multiple consumers can process in parallel |
| **Loose coupling** | Webhook logic and verdict logic are entangled | Webhook only publishes; consumer only processes |
| **Fault tolerance** | One bad payload can block the request thread | Failed messages can be retried/replayed independently |

</details>

---

## 🔌 Realtime Layer (WebSockets)

Socket.IO is used for two distinct realtime feeds, both scoped to the current problem session:

1. **Run Code feedback** — as each visible testcase finishes executing, its result is emitted individually so the UI can render them one at a time instead of waiting for the full batch.
2. **Submit Code verdict** — the final graded result, pushed the instant the Kafka consumer finishes processing.

```mermaid
flowchart LR
    A[Kafka Consumer] -->|Publish verdict event| B[(Redis Pub/Sub)]
    B --> C1[Socket.IO Instance 1]
    B --> C2[Socket.IO Instance 2]
    B --> C3[Socket.IO Instance N]
    C1 --> D1[Connected Clients]
    C2 --> D2[Connected Clients]
    C3 --> D3[Connected Clients]
```

> [!IMPORTANT]
> Socket.IO's default in-memory adapter only works within a single Node process. Redis pub/sub is what lets **any** backend replica notify **any** connected client, which is required the moment the API is horizontally scaled beyond one instance.

Why WebSockets over polling: a polling client either wastes requests when nothing has changed, or adds artificial latency waiting for the next interval. A push-based channel delivers the verdict at the exact moment it's ready, with no wasted round-trips and no perceptible delay between "processing finished" and "user sees it."

---

## 🗄️ Redis Usage

| Use Case | Why Redis Specifically |
|---|---|
| **JWT logout blacklisting** | O(1) lookups with native TTL — a blacklisted token can expire from the store exactly when the token itself would have expired, with zero cleanup logic |
| **Socket.IO pub/sub adapter** | Enables cross-instance realtime fan-out (see above) |
| **Cross-process communication** | Kafka consumer and API server are separate processes; Redis is the shared, low-latency channel between them |

Redis was chosen over an in-memory store because logout state and socket fan-out both need to be visible **across processes and across server restarts** — an in-memory map dies with the process and is invisible to every other replica.

---

## 🧩 Kafka Usage

Kafka is used **exclusively for Submit Code.** It sits between the Judge0 webhook and verdict processing to decouple "receiving a result" from "acting on a result." Run Code never touches Kafka — see the [Submit Code pipeline](#submit-code--asynchronous-event-driven) above for the full flow and rationale table.

### Why the two modes use different architectures

| | Run Code | Submit Code |
|---|---|---|
| **Testcases executed** | Visible only (typically 1–3) | All, including hidden |
| **User is waiting live?** | Yes — actively watching | No — can navigate away |
| **Judge0 call** | Direct, synchronous batch request | Async dispatch, result via webhook |
| **Kafka involved?** | ❌ Never | ✅ Always |
| **Delivery to frontend** | Streamed over socket as results return | Pushed over socket once consumer finishes |
| **Optimized for** | Latency | Durability + correctness of the final verdict |

Putting Kafka in front of Submit Code buys reliability and decoupling for the one code path where losing a result actually matters (a grading verdict). Putting the same machinery in front of Run Code would only add scheduling latency to a feedback loop that's supposed to feel instant — so it's deliberately left out.

---

## 🧪 Judge0 — Self-Hosted Execution Engine

Judge0 runs on a **self-managed Microsoft Azure VM** rather than a managed/hosted API tier.

**Why self-host:**
- No per-request pricing or rate ceilings imposed by a third party
- Full control over supported languages, compiler flags, and sandbox resource limits
- No dependency on an external vendor's uptime for a core product feature
- Webhook callback URLs can point directly at internal infrastructure without extra tunneling

## 📨 Kafka — Also Self-Hosted

Kafka is likewise self-hosted on the same Azure VM tier as Judge0, for the same underlying reason: avoiding a managed-service dependency for infrastructure that sits directly in the critical path of every submission. Running it alongside Judge0 keeps the execution and streaming layers under one deployment surface that the team fully controls, rather than splitting operational responsibility across multiple external providers.

---

## 🔐 Authentication

CompileX supports two login paths:

- **Email + Password** (standard credential flow)
- **Google OAuth**

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant R as Redis
    participant M as MongoDB

    U->>F: Login (credentials or Google)
    F->>B: POST /auth/login
    B->>M: Verify user
    B-->>F: Access Token + Refresh Token
    Note over F: Access token used for API calls
    F->>B: Request with expired access token
    B-->>F: 401
    F->>B: POST /auth/refresh (refresh token)
    B-->>F: New access token
    U->>F: Logout
    F->>B: POST /auth/logout
    B->>R: Blacklist current access token (TTL = remaining expiry)
    B-->>F: 200 OK
```

**Why JWT + refresh tokens over sessions:** access tokens stay stateless and short-lived, keeping the auth check on every request cheap (no DB hit). The refresh token is the only long-lived credential, and logout is handled by blacklisting the *access* token in Redis for exactly its remaining lifetime — rather than maintaining a full session store.

---

## 🛡️ Security

| Layer | Mechanism |
|---|---|
| **Authentication** | JWT access/refresh tokens, Google OAuth |
| **Session revocation** | Redis-backed token blacklist on logout |
| **Abuse prevention** | Per-endpoint rate limiting (see below) |
| **Hidden testcase protection** | Hidden testcases never transmitted to the client; only Run Code's visible subset is sent |
| **Execution isolation** | All arbitrary user code runs inside Judge0's sandboxed containers, never inside the API process |

### Rate Limiting

| Endpoint | Window | Limit |
|---|---|---|
| `POST /run` | 60 seconds | 8 requests |
| `POST /submit` | 5 minutes | 5 requests |

Run Code is rate-limited more loosely since it's the primary iteration loop, but both limits exist to prevent a single user from exhausting the self-hosted Judge0 cluster's compute capacity — which, unlike a managed API, has a hard ceiling the team is directly responsible for.

---

## 🧭 Architecture Review Notes

This project went through a deep architecture review covering distributed-systems correctness and production-hardening concerns. Two findings are called out explicitly here since they shape how the Kafka pipeline and webhook layer are meant to be read:

| Concern | Status | Reasoning |
|---|---|---|
| **Kafka consumer idempotency** | ✅ Implemented | The `judge0-worker.js` consumer dedupes on `(submissionId, testcaseId)` before writing a verdict, so a Judge0 webhook retry (up to `JUDGE0_MAX_RETRIES`) can never double-count a testcase or corrupt the "all testcases completed" check. |
| **Judge0 webhook authentication** | ⚠️ Intentionally not implemented | The webhook callback route (`webhookRoutes.js`) does not currently verify the caller with a shared secret or signature. This is a deliberate scope decision, not an oversight: CompileX is a college/portfolio project rather than a SaaS product handling real user traffic at scale, so the added complexity of signing and verifying every Judge0 callback wasn't prioritized over the core execution/streaming pipeline. In a production SaaS deployment, this would be the first thing to close — a shared-secret header or IP allowlist on the callback route. |

---

## 🛠️ Problem Management System

The most distinctive part of CompileX's admin tooling: **problems are authored from a signature, not from hand-written harness code.**

### How it works

```mermaid
flowchart TD
    A[Admin fills problem form] --> B["Title, Description, Constraints, Testcases, Function Signature"]
    B --> C{Signature stored as JSON}
    C --> D[Boilerplate Generator]
    C --> E[Wrapper Generator]
    C --> F[Driver Code Generator]
    D --> G[C++ / Java / JS / Python templates]
    E --> G
    F --> G
    G --> H[Problem saved as draft]
```

Example stored signature:

```json
{
  "functionName": "maxSlidingWindow",
  "returnType": "int[]",
  "params": [
    { "name": "nums", "type": "int[]" },
    { "name": "k", "type": "int" }
  ]
}
```

From this metadata alone, CompileX generates the **boilerplate** (what the user sees in the editor), the **wrapper** (adapts the user's function to a runnable program), and the **driver code** (parses testcase input, invokes the function, and formats output) — for all four supported languages.

> [!NOTE]
> This is a **template-and-generator system, not an AI system.** Each language has a deterministic code generator keyed off the type signature — the same signature always produces the same harness, which is a correctness property an LLM-based generator couldn't guarantee.

**Why this matters:** adding a new problem doesn't require an engineer to hand-write four language-specific harnesses per problem. The admin describes the function shape once, and the generation layer produces consistent, testcase-compatible scaffolding across the whole language matrix — turning problem authoring from an engineering task into a content task.

### How the generator is structured

The codegen engine is deliberately split into three separate concerns instead of one large per-language function:

| Concern | What it does | Where it lives |
|---|---|---|
| **Wrapper generators** | One file per language (`generateCppWrapper.js`, `generateJavaWrapper.js`, `generateJsWrapper.js`, `generatePythonWrapper.js`) — turns the stored function signature into a callable wrapper around the user's code | `codegen/generators/` |
| **Runtime templates** | Language-specific boilerplate and scaffolding that every problem in that language shares (imports, I/O setup, class/function shells) | `codegen/runtime/{cpp,java,javascript,python}/` |
| **Orchestrator** | Ties a given problem's signature to the right wrapper generator and runtime template, and assembles the final source sent to Judge0 | `codegen/codegen.js` |

**Why split wrapper, runtime, and driver logic instead of one large multi-language file:**

- **Deterministic output** — a given signature always compiles to the same generated code for a given language, since there's no shared mutable state or cross-language branching to accidentally trip.
- **Isolated blast radius** — a bug in the Java wrapper generator can't accidentally corrupt Python generation, because they're separate files with no shared logic path.
- **Extensibility** — adding a fifth language means adding one new generator file and one new runtime template directory; it doesn't require touching the existing four languages at all.
- **Testability** — each generator can be unit-tested against a fixed set of signatures in isolation, rather than needing to exercise a single monolithic switch-statement covering every language at once.

This is the same reasoning that motivates keeping Kafka producer/consumer logic, Redis pub/sub, and the webhook handler in separate modules under `config/` and `controllers/` rather than one large "services" file — single-responsibility modules are easier to reason about, test, and extend independently.

### Reference Solution Validation Pipeline

No problem goes live without proving it's solvable and correctly specified:

```mermaid
flowchart LR
    A[Admin writes reference solution] --> B[Click 'Create Problem']
    B --> C[Backend dispatches solution to Judge0]
    C --> D{All hidden testcases pass?}
    D -->|Yes| E[Problem published]
    D -->|No| F[Problem rejected / returned to draft]
```

This closes the loop on a common failure mode in problem-set platforms: a testcase with a typo, an off-by-one constraint, or a malformed expected output that only surfaces after real users hit it. Here, the reference solution is the automated gate — if it can't pass its own testcases, neither will anyone else's correct solution.

---

## 🤖 AI Doubt Solver

Every problem page includes a context-scoped AI assistant. Rather than a generic chat model, the **current problem's full context** (description, constraints, and the user's current code) is passed into the prompt.

Users can ask for:
- Hints
- Approach explanations
- Constraint clarifications
- Debugging help

The assistant is scoped to answer *within* the current problem's context and is designed not to hand over the final working solution outright unless the framing of the question makes that the appropriate response — the goal is to unblock thinking, not to bypass the problem.

```mermaid
flowchart LR
    A[User question] --> B[Doubt Solver Service]
    C[Current Problem Context] --> B
    D[User's In-Progress Code] --> B
    B --> E[Scoped LLM Prompt]
    E --> F[Response constrained to current problem]
    F --> G[Rendered in Doubt Panel]
```

---

## 🏆 Leaderboard & Statistics

- **Global leaderboard** ranks users by total problems solved.
- **Homepage statistics dashboard** surfaces platform-wide metrics: total problems, solved problems, total users, and other engagement metrics at a glance.

---

## 👥 Roles & Capabilities

<table>
<tr>
<th width="50%">🛠️ Admin</th>
<th width="50%">🙋 User</th>
</tr>
<tr>
<td valign="top">

- Create problems
- Update problems
- Delete problems
- Upload video solutions
- Manage users

</td>
<td valign="top">

- Search & filter problems
- Run code / submit code
- View live testcase execution
- Ask AI doubts
- Watch video solutions
- Track progress & view statistics
- View leaderboard

</td>
</tr>
</table>

---

## 📁 Folder Structure

### Backend

```
backend/
│
├── src/
│
├── codegen/                        # Automatic boilerplate generation engine
│   ├── generators/
│   │   ├── generateCppWrapper.js
│   │   ├── generateJavaWrapper.js
│   │   ├── generateJsWrapper.js
│   │   └── generatePythonWrapper.js
│   │
│   ├── runtime/                    # Language-specific runtime templates
│   │   ├── cpp/
│   │   ├── java/
│   │   ├── javascript/
│   │   └── python/
│   │
│   └── codegen.js                  # Orchestrator — wires signature → wrapper → runtime
│
├── config/                         # Infrastructure initialization
│   ├── db.js                       # MongoDB connection
│   ├── dnsconfig.js
│   ├── kafka.js                    # Kafka producer/consumer setup
│   ├── passport.js                 # Google OAuth strategy
│   ├── redis.js                    # Redis client
│   ├── redisPublisher.js           # Redis pub/sub publisher
│   └── socket.js                   # Socket.IO server setup
│
├── controllers/                    # Business logic layer
│   ├── callbackController.js       # Judge0 webhook handler
│   ├── solveDoubt.js               # AI doubt solver
│   ├── userAuth.js
│   ├── userProblem.js
│   ├── userSubmission.js
│   └── videoSection.js
│
├── middleware/                     # Authentication, authorization and rate limiting
│   ├── authMiddleware.js
│   ├── authorizeRoles.js
│   └── rateLimiter.js
│
├── models/                         # Mongoose schemas
│   ├── problem.js
│   ├── submission.js
│   ├── solutionVideo.js
│   └── user.js
│
├── routes/
│   ├── aiChatting.js
│   ├── problemCreator.js
│   ├── submit.js
│   ├── userAuth.js
│   ├── videoCreator.js
│   └── webhookRoutes.js            # Judge0 webhook endpoint
│
├── utils/                          # Parsing, validation and reusable helpers
│   ├── parseProblem.js
│   ├── problemUtility.js
│   ├── problemValidator.js
│   └── userValidator.js
│
├── judge0-worker.js                # Kafka consumer — processes Judge0 results, updates
│                                    # MongoDB, publishes Redis events, notifies clients
│                                    # over Socket.IO
├── index.js                        # App entry point
└── schema-examples.json            # Reference function-signature schemas
```

<details>
<summary><strong>What each backend folder is responsible for</strong></summary>

<br>

| Folder / File | Purpose |
|---|---|
| **`codegen/`** | The automatic boilerplate generation engine — turns a stored function signature into runnable per-language code. `generators/` holds one deterministic wrapper generator per language; `runtime/` holds the shared runtime scaffolding each language needs; `codegen.js` orchestrates the two into final source sent to Judge0. |
| **`config/`** | Infrastructure initialization — DB connection, Redis client, Kafka client, Socket.IO server, and the Passport OAuth strategy all live here so every service module has a single, consistent place to pull its connections from. |
| **`controllers/`** | The business logic layer — request handling for auth, problems, submissions, the Judge0 webhook callback, and the AI doubt solver. |
| **`middleware/`** | Authentication, authorization, and rate limiting — the request-level guards applied before a controller runs. |
| **`models/`** | Mongoose schemas for problems, submissions, solution videos, and users. |
| **`routes/`** | Express route definitions, including the dedicated webhook route Judge0 calls back into. |
| **`utils/`** | Parsing, validation, and other reusable helpers shared across controllers. |
| **`judge0-worker.js`** | The Kafka consumer at the heart of the Submit Code pipeline — it processes results published by the webhook, persists the final verdict to MongoDB, publishes the event to Redis, and notifies connected clients over Socket.IO. |

</details>

### Frontend

```
frontend/
│
├── src/
│
├── components/                     # Reusable UI modules
│   ├── AdminDelete.jsx
│   ├── AdminPanel.jsx
│   ├── AdminUpdate.jsx
│   ├── AdminUpdateList.jsx
│   ├── AdminUpload.jsx
│   ├── AdminUsers.jsx
│   ├── AdminVideo.jsx
│   ├── ChatAi.jsx                  # AI doubt panel
│   ├── Editorial.jsx
│   └── SubmissionHistory.jsx
│
├── pages/                          # Route-level screens
│   ├── Homepage.jsx
│   ├── ProblemPage.jsx
│   ├── Leaderboard.jsx
│   ├── Login.jsx
│   ├── Signup.jsx
│   ├── SearchResult.jsx
│   └── Admin.jsx
│
├── store/
│   └── store.js                    # Redux Toolkit configuration
│
├── utils/
│   ├── axiosClient.js              # Configured Axios instance
│   └── socket.js                   # Socket.IO client initialization
│
├── authSlice.js
├── App.jsx
├── main.jsx
└── ...
```

<details>
<summary><strong>What each frontend folder is responsible for</strong></summary>

<br>

| Folder | Purpose |
|---|---|
| **`components/`** | Reusable UI modules, including the Admin dashboard suite (create/update/delete/upload/users/video), the AI doubt panel (`ChatAi.jsx`), the problem editorial view, and submission history. |
| **`pages/`** | Route-level screens — homepage, problem page, leaderboard, auth screens, search results, and the admin screen. |
| **`store/`** | Redux Toolkit store configuration. |
| **`utils/`** | The Axios client used for all REST calls and the Socket.IO client setup used for live testcase streaming and submission verdicts. |

</details>

---

## 🚀 Getting Started

CompileX comes up in four steps: clone the repository, start the self-hosted Judge0 stack, configure environment variables, and then start CompileX itself.

```
Clone Repository
      ↓
Start Judge0
      ↓
Configure Environment Variables
      ↓
Start CompileX
```

### Prerequisites

- Node.js ≥ 18
- Docker
- Docker Compose
- MongoDB Atlas (or local MongoDB)
- Redis Cloud (or local Redis)

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/compilex.git
cd compilex
```

### 2. Start Judge0

CompileX uses a self-hosted Judge0 instance for secure multi-language code execution. The required Docker Compose configuration is provided under the `infrastructure/judge0` directory.

```bash
cd infrastructure/judge0
docker compose up -d
```

> [!IMPORTANT]
> Start Judge0 before starting the CompileX backend — the Backend API dispatches execution requests to Judge0 directly, so it needs to already be reachable.

### 3. Configure Environment Variables

The repository provides `.env.example` files for the services that need secrets. Copy each one to `.env` and fill in the actual values before proceeding — see the [`.gitignore`](#-gitignore) section below for why these files are never committed.

Create a `.env` file inside `backend/` (starting from `backend/.env.example`):

```env
# Server
PORT=3000

# Database
DB_CONNECT_STRING=<your_mongodb_connection_string>

# Authentication
JWT_KEY=<your_jwt_access_secret>
REFRESH_SECRET=<your_refresh_token_secret>

# Redis
REDIS_PASS=<your_redis_connection_url>

# AI
GEMINI_KEY=<your_gemini_api_key>

# Cloudinary
CLOUDINARY_CLOUD_NAME=<your_cloud_name>
CLOUDINARY_API_KEY=<your_api_key>
CLOUDINARY_API_SECRET=<your_api_secret>

# Judge0
JUDGE0_CALLBACK_BASE_URL=<your_judge0_base_url>
JUDGE0_MAX_RETRIES=15

# Kafka
KAFKA_BROKER=<your_kafka_broker>
KAFKA_RESULTS_TOPIC=judge0-results

# Callback URL
BACKEND_CALLBACK_URL=<your_backend_callback_url>

# Frontend URL
CLIENT_URL=http://localhost:5173

# Google OAuth
GOOGLE_CLIENT_ID=<your_google_client_id>
GOOGLE_CLIENT_SECRET=<your_google_client_secret>
```

### 4. Start CompileX

Install dependencies for both services:

```bash
# Backend dependencies
cd backend
npm install

# Frontend dependencies
cd ../frontend
npm install
```

Then run each service in its own terminal:

```bash
# Terminal 1 — Backend API
cd backend
nodemon src/index.js
```

```bash
# Terminal 2 — Kafka Consumer
cd backend
node src/judge0-worker.js
```

```bash
# Terminal 3 — Frontend
cd frontend
npm run dev
```

---

## 🙈 .gitignore

Secrets should never be committed to the repository. The `.gitignore` excludes every `.env` file except the checked-in example templates:

```gitignore
.env
.env.*
!.env.example
```

Each service that needs environment variables ships with a `.env.example` file — copy it to `.env` and fill in real secrets locally, as described in [Configure Environment Variables](#3-configure-environment-variables) above.

---

## 🐳 Docker

CompileX runs as **two independent Docker stacks** rather than one:

| Stack | Services | Deployment |
|---|---|---|
| **CompileX stack** | Frontend, Backend API, Kafka | Docker Compose |
| **Judge0 stack** | Judge0 Server, Judge0 Worker, PostgreSQL, Redis | Self-hosted Docker Compose |
| — | MongoDB | MongoDB Atlas |
| — | Redis (application-facing) | Redis Cloud |

The **Judge0 Docker stack** is started first, using its own dedicated Compose file under `infrastructure/judge0`. The **CompileX Docker stack** — frontend, backend, and Kafka — is started afterward, since the Backend API depends on Judge0 already being reachable.

### 1. Judge0 Docker Stack

```bash
cd infrastructure/judge0
docker compose up -d
```

> [!TIP]
> Judge0 is deployed as an independent Docker Compose stack. Running `docker compose up -d` inside `infrastructure/judge0` automatically pulls and starts the required Judge0 Server, Worker, PostgreSQL, and Redis containers. CompileX communicates with Judge0 purely through its REST APIs and webhook callbacks, so this stack can be started, stopped, and scaled independently of the CompileX stack.

### 2. CompileX Docker Stack

Once Judge0 is up and reachable, start the CompileX application stack:

```bash
docker compose -f docker/docker-compose.yml up --build
```

<details>
<summary><strong>Roadmap: full one-command Docker bring-up</strong></summary>

<br>

At present, the application containers (frontend, backend, Mongo, Redis, Kafka) are dockerized as one stack, while Judge0 is deployed as its own stack on a separate VM. A future improvement is unifying both under a single orchestration layer (Docker Compose profiles or a lightweight Kubernetes setup) for true one-command local bring-up of the entire system, Judge0 included.

</details>

---

## ☁️ Deployment

| Component | Host |
|---|---|
| Application containers (Frontend, Backend API) | Docker |
| Judge0 | Self-hosted Azure VM |
| Kafka | Self-hosted Azure VM |
| MongoDB | MongoDB Atlas |
| Redis | Redis Cloud |

- **Judge0 and Kafka** run on a self-hosted Azure VM, since both sit directly in the execution and streaming critical path and benefit from full operational control.
- **MongoDB Atlas** stores all application data — users, problems, and submissions.
- **Redis Cloud** is used for the JWT logout blacklist and the Socket.IO Pub/Sub adapter.

Deploying Judge0 and Kafka on **their own VM**, separate from the application containers, means a spike in submission volume that saturates Judge0's compute doesn't starve the API or frontend of resources — the failure domains are physically isolated.

---

## 📈 Scaling Discussion

CompileX's architecture was built so each layer can scale independently of the others:

- **API servers** are stateless (JWT-based auth, no in-memory session), so horizontal scaling is a matter of adding replicas behind a load balancer.
- **Socket.IO** scales horizontally via the Redis adapter — any replica can push an event to a client connected on any other replica.
- **Kafka consumers** can scale out as consumer group members, each processing a partition, so verdict-processing throughput scales with partition count rather than being bottlenecked on a single consumer.
- **Judge0** is the most compute-intensive component (it's literally running untrusted code in sandboxes), so it's the layer most likely to need dedicated horizontal scaling — additional Judge0 worker nodes can be added behind the same base URL without any change to the API layer's client code.
- **Rate limiting** is the first line of defense against a single client saturating Judge0's fixed capacity before infrastructure scaling is even a relevant lever.

The overarching principle: **the layer that's hardest and most expensive to scale (Judge0) is the layer most insulated from bursty traffic**, because everything upstream of it (Kafka, rate limits, async dispatch) exists specifically to smooth out load before it reaches the sandbox executor.

---

## 🗺️ Future Improvements

These are concrete engineering improvements under consideration, not generic feature requests — each one addresses a specific tradeoff in the current design.

### Execution Efficiency

<details>
<summary><strong>Reduce redundant compilation overhead in Judge0</strong></summary>

<br>

Today, every testcase is submitted independently to Judge0, meaning the same source code is compiled repeatedly — once per testcase. This is intentional for now: it keeps per-testcase verdicts and grading correctness simple and isolated, with no shared execution state between testcases.

Because Judge0 is self-hosted, the execution layer can eventually be optimized to **compile once and execute many times** against the compiled artifact, cutting redundant compilation while still preserving independent testcase execution and independent verdicts.

This optimization becomes meaningful once problems contain dozens of hidden testcases, where repeated compilation is a real cost. The current platform typically has only 4–6 testcases per problem, so the redundant-compilation cost today is small — this is intentionally kept as a future optimization rather than solved prematurely.

</details>

- [ ] **Compile-once, execute-many** for problems with large hidden testcase counts (see above)
- [ ] **Distributed caching** for frequently accessed problems to reduce repeated MongoDB reads under load
- [ ] **Multi-language code formatter** applied before execution, for cleaner stored submissions

### Reliability & Operations

- [ ] **Kafka Dead Letter Queue (DLQ)** for verdict messages that fail processing after retries, instead of silently dropping them
- [ ] **Horizontal Judge0 worker autoscaling** driven by queue depth rather than a fixed worker count
- [ ] **Submission replay** — reprocess a stored submission through the pipeline for debugging without resubmitting from the client
- [ ] **Automated integration tests** covering the Judge0 webhook → Kafka → consumer path end-to-end, not just unit-level coverage

### Observability

- [ ] **Prometheus + Grafana** for system and business metrics (queue depth, verdict latency, Judge0 worker utilization)
- [ ] **Centralized logging** with ELK or OpenSearch instead of per-service local logs
- [ ] **OpenTelemetry distributed tracing** across the Run/Submit request path, through Kafka, into the consumer, and out over the socket
- [ ] **Per-language execution metrics dashboard** (avg runtime, memory usage) surfaced to admins
- [ ] **Admin analytics dashboard** for platform-wide engagement and problem-difficulty signals

### Delivery & Infrastructure

- [ ] **CI/CD pipeline with GitHub Actions** for automated build, test, and deploy
- [ ] **Kubernetes deployment** for automatic horizontal scaling of the API and worker layers
- [ ] **Blue-green or canary deployment strategy** to de-risk backend releases
- [ ] **Unified Docker orchestration** that includes Judge0 in a single local bring-up command

### Product

- [ ] **Contest mode** with scheduled, time-boxed events and their own leaderboards

---

## 🤝 Contributing

Contributions are welcome. The general flow:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes with clear messages
4. Push to your fork and open a Pull Request

Please open an issue first for larger changes (new architecture components, schema changes) so the approach can be discussed before implementation work starts.

---

## 📄 License

Distributed under the **MIT License**. See `LICENSE` for details.

---

<div align="center">

**Built with an emphasis on how a distributed system should actually behave under load — not just how it looks in a demo.**

⭐ If this project is useful or interesting to you, consider starring the repo.

</div>
