"""
CampusDrop - Files API Routes
Handles streaming file upload, secure downloads, metadata retrieval, and room drops.
"""

import os
from flask import Blueprint, jsonify, request, send_file, current_app
from services.transfer_service import save_uploaded_file_stream, get_file_by_id
from services.room_service import add_file_to_room

files_bp = Blueprint("files", __name__, url_prefix="/api/files")

@files_bp.route("/upload", methods=["POST"])
def upload_file():
    """
    Stream upload a file from client.
    Form data:
    - file: Multipart file payload
    - sender_id: Sender device ID
    - receiver_id (optional): Target receiver device ID
    - room_id (optional): Target study room ID
    """
    if "file" not in request.files:
        return jsonify({"success": False, "error": "No file payload provided"}), 400

    uploaded_file = request.files["file"]
    if not uploaded_file or uploaded_file.filename == "":
        return jsonify({"success": False, "error": "Empty filename"}), 400

    sender_id = request.form.get("sender_id") or "unknown_sender"
    receiver_id = request.form.get("receiver_id")
    room_id = request.form.get("room_id")

    try:
        file_record = save_uploaded_file_stream(uploaded_file, sender_id, receiver_id)

        # If upload was targeted to a room, link to room
        if room_id:
            add_file_to_room(room_id, file_record["id"], sender_id)

        return jsonify({
            "success": True,
            "file": file_record,
            "download_url": f"/api/files/{file_record['id']}/download"
        }), 201

    except Exception as e:
        current_app.logger.error(f"File upload error: {e}")
        return jsonify({"success": False, "error": f"Upload failed: {str(e)}"}), 500

@files_bp.route("/<file_id>/download", methods=["GET"])
def download_file(file_id):
    """
    Securely download a stored file as attachment.
    Protects against path traversal by resolving only stored paths in uploads/.
    """
    file_record = get_file_by_id(file_id)
    if not file_record:
        return jsonify({"success": False, "error": "File not found"}), 404

    file_path = file_record["path"]
    if not os.path.exists(file_path):
        return jsonify({"success": False, "error": "File binary missing from disk"}), 404

    return send_file(
        file_path,
        as_attachment=True,
        download_name=file_record["original_filename"],
        mimetype=file_record["mime_type"] or "application/octet-stream"
    )

@files_bp.route("/<file_id>", methods=["GET"])
def get_file_info(file_id):
    """Get metadata for a specific file."""
    file_record = get_file_by_id(file_id)
    if not file_record:
        return jsonify({"success": False, "error": "File not found"}), 404
    return jsonify({"success": True, "file": file_record})
