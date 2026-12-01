// App State Variables
let drawHistory = [];
let undoStack = [];
let redoStack = [];
let currentLine = null;

let panOffset = { x: 0, y: 0 };
let prevPanMidpoint = null;

let currentColor = '#00f2fe'; // Default Neon Cyan
let currentBrushSize = 8;
let currentEraserSize = 40;

// 'idle' | 'draw' | 'pan' | 'color' | 'erase' | 'clear'
let activeMode = 'idle';
let pointerX = 0;
let pointerY = 0;
const SMOOTHNESS = 0.25; // Linear interpolation smoothness for cursor

// Hold-to-clear timing variables
let clearStartTime = null;
const CLEAR_DURATION = 1500; // 1.5 seconds

// Camera Background Effects
let currentCamEffect = 'none';
let lastHandLandmarks = null;
let lastHandResultsTime = 0;

// DOM Elements
const canvas = document.getElementById('drawing-canvas');
const ctx = canvas.getContext('2d');
const setupOverlay = document.getElementById('setup-overlay');
const startBtn = document.getElementById('start-btn');
const setupStatus = document.getElementById('setup-status');
const modeBadge = document.getElementById('mode-badge');
const modeText = document.getElementById('mode-text');
const activeColorPreview = document.getElementById('active-color-preview');
const activeSizeText = document.getElementById('active-size-text');

// Buttons
const btnUndo = document.getElementById('btn-undo');
const btnClear = document.getElementById('btn-clear');
const btnDownload = document.getElementById('btn-download');
const btnToggleGuide = document.getElementById('btn-toggle-guide');
const btnToggleCam = document.getElementById('btn-toggle-cam');
const gestureGuide = document.getElementById('gesture-guide');
const cameraCard = document.getElementById('camera-card');
const btnBgSettings = document.getElementById('btn-bg-settings');
const bgSelectorHUD = document.getElementById('bg-selector-hud');

// Camera Elements
const videoElement = document.getElementById('webcam');
const landmarkCanvas = document.getElementById('landmark-canvas');
const landmarkCtx = landmarkCanvas.getContext('2d');

// HUD Color Picker Elements
const colorPickerHUD = document.getElementById('color-picker-hud');
const colorCursor = document.getElementById('color-cursor');
const palettePreviewRow = document.getElementById('palette-preview-row');
const clearProgressOverlay = document.getElementById('clear-progress-overlay');
const progressRingBar = document.getElementById('progress-ring-bar');

// Palette Preset Colors
const presetColors = [
  '#00f2fe', // Neon Cyan
  '#38ef7d', // Emerald Green
  '#ff0844', // Neon Red
  '#f6d365', // Electric Yellow
  '#a18cd1', // Lavender Purple
  '#ff9a9e', // Soft Coral Pink
  '#ffffff'  // Pure White
];

// Initialize application
function init() {
  setupHighDPICanvas();
  createColorPalette();
  setupEventListeners();
  initMediaPipe();
}

// Ensure high-resolution drawing on high-DPI screens
function setupHighDPICanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  redraw();
}

window.addEventListener('resize', () => {
  const rect = canvas.getBoundingClientRect();
  // Preserve canvas pixels before resize
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvas.width;
  tempCanvas.height = canvas.height;
  const tempCtx = tempCanvas.getContext('2d');
  tempCtx.drawImage(canvas, 0, 0);

  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  
  redraw();
});

// Render Preset Color Circle buttons
function createColorPalette() {
  presetColors.forEach(color => {
    const circle = document.createElement('div');
    circle.className = 'palette-color';
    circle.style.backgroundColor = color;
    if (color === currentColor) circle.classList.add('active');
    
    circle.addEventListener('click', () => {
      updateColor(color);
    });
    palettePreviewRow.appendChild(circle);
  });
}

