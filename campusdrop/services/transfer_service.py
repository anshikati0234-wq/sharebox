"""
CampusDrop - Transfer & File Service
Handles file metadata, streaming chunk storage, transfer lifecycle states, and history logs.
"""

import os
import uuid
from datetime import datetime
from database.db import get_db
from config import UPLOADS_DIR, STREAM_CHUNK_SIZE

def save_uploaded_file_stream(file_storage, sender_id, receiver_id=None):
    """
    Save an uploaded file from a streaming request without loading the entire payload in memory.
    Returns metadata dict for the saved file.
    """
    file_id = f"file_{uuid.uuid4().hex[:12]}"
    original_filename = file_storage.filename or "unnamed_drop_file"
    
    # Extract extension and sanitize storage filename
    ext = os.path.splitext(original_filename)[1]
    safe_stored_name = f"{file_id}{ext}"
    target_path = os.path.join(UPLOADS_DIR, safe_stored_name)

    # Stream write to disk
    file_size = 0
    with open(target_path, "wb") as f_out:
        while True:
            chunk = file_storage.stream.read(STREAM_CHUNK_SIZE)
            if not chunk:
                break
            f_out.write(chunk)
            file_size += len(chunk)

    mime_type = file_storage.mimetype or "application/octet-stream"

    # Insert into SQLite files table
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO files (id, filename, original_filename, size, mime_type, sender_id, receiver_id, path, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        """, (file_id, safe_stored_name, original_filename, file_size, mime_type, sender_id, receiver_id, target_path))

    return get_file_by_id(file_id)

def get_file_by_id(file_id):
    """Retrieve file record by ID."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM files WHERE id = ?", (file_id,))
        return cursor.fetchone()

def create_transfer_request(file_id, sender_id, receiver_id):
    """Create a new file transfer record in 'pending' status."""
    transfer_id = f"tx_{uuid.uuid4().hex[:10]}"
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO transfers (id, file_id, sender_id, receiver_id, status, progress, speed, started_at)
            VALUES (?, ?, ?, ?, 'pending', 0, '0 MB/s', CURRENT_TIMESTAMP)
        """, (transfer_id, file_id, sender_id, receiver_id))

    return get_transfer_by_id(transfer_id)

def update_transfer_status(transfer_id, status, progress=None, speed=None):
    """Update transfer status (accepted, transferring, completed, rejected, cancelled, failed)."""
    valid_statuses = ["pending", "accepted", "transferring", "completed", "rejected", "cancelled", "failed"]
    if status not in valid_statuses:
        raise ValueError(f"Invalid transfer status: {status}")

    completed_at = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S") if status in ["completed", "failed", "cancelled", "rejected"] else None

    with get_db() as conn:
        cursor = conn.cursor()
        if progress is not None and speed is not None:
            cursor.execute("""
                UPDATE transfers 
                SET status = ?, progress = ?, speed = ?, completed_at = COALESCE(?, completed_at)
                WHERE id = ?
            """, (status, progress, speed, completed_at, transfer_id))
        else:
            cursor.execute("""
                UPDATE transfers 
                SET status = ?, completed_at = COALESCE(?, completed_at)
                WHERE id = ?
            """, (status, completed_at, transfer_id))

    return get_transfer_by_id(transfer_id)

def get_transfer_by_id(transfer_id):
    """Retrieve detailed transfer record with file and peer details."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT 
                t.*,
                f.original_filename as filename,
                f.size as file_size,
                f.mime_type,
                f.path as file_path,
                s.name as sender_name,
                r.name as receiver_name
            FROM transfers t
            LEFT JOIN files f ON t.file_id = f.id
            LEFT JOIN devices s ON t.sender_id = s.id
            LEFT JOIN devices r ON t.receiver_id = r.id
            WHERE t.id = ?
        """, (transfer_id,))
        return cursor.fetchone()

def get_transfers_history(device_id=None, status_filter=None):
    """Retrieve transfer history with flexible filtering."""
    with get_db() as conn:
        cursor = conn.cursor()
        query = """
            SELECT 
                t.*,
                f.original_filename as filename,
                f.size as file_size,
                f.mime_type,
                s.name as sender_name,
                r.name as receiver_name
            FROM transfers t
            LEFT JOIN files f ON t.file_id = f.id
            LEFT JOIN devices s ON t.sender_id = s.id
            LEFT JOIN devices r ON t.receiver_id = r.id
            WHERE 1=1
        """
        params = []
        if device_id:
            query += " AND (t.sender_id = ? OR t.receiver_id = ?)"
            params.extend([device_id, device_id])
        if status_filter and status_filter != 'all':
            query += " AND t.status = ?"
            params.append(status_filter)

        query += " ORDER BY t.started_at DESC LIMIT 100"
        cursor.execute(query, params)
        return cursor.fetchall()
