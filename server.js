const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 5000;
const DB_FILE = path.join(__dirname, 'db.json');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize Local JSON File Database
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
}

// Pre-defined RFID Mappings (1 Faculty Mentor, 4 Student Drivers)
const USER_DB = {
  "8AB3C4D5": { name: "Dr. Enzo Ferrari", role: "faculty", subject: "Race Engineering 101" },
  "11223344": { name: "Lewis Hamilton", role: "student", subject: "" },
  "55667788": { name: "Max Verstappen", role: "student", subject: "" },
  "99AABBCC": { name: "Charles Leclerc", role: "student", subject: "" },
  "12345678": { name: "Lando Norris", role: "student", subject: "" }
};

// Session State
let activeSession = {
  active: false,
  teacher: null,
  subject: null,
  startTime: null
};

// Helper to load/save JSON logs
function readLogs() {
  try {
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
}

function writeLogs(logs) {
  fs.writeFileSync(DB_FILE, JSON.stringify(logs, null, 2));
}

// 1. API Scan endpoint from Raspberry Pi
app.post('/api/attendance', (req, res) => {
  const { uid } = req.body;

  if (!uid) {
    return res.status(400).json({ success: false, message: "Missing card UID." });
  }

  const queryUid = uid.toUpperCase();
  const user = USER_DB[queryUid];

  if (!user) {
    console.log(`⚠️ Unregistered Card Scanned: UID=${queryUid}`);
    return res.status(400).json({ 
      success: false, 
      status: "unregistered",
      message: `Card UID ${queryUid} is unregistered.` 
    });
  }

  const { name, role, subject } = user;

  // Handle Faculty Check-in
  if (role === 'faculty') {
    activeSession = {
      active: true,
      teacher: name,
      subject: subject,
      startTime: new Date()
    };
    console.log(`🔔 Session Host Checked In: Enzo Ferrari. Opened "${subject}"`);

    // Log faculty presence
    const logs = readLogs();
    const newLog = {
      id: Math.random().toString(36).substr(2, 9),
      uid: queryUid,
      name,
      role,
      subject,
      timestamp: new Date()
    };
    logs.push(newLog);
    writeLogs(logs);

    return res.status(200).json({
      success: true,
      message: `Session opened for ${subject}.`,
      role,
      session: activeSession
    });
  }

  // Handle Student Check-in
  if (role === 'student') {
    if (!activeSession.active) {
      console.log(`🛑 Blocked: Student check-in before faculty scan.`);
      return res.status(400).json({
        success: false,
        status: "inactive_session",
        message: "Attendance session is closed. Faculty must scan first."
      });
    }

    // Log student attendance
    const logs = readLogs();
    const newLog = {
      id: Math.random().toString(36).substr(2, 9),
      uid: queryUid,
      name,
      role,
      subject: activeSession.subject,
      timestamp: new Date()
    };
    logs.push(newLog);
    writeLogs(logs);

    console.log(`✅ Logged student check-in: ${name} inside ${activeSession.subject}`);

    return res.status(200).json({
      success: true,
      message: "Attendance recorded successfully.",
      role,
      record: newLog
    });
  }

  return res.status(400).json({ success: false, message: "Invalid user role." });
});

// 2. GET Current Session Status
app.get('/api/session/status', (req, res) => {
  res.status(200).json({ success: true, session: activeSession });
});

// 3. POST Close Session
app.post('/api/session/reset', (req, res) => {
  activeSession = {
    active: false,
    teacher: null,
    subject: null,
    startTime: null
  };
  console.log("🔄 Session closed by administrator.");
  res.status(200).json({ success: true, message: "Attendance session closed." });
});

// 4. GET All Logs
app.get('/api/attendance/logs', (req, res) => {
  const logs = readLogs();
  // Return sorted descending
  const sorted = logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  res.status(200).json({ success: true, logs: sorted });
});

// 5. POST Clear Logs
app.post('/api/attendance/clear', (req, res) => {
  writeLogs([]);
  console.log("🧹 Ledger logs wiped.");
  res.status(200).json({ success: true, message: "All logs cleared." });
});

app.listen(PORT, () => {
  console.log(`\n🚀 AttendSync API Server listening on port ${PORT}`);
  console.log(`👉 http://localhost:${PORT}\n`);
});