function updateColor(color) {
  currentColor = color;
  activeColorPreview.style.backgroundColor = color;
  activeColorPreview.style.boxShadow = `0 0 10px ${color}`;
  
  // Update palette active states
  document.querySelectorAll('.palette-color').forEach(btn => {
    if (btn.style.backgroundColor === hexToRgb(color) || btn.style.backgroundColor === color) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// Convert Hex to RGB format for CSS comparisons
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? `rgb(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)})` : hex;
}

// Undo/Redo States
function saveState() {
  undoStack.push(JSON.parse(JSON.stringify(drawHistory)));
  redoStack = []; // Clear redo
  if (undoStack.length > 40) undoStack.shift();
}

function undo() {
  if (undoStack.length > 0) {
    redoStack.push(JSON.parse(JSON.stringify(drawHistory)));
    drawHistory = undoStack.pop();
    redraw();
  }
}

// Clean redraw of the entire canvas from history
function redraw() {
  ctx.clearRect(0, 0, canvas.width / window.devicePixelRatio, canvas.height / window.devicePixelRatio);
  
  ctx.save();
  // Apply translation offset for panning
  ctx.translate(panOffset.x, panOffset.y);
  
  for (const line of drawHistory) {
    if (!line.points || line.points.length === 0) continue;
    
    ctx.beginPath();
    ctx.lineWidth = line.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    if (line.isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = line.color;
    }
    
    ctx.moveTo(line.points[0].x, line.points[0].y);
    for (let i = 1; i < line.points.length; i++) {
      ctx.lineTo(line.points[i].x, line.points[i].y);
    }
    ctx.stroke();
  }
  
  ctx.restore();
  
  // Render cursor overlays in screen coordinates
  if (pointerX && pointerY) {
    if (activeMode === 'draw') {
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, currentBrushSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = currentColor;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (activeMode === 'erase') {
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, currentEraserSize / 2, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (activeMode === 'pan') {
      // Hollow ring with target dot for hover/move mode
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 8, 0, Math.PI * 2);
      ctx.strokeStyle = '#00f2fe';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 2, 0, Math.PI * 2);
      ctx.fillStyle = '#00f2fe';
      ctx.fill();
    }
  }
}

// Set up UI Action Listeners
function setupEventListeners() {
  btnUndo.addEventListener('click', undo);
  
  btnClear.addEventListener('click', () => {
    saveState();
    drawHistory = [];
    panOffset = { x: 0, y: 0 };
    redraw();
  });
  
  btnDownload.addEventListener('click', () => {
    // Generate static image containing drawings on black background
    const saveCanvas = document.createElement('canvas');
    saveCanvas.width = canvas.width;
    saveCanvas.height = canvas.height;
    const saveCtx = saveCanvas.getContext('2d');
    
    // Draw solid dark background
    saveCtx.fillStyle = '#0b0f19';
    saveCtx.fillRect(0, 0, saveCanvas.width, saveCanvas.height);
    
    // Scale and draw canvas contents
    saveCtx.drawImage(canvas, 0, 0);
    
    const link = document.createElement('a');
    link.download = 'airdraw-masterpiece.png';
    link.href = saveCanvas.toDataURL('image/png');
    link.click();
  });
  
  btnToggleGuide.addEventListener('click', () => {
    gestureGuide.classList.toggle('hide');
    btnToggleGuide.classList.toggle('active');
  });
  
  btnToggleCam.addEventListener('click', () => {
    cameraCard.classList.toggle('collapsed');
    btnToggleCam.classList.toggle('active');
  });

  btnBgSettings.addEventListener('click', () => {
    bgSelectorHUD.classList.toggle('hide');
    btnBgSettings.classList.toggle('active');
    // Close other HUD panels if open
    colorPickerHUD.classList.add('hide');
  });

  // Background option buttons
  document.querySelectorAll('.bg-opt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.bg;
      
      // Remove active state from other buttons
      document.querySelectorAll('.bg-opt-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      // Remove previous body theme classes
      document.body.className = ''; 
      document.body.classList.add(`bg-theme-${theme}`);
      
      // Auto-adjust default drawing color if background is light/white
      if (theme === 'light') {
        if (currentColor === '#ffffff') {
          updateColor('#1f2937'); // Slate dark
        }
      } else {
        if (currentColor === '#1f2937') {
          updateColor('#00f2fe'); // Reset back to Neon Cyan
        }
      }
    });
  });

  // Camera feed background effects
  document.querySelectorAll('.cam-effect-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentCamEffect = btn.dataset.effect;
      // Update active state
      document.querySelectorAll('.cam-effect-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  startBtn.addEventListener('click', () => {
    setupOverlay.classList.add('fade-out');
    setTimeout(() => {
      setupOverlay.style.display = 'none';
    }, 500);
  });
}

