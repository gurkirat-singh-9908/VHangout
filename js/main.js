import * as THREE from 'three';
import { COAT_COLORS, DRINK_MENU, BARTENDER_LINES, TELEPORT_SPOTS, ROOM } from './config.js';
import { buildCafeScene } from './scene.js';
import { StickmanAvatar } from './stickman.js';
import { JazzAudioEngine } from './audio.js';
import { MultiplayerManager } from './multiplayer.js';

// === STATE ===
let renderer, scene, camera;
let cafe;
let localAvatar;
let localStream = null;
let camEnabled = true;
let micEnabled = true;
let selectedCoat = COAT_COLORS[0];
let jazz = new JazzAudioEngine();
let mp = null;
let remotePeers = new Map(); // id -> { avatar, videoEl }

// Camera & movement state
let yaw = Math.PI; // looking North toward bar & booths from entrance
let pitch = 0.2;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let firstPerson = false;
const keys = {};

// Player state
let playerPos = new THREE.Vector3(0.6, 0, 8.6);
let playerRotY = Math.PI;
let currentSeat = null;
let currentDrink = null;

// Vintage indie motion feel (default ON ~100ms stepped update, matching user request for non-ultra-smooth windier graphics)
let vintageMotion = true;
let motionAccumulator = 0;
const VINTAGE_STEP_SECONDS = 0.1; // 100ms delay/step feel

// Screen sharing state
let screenShareStream = null;
let screenVideoEl = null;
let screenVideoTex = null;

// Speaking detector
let micAnalyser = null;
let micData = null;

// UI Elements
const el = (id) => document.getElementById(id);

function getRoomCodeFromUrl() {
  const hash = window.location.hash || '';
  const m = hash.match(/room=([A-Za-z0-9-]+)/i);
  if (m) return m[1].toUpperCase();
  return 'CAFE-' + Math.floor(1000 + Math.random() * 9000);
}

// === ENTRY SETUP ===
function initEntryUI() {
  const swatches = el('color-swatches');
  COAT_COLORS.forEach((c, idx) => {
    const d = document.createElement('div');
    d.className = 'swatch' + (idx === 0 ? ' active' : '');
    d.style.background = c;
    d.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
      d.classList.add('active');
      selectedCoat = c;
    });
    swatches.appendChild(d);
  });

  el('room-input').value = getRoomCodeFromUrl();

  el('entry-cam-btn').addEventListener('click', (e) => {
    camEnabled = !camEnabled;
    const btn = e.currentTarget;
    btn.classList.toggle('active', camEnabled);
    btn.innerHTML = `<span class="dot"></span> Camera ${camEnabled ? 'On' : 'Off'}`;
  });

  el('entry-mic-btn').addEventListener('click', (e) => {
    micEnabled = !micEnabled;
    const btn = e.currentTarget;
    btn.classList.toggle('active', micEnabled);
    btn.innerHTML = `<span class="dot"></span> Mic ${micEnabled ? 'On' : 'Off'}`;
  });

  el('enter-btn').addEventListener('click', enterCafe);
}

// === INIT THREE.JS ===
function initThree() {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  el('canvas-container').appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);

  cafe = buildCafeScene(scene);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// === MEDIA (CAMERA + MIC) ===
async function setupLocalMedia() {
  if (!camEnabled && !micEnabled) return null;
  if (!navigator.mediaDevices?.getUserMedia) return null;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: camEnabled ? { width: { ideal: 320 }, height: { ideal: 320 }, facingMode: 'user' } : false,
      audio: micEnabled,
    });
    localStream = stream;

    const selfVid = el('self-video');
    selfVid.srcObject = stream;
    if (stream.getVideoTracks().length > 0 && camEnabled) {
      el('self-pip').classList.remove('hidden');
      await selfVid.play().catch(() => {});
      localAvatar.attachVideoElement(selfVid);
    }

    if (stream.getAudioTracks().length > 0) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const src = ctx.createMediaStreamSource(stream);
        micAnalyser = ctx.createAnalyser();
        micAnalyser.fftSize = 256;
        src.connect(micAnalyser);
        micData = new Uint8Array(micAnalyser.frequencyBinCount);
      } catch {}
    }
    return stream;
  } catch (err) {
    console.warn('Camera/Mic permission declined or unavailable:', err);
    camEnabled = false;
    micEnabled = false;
    return null;
  }
}

