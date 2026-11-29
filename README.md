# PharmaPulse — Smart Pharmacy Expiry & Substitute Engine

> An intelligent pharmacy inventory, shelf-life monitoring, and bio-equivalent substitute recommendation system powered by **FastAPI**, **Supabase (PostgreSQL) / SQLAlchemy**, **NetworkX**, **`heapq`**, and a **React + Vite + Tailwind CSS** dashboard.

---

## Table of Contents

1. [Problem Statement & Overview](#problem-statement--overview)
2. [System Architecture](#system-architecture)
3. [Core Algorithms & Data Structures](#core-algorithms--data-structures)
4. [Tech Stack](#tech-stack)
5. [Database Schema](#database-schema)
6. [Frontend Pages & UX Highlights](#frontend-pages--ux-highlights)
7. [Engineering & Reliability Hardening](#engineering--reliability-hardening)
8. [Project Structure](#project-structure)
9. [Getting Started](#getting-started)
10. [REST API Reference](#rest-api-reference)
11. [Standalone Engine & Build Checks](#standalone-engine--build-checks)

---

## Problem Statement & Overview

Pharmacies lose revenue and risk patient care in two recurring operational failure modes:

1. **Unnoticed Stock Expiry (Shrinkage):** Inventory systems log expiration dates passively with no urgency signal or priority ordering, leading to expired stock written off on shelves.
2. **Lost Sales on Stockouts:** When a requested brand-name drug is out of stock, staff lack a fast, reliable way to surface bio-equivalent generic alternatives ranked by clinical equivalence and cost.

**PharmaPulse** solves both problems by pairing a clean relational inventory backend with two specialized in-memory algorithmic engines (`networkx` and `heapq`) and a modern glassmorphic React operations UI.

---

## System Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   React 19 + Tailwind CSS SPA (:5173)                │
│   Dashboard · Medications · Batches & FEFO · Substitutes · Alerts    │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ HTTP / JSON (Axios + CORS)
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                       FastAPI Backend (:8000)                        │
│        REST Endpoints · Pydantic Validation · Error Handlers         │
├──────────────────────────────┬───────────────────────────────────────┤
│   Substitute Mapper Engine   │       Expiry & FEFO Tracker Engine    │
│    (networkx.Graph 2-hop)    │     (Python heapq Binary Min-Heap)    │
└──────────────────────────────┴───────────────┬───────────────────────┘
                                               │ SQLAlchemy ORM
                                               │ (pool_pre_ping=True)
                                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│             Supabase (PostgreSQL)  /  SQLite Dev Fallback            │
│    medications · ingredients · medication_ingredients · batches · alerts │
└──────────────────────────────────────────────────────────────────────┘
```

- **Decoupled Client-Server Design:** The Vite + React SPA communicates exclusively via Axios (`frontend/src/api.js`) with FastAPI (`backend/main.py`) over REST + JSON; the frontend never connects directly to the database.
- **Database Source of Truth + Derived Engines:** PostgreSQL (Supabase) persists all 5 relational tables, while the NetworkX graph and `heapq` priority queue are built on startup/demand from live DB state.

---

## Core Algorithms & Data Structures

### 1. Generic Substitute Mapper — Weighted Bipartite Graph (`backend/graph_engine.py`)

Models the drug catalog as an undirected, weighted **bipartite graph** $G = (V_{\text{med}} \cup V_{\text{ing}}, E)$ using **NetworkX (`nx.Graph`)**:

- **Nodes:**
  - `med_<id>` (`type="medication"`, carrying `name`, `med_id`, `unit_cost`) for all active medications (`is_active = True`).
  - `ing_<id>` (`type="ingredient"`, carrying `name`, `ing_id`) for active pharmaceutical ingredients.
- **Edges:**
  - `(med_<id>, ing_<id>)` sourced from `medication_ingredients`, weighted by `equivalence_score` $\in (0, 1]$ and `strength`.

**2-Hop Traversal & Ranking Algorithm (`find_substitutes`):**
1. **Hop 1 (Target → Active Ingredients):** Collect all neighboring ingredient nodes of the target medication node.
2. **Hop 2 (Ingredients → Candidate Medications):** Traverse from each ingredient node to all connected medication nodes (excluding the original target medication).
3. **Equivalence Scoring:** Compute the path score as the mean of both edge weights:
   $$\text{score} = \frac{w(\text{target}, \text{ing}) + w(\text{ing}, \text{candidate})}{2}$$
   If two medications share multiple ingredients, keep the highest score found.
4. **Stock Availability Filter:** Query `batches` to retain only candidates with `status == "active"` and `quantity > 0`.
5. **Deterministic Ranking:** Sort candidates by **`(-equivalence_score, unit_cost)`** — prioritizing highest bio-equivalence first, breaking ties by lowest unit cost.

---

### 2. Expiry Tracker & FEFO Dispensing — Binary Min-Heap (`backend/heap_engine.py`)

Maintains an in-memory **Binary Min-Heap (`heapq`)** ordered by batch expiration Unix timestamp:

$$\text{Heap Entry} = (\text{expiry\_unix\_ts},\ \text{batch\_id})$$

- **Heap Lifecycle:**
  - Rebuilt automatically at FastAPI startup (`@app.on_event("startup")`) and after batch creation, deletion, or dispensing via `rebuild_heap(db)` in $O(N)$ time, pushing only `active` batches with `quantity > 0`.
  - Individual insertions operate in $O(\log N)$ via `push_batch()`, while `peek_soonest()` inspects the root in $O(1)$.
- **FEFO (First-Expired-First-Out) Dispensing (`POST /batches/{med_id}/dispense`):**
  - Selects the active batch with the earliest `expiry_date` (`ORDER BY expiry_date ASC`), deducts the requested quantity, marks the batch `consumed` when quantity reaches `0`, and rebuilds the heap.
- **Threshold Alert Scanner (`get_expiring_batches()` / `POST /expiry/check`):**
  1. Rebuilds the heap from DB (`rebuild_heap(db)`) and computes `threshold_ts = now + (ALERT_THRESHOLD_DAYS * 86400)`.
  2. Pops entries while `_expiry_heap[0][0] <= threshold_ts`.
  3. **Lazy Deletion:** Discards stale entries whose DB batch is no longer `active` or has `quantity <= 0`.
  4. **Urgency Classification:**
     - **Red (`red`):** $\le 3$ days remaining (including already expired)
     - **Yellow (`yellow`):** $4\text{–}7$ days remaining
     - **Green (`green`):** $> 7$ days remaining
  5. Inserts a new `Alert` row if one does not already exist for that `batch_id`, and **defers re-pushing active entries (`to_repush`) until after the `while` loop finishes** so roots within the threshold are never re-popped in an infinite loop.

---

## Tech Stack

| Layer | Technologies Used | Purpose |
|---|---|---|
| **Frontend Framework** | React 19 (`react` 19.3), Vite 8 | Fast SPA development, HMR, modular page components |
| **Styling & UI Icons** | Tailwind CSS v3, PostCSS, Lucide React | Glassmorphic surfaces, dark sidebar, responsive grids, crisp SVG icons |
| **Routing & Networking** | React Router v7 (`react-router-dom`), Axios | Client-side 5-route navigation, centralized HTTP client & error handling |
| **Backend Framework** | FastAPI, Uvicorn, Pydantic | Async-ready REST API, request/response validation, auto Swagger `/docs` |
| **Database & ORM** | Supabase (PostgreSQL), SQLAlchemy 2, `psycopg2-binary`, SQLite | Relational persistence across 5 tables with local SQLite dev fallback |
| **Algorithms** | `networkx`, Python `heapq` (stdlib) | Bipartite 2-hop substitute graph & Min-Heap FEFO expiry tracker |
| **Config & Tooling** | `python-dotenv`, `oxlint` | `.env` configuration management, fast zero-warning JS/JSX linting |

---

## Database Schema

Defined in [`backend/models.py`](file:///C:/Users/anves/OneDrive/Documents/SwapIt/smart-pharmacy-engine/backend/models.py) and auto-created via `Base.metadata.create_all(bind=engine)`:

```text
medications ──< medication_ingredients >── ingredients
     │
     └──< batches ──< alerts
```

| Table | Key Columns | Role |
|---|---|---|
| `medications` | `id`, `name`, `type` (`brand`/`generic`), `dosage_unit`, `unit_cost`, `therapeutic_class`, `is_active` | Drug catalog with soft-delete archival (`is_active = False`) |
| `ingredients` | `id`, `name` (`UNIQUE`) | Active pharmaceutical ingredients (bipartite graph nodes) |
| `medication_ingredients` | `id`, `medication_id`, `ingredient_id`, `strength`, `equivalence_score` (`UniqueConstraint` on pair) | Graph edges with therapeutic equivalence weights |
| `batches` | `id`, `medication_id`, `lot_number`, `quantity`, `expiry_date`, `shelf_location`, `storage_condition`, `status` | Stock lots (`active`, `consumed`, `quarantined`, `disposed`) feeding the Min-Heap |
| `alerts` | `id`, `batch_id`, `triggered_at`, `urgency` (`red`/`yellow`/`green`), `acknowledged` | Expiry quarantine alerts raised by the heap scanner |

---

## Frontend Pages & UX Highlights

Designed with a **dark translucent sidebar**, **soft radial-gradient light canvas**, **frosted glass cards (`.card-surface`)**, and **semantic status badges**:

| Route | Component | Key Features |
|---|---|---|
| `/` | `Dashboard.jsx` | Hero quick-actions banner, 4 KPI metric cards, 30-day FEFO expiring watchlist table, therapeutic class distribution bars, and workflow shortcuts |
| `/medications` | `Medications.jsx` | Search & `All / Brand / Generic` filter bar, Add Medication modal (with optional one-step ingredient wiring), Link Ingredient modal (with datalist autocomplete), one-click **Substitutes** deep link, and safe **Archive confirmation dialog (`alertdialog`)** |
| `/batches` | `Batches.jsx` | Side-by-side **Add New Batch** & **Dispense Stock (FEFO)** forms with a live FEFO pull receipt banner showing the exact LOT dispensed, plus status-filterable inventory table and purge actions |
| `/substitutes` | `SubstituteFinder.jsx` | Catalog filter + target medication selector (supports `?medId=` URL params), out-of-stock indicator, 2-hop graph path callout, and ranked substitute cards with visual equivalence progress bars & unit cost comparison |
| `/expiry-alerts` | `ExpiryAlerts.jsx` | Configurable lookahead horizon (`7d`, `14d`, `30d`, `60d`, `90d`), color-coded summary cards (Critical `<7d`, Warning `7–29d`, Healthy `30d+`), **Run Expiry Check** button (`POST /expiry/check`), open heap alerts panel, and one-click batch quarantine/disposal |

---

## Engineering & Reliability Hardening

Beyond core CRUD and algorithms, several key production/UX fixes were engineered and shipped:

- **CORS-Safe Database Error Handlers (`backend/main.py`):** Global FastAPI handlers for `IntegrityError` (`409 Conflict`) and `SQLAlchemyError` (`503 Service Unavailable`) plus explicit duplicate checks on `POST /ingredients` and `POST /medications/{med_id}/ingredients` ensure constraint errors return structured JSON *inside* `CORSMiddleware` rather than crashing as CORS-less `500` responses (which browsers mask as generic `Network Error`s).
- **Supabase Connection Pool Resilience (`backend/models.py`):** Configured `pool_pre_ping=True` and `pool_recycle=300` for PostgreSQL along with `db.rollback()` exception safety in `get_db()`, preventing stale pooled connection failures.
- **Fast Local Networking & Live Status Reflection (`frontend/src/api.js`, `App.jsx`):** Uses `VITE_API_BASE_URL || 'http://127.0.0.1:8000'` (eliminating Windows IPv6 `::1` fallback latency on `localhost`), distinguishes timeouts (`ECONNABORTED`) from offline states, and binds the header/sidebar health pills dynamically to live API reachability.
- **Infinite Loop Prevention (`backend/heap_engine.py`):** Fixed `get_expiring_batches()` by collecting still-active popped entries in `to_repush` and restoring them after the threshold `while` loop exits.
- **Safe Soft-Delete UX (`frontend/src/pages/Medications.jsx`):** Added an accessible `alertdialog` modal confirming medication archival before triggering `DELETE /medications/{med_id}`.

---

## Project Structure

```text
smart-pharmacy-engine/
├── backend/
│   ├── main.py                 # FastAPI app, CORS, exception handlers & all REST routes
│   ├── models.py               # SQLAlchemy ORM models, engine pooling & session dependency
│   ├── graph_engine.py         # NetworkX bipartite graph & 2-hop substitute finder
│   └── heap_engine.py          # heapq Min-Heap expiry tracker, FEFO & threshold scanner
├── frontend/
│   ├── index.html              # PharmaPulse HTML shell
│   ├── package.json            # React, Vite, Tailwind, Axios, Router, Lucide deps
│   ├── tailwind.config.js      # Tailwind CSS configuration
│   ├── postcss.config.js       # PostCSS config
│   ├── vite.config.js          # Vite bundler config
│   ├── .oxlintrc.json          # Oxlint rules
│   └── src/
│       ├── main.jsx            # React DOM mount
│       ├── App.jsx             # BrowserRouter, persistent sidebar, live status header & routes
│       ├── api.js              # Axios client & normalized error extractor
│       ├── index.css           # Tailwind layers, glassmorphic utilities & typography
│       └── pages/
│           ├── Dashboard.jsx           # `/`
│           ├── Medications.jsx         # `/medications`
│           ├── Batches.jsx             # `/batches`
│           ├── SubstituteFinder.jsx    # `/substitutes`
│           └── ExpiryAlerts.jsx        # `/expiry-alerts`
├── .env                        # Local environment variables (gitignored)
├── .gitignore                  # Python, Node, Vite, DB, and env exclusions
├── requirements.txt            # Python backend dependencies
└── README.md                   # Project documentation
```

---

## Getting Started

### Prerequisites
- **Python 3.10+**
- **Node.js 18+** & **npm**
- **Supabase (PostgreSQL)** connection string (or use the local SQLite fallback)

### 1. Configure Environment Variables

Create a `.env` file inside `smart-pharmacy-engine/`:

```env
# Supabase PostgreSQL connection
DATABASE_URL="postgresql+psycopg2://postgres:<PASSWORD>@<HOST>:5432/postgres"

# Or use local SQLite for instant offline testing:
# DATABASE_URL=sqlite:///./pharmacy_dev.db

# Expiry alert threshold (days)
ALERT_THRESHOLD_DAYS=7
```

*(Optional)* Override the frontend API URL by setting `VITE_API_BASE_URL` in `frontend/.env` (defaults to `http://127.0.0.1:8000`).

### 2. Start the FastAPI Backend (`:8000`)

```powershell
cd smart-pharmacy-engine
pip install -r requirements.txt
python -m uvicorn backend.main:app --reload
```

- **API Base URL:** `http://127.0.0.1:8000`
- **Interactive Swagger UI:** `http://127.0.0.1:8000/docs`

### 3. Start the React Frontend (`:5173`)

Open a second terminal:

```powershell
cd smart-pharmacy-engine/frontend
npm install
npm run dev
```

> **Windows PowerShell tip:** Use `npm.cmd` instead of `npm` if PowerShell script execution policy blocks `npm.ps1`.

- **App URL:** `http://localhost:5173`

---

## REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/medications` | Register a new medication profile |
| `GET` | `/medications` | List medications (`active_only=true` by default) |
| `GET` | `/medications/{med_id}` | Fetch a single medication by ID |
| `PATCH` | `/medications/{med_id}` | Update medication fields |
| `DELETE` | `/medications/{med_id}` | Soft-delete (`is_active = False`) |
| `POST` | `/ingredients` | Create a new active ingredient (`409` on duplicate) |
| `GET` | `/ingredients` | List all active ingredients |
| `POST` | `/medications/{med_id}/ingredients` | Link an ingredient to a medication with `equivalence_score` (`409` if already linked) |
| `POST` | `/batches` | Ingest a stock batch and rebuild the expiry heap |
| `GET` | `/batches` | List batches ordered by `expiry_date ASC` (filter by `medication_id`, `status`) |
| `GET` | `/batches/{batch_id}` | Fetch a single batch |
| `DELETE` | `/batches/{batch_id}` | Hard-delete/quarantine-dispose a batch and rebuild the heap |
| `POST` | `/batches/{med_id}/dispense` | **FEFO dispense** from earliest-expiring active batch |
| `GET` | `/substitutes/{med_id}` | **2-hop NetworkX lookup** returning ranked in-stock substitutes |
| `GET` | `/expiry/alerts` | List unacknowledged expiry alerts |
| `GET` | `/expiry/upcoming?days=N` | Forward-looking expiring batches with `red`/`yellow`/`green` urgency |
| `POST` | `/expiry/check` | Rebuild heap from DB and generate new threshold alerts |

---

## Standalone Engine & Build Checks

Test the graph and Min-Heap algorithms independently without starting the web server:

```powershell
cd smart-pharmacy-engine

# Run isolated NetworkX 2-hop substitute demo
python -m backend.graph_engine

# Run isolated heapq FEFO expiry demo
python -m backend.heap_engine
```

Lint and build the React application:

```powershell
cd smart-pharmacy-engine/frontend
npm run lint
npm run build
```
