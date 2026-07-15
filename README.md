# AIoT Smart Accident Detection System

Full-stack production-ready system with React + Node + Python ML + MongoDB + Socket.io

## Quick Start

### 1. Clone & Install

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install

# Python
cd ../backend/python
pip install -r requirements.txt
```

### 2. Configure Environment

```bash
cp backend/.env.example backend/.env
# Fill in your values
```

### 3. Run Everything

```bash
cd backend
npm run dev        # Starts Node + Python together
```

```bash
cd frontend
npm run dev        # Starts React Vite
```

## Architecture

```
Browser → React (Vite)
           ↓ REST + WebSocket
        Node/Express
           ↓ REST
        Python FastAPI (ML)
           ↓
        MongoDB
```

## Features
- 📷 Live camera feed with HUD overlay
- 🤖 AI accident detection via Python ML
- 📡 Real-time updates via Socket.io
- 🗺️ Leaflet incident map
- 📊 Live stats dashboard
- 🔐 JWT + Google OAuth
- 🚨 Alert banners
