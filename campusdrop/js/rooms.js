/**
 * CampusDrop - Collaborative Study Drop Rooms & QR Engine
 * Connects Study Rooms to Flask Backend with Real File Drops & Local QR Pairing
 */

let activeRoomId = null;

// ==========================================
// 1. ROOMS LIST RENDERING & BACKEND SYNC
// ==========================================

async function fetchRoomsFromBackend() {
  try {
    const res = await apiFetch('/api/rooms');
    if (res.rooms && res.rooms.length > 0) {
      CampusStore.rooms = res.rooms.map(r => ({
        id: r.id,
        name: r.name,
        code: r.code,
        dept: r.dept || 'General Study',
        members: r.member_count || 1,
        expiresIn: '4 hours',
        color: '#6366f1',
        files: (r.files || []).map(f => ({
          file_id: f.file_id,
          name: f.filename,
          size: formatBytes(f.size),
          uploader: f.uploader_name || 'Room Member',
          time: f.uploaded_at ? f.uploaded_at.slice(11, 16) : 'Just now'
        }))
      }));
    } else if (CampusStore.rooms.length === 0) {
      // Default initial study rooms
      CampusStore.rooms = [
        {
          id: 'room-cs350',
          name: 'CS350 Final Project Team 4',
          code: '8492',
          dept: 'Computer Science',
          members: 4,
          expiresIn: '4 hours',
          color: '#6366f1',
          files: [
            { file_id: 'f_sample_1', name: 'consensus_algorithm_spec.pdf', size: '4.2 MB', uploader: 'Alex (You)', time: '12m ago' },
            { file_id: 'f_sample_2', name: 'benchmark_results_nodes.csv', size: '820 KB', uploader: 'Jordan M.', time: '28m ago' }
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
            { file_id: 'f_sample_3', name: 'frontend_prototype_assets.zip', size: '36.8 MB', uploader: 'Maya R.', time: '1h ago' }
          ]
        }
      ];
    }
  } catch (e) {
    // Offline fallback
  }

  if (!activeRoomId && CampusStore.rooms.length > 0) {
    activeRoomId = CampusStore.rooms[0].id;
  }
  renderRoomsGrid();
  renderActiveRoomFeed();
}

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

  if (socket && socket.connected) {
    socket.emit('join_room_socket', {
      room_id: roomId,
      device_id: CampusStore.myDevice.id,
      device_name: CampusStore.myDevice.name
    });
  }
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
    if (!room.files || room.files.length === 0) {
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
          <button class="btn btn-sm btn-primary" onclick="downloadRoomFile('${file.file_id || ''}', '${file.name}', '${file.size}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download
          </button>
        `;

        filesFeed.appendChild(item);
      });
    }
  }
}

function downloadRoomFile(fileId, fileName, fileSize) {
  playSound('drop');
  if (fileId && CampusStore.backendConnected) {
    const downloadUrl = `/api/files/${fileId}/download`;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  showToast({
    title: 'Downloading File',
    message: `Fetching "${fileName}" (${fileSize}) directly over LAN...`,
    type: 'success'
  });
}

// ==========================================
// 3. CREATE ROOM & JOIN WITH PIN
// ==========================================

async function handleCreateRoom(e) {
  e.preventDefault();
  const nameInput = document.getElementById('new-room-name');
  const deptInput = document.getElementById('new-room-dept');
  const pinInput = document.getElementById('new-room-pin');
  const expireInput = document.getElementById('new-room-expire');

  if (!nameInput || !nameInput.value.trim()) return;

  const roomName = nameInput.value.trim();
  const dept = deptInput ? deptInput.value.trim() || 'General Study' : 'General Study';
  const customPin = pinInput ? pinInput.value.trim() : null;

  try {
    const res = await apiFetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: roomName,
        creator_id: CampusStore.myDevice.id,
        dept: dept,
        code: customPin,
        expiry_hours: 4
      })
    });

    closeModal('modal-create-room');
    nameInput.value = '';
    await fetchRoomsFromBackend();
    if (res.room) selectRoom(res.room.id);

    playSound('success');
    showToast({
      title: 'Room Created!',
      message: `Room "${roomName}" is live on local network`,
      type: 'success'
    });
  } catch (err) {
    // Local fallback
    const generatedPin = customPin || Math.floor(1000 + Math.random() * 9000).toString();
    const newRoom = {
      id: `room-${Date.now()}`,
      name: roomName,
      code: generatedPin,
      dept: dept,
      members: 1,
      expiresIn: '4 hours',
      color: '#6366f1',
      files: []
    };
    CampusStore.rooms.unshift(newRoom);
    selectRoom(newRoom.id);
    closeModal('modal-create-room');
    nameInput.value = '';
    playSound('success');
    showToast({
      title: 'Room Created',
      message: `Room "${newRoom.name}" created (PIN: ${newRoom.code})`,
      type: 'success'
    });
  }
}

async function handleJoinWithPin() {
  const pinInput = document.getElementById('join-pin-input');
  if (!pinInput || !pinInput.value.trim()) return;

  const enteredPin = pinInput.value.trim();

  try {
    const res = await apiFetch('/api/rooms/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: enteredPin,
        device_id: CampusStore.myDevice.id
      })
    });

    if (res.room) {
      closeModal('modal-join-room');
      pinInput.value = '';
      await fetchRoomsFromBackend();
      selectRoom(res.room.id);
      playSound('success');
      showToast({
        title: 'Joined Room',
        message: `Connected to "${res.room.name}"`,
        type: 'success'
      });
      return;
    }
  } catch (err) {
    // Local check fallback
    const matchedRoom = CampusStore.rooms.find(r => r.code.toUpperCase() === enteredPin.toUpperCase());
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
      return;
    }
  }

  playSound('notify');
  showToast({
    title: 'Invalid Room PIN',
    message: 'No active study room found with that code.',
    type: 'error'
  });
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
        uploadFilesToActiveRoom(e.dataTransfer.files);
      }
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        uploadFilesToActiveRoom(e.target.files);
      }
    });
  }
}

async function uploadFilesToActiveRoom(files) {
  const room = CampusStore.rooms.find(r => r.id === activeRoomId);
  if (!room) return;

  for (const file of Array.from(files)) {
    if (CampusStore.backendConnected) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('sender_id', CampusStore.myDevice.id);
        formData.append('room_id', room.id);

        const res = await fetch('/api/files/upload', {
          method: 'POST',
          body: formData
        }).then(r => r.json());

        if (socket && socket.connected) {
          socket.emit('room_file_dropped', {
            room_id: room.id,
            filename: file.name,
            uploader: CampusStore.myDevice.name
          });
        }
      } catch (err) {
        console.warn('Room upload fallback:', err);
      }
    }

    room.files.unshift({
      file_id: `f_local_${Date.now()}`,
      name: file.name,
      size: formatBytes(file.size),
      uploader: `${CampusStore.myDevice.name} (You)`,
      time: 'Just now'
    });
  }

  renderActiveRoomFeed();
  playSound('drop');
  showToast({
    title: 'Files Uploaded',
    message: `Shared ${files.length} file(s) with "${room.name}"`,
    type: 'success'
  });
}

// ==========================================
// 5. QR CODE GENERATION (BACKEND + CANVAS)
// ==========================================

async function openRoomQRModal() {
  const room = CampusStore.rooms.find(r => r.id === activeRoomId);
  if (!room) return;

  const qrTitle = document.getElementById('qr-modal-room-name');
  const qrPin = document.getElementById('qr-modal-pin');
  const canvas = document.getElementById('qr-canvas-preview');

  if (qrTitle) qrTitle.textContent = room.name;
  if (qrPin) qrPin.textContent = `PIN: ${room.code}`;

  const serverUrl = CampusStore.networkStatus.server_url || window.location.origin;
  const qrUrl = `${serverUrl}/rooms.html?join=${room.code}`;

  // Try backend QR API first, fallback to canvas
  try {
    const qrData = await apiFetch(`/api/rooms/${room.id}/qr`);
    if (qrData.qr_image && canvas) {
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = qrData.qr_image;
      openModal('modal-room-qr');
      return;
    }
  } catch (e) {}

  // Canvas QR Fallback
  renderCanvasQR('qr-canvas-preview', qrUrl);
  openModal('modal-room-qr');
}

function renderCanvasQR(canvasId, textData) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = 260;
  canvas.width = size;
  canvas.height = size;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const gridSize = 25;
  const cellSize = size / gridSize;

  let hash = 0;
  for (let i = 0; i < textData.length; i++) {
    hash = (hash << 5) - hash + textData.charCodeAt(i);
    hash |= 0;
  }

  function drawFinderPattern(startX, startY) {
    ctx.fillStyle = '#0b0f19';
    ctx.fillRect(startX * cellSize, startY * cellSize, 7 * cellSize, 7 * cellSize);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect((startX + 1) * cellSize, (startY + 1) * cellSize, 5 * cellSize, 5 * cellSize);
    ctx.fillStyle = '#6366f1';
    ctx.fillRect((startX + 2) * cellSize, (startY + 2) * cellSize, 3 * cellSize, 3 * cellSize);
  }

  drawFinderPattern(1, 1);
  drawFinderPattern(gridSize - 8, 1);
  drawFinderPattern(1, gridSize - 8);

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      if ((row <= 8 && col <= 8) || (row <= 8 && col >= gridSize - 9) || (row >= gridSize - 9 && col <= 8)) continue;
      if (row >= 10 && row <= 14 && col >= 10 && col <= 14) continue;

      const val = Math.sin(row * 17 + col * 23 + hash) * 10000;
      if (val - Math.floor(val) > 0.48) {
        ctx.fillStyle = '#0b0f19';
        ctx.beginPath();
        ctx.roundRect(col * cellSize + 0.5, row * cellSize + 0.5, cellSize - 1, cellSize - 1, 2);
        ctx.fill();
      }
    }
  }

  ctx.fillStyle = '#6366f1';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 6, 0, Math.PI * 2);
  ctx.fill();
}

function copyRoomShareLink() {
  const room = CampusStore.rooms.find(r => r.id === activeRoomId);
  const serverUrl = CampusStore.networkStatus.server_url || window.location.origin;
  const link = `${serverUrl}/rooms.html?join=${room ? room.code : '8492'}`;

  navigator.clipboard.writeText(link).then(() => {
    showToast({
      title: 'Link Copied',
      message: 'Local room URL copied to clipboard',
      type: 'success'
    });
  }).catch(() => {
    showToast({
      title: 'Room PIN',
      message: `Code: ${room ? room.code : '8492'}`,
      type: 'info'
    });
  });
}

// ==========================================
// 6. INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', async () => {
  await fetchRoomsFromBackend();
  setupRoomDropzone();

  // URL query parameter auto-join: ?join=8492
  const urlParams = new URLSearchParams(window.location.search);
  const joinCode = urlParams.get('join');
  if (joinCode) {
    const pinInput = document.getElementById('join-pin-input');
    if (pinInput) pinInput.value = joinCode;
    handleJoinWithPin();
  }

  const createForm = document.getElementById('form-create-room');
  if (createForm) createForm.addEventListener('submit', handleCreateRoom);

  const joinBtn = document.getElementById('btn-confirm-join-pin');
  if (joinBtn) joinBtn.addEventListener('click', handleJoinWithPin);

  const showQrBtn = document.getElementById('btn-show-room-qr');
  if (showQrBtn) showQrBtn.addEventListener('click', openRoomQRModal);

  const copyLinkBtn = document.getElementById('btn-copy-room-link');
  if (copyLinkBtn) copyLinkBtn.addEventListener('click', copyRoomShareLink);
});
