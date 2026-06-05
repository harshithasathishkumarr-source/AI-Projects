import { GestureClassifier } from './classifier.js';
import { defaultTemplates } from './templates.js';

// --- UI Elements ---
const webcamElement = document.getElementById('webcam');
const canvasElement = document.getElementById('skeleton-canvas');
const canvasCtx = canvasElement.getContext('2d');
const loadingOverlay = document.getElementById('loading-overlay');
const cameraSelect = document.getElementById('camera-select');
const telemetryHand = document.getElementById('telemetry-hand');
const telemetryHandedness = document.getElementById('telemetry-handedness');
const fpsBadge = document.getElementById('fps-badge');
const detectedSignText = document.getElementById('detected-sign-text');
const ttsActiveIndicator = document.getElementById('tts-active-indicator');
const audioPulseRing = document.getElementById('audio-pulse-ring');
const stabilityBar = document.getElementById('stability-bar');
const stabilityPercentage = document.getElementById('stability-percentage');
const muteBtn = document.getElementById('mute-btn');
const voiceSelect = document.getElementById('voice-select');
const pitchSlider = document.getElementById('pitch-slider');
const pitchVal = document.getElementById('pitch-val');
const rateSlider = document.getElementById('rate-slider');
const rateVal = document.getElementById('rate-val');
const libraryCountText = document.getElementById('library-count-text');
const libraryList = document.getElementById('library-list');
const resetLibraryBtn = document.getElementById('reset-library-btn');
const startTrainingBtn = document.getElementById('start-training-btn');
const customSignNameInput = document.getElementById('custom-sign-name');
const consoleBody = document.getElementById('console-body');
const clearConsoleBtn = document.getElementById('clear-console-btn');
const trainingTimerOverlay = document.getElementById('training-timer-overlay');
const countdownProgressBar = document.getElementById('countdown-progress-bar');
const countdownValue = document.getElementById('countdown-value');
const tabButtons = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// --- State Variables ---
const classifier = new GestureClassifier();
let activeCamera = null;
let cameraHelper = null;
let lastFrameTime = performance.now();
let fpsCount = 0;
let fpsUpdateTimer = 0;

// Speech settings
let speechMuted = false;
let speechVoices = [];
let selectedVoiceName = '';
let speechPitch = 1.0;
let speechRate = 1.0;

// Recognition Stability State
let currentCandidateSign = '';
let stabilityStreak = 0;
const stabilityThreshold = 18; // consecutive matching frames to trigger speech (approx 600ms at 30 FPS)
let lastSpokenSign = '';
let textResetTimeout = null;

// Training Mode State
let isTrainingActive = false;
let trainingLabel = '';
let trainingRecordedFrames = []; // Buffer to store landmark lists during recording
let trainingTimer = null;
let countdownInterval = null;
let trainingHandedness = 'Right';

// --- Logger Function ---
function logToConsole(message, type = 'sys') {
  const timestamp = new Date().toLocaleTimeString();
  const line = document.createElement('div');
  line.className = 'console-line';
  
  let tag = '<span class="system-tag">[SYS]</span>';
  if (type === 'success') tag = '<span class="success-tag">[OK]</span>';
  if (type === 'warn') tag = '<span class="warn-tag">[WARN]</span>';
  if (type === 'audio') tag = '<span class="audio-tag">[TTS]</span>';

  line.innerHTML = `<span class="timestamp">[${timestamp}]</span> ${tag} ${message}`;
  consoleBody.appendChild(line);
  consoleBody.scrollTop = consoleBody.scrollHeight;
}

