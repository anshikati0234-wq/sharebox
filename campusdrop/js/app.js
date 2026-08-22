/**
 * CampusDrop - Core Application Framework
 * Pure Vanilla JavaScript: State Management, Themes, Web Audio, Modals, Toasts
 */

// ==========================================
// 1. GLOBAL STATE & MOCK STORAGE (CampusStore)
// ==========================================

const CampusStore = {
  // Local Device Identity
  myDevice: {
    id: 'my-device-node',
    name: "Alex's MacBook Pro M3",
    type: 'laptop',
    os: 'macOS Sonoma',
    zone: 'Library - 3rd Floor Quiet Zone',
    ip: '10.142.68.21',
    visible: true,
    autoAccept: false,
    speed: '840 Mbps (Wi-Fi 6E)'
  },

  // Discovered Nearby Campus Devices
  peers: [
    { id: 'peer-1', name: "Sara's iPhone 15", type: 'smartphone', os: 'iOS 18', zone: 'Library 3F', distance: '1.2m', angle: 45, radius: 110, status: 'online' },
    { id: 'peer-2', name: "Jordan's ThinkPad X1", type: 'laptop', os: 'Windows 11', zone: 'Dorm A - 204', distance: '4.5m', angle: 130, radius: 180, status: 'online' },
    { id: 'peer-3', name: "Campus Lab PC #14", type: 'desktop', os: 'Ubuntu 24.04', zone: 'Science Lab 4', distance: '12m', angle: 220, radius: 240, status: 'online' },
    { id: 'peer-4', name: "Maya's iPad Pro", type: 'tablet', os: 'iPadOS 18', zone: 'Cafeteria Hub', distance: '18m', angle: 310, radius: 290, status: 'online' },
    { id: 'peer-5', name: "Liam's Pixel 8", type: 'smartphone', os: 'Android 15', zone: 'Engineering Quad', distance: '25m', angle: 80, radius: 340, status: 'online' },
    { id: 'peer-6', name: "Prof. Davis Surface", type: 'laptop', os: 'Windows 11', zone: 'Faculty Annex', distance: '38m', angle: 175, radius: 360, status: 'online' }
  ],

  // Active Transfers Queue
  activeTransfers: [
    {
      id: 'tx-101',
      name: 'CS350_Distributed_Systems_Final_Project.zip',
      size: 142500000, // 142.5 MB
      transferred: 78500000,
      speed: 28400000, // 28.4 MB/s
      type: 'archive',
      peer: "Jordan's ThinkPad X1",
      direction: 'sending',
      status: 'transferring', // transferring, paused, completed, cancelled
      eta: 3
    }
  ],

  // Transfer History Log
  history: [
    {
      id: 'tx-100',
      name: 'Machine_Learning_Lecture_Slides_Week7.pdf',
      size: 18400000, // 18.4 MB
      type: 'document',
      peer: "Campus Lab PC #14",
      direction: 'receiving',
      status: 'completed',
      date: 'Today, 11:42 AM',
      hash: '9f83a48e71b29a1c8b3'
    },
    {
      id: 'tx-099',
      name: 'Robotics_Team_CAD_Assembly_v3.step',
      size: 84200000,
      type: 'code',
      peer: "Liam's Pixel 8",
      direction: 'sending',
      status: 'completed',
      date: 'Today, 10:15 AM',
      hash: '4e28c710f9b634812a0'
    },
    {
      id: 'tx-098',
      name: 'Hackathon_Pitch_Deck_Final.key',
      size: 42100000,
      type: 'document',
      peer: "Sara's iPhone 15",
      direction: 'receiving',
      status: 'completed',
      date: 'Yesterday',
      hash: '7b8120dca5e998114f2'
    },
    {
      id: 'tx-097',
      name: 'Campus_Quad_B-Roll_4K.mp4',
      size: 524000000,
      type: 'media',
      peer: "Maya's iPad Pro",
      direction: 'sending',
      status: 'completed',
      date: 'Yesterday',
      hash: '3a18e001f56b23d91ca'
    }
  ],

  // Study Group Drop Rooms
  rooms: [
    {
      id: 'room-cs350',
      name: 'CS350 Final Project Team 4',
      code: '8492',
      dept: 'Computer Science',
      members: 4,
      expiresIn: '4 hours',
      color: '#6366f1',
      files: [
        { name: 'consensus_algorithm_spec.pdf', size: '4.2 MB', uploader: 'Alex (You)', time: '12m ago' },
        { name: 'benchmark_results_nodes.csv', size: '820 KB', uploader: 'Jordan M.', time: '28m ago' }
      ]
    },
    {
      id: 'room-hackathon',
      name: 'Campus Hackathon - Team Genesis',
      code: '3104',
      dept: 'Innovation Hub',
      members: 5,
      expiresIn: '18 hours',
      color: '#06b6d4',
      files: [
        { name: 'frontend_prototype_assets.zip', size: '36.8 MB', uploader: 'Maya R.', time: '1h ago' },
        { name: 'pitch_deck_v2.pdf', size: '14.5 MB', uploader: 'Sara K.', time: '2h ago' }
      ]
    },
    {
      id: 'room-phys',
      name: 'PHYS 202 Lab Quantum Data',
      code: '7721',
      dept: 'Physics Dept',
      members: 3,
      expiresIn: '2 hours',
      color: '#10b981',
      files: [
        { name: 'laser_interferometer_raw.dat', size: '112 MB', uploader: 'Prof. Davis', time: '3h ago' }
      ]
    }
  ],

  // Settings
  settings: {
    soundEnabled: true,
    notificationsEnabled: true,
    e2eEncryption: true,
    requirePin: false,
    theme: 'dark',
    discoveryProtocol: 'WebRTC P2P Direct',
    maxConcurrent: 3
  }
};

