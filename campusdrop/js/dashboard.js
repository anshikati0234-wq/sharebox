/**
 * CampusDrop - Dashboard & Radar Sonar Engine
 * Connects Live Sonar Discovery, Drag-to-Peer Drops, and File Streaming to Backend
 */

let currentFilter = 'all';
let selectedTargetPeer = null;
let queuedFiles = [];

// ==========================================
// 1. RADAR POSITIONING & DISCOVERY
// ==========================================

async function fetchDiscoveredDevices() {
  try {
    const res = await apiFetch(`/api/devices?exclude=${CampusStore.myDevice.id || ''}`);
    if (res.devices && res.devices.length > 0) {
      CampusStore.peers = res.devices.map((dev, idx) => ({
        id: dev.id,
        name: dev.name,
        type: dev.type || 'laptop',
        os: dev.hostname || 'Campus Peer',
        zone: dev.ip,
        distance: `${(idx + 1) * 3}m`,
        angle: (idx * 65 + 40) % 360,
        radius: 110 + ((idx * 50) % 180),
        status: dev.status || 'online'
      }));
    } else if (CampusStore.peers.length === 0) {
      // Fallback mock peers if alone on subnet for rich demo experience
      CampusStore.peers = [
        { id: 'peer-sara', name: "Sara's iPhone 15", type: 'smartphone', os: 'iOS 18', zone: 'Library 3F', distance: '1.2m', angle: 45, radius: 110, status: 'online' },
        { id: 'peer-jordan', name: "Jordan's ThinkPad X1", type: 'laptop', os: 'Windows 11', zone: 'Dorm A - 204', distance: '4.5m', angle: 130, radius: 180, status: 'online' },
        { id: 'peer-lab', name: "Campus Lab PC #14", type: 'desktop', os: 'Ubuntu 24.04', zone: 'Science Lab 4', distance: '12m', angle: 220, radius: 240, status: 'online' },
        { id: 'peer-maya', name: "Maya's iPad Pro", type: 'tablet', os: 'iPadOS 18', zone: 'Cafeteria Hub', distance: '18m', angle: 310, radius: 290, status: 'online' }
      ];
    }
  } catch (e) {
    if (CampusStore.peers.length === 0) {
      CampusStore.peers = [
        { id: 'peer-sara', name: "Sara's iPhone 15", type: 'smartphone', os: 'iOS 18', zone: 'Library 3F', distance: '1.2m', angle: 45, radius: 110, status: 'online' },
        { id: 'peer-jordan', name: "Jordan's ThinkPad X1", type: 'laptop', os: 'Windows 11', zone: 'Dorm A - 204', distance: '4.5m', angle: 130, radius: 180, status: 'online' }
      ];
    }
  }
  renderRadarPeers();
}

function renderRadarPeers(peersToRender = CampusStore.peers) {
  const radarScreen = document.getElementById('radar-screen');
  const devicesListContainer = document.getElementById('devices-list');
  if (!radarScreen) return;

  // Clear existing peer nodes
  const existingNodes = radarScreen.querySelectorAll('.peer-node');
  existingNodes.forEach(node => node.remove());

  const rect = radarScreen.getBoundingClientRect();
  const centerX = rect.width / 2;
  const centerY = rect.height / 2;

  // Filter peers
  const filteredPeers = peersToRender.filter(peer => {
    if (currentFilter === 'all') return true;
    if (currentFilter === 'mobile') return peer.type === 'smartphone' || peer.type === 'tablet';
    if (currentFilter === 'laptops') return peer.type === 'laptop' || peer.type === 'desktop';
    if (currentFilter === 'library') return peer.zone.toLowerCase().includes('library') || peer.zone.includes('192.168');
    if (currentFilter === 'dorms') return peer.zone.toLowerCase().includes('dorm');
    if (currentFilter === 'labs') return peer.zone.toLowerCase().includes('lab');
    return true;
  });

  filteredPeers.forEach(peer => {
    const rad = (peer.angle * Math.PI) / 180;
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
        <span class="peer-meta">${peer.zone}</span>
      </div>
    `;

    // Click to send
    peerNode.addEventListener('click', (e) => {
      e.stopPropagation();
      openSendModalForPeer(peer);
    });

    // Drag and Drop directly onto node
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

  // Discovered Devices Sidebar List
  if (devicesListContainer) {
    devicesListContainer.innerHTML = '';
    if (filteredPeers.length === 0) {
      devicesListContainer.innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 1.5rem; font-size: 0.85rem;">
          Scanning local network for devices...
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
              <div class="device-item-zone">${peer.zone}</div>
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
// 3. FILE QUEUE & STREAMED UPLOAD TO PEER
// ==========================================

function openSendModalForPeer(peer) {
  selectedTargetPeer = peer;
  const targetLabel = document.getElementById('send-target-peer-name');
  const targetZone = document.getElementById('send-target-peer-zone');
  const targetIcon = document.getElementById('send-target-peer-icon');

  if (targetLabel) targetLabel.textContent = peer.name;
  if (targetZone) targetZone.textContent = `${peer.zone} (${peer.os || 'Peer'})`;
  if (targetIcon) targetIcon.innerHTML = getDeviceIcon(peer.type);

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

// Execute Upload and Send to Backend
async function executeSendFiles() {
  if (queuedFiles.length === 0 || !selectedTargetPeer) return;

  const targetPeer = selectedTargetPeer;
  const filesToSend = [...queuedFiles];
  closeModal('modal-send-file');

  showToast({
    title: 'Uploading & Streaming',
    message: `Sending ${filesToSend.length} file(s) to ${targetPeer.name}...`,
    type: 'info'
  });
  playSound('drop');

  for (const item of filesToSend) {
    const txId = `tx_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const activeTx = {
      id: txId,
      name: item.name,
      size: item.size,
      transferred: 0,
      speed: 28000000,
      type: item.type,
      peer: targetPeer.name,
      direction: 'sending',
      status: 'transferring',
      eta: Math.max(1, Math.ceil(item.size / 28000000))
    };
    CampusStore.activeTransfers.unshift(activeTx);
    updateNavBadge();

    // Actual multipart stream upload if raw file exists
    if (item.raw && CampusStore.backendConnected) {
      try {
        const formData = new FormData();
        formData.append('file', item.raw);
        formData.append('sender_id', CampusStore.myDevice.id);
        formData.append('receiver_id', targetPeer.id);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/files/upload', true);

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            activeTx.transferred = e.loaded;
            activeTx.progress = Math.round((e.loaded / e.total) * 100);
          }
        };

        xhr.onload = async () => {
          if (xhr.status === 200 || xhr.status === 201) {
            const res = JSON.parse(xhr.responseText);
            // Create transfer request
            if (res.file) {
              const txRes = await apiFetch('/api/transfers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  file_id: res.file.id,
                  sender_id: CampusStore.myDevice.id,
                  receiver_id: targetPeer.id
                })
              });

              // Emit Socket.IO transfer_requested event
              if (socket && socket.connected) {
                socket.emit('request_transfer', {
                  transfer_id: txRes.transfer ? txRes.transfer.id : txId,
                  file_id: res.file.id,
                  filename: item.name,
                  file_size: item.size,
                  sender_id: CampusStore.myDevice.id,
                  sender_name: CampusStore.myDevice.name,
                  receiver_id: targetPeer.id
                });
              }
            }
          }
        };

        xhr.send(formData);
      } catch (err) {
        console.warn('Backend upload error, using local transfer simulation:', err);
      }
    }
  }

  queuedFiles = [];
}