// --- Initialize Speech Synthesizer ---
function initSpeech() {
  if (!('speechSynthesis' in window)) {
    logToConsole('Web Speech Synthesis is not supported in this browser.', 'warn');
    ttsActiveIndicator.textContent = 'TTS OFFLINE';
    ttsActiveIndicator.style.borderColor = 'var(--neon-magenta)';
    return;
  }

  function loadVoices() {
    speechVoices = window.speechSynthesis.getVoices();
    voiceSelect.innerHTML = '';
    
    if (speechVoices.length === 0) {
      const opt = document.createElement('option');
      opt.textContent = 'No system voices found';
      voiceSelect.appendChild(opt);
      return;
    }

    // Populate select dropdown
    speechVoices.forEach(voice => {
      const option = document.createElement('option');
      option.value = voice.name;
      option.textContent = `${voice.name} (${voice.lang})`;
      
      // Default choice logic
      if (voice.default || voice.lang.startsWith('en')) {
        option.selected = true;
        selectedVoiceName = voice.name;
      }
      voiceSelect.appendChild(option);
    });

    logToConsole(`Loaded ${speechVoices.length} voice synthesizers.`, 'success');
  }

  loadVoices();
  // Chrome loads voices asynchronously
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  // Hook settings UI
  voiceSelect.addEventListener('change', (e) => {
    selectedVoiceName = e.target.value;
    logToConsole(`Voice set to: ${selectedVoiceName}`);
  });

  pitchSlider.addEventListener('input', (e) => {
    speechPitch = parseFloat(e.target.value);
    pitchVal.textContent = speechPitch.toFixed(1);
  });

  rateSlider.addEventListener('input', (e) => {
    speechRate = parseFloat(e.target.value);
    rateVal.textContent = speechRate.toFixed(1);
  });

  muteBtn.addEventListener('click', () => {
    speechMuted = !speechMuted;
    if (speechMuted) {
      muteBtn.classList.add('danger');
      document.querySelector('.mute-icon-unmuted').style.display = 'none';
      document.querySelector('.mute-icon-muted').style.display = 'block';
      logToConsole('Audio voice output MUTED.');
    } else {
      muteBtn.classList.remove('danger');
      document.querySelector('.mute-icon-unmuted').style.display = 'block';
      document.querySelector('.mute-icon-muted').style.display = 'none';
      logToConsole('Audio voice output UNMUTED.');
    }
  });
}

function speakText(text) {
  if (speechMuted || !('speechSynthesis' in window)) return;

  // Cancel any ongoing speaking to prevent speech overlap
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  
  // Find selected voice
  const activeVoice = speechVoices.find(v => v.name === selectedVoiceName);
  if (activeVoice) utterance.voice = activeVoice;

  utterance.pitch = speechPitch;
  utterance.rate = speechRate;

  // Pulse animation events
  utterance.onstart = () => {
    audioPulseRing.classList.add('speaking');
  };
  utterance.onend = () => {
    audioPulseRing.classList.remove('speaking');
  };
  utterance.onerror = () => {
    audioPulseRing.classList.remove('speaking');
  };

  window.speechSynthesis.speak(utterance);
  logToConsole(`Synthesized: "${text}"`, 'audio');
}

// --- Load Sign Library UI ---
function updateLibraryUI() {
  libraryList.innerHTML = '';
  
  const systemSigns = [
    "Hello", "Thank You", "Yes", "No", 
    "How are you?", "I am fine", 
    "Nice to meet you", "I Love You", 
    "Goodbye", "Help", "Victory"
  ];
  const totalCount = systemSigns.length + classifier.templates.length;
  libraryCountText.textContent = `${totalCount} SIGNS REGISTERED`;

  // Render system default rule-based signs
  systemSigns.forEach(name => {
    const li = document.createElement('li');
    li.className = 'library-item';
    li.innerHTML = `
      <div class="item-left">
        <span class="item-badge sys">SYS</span>
        <span class="item-name">${name}</span>
      </div>
      <span class="telemetry-label" style="font-size:0.6rem; color:var(--text-muted)">ACTIVE (RULE)</span>
    `;
    libraryList.appendChild(li);
  });

  // Render custom signs
  classifier.templates.forEach(template => {
    const li = document.createElement('li');
    li.className = 'library-item';

    li.innerHTML = `
      <div class="item-left">
        <span class="item-badge custom">USR</span>
        <span class="item-name">${template.name}</span>
      </div>
      <button class="cyber-button danger small delete-sign-btn" data-name="${template.name}">DELETE</button>
    `;

    // Hook delete button
    li.querySelector('.delete-sign-btn').addEventListener('click', (e) => {
      const name = e.target.getAttribute('data-name');
      classifier.removeTemplate(name);
      logToConsole(`Removed custom sign from library: ${name}`, 'warn');
      updateLibraryUI();
    });

    libraryList.appendChild(li);
  });
}

// --- Tab Switching Logic ---
tabButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    tabButtons.forEach(b => b.classList.remove('active'));
    tabContents.forEach(c => c.classList.remove('active'));

    btn.classList.add('active');
    const tabId = btn.getAttribute('data-tab');
    document.getElementById(tabId).classList.add('active');
  });
});

