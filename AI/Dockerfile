FROM python:3.10-slim

WORKDIR /app

# Install system dependencies (including build tools for Python packages)
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    python3-dev \
    curl \
    postgresql-client \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first (for better caching)
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Install additional dependencies needed by ScriptureSearchAgent
RUN pip install --no-cache-dir qdrant-client sentence-transformers asyncpg pydantic python-dotenv

# Copy the rest of the application
COPY . .

# Create a script to run the service
COPY entry-point.sh /entry-point.sh
RUN chmod +x /entry-point.sh

# Expose port (adjust if needed)
EXPOSE 5000

# Set the entry point
ENTRYPOINT ["/entry-point.sh"]