// Initialize State from LocalStorage if available
function initLocalStorage() {
  try {
    const savedTheme = localStorage.getItem('campusdrop_theme');
    if (savedTheme) CampusStore.settings.theme = savedTheme;

    const savedDevice = localStorage.getItem('campusdrop_device');
    if (savedDevice) CampusStore.myDevice = JSON.parse(savedDevice);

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

// ==========================================
// 2. THEME ENGINE
// ==========================================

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
// 3. SYNTHESIZED WEB AUDIO SOUND CHIMES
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
      // Soft modern AirDrop-style 2-tone melodic chime
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';

      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5

      osc2.frequency.setValueAtTime(880, now + 0.12);
      osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.28); // D6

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
      // Triumphant soft triad completion
      const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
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
  } catch (e) {
    // Audio contexts might be blocked until user gesture
  }
}

// ==========================================
// 4. TOAST NOTIFICATION ENGINE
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

// ==========================================
// 5. MODAL MANAGEMENT
// ==========================================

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

// Close on backdrop click
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-backdrop')) {
    e.target.classList.remove('active');
    document.body.style.overflow = '';
  }
});

// ==========================================
// 6. HELPER UTILITIES
// ==========================================

function formatBytes(bytes, decimals = 1) {
  if (bytes === 0) return '0 B';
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

// Update Active Transfers Badge in Navigation
function updateNavBadge() {
  const badge = document.getElementById('nav-transfers-count');
  if (badge) {
    const activeCount = CampusStore.activeTransfers.filter(t => t.status === 'transferring').length;
    badge.textContent = activeCount;
    badge.style.display = activeCount > 0 ? 'inline-flex' : 'none';
  }
}

// Mobile Menu Toggle
function setupMobileMenu() {
  const menuBtn = document.getElementById('mobile-menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      drawer.classList.toggle('open');
    });
  }
}

// Setup Shared Events
document.addEventListener('DOMContentLoaded', () => {
  initLocalStorage();
  setupMobileMenu();
  updateNavBadge();

  // Setup theme toggle buttons
  const themeBtns = document.querySelectorAll('.theme-toggle-btn');
  themeBtns.forEach(btn => btn.addEventListener('click', toggleTheme));
});
