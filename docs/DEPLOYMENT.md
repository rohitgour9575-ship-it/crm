# Deployment Guide — Intake Research CRM

## Prerequisites
- Node.js 22+
- PostgreSQL 16+
- Redis 7+ (for background workers in production)
- S3-compatible private bucket (AWS S3, Cloudflare R2, or MinIO)

## Local / Docker Setup
1. Copy `.env.example` to `.env` and fill in strong random values for `SESSION_SECRET`, `PAN_ENCRYPTION_KEY`, and `PAN_HMAC_SECRET`.
2. Start infrastructure: `docker compose up -d`
3. Install dependencies: `npm install --legacy-peer-deps`
4. Push schema & seed: `npx prisma db push && npx prisma db seed`
5. Build & start: `npm run build && npm run start`