// MediaPipe Hand Detection & Setup
let handsModel = null;
let cameraInstance = null;
let selfieSegmentationModel = null;

function initMediaPipe() {
  handsModel = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
  });

  handsModel.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.75,
    minTrackingConfidence: 0.75
  });

  handsModel.onResults(onHandResults);

  // Setup Selfie Segmentation
  selfieSegmentationModel = new SelfieSegmentation({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
  });

  selfieSegmentationModel.setOptions({
    modelSelection: 1
  });

  selfieSegmentationModel.onResults(onSegmentationResults);

  cameraInstance = new Camera(videoElement, {
    onFrame: async () => {
      const promises = [handsModel.send({ image: videoElement })];
      if (currentCamEffect !== 'none') {
        promises.push(selfieSegmentationModel.send({ image: videoElement }));
      }
      await Promise.all(promises);
    },
    width: 640,
    height: 480
  });

  cameraInstance.start()
    .then(() => {
      setupStatus.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#38ef7d" stroke-width="3" style="animation: float 2s infinite;"><polyline points="20 6 9 17 4 12"/></svg>
        <span style="color:#38ef7d; font-weight:600;">System ready! Camera connected.</span>
      `;
      startBtn.disabled = false;
    })
    .catch(err => {
      setupStatus.innerHTML = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ff0844" stroke-width="3"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <span style="color:#ff0844; font-weight:600;">Camera Permission Denied or Busy.</span>
      `;
      console.error("Camera connection failed:", err);
    });
}

// Core MediaPipe Results Callback Loop
function onHandResults(results) {
  let handDetected = false;
  
  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    handDetected = true;
    lastHandLandmarks = results.multiHandLandmarks[0];
    lastHandResultsTime = Date.now();
    const handedness = results.multiHandedness[0].label; // "Left" or "Right"
    
    // Draw raw mirrored camera and hands if background effects are off
    if (currentCamEffect === 'none') {
      if (landmarkCanvas.width !== videoElement.videoWidth) {
        landmarkCanvas.width = videoElement.videoWidth;
        landmarkCanvas.height = videoElement.videoHeight;
      }
      landmarkCtx.clearRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
      landmarkCtx.save();
      landmarkCtx.translate(landmarkCanvas.width, 0);
      landmarkCtx.scale(-1, 1);
      landmarkCtx.drawImage(results.image, 0, 0, landmarkCanvas.width, landmarkCanvas.height);
      drawConnectors(landmarkCtx, lastHandLandmarks, HAND_CONNECTIONS, { color: '#00f2fe', lineWidth: 2 });
      drawLandmarks(landmarkCtx, lastHandLandmarks, { color: '#ff0844', lineWidth: 1, radius: 2 });
      landmarkCtx.restore();
    }
    
    // Process gestures
    processGestures(lastHandLandmarks, handedness);
  } else {
    lastHandLandmarks = null;
    
    if (currentCamEffect === 'none') {
      if (landmarkCanvas.width !== videoElement.videoWidth) {
        landmarkCanvas.width = videoElement.videoWidth;
        landmarkCanvas.height = videoElement.videoHeight;
      }
      landmarkCtx.clearRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
      landmarkCtx.save();
      landmarkCtx.translate(landmarkCanvas.width, 0);
      landmarkCtx.scale(-1, 1);
      landmarkCtx.drawImage(results.image, 0, 0, landmarkCanvas.width, landmarkCanvas.height);
      landmarkCtx.restore();
    }
    
    // No hands detected
    handleNoHand();
  }
}

