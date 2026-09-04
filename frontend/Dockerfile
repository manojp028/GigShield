# =========================================================
# Stage 1: Base Image
# =========================================================
FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./

# =========================================================
# Stage 2: Development (Vite Hot-Reload Server)
# =========================================================
FROM base AS development
RUN npm install
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]

# =========================================================
# Stage 3: Build Stage (Vite Production Compilation)
# =========================================================
FROM base AS build
RUN npm ci
COPY . .

# Pass API URL as a build argument
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

# Build application
RUN npm run build

# =========================================================
# Stage 4: Production Stage (Non-Root Nginx)
# =========================================================
FROM nginxinc/nginx-unprivileged:alpine AS production

# Copy compiled assets from build stage
COPY --from=build /app/dist /usr/share/nginx/html

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose Nginx unprivileged port
EXPOSE 8080

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
