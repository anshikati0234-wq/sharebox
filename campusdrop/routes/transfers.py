"""
CampusDrop - Transfers API Routes
Handles transfer requests, acceptance/rejection, cancellations, progress, and history logs.
"""

from flask import Blueprint, jsonify, request
from services.transfer_service import (
    create_transfer_request,
    update_transfer_status,
    get_transfer_by_id,
    get_transfers_history
)

transfers_bp = Blueprint("transfers", __name__, url_prefix="/api/transfers")

@transfers_bp.route("", methods=["POST"])
def request_transfer():
    """
    Create a new file transfer request to a peer device.
    Body:
    - file_id: ID of the uploaded file
    - sender_id: Sender's device ID
    - receiver_id: Target peer's device ID
    """
    data = request.get_json() or {}
    file_id = data.get("file_id")
    sender_id = data.get("sender_id")
    receiver_id = data.get("receiver_id")

    if not file_id or not sender_id or not receiver_id:
        return jsonify({"success": False, "error": "file_id, sender_id, and receiver_id are required"}), 400

    try:
        transfer = create_transfer_request(file_id, sender_id, receiver_id)
        return jsonify({"success": True, "transfer": transfer}), 201
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@transfers_bp.route("/<transfer_id>", methods=["GET"])
def get_transfer(transfer_id):
    """Get single transfer record details."""
    transfer = get_transfer_by_id(transfer_id)
    if not transfer:
        return jsonify({"success": False, "error": "Transfer not found"}), 404
    return jsonify({"success": True, "transfer": transfer})

@transfers_bp.route("/<transfer_id>/accept", methods=["POST"])
def accept_transfer(transfer_id):
    """Receiver accepts the transfer."""
    transfer = update_transfer_status(transfer_id, "accepted")
    if not transfer:
        return jsonify({"success": False, "error": "Transfer not found"}), 404
    return jsonify({"success": True, "transfer": transfer})

@transfers_bp.route("/<transfer_id>/reject", methods=["POST"])
def reject_transfer(transfer_id):
    """Receiver rejects the transfer."""
    transfer = update_transfer_status(transfer_id, "rejected")
    if not transfer:
        return jsonify({"success": False, "error": "Transfer not found"}), 404
    return jsonify({"success": True, "transfer": transfer})

@transfers_bp.route("/<transfer_id>/cancel", methods=["POST"])
def cancel_transfer(transfer_id):
    """Sender or receiver cancels the transfer."""
    transfer = update_transfer_status(transfer_id, "cancelled")
    if not transfer:
        return jsonify({"success": False, "error": "Transfer not found"}), 404
    return jsonify({"success": True, "transfer": transfer})

@transfers_bp.route("/<transfer_id>/progress", methods=["POST"])
def update_progress(transfer_id):
    """Update ongoing transfer progress and speed."""
    data = request.get_json() or {}
    progress = data.get("progress", 0)
    speed = data.get("speed", "0 MB/s")
    status = "completed" if progress >= 100 else "transferring"

    transfer = update_transfer_status(transfer_id, status, progress, speed)
    return jsonify({"success": True, "transfer": transfer})

@transfers_bp.route("/history", methods=["GET"])
def get_history():
    """
    Get transfer history logs.
    Query params: ?device_id=<id>&status=<all|completed|failed|cancelled>
    """
    device_id = request.args.get("device_id")
    status_filter = request.args.get("status", "all")
    history = get_transfers_history(device_id=device_id, status_filter=status_filter)
    return jsonify({"history": history, "count": len(history)})