// --- Custom Hand Skeleton Rendering (Cyberpunk Glow Style) ---
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17]             // Palm base
];

function drawSkeleton(landmarks) {
  const width = canvasElement.width;
  const height = canvasElement.height;

  // Connection Lines (Neon Purple Glow)
  canvasCtx.lineWidth = 4;
  canvasCtx.strokeStyle = 'rgba(157, 80, 187, 0.85)';
  canvasCtx.shadowColor = 'rgba(157, 80, 187, 0.9)';
  canvasCtx.shadowBlur = 10;
  
  HAND_CONNECTIONS.forEach(([startIdx, endIdx]) => {
    const pt1 = landmarks[startIdx];
    const pt2 = landmarks[endIdx];

    canvasCtx.beginPath();
    canvasCtx.moveTo(pt1.x * width, pt1.y * height);
    canvasCtx.lineTo(pt2.x * width, pt2.y * height);
    canvasCtx.stroke();
  });

  // Joints (Neon Cyan Dots)
  canvasCtx.shadowBlur = 8;
  canvasCtx.shadowColor = 'rgba(0, 242, 254, 0.9)';
  canvasCtx.fillStyle = 'var(--neon-cyan)';

  for (let i = 0; i < landmarks.length; i++) {
    const pt = landmarks[i];
    canvasCtx.beginPath();
    // Make fingertips slightly larger
    const radius = [4, 8, 12, 16, 20].includes(i) ? 6 : 4;
    canvasCtx.arc(pt.x * width, pt.y * height, radius, 0, 2 * Math.PI);
    canvasCtx.fill();
  }

  // Reset shadow for subsequent drawing
  canvasCtx.shadowBlur = 0;
}

// --- Main MediaPipe Hand Tracking Results Callback ---
function onHandTrackingResults(results) {
  try {
    // Clear Canvas
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

    // Calculate Frame Rate
    const now = performance.now();
    fpsCount++;
    if (now - lastFrameTime >= 1000) {
      fpsBadge.textContent = `${fpsCount} FPS`;
      fpsCount = 0;
      lastFrameTime = now;
    }

    // Handle Detections
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const landmarks = results.multiHandLandmarks[0];
      const handedness = results.multiHandedness[0].label; // "Left" or "Right"
      
      // Draw skeletal mesh overlay
      drawSkeleton(landmarks);

      // Update Telemetry Panel Handedness
      telemetryHandedness.textContent = handedness.toUpperCase();

      // 1. Training Mode Execution
      if (isTrainingActive) {
        telemetryHand.textContent = 'RECORDING...';
        telemetryHand.className = 'telemetry-val text-neon';
        trainingHandedness = handedness;
        // Deep clone landmarks to prevent reference mutation by MediaPipe loop
        trainingRecordedFrames.push(JSON.parse(JSON.stringify(landmarks)));
        return;
      }

      // 2. Real-time Real Sign Recognition (Analyzer Mode)
      // Pass 0.75 as the threshold
      const match = classifier.classify(landmarks, handedness, 0.75);
      const smoothed = classifier.smoothPrediction(match);

      if (match && match.name !== 'None') {
        telemetryHand.textContent = `MATCH: ${match.name.toUpperCase()} (${match.distance.toFixed(2)})`;
        telemetryHand.className = 'telemetry-val text-neon';
      } else if (match && match.closest) {
        telemetryHand.textContent = `NEAR: ${match.closest.toUpperCase()} (${match.distance.toFixed(2)})`;
        telemetryHand.className = 'telemetry-val';
      } else {
        telemetryHand.textContent = 'DETECTED';
        telemetryHand.className = 'telemetry-val text-neon';
      }

      if (smoothed) {
        const matchedName = smoothed.name;
        detectedSignText.textContent = matchedName.toUpperCase();
        detectedSignText.style.color = 'var(--neon-cyan)';
        detectedSignText.style.textShadow = '0 0 15px rgba(0, 242, 254, 0.4)';

        // Clear any pending clear timeouts since we are tracking
        if (textResetTimeout) {
          clearTimeout(textResetTimeout);
          textResetTimeout = null;
        }

        // Stability Streak Logic
        if (matchedName === currentCandidateSign) {
          stabilityStreak = Math.min(stabilityThreshold, stabilityStreak + 1);
        } else {
          currentCandidateSign = matchedName;
          stabilityStreak = 0;
        }

        // Update progress HUD gauge
        const percent = Math.round((stabilityStreak / stabilityThreshold) * 100);
        stabilityBar.style.width = `${percent}%`;
        stabilityPercentage.textContent = `${percent}%`;

        // Trigger Text-to-Speech once threshold reached
        if (stabilityStreak >= stabilityThreshold && matchedName !== lastSpokenSign) {
          speakText(matchedName);
          lastSpokenSign = matchedName;
        }
      } else {
        // Unstable recognition
        stabilityStreak = Math.max(0, stabilityStreak - 1);
        const percent = Math.round((stabilityStreak / stabilityThreshold) * 100);
        stabilityBar.style.width = `${percent}%`;
        stabilityPercentage.textContent = `${percent}%`;
        
        // If we don't recognize anything, don't clear instantly (avoid flickering UI)
        if (!textResetTimeout && detectedSignText.textContent !== 'WAITING...') {
          textResetTimeout = setTimeout(() => {
            detectedSignText.textContent = 'WAITING...';
            detectedSignText.style.color = 'var(--text-muted)';
            detectedSignText.style.textShadow = 'none';
            currentCandidateSign = '';
            lastSpokenSign = '';
          }, 1200);
        }
      }

    } else {
      // No hands in frame
      telemetryHand.textContent = 'NONE';
      telemetryHand.className = 'telemetry-val';
      telemetryHandedness.textContent = '-';

      stabilityStreak = Math.max(0, stabilityStreak - 2);
      const percent = Math.round((stabilityStreak / stabilityThreshold) * 100);
      stabilityBar.style.width = `${percent}%`;
      stabilityPercentage.textContent = `${percent}%`;

      if (!textResetTimeout && detectedSignText.textContent !== 'WAITING...') {
        textResetTimeout = setTimeout(() => {
          detectedSignText.textContent = 'WAITING...';
          detectedSignText.style.color = 'var(--text-muted)';
          detectedSignText.style.textShadow = 'none';
          currentCandidateSign = '';
          lastSpokenSign = '';
        }, 1000);
      }
    }
  } catch (error) {
    console.error("Error in hand tracking logic:", error);
    logToConsole(`Logic Error: ${error.message}`, 'warn');
  }
}

