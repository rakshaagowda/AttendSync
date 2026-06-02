// DOM References
const themeToggle = document.getElementById('themeToggle');
const liveIndicator = document.getElementById('liveIndicator');
const sessionBadge = document.getElementById('sessionBadge');
const subjectField = document.getElementById('subjectField').querySelector('.value');
const instructorField = document.getElementById('instructorField').querySelector('.value');
const startTimeField = document.getElementById('startTimeField').querySelector('.value');
const resetSessionBtn = document.getElementById('resetSessionBtn');
const clearLogsBtn = document.getElementById('clearLogsBtn');
const statsTotalScans = document.getElementById('statsTotalScans');
const statsStudents = document.getElementById('statsStudents');
const statsFaculty = document.getElementById('statsFaculty');
const dbLogCount = document.getElementById('dbLogCount');
const logsTableBody = document.getElementById('logsTableBody');
const noLogsPlaceholder = document.getElementById('noLogsPlaceholder');
const simCards = document.querySelectorAll('.sim-card');

// Initialization
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  // Perform first sync immediately
  syncData();
  // Poll data every 2 seconds
  setInterval(syncData, 2000);
});

// Sync data helper
async function syncData() {
  try {
    // 1. Sync Session
    const sessionRes = await fetch('/api/session/status');
    const sessionData = await sessionRes.json();
    if (sessionData.success) {
      updateSessionUI(sessionData.session);
    }
    
    // 2. Sync Logs
    const logsRes = await fetch('/api/attendance/logs');
    const logsData = await logsRes.json();
    if (logsData.success && logsData.logs) {
      updateLogsUI(logsData.logs);
    }
    
    setConnectionState(true);
  } catch (err) {
    console.error('Polling sync failure:', err);
    setConnectionState(false);
  }
}

function setConnectionState(isConnected) {
  if (isConnected) {
    liveIndicator.style.borderColor = 'var(--accent-green-glow)';
    liveIndicator.querySelector('.indicator-text').textContent = 'Live Connection Active';
  } else {
    liveIndicator.style.borderColor = 'var(--accent-red-glow)';
    liveIndicator.querySelector('.indicator-text').textContent = 'Connecting...';
  }
}

// Update Session Panel
function updateSessionUI(session) {
  if (session && session.active) {
    sessionBadge.textContent = 'Active';
    sessionBadge.className = 'badge active';
    
    subjectField.textContent = session.subject;
    subjectField.classList.remove('empty-state');
    
    instructorField.textContent = session.teacher;
    instructorField.classList.remove('empty-state');

    const formattedTime = new Date(session.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    startTimeField.textContent = formattedTime;
    startTimeField.classList.remove('empty-state');

    resetSessionBtn.removeAttribute('disabled');
  } else {
    sessionBadge.textContent = 'Closed';
    sessionBadge.className = 'badge inactive';
    
    subjectField.textContent = 'No Active Lecture';
    subjectField.classList.add('empty-state');
    
    instructorField.textContent = 'Waiting for Faculty Scan';
    instructorField.classList.add('empty-state');
    
    startTimeField.textContent = '--:--:--';
    startTimeField.classList.add('empty-state');

    resetSessionBtn.setAttribute('disabled', 'true');
  }
}

// Update Logs Panel & Recalculate Stats
function updateLogsUI(logs) {
  // Clear body
  logsTableBody.innerHTML = '';
  dbLogCount.textContent = `${logs.length} ${logs.length === 1 ? 'Entry' : 'Entries'} Recorded`;
  statsTotalScans.textContent = logs.length;

  if (logs.length === 0) {
    logsTableBody.appendChild(noLogsPlaceholder);
    statsStudents.textContent = 0;
    statsFaculty.textContent = 0;
    return;
  }

  let studentsCount = 0;
  let facultyCount = 0;
  const uniqueUids = new Set();

  logs.forEach(log => {
    const row = document.createElement('tr');
    
    if (log.role === 'faculty') {
      row.classList.add('faculty-row');
    }

    const timeStr = new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const badgeClass = log.role === 'faculty' ? 'badge-faculty' : 'badge-student';

    row.innerHTML = `
      <td>${timeStr}</td>
      <td class="row-uid">${log.uid}</td>
      <td class="row-name">${log.name}</td>
      <td><span class="row-role-badge ${badgeClass}">${log.role === 'faculty' ? 'Faculty' : 'Student'}</span></td>
      <td>${log.subject || '—'}</td>
      <td><span class="status-indicator-col status-success"><span class="status-dot"></span>Checked In</span></td>
    `;
    logsTableBody.appendChild(row);

    // Compute stats
    if (!uniqueUids.has(log.uid)) {
      uniqueUids.add(log.uid);
      if (log.role === 'student') studentsCount++;
      if (log.role === 'faculty') facultyCount++;
    }
  });

  statsStudents.textContent = studentsCount;
  statsFaculty.textContent = facultyCount;
}

// Setup Dashboard Control Triggers
function setupEventListeners() {
  // Theme Toggle Dark/Light Mode
  themeToggle.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    document.body.classList.toggle('light-mode', !isDark);
    themeToggle.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
  });

  // Reset Session
  resetSessionBtn.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to close this attendance session?')) return;
    try {
      const res = await fetch('/api/session/reset', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, 'success');
        syncData();
      }
    } catch (err) {
      showToast('Error resetting session.', 'error');
    }
  });

  // Clear Logs
  clearLogsBtn.addEventListener('click', async () => {
    if (!confirm('Wipe all logs from the database ledger?')) return;
    try {
      const res = await fetch('/api/attendance/clear', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, 'success');
        syncData();
      }
    } catch (err) {
      showToast('Error clearing logs.', 'error');
    }
  });

  // Simulation Card Deck Click triggers
  simCards.forEach(card => {
    card.addEventListener('click', async () => {
      const uid = card.getAttribute('data-uid');
      
      card.style.transform = 'scale(0.95)';
      setTimeout(() => card.style.transform = '', 100);

      try {
        const res = await fetch('/api/attendance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid })
        });
        const data = await res.json();
        
        if (res.status_code === 200 || res.status === 200 || data.success) {
          card.style.borderColor = 'var(--accent-green)';
          setTimeout(() => card.style.borderColor = '', 1000);
          showToast(data.message, 'success');
          syncData();
        } else {
          card.style.borderColor = 'var(--accent-red)';
          setTimeout(() => card.style.borderColor = '', 1000);
          showToast(data.message, 'error');
        }
      } catch (err) {
        showToast('Network error simulating scan.', 'error');
      }
    });
  });
}

// Simple Toast banner
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.style.position = 'fixed';
  toast.style.bottom = '20px';
  toast.style.right = '20px';
  toast.style.background = type === 'success' ? 'var(--accent-green)' : 'var(--accent-red)';
  toast.style.color = '#fff';
  toast.style.padding = '12px 24px';
  toast.style.borderRadius = '8px';
  toast.style.boxShadow = '0 8px 16px rgba(0,0,0,0.2)';
  toast.style.zIndex = '9999';
  toast.style.fontFamily = 'var(--font-body)';
  toast.style.fontSize = '0.85rem';
  toast.style.fontWeight = '600';
  toast.style.pointerEvents = 'none';
  toast.style.opacity = '0';
  toast.style.transform = 'translateY(20px)';
  toast.style.transition = 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
  
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  }, 10);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(20px)';
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 2500);
}
