/**
 * CampusDrop - Core Application Framework
 * Connects Frontend to Flask Backend (REST APIs + Socket.IO) with Offline Fallback
 */

// ==========================================
// 1. GLOBAL STATE & LOCAL DEVICE IDENTIFIER
// ==========================================

const CampusStore = {
  // Local Device Identity
  myDevice: {
    id: null,
    name: "Alex's MacBook Pro M3",
    type: 'laptop',
    os: 'macOS Sonoma',
    zone: 'Library - 3rd Floor',
    ip: '127.0.0.1',
    visible: true,
    autoAccept: false,
    speed: '840 Mbps (Wi-Fi 6E)'
  },

  // Discovered Nearby Campus Devices
  peers: [],

  // Active Transfers Queue
  activeTransfers: [],

  // Transfer History Log
  history: [],

  // Study Group Drop Rooms
  rooms: [],

  // Settings
  settings: {
    soundEnabled: true,
    notificationsEnabled: true,
    e2eEncryption: true,
    requirePin: false,
    theme: 'dark',
    discoveryProtocol: 'WebRTC P2P Direct',
    maxConcurrent: 3
  },

  // Backend Connectivity Status
  backendConnected: false,
  networkStatus: {
    status: 'connecting',
    local_ip: '127.0.0.1',
    server_url: window.location.origin
  }
};

// Initialize or retrieve persistent unique device ID
function initDeviceId() {
  let devId = localStorage.getItem('campusdrop_device_id');
  if (!devId) {
    devId = 'dev_' + Math.random().toString(16).substring(2, 10) + Date.now().toString(16).substring(4);
    localStorage.setItem('campusdrop_device_id', devId);
  }
  CampusStore.myDevice.id = devId;

  // Auto-detect OS/Type
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('iphone')) {
    CampusStore.myDevice.type = 'smartphone';
    CampusStore.myDevice.os = 'iOS';
    CampusStore.myDevice.name = "My iPhone";
  } else if (ua.includes('android')) {
    CampusStore.myDevice.type = 'smartphone';
    CampusStore.myDevice.os = 'Android';
    CampusStore.myDevice.name = "My Android Device";
  } else if (ua.includes('ipad')) {
    CampusStore.myDevice.type = 'tablet';
    CampusStore.myDevice.os = 'iPadOS';
    CampusStore.myDevice.name = "My iPad";
  } else if (ua.includes('mac')) {
    CampusStore.myDevice.type = 'laptop';
    CampusStore.myDevice.os = 'macOS';
    CampusStore.myDevice.name = "My Mac";
  } else if (ua.includes('win')) {
    CampusStore.myDevice.type = 'laptop';
    CampusStore.myDevice.os = 'Windows';
    CampusStore.myDevice.name = "My Windows PC";
  } else if (ua.includes('linux')) {
    CampusStore.myDevice.type = 'desktop';
    CampusStore.myDevice.os = 'Linux';
    CampusStore.myDevice.name = "My Linux Node";
  }
}

// ==========================================
// 2. BACKEND API CLIENT & SYNC
// ==========================================