// --- Custom Sign Training Process ---
function startCustomSignTraining(label) {
  isTrainingActive = true;
  trainingLabel = label;
  trainingRecordedFrames = [];
  
  // Show training circular countdown overlay
  trainingTimerOverlay.style.display = 'flex';
  document.getElementById('webcam-card').classList.add('active-recording');
  
  logToConsole(`Training custom sign initialized: "${label}"`);
  
  let count = 3;
  countdownValue.textContent = count;
  countdownProgressBar.style.strokeDashoffset = '0';
  
  // Interval for 3, 2, 1 countdown tick
  countdownInterval = setInterval(() => {
    count--;
    countdownValue.textContent = count;
    // Animate progress bar ring
    const offset = 283 - (283 * (3 - count) / 3);
    countdownProgressBar.style.strokeDashoffset = offset;

    if (count <= 0) {
      clearInterval(countdownInterval);
    }
  }, 1000);

  // Stop recording after 3 seconds
  trainingTimer = setTimeout(() => {
    clearInterval(countdownInterval);
    isTrainingActive = false;
    trainingTimerOverlay.style.display = 'none';
    document.getElementById('webcam-card').classList.remove('active-recording');

    saveTrainedGesture();
  }, 3100);
}

function saveTrainedGesture() {
  if (trainingRecordedFrames.length === 0) {
    logToConsole(`Failed to record custom sign "${trainingLabel}": No hand landmarks detected.`, 'warn');
    alert(`Training failed! Please ensure your hand is visible in the webcam view during recording.`);
    return;
  }

  logToConsole(`Recorded ${trainingRecordedFrames.length} frames for sign "${trainingLabel}". Processing...`);

  // Average the hand landmark coordinates over the recorded frames to filter noise
  const numLandmarks = 21;
  const averagedLandmarks = [];
  
  for (let i = 0; i < numLandmarks; i++) {
    let sumX = 0, sumY = 0, sumZ = 0;
    
    trainingRecordedFrames.forEach(frame => {
      sumX += frame[i].x;
      sumY += frame[i].y;
      sumZ += frame[i].z;
    });

    averagedLandmarks.push({
      x: sumX / trainingRecordedFrames.length,
      y: sumY / trainingRecordedFrames.length,
      z: sumZ / trainingRecordedFrames.length
    });
  }

  // Register in classifier
  const success = classifier.addTemplate(trainingLabel, averagedLandmarks, trainingHandedness);
  if (success) {
    logToConsole(`Custom sign model built successfully: "${trainingLabel}" (${trainingHandedness})`, 'success');
    updateLibraryUI();
    
    // Switch tab back to library to view newly created sign
    document.querySelector('[data-tab="tab-library"]').click();
  } else {
    logToConsole(`Failed to build model for sign: "${trainingLabel}"`, 'warn');
  }

  // Clean form
  customSignNameInput.value = '';
}

