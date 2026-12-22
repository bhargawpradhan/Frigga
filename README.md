# EnvBook

EnvBook is a MERN application for engineering teams to coordinate and book shared staging, QA, and demo environments without overwriting each other's work.

---

## Features

- **Role-Based Authentication**: Public signup creates `developer` accounts only; `admin` accounts are seeded or provisioned directly. Stateless JWT authentication with `bcrypt` password hashing.
- **Admin Environment Management**: Admins can create, edit, and soft-deactivate/reactivate staging, QA, and demo environments.
- **Atomic Conflict-Free Booking**: Developers reserve 30-minute UTC-aligned time windows with Git branch and purpose metadata. Simultaneous overlapping requests are rejected atomically with `409 Conflict`.
- **Early Release & Cancellation**: Releasing an active booking early frees remaining future slots immediately while preserving audit history; upcoming bookings can be cancelled before they start.
- **Live Dashboard & Local Timezones**: Displays free/busy status, current holder, branch, purpose, and live countdown rings. All dates/times render in the user's local timezone. Dashboard polls every 30 seconds and pauses automatically in hidden browser tabs.
- **Interactive Booking Timeline**: 24-hour 30-minute slot grid supporting mouse drag, touch drag, click, and keyboard navigation (`Arrow` keys + `Enter`/`Space` + `Escape`).
- **Paginated Booking History**: Filterable audit log of active, released, and cancelled reservations.
- **Light & Dark Themes + Accessibility**: Single-accent neutral UI, `prefers-reduced-motion` support, WCAG 2.1 AA contrast, and responsive layouts from `360px` upward.

---

## Technologies

- **Frontend**: React 19, Vite, React Router 7, Tailwind CSS v4, Motion (`motion/react`), Lucide React
- **Backend**: Node.js 22, Express 4, MongoDB + Mongoose 8, Zod, JSON Web Tokens (`jsonwebtoken`), `bcrypt`, Helmet, CORS, `express-rate-limit`
- **Testing & Load Testing**: Vitest, Supertest, Grafana `k6`

---

## Architecture

### System Architecture

```mermaid
flowchart LR
  subgraph Client["React + Vite SPA (Lazy Routes)"]
    UI["Dashboard / Timeline / History / Admin"]
    Poll["30s Visibility-Aware Poller"]
  end

  subgraph API["Stateless Express API (Single or 4-Worker Cluster)"]
    Sec["Helmet + CORS + Rate Limiter + Timeout"]
    Val["Zod Validation + JWT Auth + RBAC"]
    Svc["Controllers -> Services -> Mongoose Models"]
    Err["Central Error Handler (11000 -> 409)"]
  end

  subgraph DB["MongoDB (maxPoolSize = 50)"]
    U[("users")]
    E[("environments")]
    B[("bookings (unique partial index: environmentId + slots)")]
  end

  UI -->|"HTTPS JSON + Bearer JWT"| Sec
  Poll -->|"GET /api/environments (every 30s if visible)"| Sec
  Sec --> Val --> Svc --> DB
  Svc --> Err
```

### Data Flow Diagram — Level 0 (Context)

```mermaid
flowchart LR
  Dev["Developer"] -->|"Register/Login, Book Slots, Release/Cancel"| Sys(["0.0 EnvBook Platform"])
  Admin["Admin"] -->|"Create, Edit, Deactivate Environments"| Sys
  Sys -->|"JWT, Live Status, Local-TZ Schedules, 409 Conflicts"| Dev
  Sys -->|"Environment Catalog & Audit History"| Admin
  Sys <-->|"Read/Write Users, Environments, Bookings"| Store[("MongoDB")]
```

### Data Flow Diagram — Level 1 (Core Processes)

