"""
CampusDrop - Rooms API Routes
Handles collaborative study drop room creation, PIN/code join, shared file feeds, and QR pairing.
"""

from flask import Blueprint, jsonify, request
from services.room_service import (
    create_study_room,
    join_study_room,
    leave_study_room,
    get_room_details,
    get_all_active_rooms,
    add_file_to_room
)
from services.network_service import get_network_status, generate_qr_code_base64

rooms_bp = Blueprint("rooms", __name__, url_prefix="/api/rooms")

@rooms_bp.route("", methods=["GET"])
def list_rooms():
    """Retrieve all currently active, non-expired study drop rooms."""
    rooms = get_all_active_rooms()
    return jsonify({"rooms": rooms, "count": len(rooms)})

@rooms_bp.route("", methods=["POST"])
def create_room():
    """
    Create a new study group drop room.
    Body:
    - name: Room name (e.g. "CS101 Final Exam Prep")
    - creator_id: Host device ID
    - dept (optional): Department or location tag
    - code (optional): Custom 4-5 digit PIN
    - expiry_hours (optional): Auto-expiration in hours (default: 4)
    """
    data = request.get_json() or {}
    name = data.get("name")
    creator_id = data.get("creator_id")
    dept = data.get("dept", "General Study")
    custom_code = data.get("code")
    expiry_hours = data.get("expiry_hours", 4)

    if not name:
        return jsonify({"success": False, "error": "Room name is required"}), 400

    try:
        room = create_study_room(
            name=name,
            creator_id=creator_id,
            dept=dept,
            custom_code=custom_code,
            expiry_hours=expiry_hours
        )
        return jsonify({"success": True, "room": room}), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@rooms_bp.route("/join", methods=["POST"])
def join_room():
    """
    Join a room using its 4-5 character PIN/code or Room ID.
    Body:
    - code: PIN/code (e.g. "8492" or "7F4K9")
    - device_id: Joining device ID
    """
    data = request.get_json() or {}
    code = data.get("code") or data.get("room_id")
    device_id = data.get("device_id")

    if not code:
        return jsonify({"success": False, "error": "Room code/PIN is required"}), 400

    room = join_study_room(code, device_id)
    if not room:
        return jsonify({"success": False, "error": "Invalid or expired room code."}), 404

    return jsonify({"success": True, "room": room})

@rooms_bp.route("/<room_id>", methods=["GET"])
def get_room(room_id):
    """Get full details for a single room."""
    room = get_room_details(room_id)
    if not room:
        return jsonify({"success": False, "error": "Room not found or expired"}), 404
    return jsonify({"success": True, "room": room})

@rooms_bp.route("/<room_id>/leave", methods=["POST"])
def leave_room(room_id):
    """Leave a room."""
    data = request.get_json() or {}
    device_id = data.get("device_id")
    if device_id:
        leave_study_room(room_id, device_id)
    return jsonify({"success": True})

@rooms_bp.route("/<room_id>/files", methods=["POST"])
def drop_file_to_room(room_id):
    """Link an uploaded file to the room's feed."""
    data = request.get_json() or {}
    file_id = data.get("file_id")
    uploader_id = data.get("uploader_id")

    if not file_id or not uploader_id:
        return jsonify({"success": False, "error": "file_id and uploader_id are required"}), 400

    room = add_file_to_room(room_id, file_id, uploader_id)
    return jsonify({"success": True, "room": room})

@rooms_bp.route("/<room_id>/qr", methods=["GET"])
def get_room_qr(room_id):
    """Generate a scan-ready QR code for joining this specific room."""
    room = get_room_details(room_id)
    if not room:
        return jsonify({"success": False, "error": "Room not found"}), 404

    status = get_network_status()
    room_url = f"{status['server_url']}/rooms.html?join={room['code']}"
    qr_data = generate_qr_code_base64(room_url)

    return jsonify({
        "success": True,
        "room_name": room["name"],
        "room_code": room["code"],
        "join_url": room_url,
        "qr_image": qr_data
    })
