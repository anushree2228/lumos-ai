# Missing Person Investigation Agent

[![Real Data Policy](https://img.shields.io/badge/Policy-Real--Data--Only-emerald.svg)](#fundamental-real-data-policy)
[![Cryptographic Provenance](https://img.shields.io/badge/Provenance-SHA--256--Validated-blue.svg)](#provenance-validation)
[![Zero Synthetic Data](https://img.shields.io/badge/Synthetic--Data-Prohibited-red.svg)](#fundamental-real-data-policy)

An enterprise, real-data-only investigation platform for missing person cases. The system ingests authentic multi-source digital evidence (CCTV RTSP/footage, GPS timelines, witness audio/statements, public social/RSS feeds, authorized documents), enforces strict cryptographic provenance, extracts multi-modal observations, performs spatiotemporal fusion and probabilistic route hypothesis generation, computes dynamic travel envelopes, discovers evidence gaps to recommend targeted investigative leads, and provides an investigator dashboard.

---

## 1. Fundamental Real-Data Policy

```env
REAL_DATA_ONLY=true
ALLOW_SYNTHETIC_DATA=false
ALLOW_DEMO_SEEDING=false
```

- **Empty First Launch**: On initial launch, the system contains `0 Cases`, `0 Evidence Items`, `0 Cameras`, `0 Sightings`.
- **Mandatory Provenance**: Every evidence item requires an authentic source, device ID, collector name, timestamp, authorization reference (warrant/court order), and SHA-256 content hash. Unverified or incomplete evidence is **strictly rejected**.
- **Three-Tier Observation Model**:
  - `CONFIRMED`: Directly supported by source evidence (e.g. verified GPS fix, human-verified CCTV sighting).
  - `DERIVED`: Algorithmically extracted from confirmed evidence (e.g. CV track visual similarity).
  - `INFERRED`: Hypotheses generated from several observations (e.g. candidate route corridor).
- **Zero Hallucination Rule**: When information is absent, the system exposes the gap (`LOCATION UNKNOWN`) rather than inventing synthetic coordinates or statements.

---

## 2. Target Architecture

```text
                        REAL DATA SOURCES
                                |
    +---------------------------+---------------------------+
    |                           |                           |
  CCTV                        GPS                        Witness
RTSP / MP4 / ONVIF     GPX / KML / Timeline         Audio / Text Statement
    |                           |                           |
    +---------------------------+---------------------------+
                                |
                      Evidence Gateway (API)
                                |
                     Provenance Validator
                  (SHA-256, Custody, Auth)
                                |
                  Immutable Evidence Object Store
                                |
       +------------------------+------------------------+
       |                        |                        |
 Computer Vision          NLP Extraction          Geo Processing
  (YOLOv8 + ByteTrack     (Whisper Speech-to-Text  (PostGIS, OSM,
   + OSNet Re-ID)          + Span Grounding NER)    Stop Detection)
       |                        |                        |
       +------------------------+------------------------+
                                |
                    Spatiotemporal Fusion
                                |
                    Unified Observation Store
                    (CONFIRMED / DERIVED / INFERRED)
                                |
            +-------------------+--------------------+
            |                   |                    |
      Evidence Graph      Route Plausibility    Contradiction Engine
      (Nodes & Edges)     & Hypotheses (A, B, C) (Travel Feasibility)
            |                   |                    |
            +-------------------+--------------------+
                                |
                      Travel Envelope Engine
                                |
                      Evidence Gap Discoverer
                  & Lead Generator (CAM Windows)
                                |
               Investigator UI & Grounded Assistant
```

---

## 3. Tech Stack

- **Backend**: Python 3.11, FastAPI, SQLAlchemy 2.0, Asyncpg / SQLite, PyTorch, Torchvision, OpenCV, GeoPy, Shapely, NetworkX, Faster-Whisper.
- **Frontend**: Next.js 14, React 18, TypeScript, TailwindCSS, MapLibre GL, Lucide Icons.
- **Database & Storage**: PostgreSQL / PostGIS, Redis, MinIO S3 Object Storage.
- **Deployment**: Docker Compose, Nginx.

---

## 4. Quickstart Guide

### Option A: 1-Click Windows Launch (Recommended)

Simply double-click or run:
```cmd
run.bat
```
This automatically validates Python and Node environments, installs dependencies if missing, starts both the FastAPI backend and Next.js frontend in separate consoles, and opens `http://localhost:3000` in your default browser.

To stop running instances, use:
```cmd
stop.bat
```

### Option B: Local Standalone Development (Manual)

1. **Setup Python Backend**:
   ```bash
   pip install -r backend/requirements.txt
   uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
   ```

2. **Setup Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

3. **Open Dashboard**:
   Navigate to `http://localhost:3000`. The interface will display the authentic empty state ready for case registration.

### Option C: Production Docker Deployment

```bash
docker compose up -d --build
```

---

## 5. End-to-End Consented Demonstration Workflow

To execute a legitimate field exercise without fabricating data:

1. **Create Case**: Open dashboard and click **New Case**. Provide legal authorization reference (`WARR-2026-0881`).
2. **Register Subject**: Enter consenting participant name and upload baseline reference photograph.
3. **Connect Authorized CCTV**: Register camera coordinates, FOV, and RTSP stream or upload video footage.
4. **Import Authentic GPS**: Upload real GPX or Google Maps Timeline export carried by participant.
5. **Ingest Witness Statements**: Enter verbatim witness statements or audio interviews. The NLP engine extracts structured claims while preserving exact quote spans.
6. **Trigger Spatiotemporal Fusion**: Click **Run Spatiotemporal Fusion**.
7. **Inspect Output**:
   - Distinct **LAST CONFIRMED LOCATION** vs **MOST PROBABLE CURRENT AREA**.
   - Chronological timeline with explicit `LOCATION UNKNOWN` gap blocks.
   - Probabilistic candidate routes ($P(\text{route} | \text{evidence})$).
   - Dynamic reachable **Travel Envelope** polygon on the interactive map.
   - Prioritized **Investigative Leads** recommending specific camera review intervals.
   - Side-by-side visual comparison for human confirmation.
8. **Export Case Report**: Generate official PDF/JSON analysis report with complete cryptographic provenance.

---

## 6. Research & Benchmarking Suite

- **MOT17 Pedestrian Tracking**: Evaluates MOTA, IDF1, HOTA, and ID switch stability on standardized public video sequences.
- **Microsoft GeoLife Benchmark**: Evaluates ADE (Average Displacement Error) and FDE (Final Displacement Error) by withholding temporal trajectory segments.
- **Consented Field Test Ground Truth**: Compares multimodal reconstruction against separate hidden GPS logger.