function updateDockMediaButtons() {
  const camBtn = el('cam-toggle-btn');
  const micBtn = el('mic-toggle-btn');
  camBtn.classList.toggle('off', !camEnabled);
  camBtn.textContent = camEnabled ? 'Cam' : 'Cam Off';
  micBtn.classList.toggle('off', !micEnabled);
  micBtn.textContent = micEnabled ? 'Mic' : 'Mic Off';
}

// === ENTER CAFE ===
async function enterCafe() {
  const name = (el('player-name').value || '').trim() || 'Guest';
  const roomCode = (el('room-input').value || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'CAFE-1001';
  window.location.hash = `room=${roomCode}`;

  el('entry-modal').classList.add('hidden');
  el('hud').classList.remove('hidden');
  el('pip-label').textContent = name;
  el('room-status').textContent = `Room: ${roomCode} • 1 online`;

  localAvatar = new StickmanAvatar({ id: 'local', name, color: selectedCoat });
  localAvatar.group.position.copy(playerPos);
  localAvatar.group.rotation.y = playerRotY;
  scene.add(localAvatar.group);

  // Give player a starter coffee or welcome message from Arthur
  showBartenderToast(`Welcome to Velvet Roast, ${name}. Come grab a coffee or beer at the bar, or click any booth to sit.`);
  addChatMessage({ system: true, text: `You joined room ${roomCode}. Click "Invite Friend" to share the link.` });

  await setupLocalMedia();
  updateDockMediaButtons();

  // Start slow-paced jazz cafe music on user interaction
  jazz.start();

  // Initialize PeerJS P2P Multiplayer
  mp = new MultiplayerManager({
    roomCode,
    profile: { name, color: selectedCoat },
    onPeerState: handleRemoteState,
    onPeerStream: handleRemoteStream,
    onPeerLeave: handleRemoteLeave,
    onChat: addChatMessage,
    onStatus: (text) => (el('room-status').textContent = text),
  });
  mp.start(localStream);

  // Broadcast state periodically
  setInterval(() => {
    if (!mp || !localAvatar) return;
    mp.broadcastState({
      name: localAvatar.name,
      color: localAvatar.color,
      x: playerPos.x,
      y: playerPos.y,
      z: playerPos.z,
      rotY: playerRotY,
      seated: localAvatar.seated,
      walking: localAvatar.walking,
      sipping: localAvatar.sipping,
      speaking: localAvatar.speaking,
      drink: currentDrink,
    });
  }, 110);
}

// === MULTIPLAYER HANDLERS ===
function handleRemoteState(peerId, st) {
  let entry = remotePeers.get(peerId);
  if (!entry) {
    const avatar = new StickmanAvatar({ id: peerId, name: st.name || 'Friend', color: st.color || '#8c4a2f' });
    scene.add(avatar.group);
    entry = { avatar, videoEl: null };
    remotePeers.set(peerId, entry);
  }
  const av = entry.avatar;
  if (st.name && st.name !== av.name) av.setName(st.name);
  av.group.position.set(st.x, st.y, st.z);
  av.group.rotation.y = st.rotY;
  av.seated = !!st.seated;
  av.walking = !!st.walking;
  av.sipping = !!st.sipping;
  av.setSpeaking(!!st.speaking);
  if (JSON.stringify(st.drink) !== JSON.stringify(av.drink)) {
    av.setDrink(st.drink || null);
  }
}

function handleRemoteStream(peerId, stream) {
  let entry = remotePeers.get(peerId);
  if (!entry) {
    const avatar = new StickmanAvatar({ id: peerId, name: 'Friend', color: '#8c4a2f' });
    scene.add(avatar.group);
    entry = { avatar, videoEl: null };
    remotePeers.set(peerId, entry);
  }
  const videoEl = document.createElement('video');
  videoEl.autoplay = true;
  videoEl.playsInline = true;
  videoEl.srcObject = stream;
  el('remote-videos').appendChild(videoEl);
  videoEl.play().catch(() => {});
  entry.videoEl = videoEl;
  if (stream.getVideoTracks().length > 0) {
    entry.avatar.attachVideoElement(videoEl);
  }
}

function handleRemoteLeave(peerId) {
  const entry = remotePeers.get(peerId);
  if (!entry) return;
  scene.remove(entry.avatar.group);
  if (entry.videoEl) entry.videoEl.remove();
  remotePeers.delete(peerId);
  addChatMessage({ system: true, text: 'A friend left the cafe.' });
}

// === MENU / BARTENDER ===
let toastTimeout = null;
function showBartenderToast(msg) {
  el('bartender-toast-msg').textContent = msg;
  el('bartender-toast').classList.remove('hidden');
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el('bartender-toast').classList.add('hidden'), 5200);
}

