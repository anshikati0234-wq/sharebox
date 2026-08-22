"""
CampusDrop - Backend Configuration
Configures ports, file upload paths, limits, and SQLite database settings.
"""

import os

# Base directory of the campusdrop project
BASE_DIR = os.path.abspath(os.path.dirname(__file__))

# Server Network Settings
HOST = "0.0.0.0"
PORT = 5000
DEBUG = True
SECRET_KEY = os.environ.get("CAMPUSDROP_SECRET", "campusdrop-local-secure-p2p-key-2026")

# Storage Directories
DATABASE_DIR = os.path.join(BASE_DIR, "database")
DATABASE_PATH = os.path.join(DATABASE_DIR, "campusdrop.db")

UPLOADS_DIR = os.path.join(BASE_DIR, "uploads")
DOWNLOADS_DIR = os.path.join(BASE_DIR, "downloads")

# Ensure required directories exist
for directory in [DATABASE_DIR, UPLOADS_DIR, DOWNLOADS_DIR]:
    os.makedirs(directory, exist_ok=True)

# Maximum file upload size: 5 GB (configurable)
MAX_CONTENT_LENGTH = 5 * 1024 * 1024 * 1024  # 5 GB in bytes

# Chunk streaming buffer size: 1 MB
STREAM_CHUNK_SIZE = 1024 * 1024

# Allowed MIME types / extensions
ALLOWED_EXTENSIONS = {
    # Documents
    "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "rtf", "odt", "key", "csv", "md",
    # Images
    "jpg", "jpeg", "png", "gif", "svg", "webp", "heic", "bmp", "tiff",
    # Media (Audio / Video)
    "mp4", "mov", "avi", "mkv", "mp3", "wav", "aac", "flac", "webm",
    # Archives
    "zip", "tar", "gz", "rar", "7z", "iso",
    # Code & Data
    "py", "js", "ts", "html", "css", "json", "xml", "c", "cpp", "java", "step", "dat", "sql", "sh"
}

# Heartbeat & Cleanup Timeouts (in seconds)
DEVICE_OFFLINE_TIMEOUT = 30     # Mark device offline if no heartbeat for 30s
CLEANUP_INTERVAL = 900          # Cleanup expired rooms and temp files every 15 mins
ROOM_DEFAULT_EXPIRY_HOURS = 4   # Default room expiration
