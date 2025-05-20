"""
JSON handling utilities for the Comforter AI service.

This module provides custom JSON encoding for special types like Decimal.
"""

import json
import decimal
from typing import Any


class CustomJSONEncoder(json.JSONEncoder):
    """
    Custom JSON encoder that handles special Python types.
    - Decimal objects are converted to float
    - Other objects will use their __str__ method
    """

    def default(self, obj: Any) -> Any:
        """Handle special object types during JSON serialization."""
        if isinstance(obj, decimal.Decimal):
            # Convert Decimal to float for JSON serialization
            return float(obj)
        try:
            # Try serializing to JSON using built-in encoder
            return super().default(obj)
        except TypeError:
            # Fallback to string representation
            return str(obj)


def json_dumps(obj: Any) -> str:
    """Dump an object to JSON string using custom encoder."""
    return json.dumps(obj, cls=CustomJSONEncoder)


def json_loads(json_str: str) -> Any:
    """Load JSON string to Python object."""
    return json.loads(json_str)


# Aliases for compatibility with different naming conventions
dump_json = json_dumps
load_json = json_loads