// Segmentation Callback for Background Blur & Custom Backgrounds
function onSegmentationResults(results) {
  if (currentCamEffect === 'none') return;

  // Sync landmark canvas resolution
  if (landmarkCanvas.width !== videoElement.videoWidth) {
    landmarkCanvas.width = videoElement.videoWidth;
    landmarkCanvas.height = videoElement.videoHeight;
  }

  landmarkCtx.clearRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
  landmarkCtx.save();
  
  // Mirror output coordinates
  landmarkCtx.translate(landmarkCanvas.width, 0);
  landmarkCtx.scale(-1, 1);

  // 1. Draw the segmentation mask
  landmarkCtx.drawImage(results.segmentationMask, 0, 0, landmarkCanvas.width, landmarkCanvas.height);

  // 2. Overlay the mirrored camera feed only inside the mask (the person)
  landmarkCtx.globalCompositeOperation = 'source-in';
  landmarkCtx.drawImage(results.image, 0, 0, landmarkCanvas.width, landmarkCanvas.height);

  // 3. Draw the background effect behind the person
  landmarkCtx.globalCompositeOperation = 'destination-over';

  if (currentCamEffect === 'blur') {
    landmarkCtx.filter = 'blur(10px)';
    landmarkCtx.drawImage(results.image, 0, 0, landmarkCanvas.width, landmarkCanvas.height);
    landmarkCtx.filter = 'none';
  } else if (currentCamEffect === 'black') {
    landmarkCtx.fillStyle = '#000000';
    landmarkCtx.fillRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
  } else if (currentCamEffect === 'gradient') {
    const grad = landmarkCtx.createLinearGradient(0, 0, landmarkCanvas.width, landmarkCanvas.height);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e1b4b');
    grad.addColorStop(1, '#2e1065');
    landmarkCtx.fillStyle = grad;
    landmarkCtx.fillRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
  } else if (currentCamEffect === 'galaxy') {
    // Starry dynamic background
    landmarkCtx.fillStyle = '#03001e';
    landmarkCtx.fillRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
    landmarkCtx.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) {
      let x = (Math.sin(i * 9876.54) * 0.5 + 0.5) * landmarkCanvas.width;
      let y = (Math.cos(i * 1234.56) * 0.5 + 0.5) * landmarkCanvas.height;
      let size = (Math.sin(i * 321.09) * 0.5 + 0.5) * 2 + 1;
      landmarkCtx.globalAlpha = 0.3 + 0.7 * (Math.sin(i + Date.now() * 0.002) * 0.5 + 0.5);
      landmarkCtx.beginPath();
      landmarkCtx.arc(x, y, size, 0, Math.PI * 2);
      landmarkCtx.fill();
    }
    landmarkCtx.globalAlpha = 1.0;
  } else if (currentCamEffect === 'neon') {
    // Tech glowing grid background
    landmarkCtx.fillStyle = '#06000c';
    landmarkCtx.fillRect(0, 0, landmarkCanvas.width, landmarkCanvas.height);
    
    landmarkCtx.strokeStyle = 'rgba(0, 242, 254, 0.12)';
    landmarkCtx.lineWidth = 1.5;
    const gridSize = 25;
    const offset = (Date.now() / 50) % gridSize;
    
    for (let x = offset; x < landmarkCanvas.width; x += gridSize) {
      landmarkCtx.beginPath();
      landmarkCtx.moveTo(x, 0);
      landmarkCtx.lineTo(x, landmarkCanvas.height);
      landmarkCtx.stroke();
    }
    for (let y = offset; y < landmarkCanvas.height; y += gridSize) {
      landmarkCtx.beginPath();
      landmarkCtx.moveTo(0, y);
      landmarkCtx.lineTo(landmarkCanvas.width, y);
      landmarkCtx.stroke();
    }
  }

  // Restore normal composite mode
  landmarkCtx.globalCompositeOperation = 'source-over';

  // 4. Draw Hand landmarks on top if detected recently
  if (lastHandLandmarks && (Date.now() - lastHandResultsTime < 150)) {
    drawConnectors(landmarkCtx, lastHandLandmarks, HAND_CONNECTIONS, { color: '#00f2fe', lineWidth: 2 });
    drawLandmarks(landmarkCtx, lastHandLandmarks, { color: '#ff0844', lineWidth: 1, radius: 2 });
  }

  landmarkCtx.restore();
}

