# Base image
FROM node:20-alpine AS base

# Set working directory
WORKDIR /usr/src/app

# Copy package dependency manifests
COPY package*.json ./

# Expose backend port
EXPOSE 5000

# =========================================================
# Stage 2: Development (Includes devDependencies for nodemon)
# =========================================================
FROM base AS development

# Install all dependencies (including devDependencies)
RUN npm install

# Copy application source code
COPY . .

# Ensure directory permissions for node user
RUN mkdir -p uploads/deliverables && chown -R node:node /usr/src/app

# Run as non-root user
USER node

# Start in development mode with nodemon
CMD ["npm", "run", "dev"]

# =========================================================
# Stage 3: Production (Optimized image size, production deps)
# =========================================================
FROM base AS production

# Install only production dependencies
RUN npm ci --only=production

# Copy application source code with correct ownership
COPY --chown=node:node . .

# Ensure uploads directory is owned by node user
RUN mkdir -p uploads/deliverables && chown -R node:node /usr/src/app/uploads

# Run as non-root user
USER node

# Start backend server
CMD ["node", "server.js"]