async function apiFetch(endpoint, options = {}) {
  try {
    const res = await fetch(endpoint, {
      headers: {
        'Accept': 'application/json',
        ...options.headers
      },
      ...options
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    console.warn(`[CampusDrop API] Error on ${endpoint}:`, err.message);
    throw err;
  }
}

// Fetch network telemetry and update nav
async function syncNetworkStatus() {
  try {
    const data = await apiFetch('/api/network/status');
    CampusStore.networkStatus = data;
    CampusStore.backendConnected = true;
    CampusStore.myDevice.ip = data.local_ip;

    const navBadge = document.querySelector('.network-status-badge .network-name');
    if (navBadge) {
      navBadge.textContent = `${data.local_ip}:${data.port || 5000}`;
    }
    const dot = document.querySelector('.network-status-badge .status-dot');
    if (dot) {
      dot.style.backgroundColor = 'var(--status-success)';
      dot.style.boxShadow = '0 0 10px var(--status-success)';
    }
  } catch (e) {
    CampusStore.backendConnected = false;
    const navBadge = document.querySelector('.network-status-badge .network-name');
    if (navBadge) {
      navBadge.textContent = 'Local Standalone';
    }
  }
}

// Register device with backend
async function registerDeviceBackend() {
  try {
    const payload = {
      device_id: CampusStore.myDevice.id,
      name: CampusStore.myDevice.name,
      type: CampusStore.myDevice.type,
      ip: CampusStore.myDevice.ip
    };
    const res = await apiFetch('/api/devices/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.device) {
      CampusStore.myDevice.name = res.device.name;
    }
  } catch (e) {
    // Offline fallback
  }
}

// Heartbeat timer
function startHeartbeat() {
  setInterval(async () => {
    if (CampusStore.backendConnected) {
      try {
        await apiFetch('/api/devices/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ device_id: CampusStore.myDevice.id })
        });
      } catch (e) {}
    }
  }, 15000);
}

// ==========================================
// 3. WEBSOCKET REAL-TIME PRESENCE
// ==========================================

let socket = null;

function initSocketConnection() {
  if (typeof io !== 'undefined') {
    try {
      socket = io(window.location.origin, {
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 2000
      });

      socket.on('connect', () => {
        CampusStore.backendConnected = true;
        socket.emit('register_device', {
          device_id: CampusStore.myDevice.id,
          name: CampusStore.myDevice.name,
          type: CampusStore.myDevice.type,
          ip: CampusStore.myDevice.ip
        });
      });

      socket.on('device_online', (data) => {
        if (data.device && data.device.id !== CampusStore.myDevice.id) {
          addOrUpdatePeer(data.device);
        }
      });

      socket.on('device_offline', (data) => {
        if (data.device_id) {
          removePeer(data.device_id);
        }
      });

      socket.on('transfer_requested', (transferData) => {
        handleIncomingTransferEvent(transferData);
      });

      socket.on('room_file_dropped', (data) => {
        if (typeof renderActiveRoomFeed === 'function') {
          showToast({
            title: 'New Room File',
            message: `"${data.filename || 'File'}" was dropped in study room`,
            type: 'info'
          });
          if (typeof fetchRoomsFromBackend === 'function') fetchRoomsFromBackend();
        }
      });
    } catch (e) {
      console.warn('Socket connection error:', e);
    }
  }
}

function addOrUpdatePeer(device) {
  const existingIdx = CampusStore.peers.findIndex(p => p.id === device.id);
  const peerObj = {
    id: device.id,
    name: device.name,
    type: device.type || 'laptop',
    os: device.hostname || 'Local Peer',
    zone: device.ip,
    distance: '3.2m',
    angle: (CampusStore.peers.length * 55 + 30) % 360,
    radius: 120 + ((CampusStore.peers.length * 40) % 180),
    status: 'online'
  };

  if (existingIdx >= 0) {
    CampusStore.peers[existingIdx] = { ...CampusStore.peers[existingIdx], ...peerObj };
  } else {
    CampusStore.peers.push(peerObj);
    showToast({
      title: 'Peer Discovered',
      message: `${device.name} joined local network`,
      type: 'info'
    });
  }

  if (typeof renderRadarPeers === 'function') {
    renderRadarPeers();
  }
}

function removePeer(deviceId) {
  CampusStore.peers = CampusStore.peers.filter(p => p.id !== deviceId);
  if (typeof renderRadarPeers === 'function') {
    renderRadarPeers();
  }
}

function handleIncomingTransferEvent(transfer) {
  const senderNameEl = document.getElementById('incoming-sender-name');
  const senderZoneEl = document.getElementById('incoming-sender-zone');
  const fileNameEl = document.getElementById('incoming-file-name');
  const fileSizeEl = document.getElementById('incoming-file-size');
  const fileIconEl = document.getElementById('incoming-file-icon');

  if (senderNameEl) senderNameEl.textContent = transfer.sender_name || transfer.sender_id || 'Campus Peer';
  if (senderZoneEl) senderZoneEl.textContent = `Direct P2P LAN • File ID: ${transfer.file_id || transfer.id}`;
  if (fileNameEl) fileNameEl.textContent = transfer.filename || 'Shared File';
  if (fileSizeEl) fileSizeEl.textContent = formatBytes(transfer.file_size || transfer.size || 10485760);
  if (fileIconEl) fileIconEl.innerHTML = getCategoryIcon(getFileCategory(transfer.filename || 'file.pdf'));

  openModal('modal-incoming-prompt');
  playSound('notify');

  const acceptBtn = document.getElementById('btn-accept-incoming');
  const declineBtn = document.getElementById('btn-decline-incoming');

  if (acceptBtn) {
    acceptBtn.onclick = async () => {
      closeModal('modal-incoming-prompt');
      try {
        if (transfer.id) {
          await apiFetch(`/api/transfers/${transfer.id}/accept`, { method: 'POST' });
        }
      } catch (e) {}

      // Add to local transfers
      const newTx = {
        id: transfer.id || `tx-${Date.now()}`,
        file_id: transfer.file_id,
        name: transfer.filename || 'Shared_File',
        size: transfer.file_size || 10485760,
        transferred: 0,
        speed: 34000000,
        type: getFileCategory(transfer.filename || 'file.pdf'),
        peer: transfer.sender_name || 'Campus Peer',
        direction: 'receiving',
        status: 'transferring',
        eta: 2
      };
      CampusStore.activeTransfers.unshift(newTx);
      playSound('drop');
      showToast({
        title: 'Transfer Accepted',
        message: `Receiving "${newTx.name}"...`,
        type: 'success'
      });
      updateNavBadge();

      // Trigger actual download when file is ready
      if (transfer.file_id) {
        setTimeout(() => {
          const downloadUrl = `/api/files/${transfer.file_id}/download`;
          const a = document.createElement('a');
          a.href = downloadUrl;
          a.download = transfer.filename || 'downloaded_file';
          document.body.appendChild(a);
          a.click();
          a.remove();
        }, 2200);
      }
    };
  }

  if (declineBtn) {
    declineBtn.onclick = async () => {
      closeModal('modal-incoming-prompt');
      try {
        if (transfer.id) {
          await apiFetch(`/api/transfers/${transfer.id}/reject`, { method: 'POST' });
        }
      } catch (e) {}
      showToast({
        title: 'Transfer Declined',
        message: `Declined file request`,
        type: 'warning'
      });
    };
  }
}

// ==========================================
// 4. THEME & LOCALSTORAGE MANAGEMENT
// ==========================================

function initLocalStorage() {
  try {
    const savedTheme = localStorage.getItem('campusdrop_theme');
    if (savedTheme) CampusStore.settings.theme = savedTheme;

    const savedDevice = localStorage.getItem('campusdrop_device');
    if (savedDevice) CampusStore.myDevice = { ...CampusStore.myDevice, ...JSON.parse(savedDevice) };

    const savedSettings = localStorage.getItem('campusdrop_settings');
    if (savedSettings) CampusStore.settings = { ...CampusStore.settings, ...JSON.parse(savedSettings) };
  } catch (e) {
    console.warn('LocalStorage error:', e);
  }
  applyTheme(CampusStore.settings.theme);
}

function saveStore() {
  try {
    localStorage.setItem('campusdrop_theme', CampusStore.settings.theme);
    localStorage.setItem('campusdrop_device', JSON.stringify(CampusStore.myDevice));
    localStorage.setItem('campusdrop_settings', JSON.stringify(CampusStore.settings));
  } catch (e) {
    console.warn('LocalStorage save failed:', e);
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const themeIcons = document.querySelectorAll('.theme-icon');
  themeIcons.forEach(icon => {
    if (theme === 'light') {
      icon.innerHTML = `<path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z" fill="currentColor"/>`;
    } else {
      icon.innerHTML = `<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`;
    }
  });
}

function toggleTheme() {
  CampusStore.settings.theme = CampusStore.settings.theme === 'dark' ? 'light' : 'dark';
  applyTheme(CampusStore.settings.theme);
  saveStore();
  showToast({
    title: 'Theme Changed',
    message: `Switched to ${CampusStore.settings.theme} mode`,
    type: 'info'
  });
}

// ==========================================
// 5. SYNTHESIZED WEB AUDIO SOUND CHIMES
// ==========================================

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) audioCtx = new AudioContext();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playSound(type = 'drop') {
  if (!CampusStore.settings.soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'drop') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now);
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12);

      osc2.frequency.setValueAtTime(880, now + 0.12);
      osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.28);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.15);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.45);
    } else if (type === 'success') {
      const freqs = [523.25, 659.25, 783.99, 1046.50];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.06);

        gain.gain.setValueAtTime(0.001, now + i * 0.06);
        gain.gain.linearRampToValueAtTime(0.15, now + i * 0.06 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.4);
      });
    } else if (type === 'notify') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.15);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  } catch (e) {}
}

