# CampusCare — AI-Powered Drinking Water Complaint Management System

**CampusCare** is a full-stack college drinking water complaint management portal built with **React.js (Vite)**, **Tailwind CSS**, **Node.js**, **Express.js**, **MongoDB**, **Python (Flask)**, and **Scikit-learn**.

It helps students report campus drinking water issues across water availability, water quality, taps/dispensers, purification units, and cleanliness — with configurable USN/name/email validation, SMTP email verification, duplicate complaint detection, AI-assisted classification and priority prediction, and a role-protected Administrator Dashboard.

---

## Key Features

- **Strong Student Authentication & Validation**
  - **Configurable USN validation** (e.g., `3BR24CD102`, `3BR25CS101`, `3BR26AI105`, `3BR24EC103`) — auto-uppercased, supports changing admission years & department codes, rejects invalid formats and duplicates via unique sparse MongoDB index.
  - **Student Name validation** — alphabetic characters and spaces only, trimmed.
  - **Email validation & real SMTP verification** — single-use SHA-256 hashed, time-limited verification links via `nodemailer`, blocks unverified logins, resend verification email with cooldown.
  - **Secure Login & RBAC** — `bcryptjs` password hashing, JWT authentication, distinct error messages (`Account not found.`, `Incorrect password.`, `Please verify your email before logging in.`), separate Admin Login (`/admin/login`).
- **Duplicate Complaint Detection**
  - Compares title, description, category, subcategory, building, floor, and water station using TF-IDF + cosine similarity before inserting into MongoDB.
- **AI Classification, Priority & Insights (`ai-service/`)**
  - Python Flask + Scikit-learn microservice predicting category, subcategory, urgency (`Low`, `Medium`, `High`, `Urgent`), safety escalation, and live admin insights.
- **Water Station & Category Management**
  - Manage campus buildings, registered water stations (`WS-*`), categories, subcategories, staff assignments, departments, audit logs, and CSV exports.
- **Browser-Friendly Login**
  - Supports browser password saving/autofill and persistent `Remember Me` sessions.

---

## Screenshots

All 18 output screenshots captured from the live application are stored in [`docs/screenshots/`](docs/screenshots/).

| Landing Page | Registration Validation (Invalid) | Registration Validation (Valid) |
| --- | --- | --- |
| ![Landing Page](docs/screenshots/01_landing_page.png) | ![Invalid Validation](docs/screenshots/03_register_invalid_validation.png) | ![Valid Validation](docs/screenshots/04_register_valid_validation.png) |

| AI Complaint Submission | Admin Dashboard | AI Insights |
| --- | --- | --- |
| ![AI Submit](docs/screenshots/11_student_submit_complaint_ai.png) | ![Admin Dashboard](docs/screenshots/13_admin_dashboard.png) | ![AI Insights](docs/screenshots/14_admin_ai_insights.png) |

> **Mini Project Report:** Place the PDF report at `docs/CampusCare_Mini_Project_Report.pdf`.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18 (Vite), React Router, Tailwind CSS, Lucide React, Recharts, Axios |
| Backend | Node.js, Express.js, Mongoose, bcryptjs, JWT, Nodemailer, Multer, Helmet, CORS |
| AI Microservice | Python 3, Flask, Flask-CORS, Scikit-learn, Pandas, NumPy, Joblib |
| Database | MongoDB (local, MongoDB Atlas, or optional embedded fallback for local dev) |

---

## Running Locally

### 1. Prerequisites
- Node.js 18+ and npm 9+
- Python 3.10+
- MongoDB (local or Atlas URI; embedded fallback supported with `USE_EMBEDDED_MONGO_FALLBACK=true`)

### 2. Install Dependencies
```bash
npm run install:all
pip install -r ai-service/requirements.txt
```

### 3. Configure Environment Variables
Copy `server/.env.example` to `server/.env` and fill in your values (never commit `server/.env`):

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/campuscare
USE_EMBEDDED_MONGO_FALLBACK=true
JWT_SECRET=your_strong_random_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
AUTO_SEED=true
ADMIN_NAME=Campus Administrator
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@campuscare.edu
ADMIN_PASSWORD=your_strong_admin_password
AI_SERVICE_URL=http://127.0.0.1:5001
AI_SERVICE_API_KEY=your_internal_ai_service_key

# Optional USN Validation Rules
USN_REGION_PREFIXES=3
USN_COLLEGE_CODES=BR
USN_ALLOWED_DEPARTMENTS=
USN_ROLL_MIN_DIGITS=3
USN_ROLL_MAX_DIGITS=4

# SMTP Email Verification (required to send real verification links)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
EMAIL_FROM=CampusCare <your_email@gmail.com>
EMAIL_VERIFICATION_EXPIRES_MINUTES=60
EMAIL_RESEND_COOLDOWN_SECONDS=60
```

### 4. Start All Services
```bash
npm run dev
```

- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api/health`
- **AI Service:** `http://127.0.0.1:5001/health`

---

## Cloud Deployment Guide

### 1. Database — MongoDB Atlas
Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas), add a database user, allow network access, and copy your connection string (`MONGODB_URI`).

### 2. Python AI Service — Render (Web Service)
- **Root Directory:** `ai-service`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `python app.py`
- **Environment Variables:** `AI_HOST=0.0.0.0`, `AI_SERVICE_API_KEY=<matching key>`

### 3. Backend API — Render (Web Service)
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Environment Variables:** `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL=<your Vercel URL>`, `AUTO_SEED=true`, `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `AI_SERVICE_URL=<your AI service URL>`, `AI_SERVICE_API_KEY`, `SMTP_*` (`USE_EMBEDDED_MONGO_FALLBACK=false`)

### 4. Frontend — Vercel
- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:** `VITE_API_URL=<your Render Backend URL>`
- SPA routing rewrite is pre-configured in `client/vercel.json`.

---

## Project Team (BITM, Ballari — Dept. of CSE Data Science, 2026–2027)
- **A. Lakshmi Sathwika** — `3BR24CD005`
- **C. Pavithra** — `3BR24CD019`
- **Srushti** — `3BR24CD102`
- **Umme Asifa** — `3BR24CD116`
- **Guide:** Dr. Jagadhish R M, Assistant HOD, Dept. of CSE (Data Science)
