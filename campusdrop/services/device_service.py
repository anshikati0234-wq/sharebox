"""
CampusDrop - Device Service
Handles device registration, heartbeat monitoring, discovery, and presence.
"""

from datetime import datetime, timedelta
from database.db import get_db
from config import DEVICE_OFFLINE_TIMEOUT

def register_or_update_device(device_id, name, device_type, ip, hostname=None):
    """
    Register a new device or update an existing device's presence.
    """
    if not device_id:
        raise ValueError("Device ID is required")
        
    device_type = device_type.lower() if device_type else "laptop"
    if device_type not in ["laptop", "desktop", "smartphone", "tablet", "unknown"]:
        device_type = "unknown"

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM devices WHERE id = ?", (device_id,))
        exists = cursor.fetchone()

        if exists:
            cursor.execute("""
                UPDATE devices 
                SET name = ?, type = ?, ip = ?, hostname = ?, status = 'online', last_seen = CURRENT_TIMESTAMP
                WHERE id = ?
            """, (name, device_type, ip, hostname, device_id))
        else:
            cursor.execute("""
                INSERT INTO devices (id, name, type, ip, hostname, status, last_seen, created_at)
                VALUES (?, ?, ?, ?, ?, 'online', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            """, (device_id, name, device_type, ip, hostname))

    return get_device_by_id(device_id)

def heartbeat_device(device_id):
    """Update device last_seen timestamp."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE devices 
            SET status = 'online', last_seen = CURRENT_TIMESTAMP 
            WHERE id = ?
        """, (device_id,))
        return cursor.rowcount > 0

def mark_device_offline(device_id):
    """Explicitly mark a device as offline (e.g. on socket disconnect)."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("UPDATE devices SET status = 'offline' WHERE id = ?", (device_id,))

def get_device_by_id(device_id):
    """Retrieve device metadata by ID."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM devices WHERE id = ?", (device_id,))
        return cursor.fetchone()

def get_all_discovered_devices(exclude_id=None):
    """
    Get all active devices on the local network.
    Automatically marks devices inactive if no heartbeat received within timeout.
    """
    timeout_threshold = (datetime.utcnow() - timedelta(seconds=DEVICE_OFFLINE_TIMEOUT)).strftime("%Y-%m-%d %H:%M:%S")

    with get_db() as conn:
        cursor = conn.cursor()
        # Mark timed out devices as offline
        cursor.execute("""
            UPDATE devices 
            SET status = 'offline' 
            WHERE status = 'online' AND last_seen < ?
        """, (timeout_threshold,))

        # Fetch currently online devices
        if exclude_id:
            cursor.execute("""
                SELECT id, name, type, ip, hostname, status, last_seen 
                FROM devices 
                WHERE status = 'online' AND id != ?
                ORDER BY last_seen DESC
            """, (exclude_id,))
        else:
            cursor.execute("""
                SELECT id, name, type, ip, hostname, status, last_seen 
                FROM devices 
                WHERE status = 'online'
                ORDER BY last_seen DESC
            """)
        return cursor.fetchall()
