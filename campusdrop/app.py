"""
CampusDrop - Flask & SocketIO Server
Entry point for the CampusDrop local-network file-sharing backend.
Runs completely on local Wi-Fi / hotspot without requiring internet connectivity.
"""

import os
import threading
import time
from datetime import datetime
from flask import Flask, send_from_directory, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room, leave_room

import config
from database.db import init_db, get_db
from services.network_service import get_network_status
from services.device_service import (
    register_or_update_device,
    heartbeat_device,
    mark_device_offline,
    get_all_discovered_devices
)
from services.transfer_service import update_transfer_status, get_transfer_by_id

# Import Route Blueprints
from routes.network import network_bp
from routes.devices import devices_bp
from routes.files import files_bp
from routes.transfers import transfers_bp
from routes.rooms import rooms_bp

# Initialize Flask App
app = Flask(__name__, static_folder=".", static_url_path="")
app.config.from_object(config)
CORS(app, resources={r"/*": {"origins": "*"}})

# Initialize SocketIO (supports eventlet / gevent / threading)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

# Register API Blueprints
app.register_blueprint(network_bp)
app.register_blueprint(devices_bp)
app.register_blueprint(files_bp)
app.register_blueprint(transfers_bp)
app.register_blueprint(rooms_bp)

# In-memory mapping of socket_id -> device_id and device_id -> socket_id
socket_device_map = {}
device_socket_map = {}

# ==========================================
# 1. FRONTEND PAGE ROUTING
# ==========================================

@app.route("/")
@app.route("/index.html")
def index_page():
    return send_from_directory(config.BASE_DIR, "index.html")

@app.route("/dashboard")
@app.route("/dashboard.html")
def dashboard_page():
    return send_from_directory(config.BASE_DIR, "dashboard.html")

@app.route("/transfers")
@app.route("/transfers.html")
def transfers_page():
    return send_from_directory(config.BASE_DIR, "transfers.html")

@app.route("/rooms")
@app.route("/rooms.html")
def rooms_page():
    return send_from_directory(config.BASE_DIR, "rooms.html")

@app.route("/settings")
@app.route("/settings.html")
def settings_page():
    return send_from_directory(config.BASE_DIR, "settings.html")

# Static asset handlers
@app.route("/css/<path:filename>")
def serve_css(filename):
    return send_from_directory(os.path.join(config.BASE_DIR, "css"), filename)

@app.route("/js/<path:filename>")
def serve_js(filename):
    return send_from_directory(os.path.join(config.BASE_DIR, "js"), filename)

@app.route("/assets/<path:filename>")
def serve_assets(filename):
    return send_from_directory(os.path.join(config.BASE_DIR, "assets"), filename)

# ==========================================
# 2. WEBSOCKET REAL-TIME EVENTS
# ==========================================

@socketio.on("connect")
def handle_connect():
    """Handle new client socket connection."""
    pass

@socketio.on("disconnect")
def handle_disconnect():
    """Handle client socket disconnection."""
    from flask import request
    sid = request.sid
    if sid in socket_device_map:
        device_id = socket_device_map.pop(sid)
        if device_id in device_socket_map and device_socket_map[device_id] == sid:
            del device_socket_map[device_id]
        mark_device_offline(device_id)
        # Broadcast offline notification to all peers
        emit("device_offline", {"device_id": device_id}, broadcast=True)

@socketio.on("register_device")
def handle_register_device(data):
    """
    Associate client socket with device ID and broadcast online presence.
    """
    from flask import request
    sid = request.sid
    device_id = data.get("device_id") or data.get("id")
    name = data.get("name") or "Nearby Student"
    device_type = data.get("type") or "laptop"
    ip = data.get("ip") or request.remote_addr

    if device_id:
        socket_device_map[sid] = device_id
        device_socket_map[device_id] = sid
        device = register_or_update_device(device_id, name, device_type, ip)
        
        # Broadcast discovery event to all connected devices
        emit("device_online", {"device": device}, broadcast=True)
        # Send current list of active devices back to registrant
        active_devices = get_all_discovered_devices(exclude_id=device_id)
        emit("discovered_devices", {"devices": active_devices})

@socketio.on("heartbeat")
def handle_heartbeat(data):
    """Update heartbeat for active device."""
    device_id = data.get("device_id")
    if device_id:
        heartbeat_device(device_id)

@socketio.on("request_transfer")
def handle_transfer_request(data):
    """
    Sender requests a transfer to a receiver peer.
    """
    receiver_id = data.get("receiver_id")
    transfer_id = data.get("transfer_id")
    transfer = get_transfer_by_id(transfer_id) if transfer_id else data

    if receiver_id and receiver_id in device_socket_map:
        receiver_sid = device_socket_map[receiver_id]
        emit("transfer_requested", transfer, room=receiver_sid)
    else:
        # Broadcast as fallback if direct socket map missing
        emit("transfer_requested", transfer, broadcast=True)

