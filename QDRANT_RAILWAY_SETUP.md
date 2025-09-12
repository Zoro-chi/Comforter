# Railway Qdrant Deployment Guide

## Option 1: Deploy Qdrant as a Railway Service

1. **Add New Service in Railway**:

   - Go to your Railway project dashboard
   - Click "New Service" → "Deploy from Docker Image"
   - Use image: `qdrant/qdrant:latest`

2. **Configure Qdrant Service**:

   - Service Name: `qdrant`
   - Port: `6333` (HTTP API)
   - Volume: Add persistent storage at `/qdrant/storage`

3. **Get Internal URL**:
   - After deployment, Railway will provide an internal URL like:
   - `qdrant.railway.internal:6333`

## Option 2: Use External Qdrant Cloud

1. **Sign up for Qdrant Cloud**: https://cloud.qdrant.io/
2. **Create a cluster**
3. **Get connection details**:
   - URL: `https://your-cluster.qdrant.io:6333`
   - API Key: `your-api-key`

## Environment Variables for Railway AI Service

Add these environment variables to your AI service in Railway:

```bash
# For Railway-hosted Qdrant
VECTOR_DB_URL=http://qdrant.railway.internal:6333
VECTOR_COLLECTION=bible_verses

# For Qdrant Cloud (if using Option 2)
VECTOR_DB_URL=https://your-cluster.qdrant.io:6333
VECTOR_COLLECTION=bible_verses
QDRANT_API_KEY=your-api-key-here
```

## Next Steps

1. Choose Option 1 or 2 above
2. Update your AI service environment variables
3. Restart the AI service
4. Run the database setup script to initialize vectors
