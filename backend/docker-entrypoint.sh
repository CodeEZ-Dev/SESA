#!/bin/sh
set -e

echo "Applying SESA database migrations..."
npx prisma migrate deploy

if [ ! -f /app/data/.seeded ]; then
  echo "First startup detected: seeding SESA demo data..."
  npx tsx prisma/seed.ts
  touch /app/data/.seeded
else
  echo "Applying non-destructive SESA 2.0 content updates..."
  npx tsx prisma/seed_v2.ts
fi

echo "Starting SESA Backend API..."
exec node dist/index.js