// Analyze hand coordinates and classify gesture
function processGestures(landmarks, handedness) {
  // Check which fingers are extended
  // Index, Middle, Ring, Pinky: tip (y) is above PIP joint (y)
  const indexUp = landmarks[8].y < landmarks[6].y;
  const middleUp = landmarks[12].y < landmarks[10].y;
  const ringUp = landmarks[16].y < landmarks[14].y;
  const pinkyUp = landmarks[20].y < landmarks[18].y;

  // Thumb: compare tip x-coordinate to knuckle x-coordinate depending on hand label.
  // Because view is mirrored:
  // Labeled "Left" hand -> thumb tip is to the right of joint 3 (greater x)
  // Labeled "Right" hand -> thumb tip is to the left of joint 3 (lesser x)
  let thumbUp = false;
  if (handedness === 'Left') {
    thumbUp = landmarks[4].x > landmarks[3].x + 0.01;
  } else {
    thumbUp = landmarks[4].x < landmarks[3].x - 0.01;
  }

  // Track the smooth cursor position using Index finger tip (landmark 8)
  const targetX = (1 - landmarks[8].x) * canvas.clientWidth;
  const targetY = landmarks[8].y * canvas.clientHeight;

  if (pointerX === 0 && pointerY === 0) {
    pointerX = targetX;
    pointerY = targetY;
  } else {
    pointerX += (targetX - pointerX) * SMOOTHNESS;
    pointerY += (targetY - pointerY) * SMOOTHNESS;
  }

  // Map finger states to states strictly based on logical combinations
  let newMode = 'idle';
  if (indexUp && !middleUp && !ringUp && !pinkyUp) {
    // Only Index finger is up (Thumb can be up or down, e.g. pointing or L-shape)
    newMode = 'draw';
  } else if (indexUp && middleUp && !ringUp && !pinkyUp) {
    // Index and Middle are up (Thumb ignored)
    newMode = 'pan';
  } else if (indexUp && middleUp && ringUp && !pinkyUp) {
    // Index, Middle, and Ring are up (Thumb ignored)
    newMode = 'color';
  } else if (indexUp && middleUp && ringUp && pinkyUp) {
    // All 4 major fingers are up. We differentiate by thumb:
    // If thumb is extended or if the thumb tip y-coordinate is high, it is CLEAR.
    // Otherwise it is ERASER.
    const thumbExtended = thumbUp || (landmarks[4].y < landmarks[2].y);
    if (thumbExtended) {
      newMode = 'clear';
    } else {
      newMode = 'erase';
    }
  }

  setMode(newMode, landmarks);
}

