# Use the official Node.js 22 slim image as the base image
FROM node:22-slim AS builder

# Set the working directory inside the container
WORKDIR /app

# Install Python and other build dependencies
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy package.json and yarn.lock files to the working directory
COPY package.json yarn.lock ./

# Install dependencies
RUN yarn install --frozen-lockfile

# Copy the rest of the application code to the working directory
COPY . .

# Build the TypeScript code
RUN yarn build

# Use a smaller base image for the final build
FROM node:22-slim

# Set the working directory inside the container
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    postgresql-client \
    python3 \
    gnupg \
    curl \
    netcat-openbsd \
    wget \
    unzip \
    && rm -rf /var/lib/apt/lists/*

# Install MongoDB Shell (mongosh) from official MongoDB repository - supports ARM64
RUN apt-get update && apt-get install -y gnupg wget curl && \
    wget -qO- https://pgp.mongodb.com/server-7.0.asc | gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor && \
    echo "deb [ signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] http://repo.mongodb.org/apt/debian bookworm/mongodb-org/7.0 main" | tee /etc/apt/sources.list.d/mongodb-org-7.0.list && \
    apt-get update && \
    apt-get install -y mongodb-mongosh && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Copy only the necessary files from the builder stage
COPY --from=builder /app/package.json /app/yarn.lock ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules

# Copy SQL files and data directories
COPY src/data ./src/data

# Copy scripts directory
COPY src/scripts ./src/scripts

# Copy migrations directory for Sequelize
COPY migrations ./migrations

# Copy Sequelize config
COPY src/config ./src/config

# Copy the entry point script
COPY entry-point.sh ./
RUN chmod +x ./entry-point.sh

# Expose the port the app runs on
EXPOSE 3000

# Define the command to run the application
ENTRYPOINT ["./entry-point.sh"]