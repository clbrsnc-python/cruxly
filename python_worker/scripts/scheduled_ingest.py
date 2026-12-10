"""Scheduled entrypoint invoked by GitHub Actions (06:00 AM & 06:00 PM IST)."""

from __future__ import annotations

import os
import sys

from dotenv import load_dotenv

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from ingestion.processor import run_ingestion_cycle  # noqa: E402


def main() -> None:
    load_dotenv()
    max_clusters = int(os.getenv("CRUXLY_MAX_CLUSTERS", "20"))
    run_ingestion_cycle(max_clusters=max_clusters)


if __name__ == "__main__":
    main()
