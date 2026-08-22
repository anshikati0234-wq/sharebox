"""
CampusDrop - Network Routes
Provides network status, local IP endpoints, and local QR code generation.
"""

from flask import Blueprint, jsonify, request
from services.network_service import get_network_status, generate_qr_code_base64

network_bp = Blueprint("network", __name__, url_prefix="/api/network")

@network_bp.route("/status", methods=["GET"])
def network_status():
    """Return local network connection details (no internet required)."""
    return jsonify(get_network_status())

@network_bp.route("/qr", methods=["GET"])
def network_qr():
    """
    Generate QR code for opening CampusDrop on another local device.
    Supports optional ?url= query parameter.
    """
    custom_url = request.args.get("url")
    qr_data = generate_qr_code_base64(custom_url)
    if not qr_data:
        return jsonify({"success": False, "error": "Failed to generate QR code"}), 500
    
    return jsonify({
        "success": True,
        "qr_image": qr_data,
        "url": custom_url or get_network_status()["server_url"]
    })