function renderDrinkMenu(category = 'coffee') {
  const wrap = el('menu-items');
  wrap.innerHTML = '';
  const items = DRINK_MENU[category] || [];
  items.forEach((item) => {
    const div = document.createElement('div');
    div.className = 'menu-item';
    div.innerHTML = `
      <div>
        <div class="menu-item-name">${item.name}</div>
        <div class="menu-item-desc">${item.desc}</div>
      </div>
      <div class="menu-item-price">${item.price}</div>
    `;
    div.addEventListener('click', () => orderDrink(item));
    wrap.appendChild(div);
  });
}

function orderDrink(item) {
  currentDrink = item;
  if (localAvatar) {
    localAvatar.setDrink(item);
    localAvatar.triggerSip();
  }
  jazz.playDrinkServeSound();
  const line = BARTENDER_LINES[Math.floor(Math.random() * BARTENDER_LINES.length)];
  showBartenderToast(`${item.name} — ${line}`);
  el('order-panel').classList.add('hidden');
  addChatMessage({ system: true, text: `Arthur handed you a ${item.name}.` });
}

// === CHAT ===
function addChatMessage({ sender, text, system = false }) {
  const box = el('chat-messages');
  const div = document.createElement('div');
  div.className = 'chat-msg' + (system ? ' system' : '');
  if (system) {
    div.textContent = text;
  } else {
    const s = document.createElement('span');
    s.className = 'sender';
    s.textContent = sender + ':';
    div.appendChild(s);
    div.appendChild(document.createTextNode(' ' + text));
  }
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

// === SCREEN SHARING / MOVIE SCREEN ===
function attachScreenVideo(videoEl) {
  if (screenVideoTex) screenVideoTex.dispose();
  const tex = new THREE.VideoTexture(videoEl);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  screenVideoTex = tex;
  cafe.screenMat.map = tex;
  cafe.screenMat.needsUpdate = true;
}

function restoreAmbientScreen() {
  if (screenShareStream) {
    screenShareStream.getTracks().forEach((t) => t.stop());
    screenShareStream = null;
  }
  if (screenVideoEl) {
    screenVideoEl.pause();
    screenVideoEl.srcObject = null;
    screenVideoEl.remove();
    screenVideoEl = null;
  }
  cafe.screenMat.map = cafe.ambientScreenTex;
  cafe.screenMat.needsUpdate = true;
  el('stop-screen-btn').classList.add('hidden');
  el('share-screen-btn').classList.remove('hidden');
}

async function startScreenShare() {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    restoreAmbientScreen();
    screenShareStream = stream;
    const vid = document.createElement('video');
    vid.srcObject = stream;
    vid.muted = false;
    vid.playsInline = true;
    await vid.play();
    screenVideoEl = vid;
    attachScreenVideo(vid);
    el('share-screen-btn').classList.add('hidden');
    el('stop-screen-btn').classList.remove('hidden');
    stream.getVideoTracks()[0].addEventListener('ended', restoreAmbientScreen);
    showBartenderToast('Screen is live next to the bar! Grab a seat and enjoy the show.');
  } catch (err) {
    console.warn('Screen share cancelled:', err);
  }
}

async function loadVideoUrl(url) {
  if (!url) return;
  restoreAmbientScreen();
  const vid = document.createElement('video');
  vid.crossOrigin = 'anonymous';
  vid.src = url;
  vid.loop = true;
  vid.playsInline = true;
  vid.controls = false;
  try {
    await vid.play();
    screenVideoEl = vid;
    attachScreenVideo(vid);
    el('stop-screen-btn').classList.remove('hidden');
    showBartenderToast('Movie rolling on the big screen!');
  } catch {
    showBartenderToast('Could not load that URL directly (try Screen Share for YouTube/protected sites).');
  }
}

