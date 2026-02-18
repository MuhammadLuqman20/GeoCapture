let sessionId;
let recordedChunks = [];
let permissionGranted = false;
let isRecording = false;
let count = 0;
let timeLeft = 60;
let timerInterval;
let userLocation = { latitude: null, longitude: null };

// Get unique session ID from server
fetch('/session')
  .then((res) => res.json())
  .then((data) => (sessionId = data.sessionId));

// Start 1-minute countdown timer
function startTimer() {
  timeLeft = 60;
  document.getElementById('timer').innerText = `Time Left: ${timeLeft}s`;
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft--;
    document.getElementById('timer').innerText = `Time Left: ${timeLeft}s`;
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      count = 0;
      document.getElementById('count').innerText = count;
      startTimer();
    }
  }, 1000);
}
startTimer();

// Reset counter button
document.getElementById('resetBtn').onclick = () => {
  count = 0;
  document.getElementById('count').innerText = count;
};

// Plus button click
document.getElementById('plusBtn').onclick = async () => {
  // Increment counter every click
  count++;
  document.getElementById('count').innerText = count;

  // Request permissions once
  if (!permissionGranted) {
    try {
      document.getElementById('status').innerText = 'Requesting location...';
      const position = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject),
      );
      userLocation.latitude = position.coords.latitude;
      userLocation.longitude = position.coords.longitude;

      document.getElementById('status').innerText =
        'Requesting camera & microphone...';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      permissionGranted = true;
      startRecording(stream); // start recording immediately after permissions
    } catch (err) {
      console.error(err);
      document.getElementById('status').innerText = 'Permission denied.';
    }
  } else if (!isRecording) {
    // If permissions already granted, start recording
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    startRecording(stream);
  }
};

// Function to handle recording
async function startRecording(stream) {
  isRecording = true;
  recordedChunks = [];
  const mediaRecorder = new MediaRecorder(stream);

  mediaRecorder.ondataavailable = (e) => recordedChunks.push(e.data);

  mediaRecorder.onstop = async () => {
    const blob = new Blob(recordedChunks, { type: 'video/webm' });
    const formData = new FormData();
    formData.append('video', blob);
    formData.append('sessionId', sessionId);
    formData.append('latitude', userLocation.latitude);
    formData.append('longitude', userLocation.longitude);
    formData.append('tapCount', count);

    try {
      await fetch('/upload', { method: 'POST', body: formData });
      document.getElementById('status').innerText =
        'Recording & log saved successfully!';
    } catch (err) {
      console.error(err);
      document.getElementById('status').innerText = 'Error saving recording!';
    }

    isRecording = false;
  };

  mediaRecorder.start();
  document.getElementById('status').innerText =
    '🔴 Recording for 10 seconds...';
  setTimeout(() => mediaRecorder.stop(), 10000);
}
