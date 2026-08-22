/**
 * CampusDrop - Collaborative Study Drop Rooms & QR Engine
 * Pure Vanilla JS: Room Creation, PIN Verification, Shared Drop Feed, HTML5 Canvas QR Generator
 */

let activeRoomId = 'room-cs350';

// ==========================================
// 1. ROOMS LIST RENDERING
// ==========================================

function renderRoomsGrid() {
  const container = document.getElementById('rooms-cards-grid');
  if (!container) return;

  container.innerHTML = '';
  CampusStore.rooms.forEach(room => {
    const card = document.createElement('div');
    card.className = `glass-panel room-card ${room.id === activeRoomId ? 'selected' : ''}`;
    card.style.padding = '1.5rem';
    card.style.cursor = 'pointer';
    card.style.borderLeft = `4px solid ${room.color || 'var(--accent-primary)'}`;

    card.innerHTML = `
      <div style="display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 0.75rem;">
        <div>
          <h3 style="font-size: 1.15rem; margin-bottom: 0.25rem;">${room.name}</h3>
          <span style="font-size: 0.8rem; color: var(--text-secondary); font-weight: 500;">${room.dept}</span>
        </div>
        <span class="badge badge-primary">PIN: ${room.code}</span>
      </div>
      <div style="display: flex; align-items: center; justify-content: space-between; font-size: 0.825rem; color: var(--text-muted); margin-top: 1.25rem;">
        <div style="display: flex; align-items: center; gap: 0.4rem;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>${room.members} Students</span>
        </div>
        <div style="display: flex; align-items: center; gap: 0.4rem;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <span>Expires in ${room.expiresIn}</span>
        </div>
      </div>
    `;

    card.addEventListener('click', () => {
      selectRoom(room.id);
    });

    container.appendChild(card);
  });
}

// ==========================================
// 2. ACTIVE ROOM FEED & DETAILS
// ==========================================

function selectRoom(roomId) {
  activeRoomId = roomId;
  renderRoomsGrid();
  renderActiveRoomFeed();
}

