/**
 * CampusDrop - Transfers & Queue Hub Engine
 * Real-time simulated chunked upload/download progress, queue actions, history & analytics
 */

let historyFilter = 'all';
let searchQuery = '';
let transferTickerInterval = null;

// ==========================================
// 1. ACTIVE TRANSFERS RENDERING
// ==========================================

function renderActiveTransfers() {
  const container = document.getElementById('active-transfers-list');
  const emptyState = document.getElementById('active-empty-state');
  if (!container) return;

  container.innerHTML = '';
  const activeList = CampusStore.activeTransfers.filter(t => t.status !== 'completed');

  if (activeList.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
  } else {
    if (emptyState) emptyState.style.display = 'none';

    activeList.forEach(tx => {
      const percent = Math.min(100, Math.round((tx.transferred / tx.size) * 100));
      const isPaused = tx.status === 'paused';
      const card = document.createElement('div');
      card.className = 'transfer-card';
      card.id = `card-${tx.id}`;

      card.innerHTML = `
        <div class="transfer-card-header">
          <div class="transfer-file-meta">
            <div class="file-type-icon">
              ${getCategoryIcon(tx.type)}
            </div>
            <div>
              <div class="file-name">${tx.name}</div>
              <div class="file-submeta">
                <span>${tx.direction === 'sending' ? 'Sending to' : 'Receiving from'}: <strong>${tx.peer}</strong></span>
                <span>•</span>
                <span>${formatBytes(tx.size)}</span>
                <span>•</span>
                <span class="badge ${isPaused ? 'badge-warning' : 'badge-primary'}">${isPaused ? 'Paused' : 'Transferring'}</span>
              </div>
            </div>
          </div>
          <div class="transfer-actions">
            <button class="icon-btn" title="${isPaused ? 'Resume' : 'Pause'}" onclick="togglePauseTransfer('${tx.id}')">
              ${isPaused 
                ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>'
                : '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>'
              }
            </button>
            <button class="icon-btn" title="Cancel" style="color: var(--status-error);" onclick="cancelTransfer('${tx.id}')">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        </div>
        <div class="progress-container">
          <div class="progress-track">
            <div class="progress-fill" style="width: ${percent}%;"></div>
          </div>
          <div class="progress-info-row">
            <span>${formatBytes(tx.transferred)} of ${formatBytes(tx.size)} (${percent}%)</span>
            <span>${isPaused ? 'Paused' : `${formatSpeed(tx.speed)} • ~${tx.eta}s left`}</span>
          </div>
        </div>
      `;

      container.appendChild(card);
    });
  }

  updateNavBadge();
  updateStatsMetrics();
}

// ==========================================
// 2. SIMULATED TICKER ENGINE
// ==========================================

function startTransferEngine() {
  if (transferTickerInterval) clearInterval(transferTickerInterval);

  transferTickerInterval = setInterval(() => {
    let hasChanges = false;

    CampusStore.activeTransfers.forEach(tx => {
      if (tx.status === 'transferring') {
        // Chunk increment with realistic variance
        const deltaSec = 0.4;
        const variance = (Math.random() * 0.2) + 0.9; // 0.9x to 1.1x speed
        const currentSpeed = tx.speed * variance;
        const chunk = currentSpeed * deltaSec;

        tx.transferred += chunk;
        const remainingBytes = Math.max(0, tx.size - tx.transferred);
        tx.eta = Math.max(1, Math.ceil(remainingBytes / currentSpeed));

        if (tx.transferred >= tx.size) {
          tx.transferred = tx.size;
          tx.status = 'completed';

          // Move to history
          CampusStore.history.unshift({
            id: tx.id,
            name: tx.name,
            size: tx.size,
            type: tx.type,
            peer: tx.peer,
            direction: tx.direction,
            status: 'completed',
            date: 'Just now',
            hash: Math.random().toString(16).substring(2, 10) + Math.random().toString(16).substring(2, 10)
          });

          playSound('success');
          showToast({
            title: 'Transfer Completed!',
            message: `Successfully ${tx.direction === 'sending' ? 'sent' : 'received'} "${tx.name}"`,
            type: 'success'
          });
        }
        hasChanges = true;
      }
    });

    if (hasChanges) {
      renderActiveTransfers();
      renderHistoryTable();
    }
  }, 400);
}

// Toggle Pause / Resume
function togglePauseTransfer(txId) {
  const tx = CampusStore.activeTransfers.find(t => t.id === txId);
  if (tx) {
    tx.status = tx.status === 'paused' ? 'transferring' : 'paused';
    renderActiveTransfers();
    showToast({
      title: tx.status === 'paused' ? 'Transfer Paused' : 'Transfer Resumed',
      message: tx.name,
      type: 'info'
    });
  }
}