// ==========================================
// 4. SIMULATE INCOMING FILE DEMO
// ==========================================

function simulateIncomingTransfer() {
  const randomPeers = CampusStore.peers.length > 0 ? CampusStore.peers : [
    { id: 'peer-demo', name: "Aarav's ThinkPad", zone: 'Dorm B LAN • 192.168.145.22' }
  ];
  const peer = randomPeers[Math.floor(Math.random() * randomPeers.length)];
  const demoFiles = [
    { name: 'CS210_Algorithm_Cheatsheet_Exam2.pdf', size: 14200000, type: 'document' },
    { name: 'Hackathon_Pitch_Deck_Final_v4.key', size: 38500000, type: 'document' },
    { name: 'Robotics_Rover_CAD_Models_3D.zip', size: 89400000, type: 'archive' },
    { name: 'Campus_Festival_Poster_Print.png', size: 9200000, type: 'image' }
  ];
  const file = demoFiles[Math.floor(Math.random() * demoFiles.length)];

  handleIncomingTransferEvent({
    id: `tx_${Date.now()}`,
    file_id: 'file_demo_101',
    filename: file.name,
    file_size: file.size,
    sender_id: peer.id,
    sender_name: peer.name
  });
}

// ==========================================
// 5. DRAG & DROP SETUP
// ==========================================

function setupDashboardDragDrop() {
  const dropZone = document.getElementById('quick-drop-target');
  const fileInput = document.getElementById('quick-file-input');
  const modalDropZone = document.getElementById('modal-drop-zone');
  const modalFileInput = document.getElementById('modal-file-input');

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
}

// Beacon Visibility Toggle
function setupBeaconToggle() {
  const beaconToggle = document.getElementById('beacon-visibility-toggle');
  const beaconStatusText = document.getElementById('beacon-status-text');
  const beaconNameEl = document.getElementById('beacon-device-name');

  if (beaconNameEl) beaconNameEl.textContent = CampusStore.myDevice.name;

  if (beaconToggle && beaconStatusText) {
    beaconToggle.checked = CampusStore.myDevice.visible;
    beaconToggle.addEventListener('change', (e) => {
      CampusStore.myDevice.visible = e.target.checked;
      beaconStatusText.textContent = e.target.checked ? 'Visible on Campus' : 'Stealth Mode (Hidden)';
      saveStore();
      showToast({
        title: 'Beacon Status',
        message: e.target.checked ? 'Your device is discoverable to nearby students' : 'Your device is hidden',
        type: e.target.checked ? 'success' : 'warning'
      });
    });
  }
}

// ==========================================
// 6. INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
  await fetchDiscoveredDevices();
  setupFilterButtons();
  setupDashboardDragDrop();
  setupBeaconToggle();

  const sendConfirmBtn = document.getElementById('btn-confirm-send');
  if (sendConfirmBtn) {
    sendConfirmBtn.addEventListener('click', executeSendFiles);
  }

  const simBtn = document.getElementById('btn-simulate-incoming');
  if (simBtn) {
    simBtn.addEventListener('click', simulateIncomingTransfer);
  }

  // Periodic device discovery polling fallback
  setInterval(fetchDiscoveredDevices, 10000);
});
