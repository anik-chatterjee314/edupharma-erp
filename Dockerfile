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

# Ensure temporary uploads directory exists (used as staging buffer before Cloudinary upload or local fallback)
RUN mkdir -p /app/server/uploads/documents /app/server/uploads/materials /app/server/uploads/photos

EXPOSE 5000
ENV NODE_ENV=production
ENV PORT=5000
ENV UPLOAD_DIR=./uploads

CMD ["sh", "-c", "cd /app/server && npx prisma db push --skip-generate && node prisma/init-if-empty.js && exec node src/index.js"]