// Cancel Transfer
function cancelTransfer(txId) {
  const index = CampusStore.activeTransfers.findIndex(t => t.id === txId);
  if (index !== -1) {
    const name = CampusStore.activeTransfers[index].name;
    CampusStore.activeTransfers.splice(index, 1);
    renderActiveTransfers();
    showToast({
      title: 'Transfer Cancelled',
      message: name,
      type: 'warning'
    });
  }
}

// ==========================================
// 3. TRANSFER HISTORY & FILTERING
// ==========================================

function renderHistoryTable() {
  const tbody = document.getElementById('history-table-body');
  const countEl = document.getElementById('history-count');
  if (!tbody) return;

  const filtered = CampusStore.history.filter(item => {
    // Search query filter
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          item.peer.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    // Category filter
    if (historyFilter === 'all') return true;
    return item.type === historyFilter;
  });

  if (countEl) countEl.textContent = `${filtered.length} transfer(s)`;

  tbody.innerHTML = '';
  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
          No transfers found matching your filters.
        </td>
      </tr>
    `;
    return;
  }

  filtered.forEach(item => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div class="table-file-cell">
          <div style="color: var(--accent-primary);">${getCategoryIcon(item.type)}</div>
          <span>${item.name}</span>
        </div>
      </td>
      <td>${formatBytes(item.size)}</td>
      <td>
        <span class="table-device-tag">
          <span style="color: ${item.direction === 'sending' ? 'var(--status-info)' : 'var(--status-success)'};">
            ${item.direction === 'sending' ? '↑ To' : '↓ From'}
          </span>
          ${item.peer}
        </span>
      </td>
      <td>${item.date}</td>
      <td>
        <span class="badge badge-success">Completed</span>
      </td>
      <td style="text-align: right;">
        <button class="btn btn-sm btn-outline" style="padding: 0.3rem 0.65rem;" onclick="openFilePreviewModal('${item.id}')">
          Details
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function setupHistoryFilters() {
  const tabs = document.querySelectorAll('.category-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      historyFilter = tab.dataset.category || 'all';
      renderHistoryTable();
    });
  });

  const searchInput = document.getElementById('history-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderHistoryTable();
    });
  }
}

// ==========================================
// 4. FILE PREVIEW & INSPECTION MODAL
// ==========================================

function openFilePreviewModal(itemId) {
  const item = CampusStore.history.find(h => h.id === itemId) ||
               CampusStore.activeTransfers.find(t => t.id === itemId);
  if (!item) return;

  const titleEl = document.getElementById('preview-file-title');
  const sizeEl = document.getElementById('preview-file-size');
  const peerEl = document.getElementById('preview-peer-info');
  const hashEl = document.getElementById('preview-file-hash');
  const iconBox = document.getElementById('preview-icon-wrapper');

  if (titleEl) titleEl.textContent = item.name;
  if (sizeEl) sizeEl.textContent = formatBytes(item.size);
  if (peerEl) peerEl.textContent = `${item.direction === 'sending' ? 'Sent to' : 'Received from'} ${item.peer}`;
  if (hashEl) hashEl.textContent = item.hash || 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  if (iconBox) iconBox.innerHTML = getCategoryIcon(item.type);

  openModal('modal-file-preview');
}

// ==========================================
// 5. STATS & ANALYTICS CALCULATION
// ==========================================

function updateStatsMetrics() {
  const totalSharedEl = document.getElementById('stat-total-shared');
  const activeCountEl = document.getElementById('stat-active-count');
  const avgSpeedEl = document.getElementById('stat-avg-speed');
  const completedCountEl = document.getElementById('stat-completed-count');

  const totalBytes = CampusStore.history.reduce((acc, h) => acc + h.size, 0);
  const activeCount = CampusStore.activeTransfers.filter(t => t.status === 'transferring').length;

  if (totalSharedEl) totalSharedEl.textContent = formatBytes(totalBytes);
  if (activeCountEl) activeCountEl.textContent = activeCount;
  if (avgSpeedEl) avgSpeedEl.textContent = '34.2 MB/s';
  if (completedCountEl) completedCountEl.textContent = CampusStore.history.length;
}

// Clear History
function clearTransferHistory() {
  CampusStore.history = [];
  renderHistoryTable();
  updateStatsMetrics();
  showToast({
    title: 'History Cleared',
    message: 'Transfer history log has been cleared',
    type: 'info'
  });
}

// Export Log as JSON
function exportTransferLog() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(CampusStore.history, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `campusdrop_log_${new Date().toISOString().slice(0,10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  showToast({
    title: 'Log Exported',
    message: 'Transfer log JSON saved to downloads',
    type: 'success'
  });
}

// ==========================================
// 6. INITIALIZATION
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
  renderActiveTransfers();
  renderHistoryTable();
  setupHistoryFilters();
  startTransferEngine();

  const clearBtn = document.getElementById('btn-clear-history');
  if (clearBtn) clearBtn.addEventListener('click', clearTransferHistory);

  const exportBtn = document.getElementById('btn-export-log');
  if (exportBtn) exportBtn.addEventListener('click', exportTransferLog);
});