```mermaid
flowchart TD
  Dev["Developer"]
  Admin["Admin"]

  P1(["1.0 Auth & RBAC"])
  P2(["2.0 Environment Management"])
  P3(["3.0 Slot Booking & Conflict Check"])
  P4(["4.0 Early Release & Cancel"])
  P5(["5.0 Dashboard & Paginated History"])

  D1[("D1: users")]
  D2[("D2: environments")]
  D3[("D3: bookings")]

  Dev -->|"Credentials / Signup"| P1
  P1 <-->|"Hash Check / Create Developer"| D1
  P1 -->|"Signed JWT"| Dev

  Admin -->|"Env Payload + JWT (admin)"| P2
  P2 <-->|"Upsert / Deactivate"| D2

  Dev -->|"Window + Branch + Purpose"| P3
  D2 -->|"Verify isActive"| P3
  P3 -->|"Insert 30-min UTC Slots"| D3
  D3 -->|"201 Created or 11000 -> 409 Conflict"| Dev

  Dev -->|"Release / Cancel Request"| P4
  P4 <-->|"Trim Future Slots / Set Status"| D3

  Dev -->|"Poll / Filter Query"| P5
  D2 -->|"Environment Metadata"| P5
  D3 -->|"Active Holders & History"| P5
  P5 -->|"Free/Busy Status & Local Times"| Dev
```

### Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
  USER ||--o{ ENVIRONMENT : creates
  USER ||--o{ BOOKING : reserves
  ENVIRONMENT ||--o{ BOOKING : hosts

  USER {
    ObjectId _id PK
    string name
    string email UK
    string passwordHash
    string role
  }

  ENVIRONMENT {
    ObjectId _id PK
    string name UK
    string slug UK
    string type
    string url
    boolean isActive
    ObjectId createdBy FK
  }

  BOOKING {
    ObjectId _id PK
    ObjectId environmentId FK
    ObjectId userId FK
    date startTime
    date endTime
    date[] slots
    string purpose
    string branch
    string status
    date releasedAt
  }
```

### Concurrent Booking Conflict Prevention (Sequence)

```mermaid
sequenceDiagram
  autonumber
  participant DevA as "Developer A"
  participant DevB as "Developer B"
  participant API as "Express API (Stateless)"
  participant DB as "MongoDB (Unique Partial Index)"

  par Simultaneous Requests for Overlapping Slots
    DevA->>API: POST /api/bookings (10:00Z - 11:00Z)
    DevB->>API: POST /api/bookings (10:30Z - 11:30Z)
  end

  API->>DB: Insert slots [10:00Z, 10:30Z] (status: active)
  API->>DB: Insert slots [10:30Z, 11:00Z] (status: active)
  DB-->>API: Dev A insert succeeds
  DB-->>API: Dev B fails with E11000 duplicate key on 10:30Z
  API-->>DevA: 201 Created
  API-->>DevB: 409 Conflict
```

### Booking Lifecycle State Diagram

```mermaid
stateDiagram-v2
  [*] --> active: "POST /api/bookings (slots locked)"
  active --> cancelled: "POST /cancel before startTime (slots cleared)"
  active --> released: "POST /release during window (future slots freed)"
  cancelled --> [*]
  released --> [*]
```

### How Double Booking Is Prevented

1. Every booking window `[startTime, endTime)` is validated to align on 30-minute UTC boundaries (`:00` or `:30`) and expanded into an array of discrete 30-minute UTC `Date` timestamps (`slots`).
2. `Booking` defines a unique multikey index on `{ environmentId: 1, slots: 1 }` with `partialFilterExpression: { status: "active" }`.
3. Under concurrent requests, MongoDB enforces uniqueness atomically at write time and throws duplicate key error `11000`, which the API maps to `409 Conflict`.
4. When a booking is released early, `status` transitions to `"released"`, `releasedAt` is recorded, and remaining future slots are trimmed from `slots`—freeing the window immediately while keeping the full history record.

---

## Setup

### Prerequisites

- Node.js `>= 20` (tested on `v22.20.0`)
- MongoDB running locally on `127.0.0.1:27017` (or a MongoDB Atlas URI)
- Optional: Grafana `k6` for running load tests

### Installation

```bash
# 1. Install server and client dependencies
npm --prefix server install
npm --prefix client install

# 2. Configure environment variables
cp .env.example .env
# Edit .env and set a strong JWT_SECRET
```

### Seed Sample Data

```bash
npm run seed
```

Seeded accounts (password: `EnvBookPass123!`):
- **Admin**: `admin@envbook.dev`
- **Developers**: `marcus@envbook.dev`, `priya@envbook.dev`, `devon@envbook.dev`

---

## Run Instructions

### Development

Run the API server and Vite dev server in separate terminals:

```bash
npm run dev:server   # http://localhost:5000
npm run dev:client   # http://localhost:5173 (proxies /api -> :5000)
```

### Production / Clustered API

```bash
npm --prefix client run build
npm --prefix server run start:cluster
```

### Automated Tests

```bash
npm test --prefix server
```

### Load Test (500 Concurrent Users)

Start the API server in clustered production mode with a local load-test rate limit ceiling, then run `k6`:

```bash
# Terminal 1 (PowerShell)
$env:NODE_ENV="production"; $env:LOG_REQUESTS="false"; $env:RATE_LIMIT_MAX="100000"; $env:CLUSTER_WORKERS="4"; node server/src/cluster.js

# Terminal 2
k6 run k6/load-test.js
```

---

## Screenshots

### Landing Page
![EnvBook Landing Page](docs/screenshots/landing.png)

### Environment Dashboard
![EnvBook Environment Dashboard](docs/screenshots/dashboard.jpg)

### 24-Hour Booking Timeline
![EnvBook 24-Hour Booking Timeline](docs/screenshots/timeline.jpg)

### Paginated Booking History
![EnvBook Paginated Booking History](docs/screenshots/history.jpg)

### Admin Environments Management
![EnvBook Admin Environments Management](docs/screenshots/admin-environments.png)

### Target Preview Page
![EnvBook Target Preview Page](docs/screenshots/target-preview.png)

---

## Real Test & Load Results

### Test Machine

- **OS**: Windows 11 (x64)
- **CPU**: AMD Ryzen 5 5600H with Radeon Graphics
- **RAM**: 15.4 GB (16 GB)
- **Runtime**: Node.js `v22.20.0`, local MongoDB on `127.0.0.1:27017`

### API Integration Tests (`vitest run`)

- **Test Files**: 3 passed (`auth.test.js`, `environments.test.js`, `bookings.test.js`)
- **Tests**: **16 passed (16)**, 0 failed
- Covers public developer signup & role enforcement, JWT auth, admin RBAC, environment CRUD & pagination, 30-minute slot validation, early release & cancellation, and simultaneous conflicting `POST /api/bookings` requests (`201` vs `409`).

### Load Test (`k6 run k6/load-test.js` — 500 Concurrent VUs)

- **Profile**: Ramp to 500 VUs, hold 500 VUs, ramp down over 60 seconds against 4 stateless API workers (`server/src/cluster.js`) and seeded MongoDB.
- **Total Requests**: `37,962` (`621.55 req/s`)
- **Error Rate (`http_req_failed`)**: `0.00%` (0 failed out of 37,962; target `< 1%`)
- **Checks Succeeded**: `100.00%` (`37,961 / 37,961`)
- **Latency (`http_req_duration`)**:
  - `avg`: `243.32 ms`
  - `med`: `249.67 ms`
  - `p(90)`: `406.77 ms`
  - **`p(95)`**: **`439.32 ms`** (target `< 500 ms`)

---

## Known Limitations

- **Single-host rate limiting**: `express-rate-limit` uses an in-memory store per process. In a multi-instance deployment behind a load balancer, a shared store (such as Redis) would be needed for global rate-limit counters.
- **No real-time WebSocket push**: Dashboard updates use 30-second visibility-aware polling rather than WebSockets to keep the API stateless and simple.
- **No email notifications or SSO**: Authentication uses local email/password credentials; Slack/email reminders before booking expiry are not included.

---

## AI-Assisted Engineering with Code0

Code0 proposals were treated as drafts and accepted only after verification.

### 1. Architecture and data modelling
- **Challenge:** Represent bookings so the database itself can reject overlaps.
- **Prompt:** *"Compare range-based and slot-based booking models for concurrency, query cost and early release. Recommend one and state its weaknesses."*
- **Verification:** Verified compound and partial unique indexes in `Booking.js`, `Environment.js`, and `User.js`, and tested early release edge cases.
- **Outcome:** Chose 30-minute UTC `slots` arrays on `Booking` with a unique multikey index on `{ environmentId: 1, slots: 1 }` (`partialFilterExpression: { status: "active" }`). Trade-off: fixed 30-minute granularity and capped booking length (24 slots / 12 hours) in exchange for atomic database-level overlap prevention without distributed locks (`981dd37`).

### 2. Concurrency-safe booking API
- **Challenge:** Two users booking the same slot at the same moment.
- **Prompt:** *"Implement booking creation with a partial unique multikey index and map duplicate key errors to 409."*
- **Verification:** Fired 2 simultaneous conflicting `POST /api/bookings` requests via `Promise.all` in `server/tests/bookings.test.js`.
- **Outcome:** Exactly 1 request succeeded (`201 Created`) and 1 was rejected (`409 Conflict` from MongoDB duplicate key `11000`), commit `981dd37`.

### 3. Interactive booking timeline
- **Challenge:** Fast slot selection by mouse, touch and keyboard.
- **Prompt:** *"Build an accessible drag-to-select timeline with reduced-motion support."*
- **Verification:** Verified responsive layout from `360px` upward, keyboard navigation (`Arrow` keys + `Enter`/`Space` + `Escape`), `prefers-reduced-motion` (`MotionConfig reducedMotion="user"` + CSS media query), and local timezone rendering (`Asia/Calcutta` in [timeline.jpg](docs/screenshots/timeline.jpg)).
- **Outcome:** Added `44px` minimum touch targets, `aria-live="polite"` selection announcements, and WCAG 2.1 AA contrast fixes (`c904be0`), plus `200ms` search debounce and responsive table/select sizing (`41a8166`).

### 4. Root-cause debugging
- **Challenge:** Intermittent `Failed to fetch` errors on `/admin/environments` after `PATCH` updates and `DNS_PROBE_FINISHED_NXDOMAIN` when clicking `Open target` on seeded environments.
- **Prompt:** *"Explain the root cause before proposing a fix for the Vite proxy connection reset and unreachable seeded environment URLs."*
- **Verification:** Verified `http://localhost:5173/api/health` (`200 OK`) and `http://localhost:5000/preview/demo-enterprise-01` (`200 OK`), and re-ran `vitest run` (`16 / 16` passed).
- **Outcome:** Root cause was Vite proxying `/api` to `http://localhost:5000` (IPv6 `::1` vs IPv4 `127.0.0.1` resets on Windows), stale green/red banner state in `AdminEnvironmentsPage`, and non-existent `.internal.envbook.dev` URLs in `seed.js`. Fixed proxy target to `127.0.0.1:5000`, made banners mutually exclusive, and added `GET /preview/:slug` live target status pages (`45d17d3`).

### 5. Testing and performance
- **Challenge:** Show the app holds up under load at 500 concurrent users.
- **Prompt:** *"Write API tests and a k6 scenario for 500 concurrent users. Identify likely bottlenecks."*
- **Verification:** Ran `npm --prefix server test` and `k6 run k6/load-test.js` before and after optimizations.
- **Outcome:** Initial single-process run had `0.00%` errors and `p(95) = 802.95 ms`. After adding `LOG_REQUESTS=false` for load runs, projecting out `slots` in `GET /api/bookings`, and running 4 stateless cluster workers (`server/src/cluster.js`), **16 / 16 API tests passed** and the 500-VU k6 run achieved **`p(95) = 439.32 ms`** (`< 500 ms`), **`0.00%` error rate** across `37,962` requests (`621.55 req/s`) on Windows 11, AMD Ryzen 5 5600H, 15.4 GB RAM (`0e21be1`).