// --- Initialize Webcam & MediaPipe Camera Helper ---
async function initCamera() {
  // Sync Canvas dimensions
  canvasElement.width = webcamElement.clientWidth || 640;
  canvasElement.height = webcamElement.clientHeight || 480;

  // Find camera inputs
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(device => device.kind === 'videoinput');
    
    cameraSelect.innerHTML = '';
    if (videoDevices.length === 0) {
      const option = document.createElement('option');
      option.textContent = 'No webcam found';
      cameraSelect.appendChild(option);
      return;
    }

    videoDevices.forEach(device => {
      const option = document.createElement('option');
      option.value = device.deviceId;
      option.textContent = device.label || `Camera ${cameraSelect.length + 1}`;
      cameraSelect.appendChild(option);
    });

    cameraSelect.addEventListener('change', (e) => {
      switchCamera(e.target.value);
    });

    // Start default camera
    await switchCamera(videoDevices[0].deviceId);
  } catch (error) {
    logToConsole(`Webcam access error: ${error.message}`, 'warn');
    loadingOverlay.innerHTML = `<p style="color:var(--neon-magenta)">CAMERA ERROR: ACCESS DENIED</p>`;
  }
}

async function switchCamera(deviceId) {
  if (cameraHelper) {
    await cameraHelper.stop();
  }

  activeCamera = deviceId;
  
  // MediaPipe hands loader
  const hands = new window.Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6
  });

  hands.onResults(onHandTrackingResults);

  cameraHelper = new window.Camera(webcamElement, {
    onFrame: async () => {
      await hands.send({ image: webcamElement });
    },
    width: 640,
    height: 480,
    deviceId: deviceId
  });

  try {
    await cameraHelper.start();
    // Hide loader overlay
    loadingOverlay.style.opacity = '0';
    setTimeout(() => { loadingOverlay.style.display = 'none'; }, 500);
    
    document.getElementById('camera-status-dot').className = 'status-dot pulsing';
    logToConsole(`Switched camera stream: ${deviceId.substring(0, 8)}...`);
  } catch (e) {
    logToConsole(`Camera stream start failed: ${e.message}`, 'warn');
  }
}

// --- Window Resize Canvas Sync ---
window.addEventListener('resize', () => {
  canvasElement.width = webcamElement.clientWidth;
  canvasElement.height = webcamElement.clientHeight;
});

// --- Bootstrapper / Initialization ---
window.addEventListener('DOMContentLoaded', () => {
  // Load templates inside Classifier
  classifier.loadTemplates(defaultTemplates);
  
  // Update library interface
  updateLibraryUI();
  
  // Load TTS speech engine
  initSpeech();
  
  // Start Camera
  initCamera();

  // Reset Library Btn Hook
  resetLibraryBtn.addEventListener('click', () => {
    if (confirm("Reset library? This will delete all custom recorded gestures.")) {
      classifier.resetToDefaults(defaultTemplates);
      updateLibraryUI();
      logToConsole("Library templates reset to system defaults.", 'warn');
    }
  });

  // Trainer Submission Hook
  document.getElementById('training-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = customSignNameInput.value.trim();
    if (!name) return;
    
    // Check duplicate
    if (defaultTemplates.some(t => t.name.toLowerCase() === name.toLowerCase())) {
      alert("This is a reserved system sign. Please choose another name.");
      return;
    }

    startCustomSignTraining(name);
  });

  // Clear log console hook
  clearConsoleBtn.addEventListener('click', () => {
    consoleBody.innerHTML = '';
    logToConsole("Console cleared.");
  });
});
