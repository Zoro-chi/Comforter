#!/usr/bin/env python3
"""
Vector Database Setup Script for Comforter AI Services.

This script initializes the Qdrant vector database for semantic search,
using Bible data from the existing PostgreSQL database managed by the Backend service.

Usage:
    python setup_databases.py               # Initialize the vector database
    python setup_databases.py --reset       # Reset vector database before initializing
    python setup_databases.py --help        # Show help message

Run this script after your Docker containers are running to initialize the vector database.
"""

import argparse
import asyncio
import logging
import os
import sys
import time
from pathlib import Path
import asyncpg
from dotenv import load_dotenv

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("db_setup")

# Load environment variables from .env file if present
env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
if os.path.exists(env_path):
    load_dotenv(dotenv_path=env_path)
    logger.info(f"Loaded environment variables from: {env_path}")
else:
    load_dotenv()
    logger.info("Attempted to load .env file from default locations")

# Database configuration - all values required from environment variables
DB_CONFIG = {
    "host": os.environ[
        "PG_HOST"
    ],  # Using [] instead of get() requires the env var to be set
    "port": os.environ["PG_PORT"],
    "user": os.environ["PG_USER"],
    "password": os.environ["PG_PASSWORD"],
    "database": os.environ["PG_DATABASE"],
}

# Qdrant configuration - all values required from environment variables
QDRANT_URL = os.environ["VECTOR_DB_URL"]
VECTOR_COLLECTION = os.environ["VECTOR_COLLECTION"]


# We don't need to set up PostgreSQL as it's managed by the Backend service


async def setup_vector_db():
    """Set up Qdrant vector database."""
    logger.info("Setting up vector database...")

    try:
        # Import vector database components here to avoid import errors if not installed
        from sentence_transformers import SentenceTransformer
        from qdrant_client import QdrantClient
        from qdrant_client.http import models
        from tqdm.auto import tqdm

        # Initialize the embedding model
        logger.info("Initializing embedding model...")
        model = SentenceTransformer("all-MiniLM-L6-v2")
        vector_size = model.get_sentence_embedding_dimension()

        # Initialize Qdrant client
        logger.info(f"Connecting to Qdrant at {QDRANT_URL}...")
        client = QdrantClient(url=QDRANT_URL)

        # Check if the collection exists, create if not
        collections = client.get_collections().collections
        collection_names = [collection.name for collection in collections]

        if VECTOR_COLLECTION not in collection_names:
            logger.info(f"Creating collection: {VECTOR_COLLECTION}")
            client.create_collection(
                collection_name=VECTOR_COLLECTION,
                vectors_config=models.VectorParams(
                    size=vector_size,
                    distance=models.Distance.COSINE,
                ),
                on_disk_payload=True,  # Store payload on disk to save RAM
            )
        else:
            logger.info(f"Collection {VECTOR_COLLECTION} already exists")

        # Keep track of the current ID counter to ensure unique IDs
        current_id = 0

        # Process each translation
        translations = ["KJV", "ASV", "BSB"]
        for translation in translations:
            verses = await fetch_verses(translation)

            if not verses:
                logger.warning(f"No verses found for {translation}, skipping")
                continue

            logger.info(f"Processing {len(verses)} verses for {translation}")

            # Process verses in batches to avoid memory issues
            BATCH_SIZE = 100
            for i in range(0, len(verses), BATCH_SIZE):
                batch = verses[i : i + BATCH_SIZE]
                batch_num = i // BATCH_SIZE + 1
                total_batches = len(verses) // BATCH_SIZE + 1
                logger.info(
                    f"Processing batch {batch_num}/{total_batches} for {translation}"
                )

                # Prepare texts for embedding
                texts = [f"{verse['reference']} - {verse['text']}" for verse in batch]

                # Generate embeddings with progress bar
                logger.info("Generating embeddings...")
                with tqdm(total=len(texts), desc="Batches") as pbar:
                    embeddings = model.encode(texts)
                    pbar.update(len(texts))

                # Prepare points for Qdrant - use numeric IDs for Qdrant compatibility
                numeric_ids = list(range(current_id, current_id + len(batch)))
                current_id += len(batch)  # Update the counter

                # Store the original string ID in the payload
                for verse in batch:
                    verse["string_id"] = verse["id"]

                # Upload to Qdrant
                client.upsert(
                    collection_name=VECTOR_COLLECTION,
                    points=models.Batch(
                        ids=numeric_ids, vectors=embeddings.tolist(), payloads=batch
                    ),
                )

                logger.info(
                    f"Uploaded batch {batch_num}/{total_batches} for {translation}"
                )

        logger.info("Vector database initialization complete!")

        # Run a test query to verify the setup
        test_query = "God's love for us"
        test_vector = model.encode(test_query).tolist()
        test_results = client.search(
            collection_name=VECTOR_COLLECTION, query_vector=test_vector, limit=5
        )

        logger.info("Test query results:")
        for result in test_results:
            logger.info(
                f"{result.payload['reference']} (Similarity: {result.score:.4f})"
            )

    except ImportError as e:
        logger.error(f"Missing required package: {str(e)}")
        logger.error(
            "Install required packages with: pip install sentence-transformers qdrant-client tqdm"
        )
        return False
    except Exception as e:
        logger.error(f"Error setting up vector database: {str(e)}")
        return False

    return True


