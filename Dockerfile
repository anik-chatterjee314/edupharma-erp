# Stage 1: Build Frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Stage 2: Production Server
FROM node:20-alpine
WORKDIR /app

# OpenSSL is required by Prisma on Alpine
RUN apk add --no-cache openssl

# Copy server package definitions & prisma schema
COPY server/package*.json ./server/
COPY server/prisma ./server/prisma/

# Install server dependencies (including prisma CLI for automatic db push on boot) and generate client
RUN cd server && npm install && npx prisma generate

# Copy server source code and built frontend
COPY server ./server
COPY --from=frontend-builder /app/dist ./dist

# Create persistent data directory (mount a single volume here on Railway/Render)
RUN mkdir -p /app/data/uploads

EXPOSE 5000
ENV NODE_ENV=production
ENV PORT=5000
ENV DATABASE_URL=file:/app/data/dev.db
ENV UPLOAD_DIR=/app/data/uploads

CMD ["sh", "-c", "mkdir -p /app/data/uploads && cd /app/server && npx prisma db push --skip-generate && node prisma/init-if-empty.js && exec node src/index.js"]
