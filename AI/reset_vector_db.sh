#!/bin/bash
# Reset and initialize the vector database
# Usage: ./reset_vector_db.sh

set -e

echo "Resetting and initializing vector database..."
python setup_databases.py --reset

echo "Vector database has been reset and initialized successfully!"
