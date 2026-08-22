"""
CampusDrop - Room Service
Handles study room creation, PIN/code verification, membership, shared drop feed, and expiration.
"""

import random
import string
from datetime import datetime, timedelta
from database.db import get_db
from config import ROOM_DEFAULT_EXPIRY_HOURS

def generate_room_code():
    """Generate a clean 5-character alphanumeric uppercase room code."""
    chars = string.ascii_uppercase.replace('O', '').replace('I', '') + string.digits.replace('0', '').replace('1', '')
    return ''.join(random.choice(chars) for _ in range(5))

def create_study_room(name, creator_id, dept="General Study", custom_code=None, expiry_hours=ROOM_DEFAULT_EXPIRY_HOURS):
    """Create a new study group drop room with expiration."""
    room_id = f"room_{generate_room_code().lower()}_{int(datetime.utcnow().timestamp())}"
    code = (custom_code.strip().upper() if custom_code and custom_code.strip() else generate_room_code())
    
    expires_at = (datetime.utcnow() + timedelta(hours=int(expiry_hours))).strftime("%Y-%m-%d %H:%M:%S")

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO rooms (id, name, code, creator_id, dept, created_at, expires_at)
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?)
        """, (room_id, name, code, creator_id, dept, expires_at))

        # Add creator as first member
        if creator_id:
            cursor.execute("""
                INSERT OR IGNORE INTO room_members (room_id, device_id, joined_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
            """, (room_id, creator_id))

    return get_room_details(room_id)

def join_study_room(code_or_id, device_id):
    """Join an active room using room ID or short PIN/code."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT * FROM rooms 
            WHERE (id = ? OR UPPER(code) = UPPER(?)) AND expires_at > CURRENT_TIMESTAMP
        """, (code_or_id, code_or_id))
        room = cursor.fetchone()

        if not room:
            return None

        if device_id:
            cursor.execute("""
                INSERT OR IGNORE INTO room_members (room_id, device_id, joined_at)
                VALUES (?, ?, CURRENT_TIMESTAMP)
            """, (room["id"], device_id))

        return get_room_details(room["id"])

def leave_study_room(room_id, device_id):
    """Remove a device from room members."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM room_members WHERE room_id = ? AND device_id = ?", (room_id, device_id))

def get_room_details(room_id):
    """Get full room details including member count and shared files."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM rooms WHERE id = ?", (room_id,))
        room = cursor.fetchone()
        if not room:
            return None

        # Get members count
        cursor.execute("SELECT COUNT(*) as count FROM room_members WHERE room_id = ?", (room_id,))
        room["member_count"] = cursor.fetchone()["count"]

        # Get shared files
        cursor.execute("""
            SELECT 
                rf.id as drop_id,
                rf.created_at as uploaded_at,
                f.id as file_id,
                f.original_filename as filename,
                f.size,
                f.mime_type,
                d.name as uploader_name
            FROM room_files rf
            JOIN files f ON rf.file_id = f.id
            LEFT JOIN devices d ON rf.uploader_id = d.id
            WHERE rf.room_id = ?
            ORDER BY rf.created_at DESC
        """, (room_id,))
        room["files"] = cursor.fetchall()
        return room

def get_all_active_rooms():
    """Retrieve all non-expired study drop rooms."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT r.*, COUNT(rm.device_id) as member_count
            FROM rooms r
            LEFT JOIN room_members rm ON r.id = rm.room_id
            WHERE r.expires_at > CURRENT_TIMESTAMP
            GROUP BY r.id
            ORDER BY r.created_at DESC
        """)
        rooms = cursor.fetchall()
        for r in rooms:
            cursor.execute("""
                SELECT 
                    rf.id as drop_id,
                    f.id as file_id,
                    f.original_filename as filename,
                    f.size,
                    d.name as uploader_name,
                    rf.created_at as uploaded_at
                FROM room_files rf
                JOIN files f ON rf.file_id = f.id
                LEFT JOIN devices d ON rf.uploader_id = d.id
                WHERE rf.room_id = ?
                ORDER BY rf.created_at DESC
            """, (r["id"],))
            r["files"] = cursor.fetchall()
        return rooms

def add_file_to_room(room_id, file_id, uploader_id):
    """Add a file to a room's shared LAN drop feed."""
    drop_id = f"drop_{int(datetime.utcnow().timestamp())}_{random.randint(100, 999)}"
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO room_files (id, room_id, file_id, uploader_id, created_at)
            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        """, (drop_id, room_id, file_id, uploader_id))
    return get_room_details(room_id)
