/**
 * CampusDrop - Dashboard & Radar Sonar Engine
 * Pure Vanilla JS for Device Discovery, Radar Mapping, and Drag & Drop Drops
 */

let currentFilter = 'all';
let selectedTargetPeer = null;
let queuedFiles = [];

// ==========================================
// 1. RADAR POSITIONING & RENDERING
// ==========================================

function renderRadarPeers(peersToRender = CampusStore.peers) {
  const radarScreen = document.getElementById('radar-screen');
  const devicesListContainer = document.getElementById('devices-list');
  if (!radarScreen) return;

  // Clear existing peer nodes (keep rings, axes, sweep, and host node)
  const existingNodes = radarScreen.querySelectorAll('.peer-node');
  existingNodes.forEach(node => node.remove());

  // Screen center coordinates (relative percentage or offset)
  const rect = radarScreen.getBoundingClientRect();
  const centerX = rect.width / 2;
  const centerY = rect.height / 2;

  // Filter peers
  const filteredPeers = peersToRender.filter(peer => {
    if (currentFilter === 'all') return true;
    if (currentFilter === 'mobile') return peer.type === 'smartphone' || peer.type === 'tablet';
    if (currentFilter === 'laptops') return peer.type === 'laptop' || peer.type === 'desktop';
    if (currentFilter === 'library') return peer.zone.toLowerCase().includes('library');
    if (currentFilter === 'dorms') return peer.zone.toLowerCase().includes('dorm');
    if (currentFilter === 'labs') return peer.zone.toLowerCase().includes('lab');
    return true;
  });

  filteredPeers.forEach(peer => {
    // Trigonometric positioning
    const rad = (peer.angle * Math.PI) / 180;
    // Scale radius dynamically based on screen width
    const scaleFactor = Math.min(centerX, centerY) / 260;
    const r = peer.radius * Math.max(0.65, scaleFactor);
    const x = centerX + r * Math.cos(rad);
    const y = centerY + r * Math.sin(rad);

    const peerNode = document.createElement('div');
    peerNode.className = 'peer-node';
    peerNode.id = `node-${peer.id}`;
    peerNode.style.left = `${x}px`;
    peerNode.style.top = `${y}px`;

    peerNode.innerHTML = `
      <div class="peer-avatar">
        ${getDeviceIcon(peer.type)}
        <div class="peer-status-indicator"></div>
      </div>
      <div class="peer-info-bubble">
        <span class="peer-name">${peer.name}</span>
        <span class="peer-meta">${peer.zone} • ${peer.distance}</span>
      </div>
    `;

    // Click handler to open Send modal for this peer
    peerNode.addEventListener('click', (e) => {
      e.stopPropagation();
      openSendModalForPeer(peer);
    });

    // Drag-and-Drop directly onto peer node
    peerNode.addEventListener('dragover', (e) => {
      e.preventDefault();
      peerNode.classList.add('drop-hover');
    });

    peerNode.addEventListener('dragleave', () => {
      peerNode.classList.remove('drop-hover');
    });

    peerNode.addEventListener('drop', (e) => {
      e.preventDefault();
      peerNode.classList.remove('drop-hover');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleDroppedFiles(e.dataTransfer.files, peer);
      }
    });

    radarScreen.appendChild(peerNode);
  });

  // Also update Discovered Devices Sidebar List
  if (devicesListContainer) {
    devicesListContainer.innerHTML = '';
    if (filteredPeers.length === 0) {
      devicesListContainer.innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 1.5rem; font-size: 0.85rem;">
          No devices found in this zone.
        </div>
      `;
    } else {
      filteredPeers.forEach(peer => {
        const item = document.createElement('div');
        item.className = 'device-item';
        item.innerHTML = `
          <div class="device-item-left">
            <div class="device-item-avatar">
              ${getDeviceIcon(peer.type)}
            </div>
            <div>
              <div class="device-item-name">${peer.name}</div>
              <div class="device-item-zone">${peer.zone} • ${peer.distance}</div>
            </div>
          </div>
          <button class="btn btn-sm btn-outline" style="font-size: 0.75rem;">Drop</button>
        `;
        item.addEventListener('click', () => openSendModalForPeer(peer));
        devicesListContainer.appendChild(item);
      });
    }
  }
}

// Re-position nodes on window resize
window.addEventListener('resize', () => {
  renderRadarPeers();
});

// ==========================================
// 2. ZONE & TYPE FILTERING
// ==========================================

function setupFilterButtons() {
  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter || 'all';
      renderRadarPeers();
    });
  });
}

// ==========================================
// 3. SEND FILE MODAL & FILE PICKING
// ==========================================

function openSendModalForPeer(peer) {
  selectedTargetPeer = peer;
  const modal = document.getElementById('modal-send-file');
  const targetLabel = document.getElementById('send-target-peer-name');
  const targetZone = document.getElementById('send-target-peer-zone');
  const targetIcon = document.getElementById('send-target-peer-icon');

  if (targetLabel) targetLabel.textContent = peer.name;
  if (targetZone) targetZone.textContent = `${peer.zone} (${peer.os})`;
  if (targetIcon) targetIcon.innerHTML = getDeviceIcon(peer.type);

  // Clear queued files preview
  queuedFiles = [];
  updateQueuedFilesList();

  openModal('modal-send-file');
}

function handleDroppedFiles(files, targetPeer = selectedTargetPeer) {
  if (!targetPeer && CampusStore.peers.length > 0) {
    targetPeer = CampusStore.peers[0];
  }
  selectedTargetPeer = targetPeer;

  Array.from(files).forEach(f => {
    queuedFiles.push({
      name: f.name,
      size: f.size,
      type: getFileCategory(f.name),
      raw: f
    });
  });

  openSendModalForPeer(targetPeer);
  updateQueuedFilesList();
}

function updateQueuedFilesList() {
  const container = document.getElementById('modal-queued-files');
  const sendBtn = document.getElementById('btn-confirm-send');
  if (!container) return;

  container.innerHTML = '';
  if (queuedFiles.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; color: var(--text-muted); padding: 1rem; font-size: 0.85rem;">
        No files selected yet. Drag files above or click to browse.
      </div>
    `;
    if (sendBtn) sendBtn.disabled = true;
  } else {
    queuedFiles.forEach((file, index) => {
      const row = document.createElement('div');
      row.className = 'glass-panel';
      row.style.padding = '0.65rem 1rem';
      row.style.marginBottom = '0.5rem';
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.justifyContent = 'space-between';

      row.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <div style="color: var(--accent-primary);">${getCategoryIcon(file.type)}</div>
          <div>
            <div style="font-size: 0.85rem; font-weight: 600;">${file.name}</div>
            <div style="font-size: 0.75rem; color: var(--text-muted);">${formatBytes(file.size)}</div>
          </div>
        </div>
        <button class="icon-btn" style="width: 28px; height: 28px; color: var(--status-error);" onclick="removeQueuedFile(${index})">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      `;
      container.appendChild(row);
    });
    if (sendBtn) sendBtn.disabled = false;
  }
}

function removeQueuedFile(index) {
  queuedFiles.splice(index, 1);
  updateQueuedFilesList();
}

// Confirm Send Action -> Creates active transfers in CampusStore
function executeSendFiles() {
  if (queuedFiles.length === 0 || !selectedTargetPeer) return;

  queuedFiles.forEach(f => {
    const newTx = {
      id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: f.name,
      size: f.size,
      transferred: 0,
      speed: Math.floor(Math.random() * 15000000) + 20000000, // 20 - 35 MB/s
      type: f.type,
      peer: selectedTargetPeer.name,
      direction: 'sending',
      status: 'transferring',
      eta: Math.ceil(f.size / 25000000) || 2
    };

    CampusStore.activeTransfers.unshift(newTx);
  });

  closeModal('modal-send-file');
  playSound('drop');
  showToast({
    title: 'Transfer Started',
    message: `Sending ${queuedFiles.length} file(s) to ${selectedTargetPeer.name}...`,
    type: 'info'
  });

  updateNavBadge();
  queuedFiles = [];
}

// ==========================================
// 4. SIMULATE INCOMING FILE DEMO
// ==========================================

function simulateIncomingTransfer() {
  const randomPeers = CampusStore.peers;
  const peer = randomPeers[Math.floor(Math.random() * randomPeers.length)];
  const demoFiles = [
    { name: 'CS210_Algorithm_Cheatsheet_Exam2.pdf', size: 14200000, type: 'document' },
    { name: 'Hackathon_Pitch_Deck_v4_Export.key', size: 38500000, type: 'document' },
    { name: 'Campus_Robotics_Rover_PCB_Design.zip', size: 89400000, type: 'archive' },
    { name: 'Dorm_Movie_Night_Poster_Print.png', size: 9200000, type: 'image' }
  ];
  const file = demoFiles[Math.floor(Math.random() * demoFiles.length)];

  const senderNameEl = document.getElementById('incoming-sender-name');
  const senderZoneEl = document.getElementById('incoming-sender-zone');
  const fileNameEl = document.getElementById('incoming-file-name');
  const fileSizeEl = document.getElementById('incoming-file-size');
  const fileIconEl = document.getElementById('incoming-file-icon');

  if (senderNameEl) senderNameEl.textContent = peer.name;
  if (senderZoneEl) senderZoneEl.textContent = `${peer.zone} • ${peer.ip}`;
  if (fileNameEl) fileNameEl.textContent = file.name;
  if (fileSizeEl) fileSizeEl.textContent = formatBytes(file.size);
  if (fileIconEl) fileIconEl.innerHTML = getCategoryIcon(file.type);

  openModal('modal-incoming-prompt');
  playSound('notify');

  // Handle Accept
  const acceptBtn = document.getElementById('btn-accept-incoming');
  const declineBtn = document.getElementById('btn-decline-incoming');

  acceptBtn.onclick = () => {
    closeModal('modal-incoming-prompt');
    const newTx = {
      id: `tx-${Date.now()}`,
      name: file.name,
      size: file.size,
      transferred: 0,
      speed: 32000000, // 32 MB/s
      type: file.type,
      peer: peer.name,
      direction: 'receiving',
      status: 'transferring',
      eta: Math.ceil(file.size / 32000000) || 2
    };
    CampusStore.activeTransfers.unshift(newTx);
    playSound('drop');
    showToast({
      title: 'Transfer Accepted',
      message: `Receiving "${file.name}" from ${peer.name}`,
      type: 'success'
    });
    updateNavBadge();
  };

  declineBtn.onclick = () => {
    closeModal('modal-incoming-prompt');
    showToast({
      title: 'Transfer Declined',
      message: `Declined file from ${peer.name}`,
      type: 'warning'
    });
  };
}

// ==========================================
// 5. GLOBAL DRAG & DROP & SETUP
// ==========================================

function setupDashboardDragDrop() {
  const dropZone = document.getElementById('quick-drop-target');
  const fileInput = document.getElementById('quick-file-input');
  const modalDropZone = document.getElementById('modal-drop-zone');
  const modalFileInput = document.getElementById('modal-file-input');

  // Quick Drop Box
  if (dropZone && fileInput) {
    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleDroppedFiles(e.dataTransfer.files);
      }
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        handleDroppedFiles(e.target.files);
      }
    });
  }

  // Modal Drop Box
  if (modalDropZone && modalFileInput) {
    modalDropZone.addEventListener('click', () => modalFileInput.click());

    modalDropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      modalDropZone.classList.add('dragover');
    });
    modalDropZone.addEventListener('dragleave', () => modalDropZone.classList.remove('dragover'));
    modalDropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      modalDropZone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        Array.from(e.dataTransfer.files).forEach(f => {
          queuedFiles.push({
            name: f.name,
            size: f.size,
            type: getFileCategory(f.name),
            raw: f
          });
        });
        updateQueuedFilesList();
      }
    });

    modalFileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        Array.from(e.target.files).forEach(f => {
          queuedFiles.push({
            name: f.name,
            size: f.size,
            type: getFileCategory(f.name),
            raw: f
          });
        });
        updateQueuedFilesList();
      }
    });
  }

  // Global window drop on radar stage
  const radarStage = document.getElementById('radar-stage-card');
  if (radarStage) {
    radarStage.addEventListener('dragover', (e) => e.preventDefault());
    radarStage.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleDroppedFiles(e.dataTransfer.files);
      }
    });
  }
}

// Beacon Visibility Toggle
function setupBeaconToggle() {
  const beaconToggle = document.getElementById('beacon-visibility-toggle');
  const beaconStatusText = document.getElementById('beacon-status-text');
  if (beaconToggle && beaconStatusText) {
    beaconToggle.checked = CampusStore.myDevice.visible;
    beaconToggle.addEventListener('change', (e) => {
      CampusStore.myDevice.visible = e.target.checked;
      beaconStatusText.textContent = e.target.checked ? 'Visible on Campus' : 'Stealth Mode (Hidden)';
      saveStore();
      showToast({
        title: 'Beacon Status',
        message: e.target.checked ? 'Your device is now discoverable to nearby students' : 'Your device is now invisible',
        type: e.target.checked ? 'success' : 'warning'
      });
    });
  }
}

// ==========================================
// 6. INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
  renderRadarPeers();
  setupFilterButtons();
  setupDashboardDragDrop();
  setupBeaconToggle();

  // Send button in modal
  const sendConfirmBtn = document.getElementById('btn-confirm-send');
  if (sendConfirmBtn) {
    sendConfirmBtn.addEventListener('click', executeSendFiles);
  }

  // Simulate Incoming Transfer Button
  const simBtn = document.getElementById('btn-simulate-incoming');
  if (simBtn) {
    simBtn.addEventListener('click', simulateIncomingTransfer);
  }
});