// ==========================================
// 6. TOAST NOTIFICATIONS & MODALS
// ==========================================

function showToast({ title, message, type = 'info', duration = 3800 }) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  const iconSvg = type === 'success' 
    ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>`
    : type === 'error'
    ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`
    : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

  toast.innerHTML = `
    <div class="toast-icon">${iconSvg}</div>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    </div>
  `;

  container.appendChild(toast);
  playSound('notify');

  setTimeout(() => {
    toast.classList.add('toast-removing');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-backdrop')) {
    e.target.classList.remove('active');
    document.body.style.overflow = '';
  }
});

// ==========================================
// 7. FORMATTING HELPERS & UI UPDATES
// ==========================================

function formatBytes(bytes, decimals = 1) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function formatSpeed(bytesPerSec) {
  return `${formatBytes(bytesPerSec)}/s`;
}

function getFileCategory(filename) {
  if (!filename) return 'document';
  const ext = filename.split('.').pop().toLowerCase();
  if (['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'key', 'pptx'].includes(ext)) return 'document';
  if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp', 'heic'].includes(ext)) return 'image';
  if (['mp4', 'mov', 'avi', 'mkv', 'mp3', 'wav', 'aac'].includes(ext)) return 'media';
  if (['zip', 'tar', 'gz', 'rar', '7z'].includes(ext)) return 'archive';
  if (['js', 'ts', 'py', 'java', 'cpp', 'html', 'css', 'json', 'step', 'dat'].includes(ext)) return 'code';
  return 'document';
}

function getCategoryIcon(type) {
  switch (type) {
    case 'document':
      return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;
    case 'image':
      return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;
    case 'media':
      return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`;
    case 'archive':
      return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>`;
    case 'code':
      return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`;
    default:
      return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>`;
  }
}

function getDeviceIcon(type) {
  switch (type) {
    case 'smartphone':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`;
    case 'tablet':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`;
    case 'desktop':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`;
    case 'laptop':
    default:
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/></svg>`;
  }
}

function updateNavBadge() {
  const badge = document.getElementById('nav-transfers-count');
  if (badge) {
    const activeCount = CampusStore.activeTransfers.filter(t => t.status === 'transferring').length;
    badge.textContent = activeCount;
    badge.style.display = activeCount > 0 ? 'inline-flex' : 'none';
  }
}

function setupMobileMenu() {
  const menuBtn = document.getElementById('mobile-menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      drawer.classList.toggle('open');
    });
  }
}

// ==========================================
// 8. INITIALIZATION LIFECYCLE
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
  initDeviceId();
  initLocalStorage();
  setupMobileMenu();
  updateNavBadge();

  const themeBtns = document.querySelectorAll('.theme-toggle-btn');
  themeBtns.forEach(btn => btn.addEventListener('click', toggleTheme));

  // Sync with Backend
  await syncNetworkStatus();
  await registerDeviceBackend();
  initSocketConnection();
  startHeartbeat();
});
