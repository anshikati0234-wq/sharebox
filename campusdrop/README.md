# 🚀 CampusDrop - Local Network Peer-to-Peer File Sharing

**CampusDrop** is an ultra-fast, local-network peer-to-peer file-sharing platform designed for university campuses, dorms, study groups, and hackathons. It enables students on the **same Wi-Fi network or mobile hotspot** to share files directly from their web browser with **zero internet required** and **zero app installation**.

---

## 🌟 Key Features

* **⚡ Zero Internet Required**: Functions 100% offline on any local Wi-Fi, hotspot, or LAN.
* **🌐 Cross-Platform & Zero Install**: Runs in any modern browser on macOS, Windows, Linux, iOS (iPhone/iPad), and Android.
* **📡 360° Sonar Radar Discovery**: Real-time peer discovery on the local subnet with visual distance rings and zone filters.
* **📦 Large File Streaming**: Stream gigabyte-sized files (up to 5GB configurable) without buffering entire files in RAM.
* **👥 Study Drop Rooms**: Create ephemeral collaboration drop zones with 5-digit PIN codes and custom QR codes for group projects.
* **🔒 Local Security & Approval**: Direct peer-to-peer transfers require receiver approval before streaming. Filenames and paths are sanitized.
* **📊 Transfer Hub**: Live progress meters, instantaneous transfer speed metrics (MB/s), ETA calculations, and downloadable JSON history logs.

---

## 📁 Project Structure

```text
campusdrop/
│
├── app.py                      # Flask entry point & SocketIO real-time server
├── config.py                   # Storage paths, maximum upload sizes, network settings
├── requirements.txt            # Python dependencies
├── README.md                   # Setup guide and documentation
│
├── database/
│   ├── db.py                   # SQLite thread-safe connection manager & schema init
│   └── campusdrop.db           # Local SQLite database file
│
├── uploads/                    # Secure local staging directory for uploaded files
├── downloads/                  # Download staging directory
│
├── services/
│   ├── network_service.py      # Local IP discovery & offline check
│   ├── device_service.py       # Device registration & heartbeat presence
│   ├── transfer_service.py     # Chunked streaming & transfer state machine
│   └── room_service.py         # Collaborative room lifecycle & PIN validation
│
├── routes/
│   ├── network.py              # GET /api/network/status & GET /api/network/qr
│   ├── devices.py              # POST /api/devices/register & GET /api/devices
│   ├── files.py                # POST /api/files/upload & GET /api/files/<id>/download
│   ├── transfers.py            # POST /api/transfers & POST /api/transfers/<id>/accept
│   └── rooms.py                # POST /api/rooms & POST /api/rooms/join
│
├── css/
│   ├── style.css               # Core design tokens, dark/light themes, modals, toasts
│   ├── dashboard.css           # Sonar radar sweep animation & peer nodes
│   ├── transfers.css           # Transfer progress tracks & speed metrics
│   └── responsive.css          # Breakpoints for mobile, tablet, and desktop
│
├── js/
│   ├── app.js                  # Frontend state (CampusStore), theme toggle, Web Audio
│   ├── dashboard.js            # Radar engine, peer discovery, drag & drop
│   ├── transfers.js            # Transfer queue simulation & history logs
│   └── rooms.js                # Room manager, PIN join & HTML5 canvas QR generator
│
└── assets/
    ├── icons/                  # Crisp SVG icons
    └── images/                 # Logo and brand assets
```

---

## 🛠️ Installation & Setup

### 1. Prerequisites
* Python 3.8 or higher installed on your machine.
* A connected **Wi-Fi network** or **Mobile Hotspot** (e.g. your phone's hotspot or campus Wi-Fi).

### 2. Create and Activate a Virtual Environment
```bash
# Navigate to the project folder
cd campusdrop

# Create virtual environment
python -m venv venv

# Activate on Windows (Command Prompt / PowerShell)
venv\Scripts\activate

# Activate on macOS / Linux
source venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Start the CampusDrop Server
```bash
python app.py
```

Upon launching, the console will display the local access URLs:
```text
================================================================
 🚀 CampusDrop - Local Network File Sharing Server
================================================================
 🔗 Local Machine Access : http://127.0.0.1:5000
 📡 Campus / Wi-Fi Access: http://192.168.1.15:5000
 🏷️  Hostname             : Anshika-Laptop
 ⚡ Network Status        : connected (Zero Internet Required)
 📁 Storage Directory    : .../campusdrop/uploads
================================================================
 Share the Campus / Wi-Fi URL with anyone on the same network!
```

---

## 📱 How Other Devices Connect

1. Connect the other laptop or mobile phone to the **same Wi-Fi or mobile hotspot**.
2. Open any web browser on that device and visit the **Campus / Wi-Fi Access URL** (e.g. `http://192.168.1.15:5000`).
3. That device will automatically register and appear as a peer on the **Radar Discovery Map**!

---

## 📡 REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/network/status` | Returns local IP, hostname, and LAN status |
| `GET` | `/api/network/qr` | Returns base64 QR code for opening the site on mobile |
| `POST` | `/api/devices/register` | Register or update device alias and type |
| `GET` | `/api/devices` | Discovered online devices on local subnet |
| `POST` | `/api/files/upload` | Multipart/form-data streaming file upload |
| `GET` | `/api/files/<id>/download` | Secure file attachment download |
| `POST` | `/api/transfers` | Initiate transfer request to a peer |
| `POST` | `/api/transfers/<id>/accept` | Receiver accepts the file transfer |
| `POST` | `/api/transfers/<id>/reject` | Receiver rejects the file transfer |
| `GET` | `/api/transfers/history` | Transfer history logs |
| `GET` | `/api/rooms` | List active study group rooms |
| `POST` | `/api/rooms` | Create a study drop room with PIN |
| `POST` | `/api/rooms/join` | Join room with 4-5 digit PIN |

---

## 🔌 Socket.IO Real-Time Events

* **`register_device`**: Associates socket with device ID and notifies peers.
* **`device_online` / `device_offline`**: Real-time presence updates on the Sonar Radar.
* **`transfer_requested`**: Prompts the receiver device with an accept/reject modal.
* **`transfer_accepted` / `transfer_rejected`**: Notifies the sender of the receiver's choice.
* **`transfer_progress`**: Real-time progress and speed telemetry updates.
* **`room_file_dropped`**: Live feed notification for members in a shared study room.
