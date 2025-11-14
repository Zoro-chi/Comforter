"""
Verse of the Day Selector Module

This module provides functionality for selecting verses based on special days
and generating verse of the day content.
"""

from datetime import datetime, timedelta
from dateutil import easter
import holidays
import logging
import json
import os
import random
import httpx
from typing import Dict, Any, Optional, List

# Configure logging
logger = logging.getLogger("agent.verse_of_day")


class VerseOfTheDaySelector:
    """
    Selects verses based on the day, with special handling for holidays and special days.
    """

    # Special day information with themes and related verses
    _special_info = {
        "christmas": {
            "theme": "Birth of Christ",
            "verses": [
                "Luke 2:1-14",
                "Isaiah 9:6-7",
                "Matthew 1:18-25",
                "John 1:14",
                "Micah 5:2",
                "Luke 2:15-20",
            ],
        },
        "easter": {
            "theme": "Resurrection of Christ",
            "verses": [
                "Matthew 28:1-10",
                "John 20:1-18",
                "1 Corinthians 15:3-8",
                "Romans 6:8-11",
                "Acts 2:24",
                "1 Peter 1:3",
            ],
        },
        "good_friday": {
            "theme": "Crucifixion of Christ",
            "verses": [
                "Matthew 27:32-56",
                "John 19:1-30",
                "Isaiah 53:4-6",
                "1 Peter 2:24",
                "Hebrews 12:2",
                "Romans 5:8",
            ],
        },
        "pentecost": {
            "theme": "Holy Spirit",
            "verses": [
                "Acts 2:1-21",
                "John 14:15-17",
                "Joel 2:28-32",
                "1 Corinthians 12:4-11",
                "Galatians 5:22-23",
                "Romans 8:26",
            ],
        },
        "thanksgiving": {
            "theme": "Gratitude",
            "verses": [
                "1 Thessalonians 5:16-18",
                "Psalm 100",
                "Philippians 4:6-7",
                "Colossians 3:15-17",
                "Psalm 107:1",
                "Psalm 95:1-2",
            ],
        },
        "new_year": {
            "theme": "New Beginnings",
            "verses": [
                "Isaiah 43:18-19",
                "2 Corinthians 5:17",
                "Lamentations 3:22-23",
                "Philippians 3:13-14",
                "Jeremiah 29:11",
                "Psalm 65:11",
            ],
        },
        "independence_day": {
            "theme": "Freedom",
            "verses": [
                "Galatians 5:1",
                "John 8:36",
                "2 Corinthians 3:17",
                "Psalm 33:12",
                "Isaiah 61:1",
                "Psalm 119:45",
            ],
        },
        "memorial_day": {
            "theme": "Remembrance and Sacrifice",
            "verses": [
                "John 15:13",
                "Isaiah 26:8",
                "Psalm 116:15",
                "Joshua 1:7",
                "2 Timothy 2:3",
                "Ecclesiastes 7:1",
            ],
        },
        "mothers_day": {
            "theme": "Motherhood and Nurturing",
            "verses": [
                "Proverbs 31:25-30",
                "Isaiah 66:13",
                "Exodus 20:12",
                "Psalm 139:13-14",
                "Titus 2:3-5",
                "Proverbs 1:8-9",
            ],
        },
        "fathers_day": {
            "theme": "Fatherhood and Leadership",
            "verses": [
                "Psalm 103:13",
                "Proverbs 23:24",
                "Proverbs 20:7",
                "Ephesians 6:4",
                "Proverbs 3:11-12",
                "Joshua 24:15",
            ],
        },
    }

    # Default verses for regular days
    _default_verses = [
        "Philippians 4:13",
        "John 3:16",
        "Jeremiah 29:11",
        "Romans 8:28",
        "Psalm 23:1-6",
        "Proverbs 3:5-6",
        "Isaiah 40:31",
        "Matthew 11:28",
        "Romans 12:2",
        "Joshua 1:9",
        "2 Timothy 1:7",
        "Psalm 46:1",
        "Galatians 5:22-23",
        "Hebrews 11:1",
        "1 Corinthians 13:4-7",
        "Psalm 119:105",
        "Ephesians 2:8-9",
        "Matthew 5:16",
        "Isaiah 41:10",
        "Psalm 37:4",
        "Romans 15:13",
        "James 1:5",
        "Proverbs 16:24",
        "Psalm 34:8",
        "Matthew 6:33",
    ]

    def __init__(self):
        """Initialize the selector with holiday data."""
        # Initialize holidays database for the next 10 years
        current_year = datetime.now().year
        year_range = range(current_year, current_year + 10)
        self.holidays_us = holidays.UnitedStates(years=year_range)

        # Custom holiday mappings
        self.custom_holiday_map = {
            "New Year's Day": "new_year",
            "Independence Day": "independence_day",
            "Christmas Day": "christmas",
            "Memorial Day": "memorial_day",
            "Thanksgiving": "thanksgiving",
        }

        # Get backend URL from environment
        self.backend_url = os.getenv("BACKEND_URL", "http://backend:3000")

    def select_verse(
        self,
        date: datetime = None,
        translation: str = "KJV",
        seed: Optional[int] = None,
        country: str = "US",
        use_timezone_in_seed: bool = False,
        exclude_recent: bool = True,
    ) -> Dict[str, Any]:
        """
        Select a verse of the day for the specified date.

        Args:
            date: The date to select a verse for (defaults to today)
            translation: Preferred Bible translation
            seed: Optional seed for random selection
            country: Country code for holiday lookup (default 'US')
            use_timezone_in_seed: whether to include tz offset in seed (optional)
            exclude_recent: Whether to exclude recently used verses (default True)

        Returns:
            Dictionary with verse reference and special day info
        """
        if date is None:
            date = datetime.now()

        # normalize to date object for comparisons (holidays uses date keys)
        date_obj = date.date() if isinstance(date, datetime) else date

        # Use date as seed if not provided; optionally include TZ offset
        if seed is None:
            seed_str = date_obj.isoformat()
            if use_timezone_in_seed and isinstance(date, datetime) and date.tzinfo:
                seed_str += date.tzinfo.tzname(date) or ""
            seed = int("".join(filter(str.isdigit, seed_str)))
        random.seed(seed)

        # Check for special days
        special_day = self._detect_special_day(date_obj, country=country)

        # Get recently used verses if requested
        recently_used = []
        if exclude_recent:
            import asyncio

            try:
                recently_used = asyncio.run(self._get_recently_used_verses(months=4))
            except Exception as e:
                logger.warning(f"Could not fetch recently used verses: {e}")
                recently_used = []

        if special_day:
            logger.info(f"Today is {special_day['name']}, selecting a relevant verse")
            verses = self._special_info.get(special_day["id"], {}).get(
                "verses", self._default_verses
            )
            theme = self._special_info.get(special_day["id"], {}).get(
                "theme", "Daily Inspiration"
            )

            # Filter out recently used verses
            available_verses = (
                [v for v in verses if v not in recently_used]
                if exclude_recent
                else verses
            )
            if not available_verses:
                logger.warning(f"All special day verses recently used, using full list")
                available_verses = verses

            verse_reference = random.choice(available_verses)

            return {
                "verse_reference": verse_reference,
                "special_day": special_day["name"],
                "theme": theme,
            }
        else:
            # Regular day - select from default inspirational verses
            # Filter out recently used verses
            available_verses = (
                [v for v in self._default_verses if v not in recently_used]
                if exclude_recent
                else self._default_verses
            )
            if not available_verses:
                logger.warning(f"All default verses recently used, using full list")
                available_verses = self._default_verses

            verse_reference = random.choice(available_verses)
            return {
                "verse_reference": verse_reference,
                "special_day": None,
                "theme": "Daily Inspiration",
            }

    def _detect_special_day(
        self, date: datetime = None, country: str = "US"
    ) -> Optional[Dict[str, Any]]:
        """
        Detect if the specified date is a special day or holiday.

        Args:
            date: The date to check (defaults to today). Accepts date or datetime.date.
            country: Country code for holidays lookup.

        Returns:
            Dictionary containing special day information or None
        """
        if date is None:
            date = datetime.now().date()

        # ensure we have a date object
        date_obj = date if not isinstance(date, datetime) else date.date()

        # Check standard holidays from the holidays package
        try:
            # use .get for safe lookup
            holiday_name = self.holidays_us.get(date_obj)
            if holiday_name and holiday_name in self.custom_holiday_map:
                holiday_id = self.custom_holiday_map[holiday_name]
                return {"id": holiday_id, "name": holiday_name}
        except Exception:
            logger.exception("Holiday lookup failed")

        # Check for moving religious holidays using dateutil
        try:
            year_easter = easter.easter(date_obj.year)
            good_friday = year_easter - timedelta(days=2)
            pentecost = year_easter + timedelta(days=49)

            # Check special religious dates
            if date_obj == year_easter:
                return {"id": "easter", "name": "Easter Sunday"}

            if date_obj == good_friday:
                return {"id": "good_friday", "name": "Good Friday"}

            if date_obj == pentecost:
                return {"id": "pentecost", "name": "Pentecost"}

        except Exception:
            logger.exception("Easter calculation failed")

        # Check for Mother's Day (2nd Sunday in May)
        if date_obj.month == 5:
            first_day = datetime(date_obj.year, 5, 1).date()
            days_until_sunday = (6 - first_day.weekday()) % 7
            first_sunday = first_day + timedelta(days=days_until_sunday)
            second_sunday = first_sunday + timedelta(days=7)

            if date_obj == second_sunday:
                return {"id": "mothers_day", "name": "Mother's Day"}

        # Check for Father's Day (3rd Sunday in June)
        if date_obj.month == 6:
            first_day = datetime(date_obj.year, 6, 1).date()
            days_until_sunday = (6 - first_day.weekday()) % 7
            first_sunday = first_day + timedelta(days=days_until_sunday)
            third_sunday = first_sunday + timedelta(days=14)

            if date_obj == third_sunday:
                return {"id": "fathers_day", "name": "Father's Day"}

        # No special day detected
        return None

    async def _get_recently_used_verses(self, months: int = 4) -> List[str]:
        """
        Fetch verses/themes that have been used in the last N months from the database.

        Args:
            months: Number of months to look back (default 4)

        Returns:
            List of verse references that have been recently used
        """
        try:
            cutoff_date = (
                (datetime.now() - timedelta(days=months * 30)).date().isoformat()
            )
            url = f"{self.backend_url}/api/devotionals/public/recent-verses?since={cutoff_date}"

            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(url)

                if response.status_code == 200:
                    data = response.json()
                    used_verses = data.get("verses", [])
                    logger.info(
                        f"📖 Found {len(used_verses)} verses used in the last {months} months"
                    )
                    return used_verses
                else:
                    logger.warning(
                        f"Failed to fetch recent verses: {response.status_code}"
                    )
                    return []

        except Exception as e:
            logger.error(f"Error fetching recently used verses: {e}")
            return []