// === SEAT INTERACTION ===
function sitOnSeat(seat) {
  if (!seat || seat.occupiedBy) return;
  if (currentSeat) currentSeat.occupiedBy = null;
  currentSeat = seat;
  seat.occupiedBy = 'local';
  playerPos.set(seat.x, seat.y, seat.z);
  playerRotY = seat.rotY;
  localAvatar.group.position.copy(playerPos);
  localAvatar.group.rotation.y = playerRotY;
  localAvatar.seated = true;
  localAvatar.walking = false;
  el('stand-btn').classList.remove('hidden');
  showBartenderToast(`Settled into ${seat.label}. Press Space to sip your drink!`);
}

function standUp() {
  if (!currentSeat) return;
  currentSeat.occupiedBy = null;
  currentSeat = null;
  localAvatar.seated = false;
  el('stand-btn').classList.add('hidden');
}

function teleportTo(spotKey) {
  const spot = TELEPORT_SPOTS[spotKey];
  if (!spot) return;
  standUp();
  playerPos.set(spot.x, spot.y, spot.z);
  localAvatar.group.position.copy(playerPos);
  const dx = spot.lookAt.x - spot.x;
  const dz = spot.lookAt.z - spot.z;
  yaw = Math.atan2(dx, dz);
  playerRotY = yaw;
}

// === INPUT & UI BINDINGS ===
function bindEvents() {
  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (document.activeElement?.tagName === 'INPUT') return;
    keys[e.code] = true;
    if (e.code === 'KeyE') {
      el('order-panel').classList.toggle('hidden');
      renderDrinkMenu('coffee');
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (localAvatar) {
        if (!currentDrink) {
          el('order-panel').classList.remove('hidden');
          renderDrinkMenu('coffee');
        } else {
          localAvatar.triggerSip();
          jazz.playSipSound();
        }
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  // Mouse Drag to Look
  const container = el('canvas-container');
  let downX = 0, downY = 0;
  container.addEventListener('pointerdown', (e) => {
    isDragging = true;
    downX = lastMouseX = e.clientX;
    downY = lastMouseY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    yaw -= dx * 0.0048;
    pitch = Math.max(-0.45, Math.min(0.65, pitch - dy * 0.004));
  });
  window.addEventListener('pointerup', (e) => {
    isDragging = false;
    // Detect quick click (not drag) for raycast interactions (sit, bartender, screen)
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6 && localAvatar) {
      handleSceneClick(e.clientX, e.clientY);
    }
  });

  // Top HUD buttons
  el('invite-btn').addEventListener('click', () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    el('invite-btn').textContent = 'Link Copied!';
    setTimeout(() => (el('invite-btn').textContent = 'Invite Friend'), 2000);
  });

  el('jazz-btn').addEventListener('click', () => {
    const on = jazz.toggle();
    el('jazz-btn').textContent = `Jazz: ${on ? 'On' : 'Off'}`;
    el('jazz-btn').classList.toggle('active', on);
  });

  el('motion-btn').addEventListener('click', () => {
    vintageMotion = !vintageMotion;
    el('motion-btn').textContent = vintageMotion ? 'Motion: Vintage (100ms)' : 'Motion: Smooth (60fps)';
    el('motion-btn').classList.toggle('active', vintageMotion);
  });

  el('view-toggle-btn').addEventListener('click', () => {
    firstPerson = !firstPerson;
    el('view-toggle-btn').textContent = firstPerson ? 'View: First-Person' : 'View: Third-Person';
    if (localAvatar) localAvatar.group.visible = !firstPerson;
  });

  // Quick Nav
  document.querySelectorAll('.nav-chip').forEach((btn) => {
    btn.addEventListener('click', () => teleportTo(btn.dataset.spot));
  });

  // Dock buttons
  el('cam-toggle-btn').addEventListener('click', () => {
    camEnabled = !camEnabled;
    if (localStream) {
      localStream.getVideoTracks().forEach((t) => (t.enabled = camEnabled));
    }
    if (camEnabled && el('self-video').srcObject) {
      localAvatar.attachVideoElement(el('self-video'));
      el('self-pip').classList.remove('hidden');
    } else {
      localAvatar.clearVideo();
      el('self-pip').classList.add('hidden');
    }
    updateDockMediaButtons();
  });

  el('mic-toggle-btn').addEventListener('click', () => {
    micEnabled = !micEnabled;
    if (localStream) {
      localStream.getAudioTracks().forEach((t) => (t.enabled = micEnabled));
    }
    updateDockMediaButtons();
  });

  el('order-btn').addEventListener('click', () => {
    el('screen-panel').classList.add('hidden');
    el('chat-panel').classList.add('hidden');
    el('order-panel').classList.toggle('hidden');
    renderDrinkMenu('coffee');
  });

  el('sip-btn').addEventListener('click', () => {
    if (!currentDrink) {
      el('order-panel').classList.remove('hidden');
      renderDrinkMenu('coffee');
    } else {
      localAvatar?.triggerSip();
      jazz.playSipSound();
    }
  });

  el('stand-btn').addEventListener('click', standUp);

  el('screen-btn').addEventListener('click', () => {
    el('order-panel').classList.add('hidden');
    el('chat-panel').classList.add('hidden');
    el('screen-panel').classList.toggle('hidden');
  });

  el('chat-toggle-btn').addEventListener('click', () => {
    el('order-panel').classList.add('hidden');
    el('screen-panel').classList.add('hidden');
    el('chat-panel').classList.toggle('hidden');
  });

  document.querySelectorAll('.close-btn').forEach((btn) => {
    btn.addEventListener('click', () => el(btn.dataset.close).classList.add('hidden'));
  });

  // Menu category tabs
  document.querySelectorAll('.tab-btn').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      renderDrinkMenu(tab.dataset.cat);
    });
  });

  // Screen panel actions
  el('share-screen-btn').addEventListener('click', startScreenShare);
  el('stop-screen-btn').addEventListener('click', restoreAmbientScreen);
  el('load-video-btn').addEventListener('click', () => loadVideoUrl(el('video-url-input').value.trim()));
  el('ambient-screen-btn').addEventListener('click', restoreAmbientScreen);
  el('focus-screen-btn').addEventListener('click', () => {
    teleportTo('screen');
    el('screen-panel').classList.add('hidden');
  });

  // Chat submit
  el('chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = el('chat-input');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    const sender = localAvatar?.name || 'You';
    addChatMessage({ sender, text });
    mp?.broadcastChat(sender, text);
  });
}