// Mode Manager state machine
function setMode(mode, landmarks) {
  // Highlight active guide side-panel item
  updateGuideHighlight(mode);

  // If a hand gesture becomes active, close the background settings HUD to prevent overlap
  if (mode !== 'idle') {
    bgSelectorHUD.classList.add('hide');
    btnBgSettings.classList.remove('active');
  }

  // Transition cleanups
  if (activeMode !== 'clear' && mode === 'clear') {
    clearStartTime = Date.now();
    clearProgressOverlay.classList.remove('hide');
  }
  if (activeMode === 'clear' && mode !== 'clear') {
    clearProgressOverlay.classList.add('hide');
    clearStartTime = null;
  }
  if (activeMode === 'color' && mode !== 'color') {
    colorPickerHUD.classList.add('hide');
  }
  if (activeMode === 'pan' && mode !== 'pan') {
    prevPanMidpoint = null;
  }
  if ((activeMode === 'draw' || activeMode === 'erase') && mode !== 'draw' && mode !== 'erase') {
    currentLine = null;
  }

  // Set active mode class to HUD badge
  modeBadge.className = `mode-badge mode-${mode}`;
  activeMode = mode;

  // Execute mode actions
  switch (mode) {
    case 'draw':
      modeText.textContent = "Drawing Mode (1)";
      executeDrawGesture(false);
      break;
      
    case 'erase':
      modeText.textContent = "Eraser Mode (4)";
      executeDrawGesture(true);
      break;
      
    case 'pan':
      modeText.textContent = "Move Pointer (2)";
      // Hover mode - does not draw or pan canvas
      break;
      
    case 'color':
      modeText.textContent = "Color Selection (3)";
      executeColorGesture();
      break;
      
    case 'clear':
      modeText.textContent = "Hold to Clear (5)";
      executeClearGesture();
      break;
      
    default:
      modeText.textContent = "Idle (0)";
      break;
  }

  redraw();
}

function handleNoHand() {
  updateGuideHighlight('idle');
  
  if (activeMode === 'clear') {
    clearProgressOverlay.classList.add('hide');
    clearStartTime = null;
  }
  if (activeMode === 'color') {
    colorPickerHUD.classList.add('hide');
  }
  if (activeMode === 'pan') {
    prevPanMidpoint = null;
  }
  
  modeBadge.className = 'mode-badge mode-idle';
  modeText.textContent = "Detecting Hand...";
  activeMode = 'idle';
  currentLine = null;
  pointerX = 0;
  pointerY = 0;
  
  redraw();
}

// Drawing & Erasing path updates
function executeDrawGesture(isEraser) {
  // Convert current screen coordinates to world space coordinates
  const worldX = pointerX - panOffset.x;
  const worldY = pointerY - panOffset.y;

  if (!currentLine) {
    saveState();
    currentLine = {
      points: [{ x: worldX, y: worldY }],
      color: currentColor,
      width: isEraser ? currentEraserSize : currentBrushSize,
      isEraser: isEraser
    };
    drawHistory.push(currentLine);
  } else {
    currentLine.points.push({ x: worldX, y: worldY });
  }
}

// Mapped Horizontal Color Picker selection
function executeColorGesture() {
  colorPickerHUD.classList.remove('hide');
  
  // Clamp pointer position within screen width
  const ratio = Math.max(0, Math.min(1, pointerX / canvas.clientWidth));
  
  // Calculate Hue (0 - 360)
  const hue = Math.round(ratio * 360);
  const color = `hsl(${hue}, 100%, 50%)`;
  
  updateColor(color);
  
  // Set slider visual cursor position
  colorCursor.style.left = `${ratio * 100}%`;
}

// Clear countdown timer handling
function executeClearGesture() {
  if (!clearStartTime) return;
  
  const elapsed = Date.now() - clearStartTime;
  const progress = Math.min(elapsed / CLEAR_DURATION, 1);
  
  // Update UI Progress Circle Offset
  const circumference = 314.16; // 2 * PI * r(50)
  const strokeOffset = circumference * (1 - progress);
  progressRingBar.style.strokeDashoffset = strokeOffset;
  
  if (elapsed >= CLEAR_DURATION) {
    saveState();
    drawHistory = [];
    panOffset = { x: 0, y: 0 };
    clearStartTime = null;
    clearProgressOverlay.classList.add('hide');
    activeMode = 'idle';
    
    // Brief user feedback notice
    modeText.textContent = "Canvas Cleared!";
    setTimeout(() => {
      if (activeMode === 'idle') modeText.textContent = "Idle (0)";
    }, 1000);
  }
}

// Sync Sidebar HUD card highlighting
function updateGuideHighlight(mode) {
  document.querySelectorAll('.guide-item').forEach(item => {
    if (item.dataset.mode === mode) {
      item.classList.add('highlight');
    } else {
      item.classList.remove('highlight');
    }
  });
}

// Start core system
window.onload = init;
