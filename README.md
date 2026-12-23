# ReUseLoop — Intelligent Unused Resource Exchange Platform

> **Give Resources a Second Life.**

ReUseLoop is a full-stack circular economy platform connecting individuals, students, colleges, startups, workshops, businesses, and NGOs to share, borrow, donate, exchange, or rent unused resources instead of letting them go to waste.

---

## Development Status

- **Phase 1: Project Setup** — Complete (awaiting local MySQL credentials in `backend/.env` to proceed with Phase 2 migrations).
- **Phase 2–10** — Planned next, implemented incrementally phase by phase.

---

## Technology Stack

- **Frontend:** React.js (Vite, ES6+), React Router DOM, Axios, Tailwind CSS v4, Lucide React, React Hook Form, Recharts
- **Backend:** Python 3.13, Django 5.2, Django REST Framework, SimpleJWT, Django CORS Headers, Django Filter, drf-spectacular, Pillow
- **Database:** MySQL 8.0 (`mysqlclient`, `utf8mb4`, `STRICT_TRANS_TABLES`)

---

## Project Directory Structure

```text
Reuse_exchage/
├── backend/
│   ├── config/              # Settings, URLs, WSGI/ASGI, health check
│   ├── accounts/            # Custom User, Profile, JWT authentication (Phase 2)
│   ├── organizations/       # Organization accounts & memberships (Phase 2)
│   ├── categories/          # Resource categories (Phase 3)
│   ├── resources/           # Resources, images, reservations, duplicate flags (Phase 3)
│   ├── resource_requests/   # Resource Request Board (named to avoid shadowing Python `requests`)
│   ├── exchanges/           # Exchange workflow & status history (Phase 6)
│   ├── matching/            # Rule-based weighted matching engine (Phase 5)
│   ├── wishlist/            # Saved resources (Phase 7)
│   ├── reviews/             # Ratings, reviews & trust score (Phase 7)
│   ├── notifications/       # In-app notifications & surplus alerts (Phase 7/9)
│   ├── analytics/           # Sustainability & utilization analytics (Phase 8)
│   ├── reports/             # Complaints, reported listings & CSV bulk tools (Phase 9)
│   ├── media/               # Uploaded resource & profile images
│   ├── .env.example
│   ├── requirements.txt
│   └── manage.py
├── frontend/
│   ├── src/
│   │   ├── api/client.js    # Axios instance with JWT interceptor
│   │   ├── App.jsx          # Phase 1 connectivity dashboard
│   │   ├── index.css        # Tailwind v4 theme tokens
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Planned MySQL Database Design (ER Diagram)

```mermaid
erDiagram
    USER ||--|| USER_PROFILE : has
    USER ||--o{ ORGANIZATION_MEMBERSHIP : joins
    ORGANIZATION ||--o{ ORGANIZATION_MEMBERSHIP : has
    USER ||--o{ RESOURCE : provides
    ORGANIZATION ||--o{ RESOURCE : owns
    CATEGORY ||--o{ RESOURCE : classifies
    RESOURCE ||--o{ RESOURCE_IMAGE : has
    USER ||--o{ RESOURCE_REQUEST : posts
    CATEGORY ||--o{ RESOURCE_REQUEST : targets
    RESOURCE ||--o{ EXCHANGE : involved_in
    USER ||--o{ EXCHANGE : requests
    EXCHANGE ||--o{ EXCHANGE_STATUS_HISTORY : tracks
    EXCHANGE ||--o| INVENTORY_RESERVATION : locks
    RESOURCE ||--o{ INVENTORY_RESERVATION : reserves
    USER ||--o{ WISHLIST : saves
    RESOURCE ||--o{ WISHLIST : saved_in
    EXCHANGE ||--o{ REVIEW : receives
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ COMPLAINT : files
    EXCHANGE ||--o| SUSTAINABILITY_RECORD : records
```

---

## Setup Instructions

### 1. MySQL Database Setup (Manual Step Required)

Open MySQL Workbench or the MySQL CLI and create the database:

```sql
CREATE DATABASE reuseloop_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Then edit `backend/.env` and update your MySQL credentials:

```env
DB_NAME=reuseloop_db
DB_USER=root
DB_PASSWORD=your_actual_mysql_password
DB_HOST=127.0.0.1
DB_PORT=3306
```

### 2. Backend Setup

```powershell
cd backend
.\venv\Scripts\Activate.ps1
python manage.py check
python manage.py migrate        # Run once MySQL credentials are set
python manage.py runserver
```

- Health Check: `http://127.0.0.1:8000/api/health/`
- OpenAPI Docs: `http://127.0.0.1:8000/api/docs/`

### 3. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

- App URL: `http://localhost:5173/`

---

## Running Tests (Phase 1)

```powershell
cd backend
.\venv\Scripts\python.exe manage.py test config --verbosity=2
```

```powershell
cd frontend
npm run build
```
