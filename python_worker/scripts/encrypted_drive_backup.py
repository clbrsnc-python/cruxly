"""Encrypted Neon PostgreSQL -> Personal Gmail Google Drive (15 GB free) Backup Worker.

Per DPR:
- Exports Neon tables into gzip-compressed JSON snapshot
- Encrypts snapshot with AES-128 Fernet key (BACKUP_ENCRYPTION_KEY)
- Uploads to configured Google Drive folder using personal Gmail OAuth refresh token
- Rotates snapshots older than 30 days
- Checks Google Drive 15 GB quota and alerts Super Admin if > 85% or backup fails
"""

from __future__ import annotations

import gzip
import io
import json
import os
import sys
from datetime import datetime, timedelta, timezone

import psycopg2
import psycopg2.extras
from cryptography.fernet import Fernet
from dotenv import load_dotenv
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseUpload

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from ingestion.processor import send_super_admin_alert  # noqa: E402

TABLES_TO_BACKUP = [
    "users",
    "user_preferences",
    "genres",
    "sources",
    "stories",
    "story_references",
    "issue_reports",
    "audit_logs",
    "system_health",
]


def build_drive_service():
    creds = Credentials(
        token=None,
        refresh_token=os.environ["GDRIVE_REFRESH_TOKEN"],
        token_uri="https://oauth2.googleapis.com/token",
        client_id=os.environ["GDRIVE_CLIENT_ID"],
        client_secret=os.environ["GDRIVE_CLIENT_SECRET"],
        scopes=["https://www.googleapis.com/auth/drive.file"],
    )
    return build("drive", "v3", credentials=creds, cache_discovery=False)


def export_neon_snapshot() -> bytes:
    conn = psycopg2.connect(os.environ["DATABASE_URL"])
    snapshot: dict[str, object] = {
        "schema": "cruxly_neon_backup_v2",
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "tables": {},
    }
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            for table in TABLES_TO_BACKUP:
                cur.execute(f"SELECT * FROM {table}")  # noqa: S608 - fixed allowlist
                rows = cur.fetchall()
                snapshot["tables"][table] = rows
    finally:
        conn.close()

    raw_json = json.dumps(snapshot, default=str, ensure_ascii=False).encode("utf-8")
    return gzip.compress(raw_json, compresslevel=9)


def rotate_old_backups(service, folder_id: str, retention_days: int = 30) -> int:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=retention_days)).isoformat()
    query = (
        f"'{folder_id}' in parents and name contains 'cruxly_backup_' "
        f"and createdTime < '{cutoff}' and trashed = false"
    )
    results = service.files().list(q=query, fields="files(id, name)").execute()
    deleted = 0
    for item in results.get("files", []):
        service.files().delete(fileId=item["id"]).execute()
        deleted += 1
    return deleted


def check_drive_quota(service) -> None:
    about = service.about().get(fields="storageQuota").execute()
    quota = about.get("storageQuota", {})
    limit = int(quota.get("limit", 0))
    usage = int(quota.get("usage", 0))
    if limit > 0:
        pct = (usage / limit) * 100.0
        print(f"[DRIVE QUOTA] {usage / (1024**3):.2f} GB / {limit / (1024**3):.2f} GB ({pct:.1f}%)")
        if pct >= 85.0:
            send_super_admin_alert(
                "Google Drive Backup Storage Warning (>85%)",
                f"Cruxly Gmail Drive backup storage is at {pct:.1f}% capacity.",
            )


def main() -> None:
    load_dotenv()
    try:
        fernet = Fernet(os.environ["BACKUP_ENCRYPTION_KEY"].encode("utf-8"))
        folder_id = os.environ["GDRIVE_BACKUP_FOLDER_ID"]

        compressed = export_neon_snapshot()
        encrypted = fernet.encrypt(compressed)

        filename = f"cruxly_backup_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.json.gz.enc"
        service = build_drive_service()
        media = MediaIoBaseUpload(io.BytesIO(encrypted), mimetype="application/octet-stream", resumable=False)
        created = (
            service.files()
            .create(body={"name": filename, "parents": [folder_id]}, media_body=media, fields="id, size")
            .execute()
        )
        rotated = rotate_old_backups(service, folder_id, retention_days=30)
        check_drive_quota(service)
        print(f"[DRIVE BACKUP OK] Uploaded {filename} (id={created.get('id')}), rotated {rotated} old files.")
    except Exception as exc:  # noqa: BLE001
        send_super_admin_alert("Google Drive Encrypted Backup Failed", str(exc))
        raise


if __name__ == "__main__":
    main()
