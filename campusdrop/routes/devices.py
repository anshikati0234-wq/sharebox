"""
CampusDrop - Devices API Routes
Handles device registration, heartbeat, alias updates, and nearby device discovery.
"""

from flask import Blueprint, jsonify, request
from services.device_service import (
    register_or_update_device,
    heartbeat_device,
    get_all_discovered_devices,
    get_device_by_id
)

devices_bp = Blueprint("devices", __name__, url_prefix="/api/devices")

@devices_bp.route("/register", methods=["POST"])
def register():
    """Register or update device information."""
    data = request.get_json() or {}
    device_id = data.get("device_id") or data.get("id")
    name = data.get("name") or "Campus Student"
    device_type = data.get("type") or "laptop"
    ip = data.get("ip") or request.remote_addr
    hostname = data.get("hostname")

    if not device_id:
        return jsonify({"success": False, "error": "device_id is required"}), 400

    device = register_or_update_device(device_id, name, device_type, ip, hostname)
    return jsonify({"success": True, "device": device})

@devices_bp.route("/heartbeat", methods=["POST"])
def heartbeat():
    """Update heartbeat for active device."""
    data = request.get_json() or {}
    device_id = data.get("device_id") or data.get("id")
    if not device_id:
        return jsonify({"success": False, "error": "device_id is required"}), 400

    success = heartbeat_device(device_id)
    return jsonify({"success": success})

@devices_bp.route("", methods=["GET"])
def get_devices():
    """
    Get all discovered online devices on the local network.
    Optional query parameter: ?exclude=<device_id>
    """
    exclude_id = request.args.get("exclude")
    devices = get_all_discovered_devices(exclude_id=exclude_id)
    return jsonify({"devices": devices})

@devices_bp.route("/<device_id>", methods=["GET"])
def get_single_device(device_id):
    """Get metadata for a specific device."""
    device = get_device_by_id(device_id)
    if not device:
        return jsonify({"success": False, "error": "Device not found"}), 404
    return jsonify({"success": True, "device": device})
