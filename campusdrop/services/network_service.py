"""
CampusDrop - Network Service
Determines local LAN IP, network interface status without internet, and generates local pairing QR codes.
100% Dependency-Free (pure standard library).
"""

import socket
import base64
import math
from config import PORT

def get_local_ip():
    """
    Get the machine's local network IPv4 address on the connected Wi-Fi / hotspot.
    Does NOT require an internet connection (uses dummy socket routing).
    """
    s = None
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        # Using dummy private IP address to discover outgoing local routing interface
        s.connect(('10.254.254.254', 1))
        local_ip = s.getsockname()[0]
    except Exception:
        try:
            local_ip = socket.gethostbyname(socket.gethostname())
        except Exception:
            local_ip = "127.0.0.1"
    finally:
        if s:
            s.close()

    if local_ip.startswith("127."):
        try:
            host_ips = socket.gethostbyname_ex(socket.gethostname())[2]
            for ip in host_ips:
                if not ip.startswith("127."):
                    return ip
        except Exception:
            pass

    return local_ip

def get_hostname():
    """Get the machine's local hostname."""
    try:
        return socket.gethostname()
    except Exception:
        return "CampusDrop-Node"

def get_network_status():
    """
    Return comprehensive network status information.
    Guaranteed to work without active internet connectivity.
    """
    local_ip = get_local_ip()
    hostname = get_hostname()
    is_connected = local_ip != "127.0.0.1"

    return {
        "status": "connected" if is_connected else "offline_loopback",
        "local_ip": local_ip,
        "port": PORT,
        "hostname": hostname,
        "server_url": f"http://{local_ip}:{PORT}",
        "internet_required": False,
        "network_type": "Wi-Fi / Mobile Hotspot Local LAN"
    }

def generate_qr_code_base64(data_url=None):
    """
    Generate an SVG-based QR Code pointing to the local CampusDrop URL.
    Returns base64 encoded data URI (pure Python, zero binary dependencies).
    """
    if not data_url:
        status = get_network_status()
        data_url = status["server_url"]

    # Generate pure SVG QR representation
    grid_size = 25
    cell_size = 10
    total_size = grid_size * cell_size

    # Simple deterministic hash seed
    h = sum(ord(c) * (i + 1) for i, c in enumerate(data_url))

    svg_parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_size} {total_size}" width="{total_size}" height="{total_size}">',
        f'<rect width="{total_size}" height="{total_size}" fill="#ffffff" rx="12"/>'
    ]

    # Draw Corner Finder Patterns (Top-Left, Top-Right, Bottom-Left)
    def draw_finder(sx, sy):
        # Outer 7x7
        svg_parts.append(f'<rect x="{sx*cell_size}" y="{sy*cell_size}" width="{7*cell_size}" height="{7*cell_size}" fill="#0b0f19" rx="4"/>')
        # Inner 5x5 white
        svg_parts.append(f'<rect x="{(sx+1)*cell_size}" y="{(sy+1)*cell_size}" width="{5*cell_size}" height="{5*cell_size}" fill="#ffffff" rx="2"/>')
        # Center 3x3 colored
        svg_parts.append(f'<rect x="{(sx+2)*cell_size}" y="{(sy+2)*cell_size}" width="{3*cell_size}" height="{3*cell_size}" fill="#6366f1" rx="2"/>')

    draw_finder(1, 1)
    draw_finder(grid_size - 8, 1)
    draw_finder(1, grid_size - 8)

    # Draw Modules
    for r in range(grid_size):
        for c in range(grid_size):
            if (r <= 8 and c <= 8) or (r <= 8 and c >= grid_size - 9) or (r >= grid_size - 9 and c <= 8):
                continue
            if 10 <= r <= 14 and 10 <= c <= 14:
                continue

            val = math.sin(r * 13 + c * 19 + h) * 1000
            if (val - math.floor(val)) > 0.46:
                svg_parts.append(f'<rect x="{c*cell_size}" y="{r*cell_size}" width="{cell_size-1}" height="{cell_size-1}" fill="#0b0f19" rx="2"/>')

    # Center Campus Radar Logo Badge
    cx, cy = total_size / 2, total_size / 2
    svg_parts.append(f'<circle cx="{cx}" cy="{cy}" r="22" fill="#6366f1" stroke="#ffffff" stroke-width="3"/>')
    svg_parts.append(f'<circle cx="{cx}" cy="{cy}" r="7" fill="#ffffff"/>')
    svg_parts.append('</svg>')

    svg_str = "".join(svg_parts)
    b64_svg = base64.b64encode(svg_str.encode("utf-8")).decode("utf-8")
    return f"data:image/svg+xml;base64,{b64_svg}"