function renderActiveRoomFeed() {
  const room = CampusStore.rooms.find(r => r.id === activeRoomId);
  if (!room) return;

  const roomTitle = document.getElementById('active-room-name');
  const roomDept = document.getElementById('active-room-dept');
  const roomPinBadge = document.getElementById('active-room-pin');
  const filesFeed = document.getElementById('room-files-feed');

  if (roomTitle) roomTitle.textContent = room.name;
  if (roomDept) roomDept.textContent = room.dept;
  if (roomPinBadge) roomPinBadge.textContent = `Room PIN: ${room.code}`;

  if (filesFeed) {
    filesFeed.innerHTML = '';
    if (room.files.length === 0) {
      filesFeed.innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 3rem 1rem;">
          No files dropped in this room yet. Drag and drop any file below!
        </div>
      `;
    } else {
      room.files.forEach(file => {
        const item = document.createElement('div');
        item.className = 'glass-panel';
        item.style.padding = '1rem 1.25rem';
        item.style.marginBottom = '0.75rem';
        item.style.display = 'flex';
        item.style.alignItems = 'center';
        item.style.justifyContent = 'space-between';

        item.innerHTML = `
          <div style="display: flex; align-items: center; gap: 0.85rem;">
            <div style="color: var(--accent-primary); width: 38px; height: 38px; background: rgba(99, 102, 241, 0.15); border-radius: var(--radius-sm); display: flex; align-items: center; justify-content: center;">
              ${getCategoryIcon(getFileCategory(file.name))}
            </div>
            <div>
              <div style="font-size: 0.95rem; font-weight: 700; color: var(--text-primary);">${file.name}</div>
              <div style="font-size: 0.775rem; color: var(--text-muted); display: flex; align-items: center; gap: 0.5rem; margin-top: 2px;">
                <span>${file.size}</span>
                <span>•</span>
                <span>Uploaded by ${file.uploader}</span>
                <span>•</span>
                <span>${file.time}</span>
              </div>
            </div>
          </div>
          <button class="btn btn-sm btn-primary" onclick="downloadRoomFile('${file.name}', '${file.size}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download
          </button>
        `;

        filesFeed.appendChild(item);
      });
    }
  }
}

function downloadRoomFile(fileName, fileSize) {
  playSound('drop');
  showToast({
    title: 'Download Started',
    message: `Fetching "${fileName}" (${fileSize}) directly from peer over LAN...`,
    type: 'success'
  });
}

// ==========================================
// 3. CREATE ROOM & JOIN WITH PIN
// ==========================================

function handleCreateRoom(e) {
  e.preventDefault();
  const nameInput = document.getElementById('new-room-name');
  const deptInput = document.getElementById('new-room-dept');
  const pinInput = document.getElementById('new-room-pin');
  const expireInput = document.getElementById('new-room-expire');

  if (!nameInput || !nameInput.value.trim()) return;

  const generatedPin = pinInput.value.trim() || Math.floor(1000 + Math.random() * 9000).toString();
  const newRoom = {
    id: `room-${Date.now()}`,
    name: nameInput.value.trim(),
    code: generatedPin,
    dept: deptInput ? deptInput.value.trim() || 'General Study' : 'General Study',
    members: 1,
    expiresIn: expireInput ? expireInput.value : '4 hours',
    color: '#6366f1',
    files: []
  };

  CampusStore.rooms.unshift(newRoom);
  activeRoomId = newRoom.id;
  closeModal('modal-create-room');
  renderRoomsGrid();
  renderActiveRoomFeed();

  nameInput.value = '';
  playSound('success');
  showToast({
    title: 'Room Created!',
    message: `Room "${newRoom.name}" is now live. Share PIN: ${newRoom.code}`,
    type: 'success'
  });
}

function handleJoinWithPin() {
  const pinInput = document.getElementById('join-pin-input');
  if (!pinInput || !pinInput.value.trim()) return;

  const enteredPin = pinInput.value.trim();
  const matchedRoom = CampusStore.rooms.find(r => r.code === enteredPin);

  if (matchedRoom) {
    selectRoom(matchedRoom.id);
    closeModal('modal-join-room');
    pinInput.value = '';
    playSound('success');
    showToast({
      title: 'Joined Room',
      message: `Connected to "${matchedRoom.name}"`,
      type: 'success'
    });
  } else {
    playSound('notify');
    showToast({
      title: 'Invalid Room PIN',
      message: 'No active room found with that 4-digit code.',
      type: 'error'
    });
  }
}

// ==========================================
// 4. SHARED ROOM FILE DROPZONE
// ==========================================

function setupRoomDropzone() {
  const dropZone = document.getElementById('room-dropzone');
  const fileInput = document.getElementById('room-file-input');

  if (dropZone && fileInput) {
    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        addFilesToActiveRoom(e.dataTransfer.files);
      }
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        addFilesToActiveRoom(e.target.files);
      }
    });
  }
}

function addFilesToActiveRoom(files) {
  const room = CampusStore.rooms.find(r => r.id === activeRoomId);
  if (!room) return;

  Array.from(files).forEach(f => {
    room.files.unshift({
      name: f.name,
      size: formatBytes(f.size),
      uploader: 'Alex (You)',
      time: 'Just now'
    });
  });

  renderActiveRoomFeed();
  playSound('drop');
  showToast({
    title: 'Files Shared to Room',
    message: `Uploaded ${files.length} file(s) to "${room.name}"`,
    type: 'success'
  });
}

// ==========================================
// 5. CLIENT-SIDE QR CODE CANVAS GENERATOR
// ==========================================

function generateCampusQR(canvasId, textData) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = 260;
  canvas.width = size;
  canvas.height = size;

  // Clear
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const gridSize = 25;
  const cellSize = size / gridSize;

  // Simple deterministic pseudorandom matrix seeded by textData
  let hash = 0;
  for (let i = 0; i < textData.length; i++) {
    hash = (hash << 5) - hash + textData.charCodeAt(i);
    hash |= 0;
  }

  // Draw QR Position Finder Patterns (Top-Left, Top-Right, Bottom-Left)
  function drawFinderPattern(startX, startY) {
    ctx.fillStyle = '#0b0f19';
    // 7x7 outer box
    ctx.fillRect(startX * cellSize, startY * cellSize, 7 * cellSize, 7 * cellSize);
    ctx.fillStyle = '#ffffff';
    // 5x5 inner white
    ctx.fillRect((startX + 1) * cellSize, (startY + 1) * cellSize, 5 * cellSize, 5 * cellSize);
    ctx.fillStyle = '#6366f1';
    // 3x3 center colored box
    ctx.fillRect((startX + 2) * cellSize, (startY + 2) * cellSize, 3 * cellSize, 3 * cellSize);
  }

  drawFinderPattern(1, 1);
  drawFinderPattern(gridSize - 8, 1);
  drawFinderPattern(1, gridSize - 8);

  // Draw Data Modules
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      // Skip finder zones
      if ((row <= 8 && col <= 8) || (row <= 8 && col >= gridSize - 9) || (row >= gridSize - 9 && col <= 8)) {
        continue;
      }
      // Skip center logo zone
      if (row >= 10 && row <= 14 && col >= 10 && col <= 14) {
        continue;
      }

      const val = Math.sin(row * 17 + col * 23 + hash) * 10000;
      if (val - Math.floor(val) > 0.48) {
        ctx.fillStyle = '#0b0f19';
        ctx.beginPath();
        ctx.roundRect(col * cellSize + 0.5, row * cellSize + 0.5, cellSize - 1, cellSize - 1, 2);
        ctx.fill();
      }
    }
  }

  // Center Radar Badge
  ctx.fillStyle = '#6366f1';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Mini white center dot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 6, 0, Math.PI * 2);
  ctx.fill();
}

function openRoomQRModal() {
  const room = CampusStore.rooms.find(r => r.id === activeRoomId);
  if (!room) return;

  const qrTitle = document.getElementById('qr-modal-room-name');
  const qrPin = document.getElementById('qr-modal-pin');
  if (qrTitle) qrTitle.textContent = room.name;
  if (qrPin) qrPin.textContent = `PIN: ${room.code}`;

  const qrUrl = `https://campusdrop.local/join?room=${room.id}&pin=${room.code}`;
  generateCampusQR('qr-canvas-preview', qrUrl);
  openModal('modal-room-qr');
}

function copyRoomShareLink() {
  const room = CampusStore.rooms.find(r => r.id === activeRoomId);
  const link = `https://campusdrop.local/join?pin=${room ? room.code : '8492'}`;

  navigator.clipboard.writeText(link).then(() => {
    showToast({
      title: 'Link Copied',
      message: 'Room invitation link copied to clipboard',
      type: 'success'
    });
  }).catch(() => {
    showToast({
      title: 'Share Code',
      message: `Room PIN: ${room ? room.code : '8492'}`,
      type: 'info'
    });
  });
}

// ==========================================
// 6. INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
  renderRoomsGrid();
  renderActiveRoomFeed();
  setupRoomDropzone();

  // Create room form
  const createForm = document.getElementById('form-create-room');
  if (createForm) {
    createForm.addEventListener('submit', handleCreateRoom);
  }

  // Join PIN button
  const joinBtn = document.getElementById('btn-confirm-join-pin');
  if (joinBtn) {
    joinBtn.addEventListener('click', handleJoinWithPin);
  }

  // QR Modal Button
  const showQrBtn = document.getElementById('btn-show-room-qr');
  if (showQrBtn) {
    showQrBtn.addEventListener('click', openRoomQRModal);
  }

  // Copy Link Button
  const copyLinkBtn = document.getElementById('btn-copy-room-link');
  if (copyLinkBtn) {
    copyLinkBtn.addEventListener('click', copyRoomShareLink);
  }
});