async def fetch_verses(translation):
    """Fetch verses from PostgreSQL for the given translation."""
    logger.info(f"Fetching verses for translation: {translation}")

    try:
        # Connect to PostgreSQL
        conn = await asyncpg.connect(**DB_CONFIG)

        # Construct the query
        verses_table = f'"{translation}_verses"'
        books_table = f'"{translation}_books"'

        query = f"""
            SELECT 
                '{translation}_' || v.book_id || '.' || v.chapter || '.' || v.verse AS id,
                b.name || ' ' || v.chapter || ':' || v.verse AS reference,
                v.text,
                b.name AS book_name,
                v.chapter,
                v.verse,
                '{translation}' AS translation
            FROM 
                {verses_table} v
            JOIN 
                {books_table} b ON v.book_id = b.book_number
            ORDER BY 
                v.book_id, v.chapter, v.verse
        """

        # Execute the query and fetch all results
        verses = await conn.fetch(query)

        # Convert to list of dictionaries
        verses_list = [dict(verse) for verse in verses]

        # Close the connection
        await conn.close()

        logger.info(f"Fetched {len(verses_list)} verses for {translation}")
        return verses_list

    except Exception as e:
        logger.error(f"Error fetching verses for {translation}: {str(e)}")
        return []


async def reset_vector_db():
    """Reset the vector database collection."""
    try:
        logger.info(f"Connecting to Qdrant at {QDRANT_URL}...")

        from qdrant_client import QdrantClient

        client = QdrantClient(url=QDRANT_URL)

        # Check if the collection exists
        collections = client.get_collections().collections
        collection_names = [collection.name for collection in collections]

        if VECTOR_COLLECTION in collection_names:
            logger.info(f"Deleting collection: {VECTOR_COLLECTION}")
            client.delete_collection(collection_name=VECTOR_COLLECTION)
            logger.info(f"Collection {VECTOR_COLLECTION} deleted successfully")
        else:
            logger.info(
                f"Collection {VECTOR_COLLECTION} does not exist, nothing to delete"
            )

    except ImportError:
        logger.error("Qdrant client not installed. Run: pip install qdrant-client")
    except Exception as e:
        logger.error(f"Error resetting vector database: {str(e)}")


async def is_vector_db_initialized():
    """Check if the vector database is initialized."""
    try:
        logger.info(f"Checking if vector database is initialized at {QDRANT_URL}...")

        from qdrant_client import QdrantClient

        client = QdrantClient(url=QDRANT_URL)

        # Check if the collection exists
        collections = client.get_collections().collections
        collection_names = [collection.name for collection in collections]

        if VECTOR_COLLECTION not in collection_names:
            logger.info(f"Collection {VECTOR_COLLECTION} does not exist")
            return False

        # Check if the collection has data
        collection_info = client.get_collection(collection_name=VECTOR_COLLECTION)
        points_count = collection_info.points_count

        if points_count == 0:
            logger.info(f"Collection {VECTOR_COLLECTION} exists but has no data")
            return False

        logger.info(
            f"Collection {VECTOR_COLLECTION} exists and has {points_count} points"
        )

        # Optionally verify with a sample search
        try:
            from sentence_transformers import SentenceTransformer

            # Sample query to verify data quality
            model = SentenceTransformer("all-MiniLM-L6-v2")
            test_query = "God's love for us"
            test_vector = model.encode(test_query).tolist()

            test_results = client.search(
                collection_name=VECTOR_COLLECTION, query_vector=test_vector, limit=1
            )

            if test_results:
                logger.info(
                    f"Vector database verification successful: found {len(test_results)} result(s)"
                )
                logger.info(
                    f"Sample result: {test_results[0].payload.get('reference', 'Unknown')}"
                )
                return True
            else:
                logger.info(
                    "Vector database verification failed: no search results returned"
                )
                return False

        except Exception as e:
            logger.warning(f"Could not perform verification search: {str(e)}")
            # If we can't verify with a search, just assume it's good if it has data
            return True

    except ImportError as e:
        logger.error(f"Missing required package: {str(e)}")
        # This is an error condition, not a "needs initialization" condition
        raise
    except Exception as e:
        logger.error(f"Error checking vector database: {str(e)}")
        # This is an error condition, not a "needs initialization" condition
        raise

    return False


# We don't need to reset PostgreSQL as it's managed by the Backend service


def parse_args():
    """Parse command line arguments."""
    parser = argparse.ArgumentParser(
        description="Set up vector database for Comforter AI Services"
    )
    parser.add_argument(
        "--reset", action="store_true", help="Reset vector database before initializing"
    )
    parser.add_argument(
        "--check", action="store_true", help="Check if vector database is initialized"
    )
    return parser.parse_args()


async def main():
    """Main function to orchestrate vector database setup."""
    args = parse_args()

    # Handle --check parameter: check if DB is initialized and exit with status code
    # Return code 0: Database is initialized
    # Return code 1: Database needs initialization
    # Any other return code indicates an error
    if args.check:
        logger.info("Checking vector database initialization status...")
        try:
            if await is_vector_db_initialized():
                logger.info("Vector database is already initialized.")
                return 0
            else:
                logger.info("Vector database needs initialization.")
                return 1
        except Exception as e:
            logger.error(f"Error checking vector database status: {str(e)}")
            return 2

    # Reset vector database if requested
    if args.reset:
        logger.info("Resetting vector database...")
        await reset_vector_db()
        # Wait a bit for the reset to complete
        time.sleep(1)

    # Set up vector database
    logger.info("Setting up vector database...")
    vector_success = await setup_vector_db()

    if vector_success:
        logger.info("Vector database setup completed successfully!")
        return 0
    else:
        logger.error("Vector database setup failed. See logs for details.")
        return 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