@socketio.on("respond_transfer")
def handle_transfer_response(data):
    """
    Receiver accepts or rejects an incoming transfer.
    """
    transfer_id = data.get("transfer_id")
    action = data.get("action")  # "accept" or "reject"
    sender_id = data.get("sender_id")

    new_status = "accepted" if action == "accept" else "rejected"
    transfer = update_transfer_status(transfer_id, new_status)

    event_name = "transfer_accepted" if action == "accept" else "transfer_rejected"

    if sender_id and sender_id in device_socket_map:
        sender_sid = device_socket_map[sender_id]
        emit(event_name, transfer, room=sender_sid)
    else:
        emit(event_name, transfer, broadcast=True)

@socketio.on("transfer_progress")
def handle_transfer_progress(data):
    """
    Relay real-time chunk progress percentage & speed between peers.
    """
    transfer_id = data.get("transfer_id")
    receiver_id = data.get("receiver_id")
    sender_id = data.get("sender_id")

    if receiver_id and receiver_id in device_socket_map:
        emit("transfer_progress", data, room=device_socket_map[receiver_id])
    if sender_id and sender_id in device_socket_map:
        emit("transfer_progress", data, room=device_socket_map[sender_id])

@socketio.on("transfer_completed")
def handle_transfer_completed(data):
    """Notify peers of transfer completion."""
    transfer_id = data.get("transfer_id")
    if transfer_id:
        update_transfer_status(transfer_id, "completed")
    emit("transfer_completed", data, broadcast=True)

@socketio.on("join_room_socket")
def handle_join_room_socket(data):
    """Join a study room broadcast group for live drop alerts."""
    room_id = data.get("room_id")
    if room_id:
        join_room(room_id)
        emit("user_joined_room", data, room=room_id)

@socketio.on("leave_room_socket")
def handle_leave_room_socket(data):
    """Leave a study room broadcast group."""
    room_id = data.get("room_id")
    if room_id:
        leave_room(room_id)

@socketio.on("room_file_dropped")
def handle_room_file_dropped(data):
    """Broadcast a new file dropped into a study room."""
    room_id = data.get("room_id")
    if room_id:
        emit("room_file_dropped", data, room=room_id)

# ==========================================
# 3. BACKGROUND CLEANUP DAEMON
# ==========================================

def background_cleanup_loop():
    """Purges expired rooms and abandoned incomplete uploads every 15 minutes."""
    while True:
        try:
            time.sleep(config.CLEANUP_INTERVAL)
            with get_db() as conn:
                cursor = conn.cursor()
                # Remove expired rooms
                cursor.execute("DELETE FROM rooms WHERE expires_at < CURRENT_TIMESTAMP;")
                # Clean up timed-out pending transfers older than 1 hour
                cursor.execute("""
                    UPDATE transfers 
                    SET status = 'failed' 
                    WHERE status = 'pending' AND started_at < datetime('now', '-1 hour');
                """)
        except Exception as e:
            print(f"[Cleanup Daemon] Error: {e}")

# ==========================================
# 4. SERVER RUNNER
# ==========================================

def print_banner(net_status):
    """Display attractive terminal startup banner with local access URLs."""
    local_ip = net_status["local_ip"]
    port = net_status["port"]
    url = net_status["server_url"]

    print("\n" + "=" * 64)
    print(" [*] CampusDrop - Local Network File Sharing Server")
    print("=" * 64)
    print(f" [+] Local Machine Access : http://127.0.0.1:{port}")
    print(f" [+] Campus / Wi-Fi Access: {url}")
    print(f" [+] Hostname             : {net_status['hostname']}")
    print(f" [+] Network Status        : {net_status['status']} (Zero Internet Required)")
    print(f" [+] Storage Directory    : {config.UPLOADS_DIR}")
    print("=" * 64)
    print(" Share the Campus / Wi-Fi URL with anyone on the same network!\n")

if __name__ == "__main__":
    # Initialize SQLite Database Schema
    init_db()

    # Start background cleanup thread
    cleanup_thread = threading.Thread(target=background_cleanup_loop, daemon=True)
    cleanup_thread.start()

    # Display network access banner
    status = get_network_status()
    print_banner(status)

    # Start Flask-SocketIO Server on 0.0.0.0:5000
    socketio.run(
        app,
        host=config.HOST,
        port=config.PORT,
        debug=config.DEBUG,
        allow_unsafe_werkzeug=True
    )
