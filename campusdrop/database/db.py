"""
CampusDrop - Database Module
Thread-safe SQLite connection manager and database schema initializer.
"""

import sqlite3
import os
from contextlib import contextmanager
from config import DATABASE_PATH

def dict_factory(cursor, row):
    """Convert SQLite row tuples to dictionaries."""
    d = {}
    for idx, col in enumerate(cursor.description):
        d[col[0]] = row[idx]
    return d

@contextmanager
def get_db():
    """Context manager for SQLite database connection."""
    conn = sqlite3.connect(DATABASE_PATH, timeout=10.0)
    conn.row_factory = dict_factory
    # Enable WAL mode for high concurrency
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def init_db():
    """Create database tables and indexes if they do not exist."""
    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Devices Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS devices (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                type TEXT NOT NULL DEFAULT 'laptop',
                ip TEXT NOT NULL,
                hostname TEXT,
                status TEXT NOT NULL DEFAULT 'online',
                last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)

        # 2. Files Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS files (
                id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                original_filename TEXT NOT NULL,
                size INTEGER NOT NULL,
                mime_type TEXT,
                sender_id TEXT,
                receiver_id TEXT,
                path TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (sender_id) REFERENCES devices (id) ON DELETE SET NULL,
                FOREIGN KEY (receiver_id) REFERENCES devices (id) ON DELETE SET NULL
            );
        """)

        # 3. Transfers Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS transfers (
                id TEXT PRIMARY KEY,
                file_id TEXT,
                sender_id TEXT NOT NULL,
                receiver_id TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                progress INTEGER DEFAULT 0,
                speed TEXT DEFAULT '0 MB/s',
                started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP
            );
        """)

        # 4. Rooms Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS rooms (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                code TEXT NOT NULL UNIQUE,
                creator_id TEXT,
                dept TEXT DEFAULT 'General Study',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP NOT NULL,
                FOREIGN KEY (creator_id) REFERENCES devices (id) ON DELETE SET NULL
            );
        """)

        # 5. Room Members Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS room_members (
                room_id TEXT NOT NULL,
                device_id TEXT NOT NULL,
                joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (room_id, device_id),
                FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE CASCADE,
                FOREIGN KEY (device_id) REFERENCES devices (id) ON DELETE CASCADE
            );
        """)

        # 6. Room Files Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS room_files (
                id TEXT PRIMARY KEY,
                room_id TEXT NOT NULL,
                file_id TEXT NOT NULL,
                uploader_id TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE CASCADE,
                FOREIGN KEY (file_id) REFERENCES files (id) ON DELETE CASCADE,
                FOREIGN KEY (uploader_id) REFERENCES devices (id) ON DELETE CASCADE
            );
        """)

        # Indexes for fast lookup
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_devices_status ON devices(status);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_transfers_sender ON transfers(sender_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_transfers_receiver ON transfers(receiver_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_rooms_code ON rooms(code);")

    print("[Database] SQLite database initialized successfully.")
