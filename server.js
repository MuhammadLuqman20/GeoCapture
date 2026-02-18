const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const mysql = require('mysql2/promise');

const app = express();
app.use(express.json());
app.use(express.static('public'));

// MySQL connection pool (use env variables for deployment)
const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'geo_user',
  password: process.env.DB_PASSWORD || 'strongpassword',
  database: process.env.DB_NAME || 'geocapture',
});

const upload = multer({ storage: multer.memoryStorage() });

// Get unique session ID
app.get('/session', (req, res) => {
  const sessionId = uuidv4();
  res.json({ sessionId });
});

// Handle video upload
app.post('/upload', upload.single('video'), async (req, res) => {
  try {
    const { sessionId, latitude, longitude, tapCount } = req.body;
    const userAgent = req.headers['user-agent'];

    // Save video
    const sessionFolder = path.join(__dirname, 'recs', sessionId);
    if (!fs.existsSync(sessionFolder))
      fs.mkdirSync(sessionFolder, { recursive: true });
    const videoPath = path.join(sessionFolder, 'recording.webm');
    fs.writeFileSync(videoPath, req.file.buffer);

    // Insert metadata into MySQL
    await db.execute(
      `INSERT INTO recordings
            (session_id, timestamp, user_agent, latitude, longitude, tap_count, file_path)
            VALUES (?, NOW(), ?, ?, ?, ?, ?)`,
      [
        sessionId,
        userAgent,
        latitude || null,
        longitude || null,
        tapCount || 0,
        videoPath,
      ],
    );

    res.send('Saved successfully');
  } catch (err) {
    console.error(err);
    res.status(500).send('Error saving recording');
  }
});

app.listen(3000, () => console.log('Server running on http://localhost:3000'));