function handleSceneClick(clientX, clientY) {
  const mouse = new THREE.Vector2(
    (clientX / window.innerWidth) * 2 - 1,
    -(clientY / window.innerHeight) * 2 + 1
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(cafe.interactiveMeshes, false);
  if (hits.length === 0) return;

  const data = hits[0].object.userData;
  if (data.type === 'bartender') {
    el('order-panel').classList.remove('hidden');
    renderDrinkMenu('coffee');
  } else if (data.type === 'screen') {
    el('screen-panel').classList.remove('hidden');
  } else if (data.type === 'seat') {
    const seat = cafe.seatTargets.find((s) => s.id === data.seatId);
    if (seat) sitOnSeat(seat);
  }
}

// === STAIR / FLOOR HEIGHT HELPER ===
function computeFloorHeight(x, z) {
  // Stairway zone: X from -14.8 to -11.6, Z from 14.8 (y=0) to 7.4 (y=mezzanineY)
  if (x >= -14.9 && x <= -11.5 && z <= 14.9 && z >= 7.3) {
    const t = Math.max(0, Math.min(1, (14.8 - z) / (14.8 - 7.4)));
    return t * ROOM.mezzanineY;
  }
  // Mezzanine upper deck
  if (
    x >= ROOM.mezzanineXMin &&
    x <= ROOM.mezzanineXMax &&
    z >= ROOM.mezzanineZMin &&
    z <= ROOM.mezzanineZMax &&
    playerPos.y > ROOM.mezzanineY * 0.5
  ) {
    return ROOM.mezzanineY;
  }
  return 0;
}

// === MAIN ANIMATION LOOP ===
let lastFrameTime = performance.now();
let elapsed = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.1, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  elapsed += rawDt;

  // Vintage stepped motion (0.1s / 100ms delay feel for that indie/windier look)
  if (vintageMotion) {
    motionAccumulator += rawDt;
    if (motionAccumulator < VINTAGE_STEP_SECONDS) {
      return;
    }
    var dt = motionAccumulator;
    motionAccumulator = 0;
  } else {
    var dt = rawDt;
  }

  // Movement
  if (localAvatar) {
    let moveForward = 0;
    let moveRight = 0;
    if (keys.KeyW || keys.ArrowUp) moveForward += 1;
    if (keys.KeyS || keys.ArrowDown) moveForward -= 1;
    if (keys.KeyD || keys.ArrowRight) moveRight += 1;
    if (keys.KeyA || keys.ArrowLeft) moveRight -= 1;

    if (moveForward !== 0 || moveRight !== 0) {
      if (currentSeat) standUp();
      const speed = 5.2 * dt;
      const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
      const delta = new THREE.Vector3()
        .addScaledVector(forward, moveForward)
        .addScaledVector(right, moveRight)
        .normalize()
        .multiplyScalar(speed);

      playerPos.x = Math.max(-14.8, Math.min(9.5, playerPos.x + delta.x));
      playerPos.z = Math.max(-14.6, Math.min(14.8, playerPos.z + delta.z));
      playerPos.y = computeFloorHeight(playerPos.x, playerPos.z);
      playerRotY = Math.atan2(delta.x, delta.z);

      localAvatar.group.position.copy(playerPos);
      localAvatar.group.rotation.y = playerRotY;
      localAvatar.walking = true;
    } else {
      localAvatar.walking = false;
    }

    // Mic speaking detector ring
    if (micAnalyser && micData && micEnabled) {
      micAnalyser.getByteFrequencyData(micData);
      const avg = micData.reduce((a, b) => a + b, 0) / micData.length;
      localAvatar.setSpeaking(avg > 22);
    } else {
      localAvatar.setSpeaking(false);
    }

    // Context prompt near Arthur the Bartender
    const distBar = playerPos.distanceTo(new THREE.Vector3(10.0, 0, 0.2));
    if (distBar < 3.6 && el('order-panel').classList.contains('hidden')) {
      el('context-prompt').classList.remove('hidden');
      el('context-text').textContent = 'Press E or click Arthur to order coffee / beer';
    } else {
      el('context-prompt').classList.add('hidden');
    }

    // Camera follow
    const headPos = new THREE.Vector3(playerPos.x, playerPos.y + (localAvatar.seated ? 1.55 : 1.9), playerPos.z);
    if (firstPerson) {
      camera.position.copy(headPos);
      const lookTarget = new THREE.Vector3(
        headPos.x + Math.sin(yaw) * Math.cos(pitch),
        headPos.y + Math.sin(pitch),
        headPos.z + Math.cos(yaw) * Math.cos(pitch)
      );
      camera.lookAt(lookTarget);
    } else {
      const dist = 4.2;
      const camX = headPos.x - Math.sin(yaw) * dist * Math.cos(pitch);
      const camY = Math.max(0.8, headPos.y + 0.8 - Math.sin(pitch) * dist * 0.7);
      const camZ = headPos.z - Math.cos(yaw) * dist * Math.cos(pitch);
      camera.position.set(
        Math.max(-15.2, Math.min(15.2, camX)),
        Math.min(ROOM.height - 0.5, camY),
        Math.max(-15.2, Math.min(15.2, camZ))
      );
      camera.lookAt(headPos);
    }

    localAvatar.update(dt, elapsed, camera);
  } else {
    // Cozy idle fly-around preview behind the entry modal
    camera.position.set(Math.sin(elapsed * 0.14) * 9.5, 4.6, Math.cos(elapsed * 0.14) * 9.5 + 1.5);
    camera.lookAt(2.5, 2.0, -1.5);
  }

  // Update NPCs (Arthur + patrons sipping casually)
  cafe.npcs.forEach((npc) => {
    if (!npc.isBartender && !npc.sipping && Math.random() < 0.008) {
      npc.triggerSip();
    }
    npc.update(dt, elapsed, camera);
  });

  // Update remote multiplayer stickmen
  remotePeers.forEach((entry) => entry.avatar.update(dt, elapsed, camera));

  // Animate ambient movie screen when not sharing screen/video
  cafe.updateAmbientScreen(elapsed);

  renderer.render(scene, camera);
}

// === BOOT ===
initEntryUI();
initThree();
bindEvents();
requestAnimationFrame(animate);
