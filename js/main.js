import * as THREE from 'three';
import { COAT_COLORS, BODY_TYPES, EMOTES, DRINK_MENU, BARTENDER_LINES, TELEPORT_SPOTS, ROOM } from './config.js';
import { loadPrefs, savePrefs, recordDrinkOrder, getFavoriteDrinkId } from './storage.js';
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

let prefs = loadPrefs();
let selectedCoat = prefs.coatColor || COAT_COLORS[0];
let selectedBody = prefs.bodyType || 'classic';
let occupiedMsg = prefs.occupiedMsg || "Budge off — this seat's taken!";

let jazz = new JazzAudioEngine();
let mp = null;
let remotePeers = new Map(); // id -> { avatar, videoEl, seatId }
let selectedTarget = null;   // { id, name, isNPC }

// Camera & movement state
let yaw = Math.PI;
let pitch = 0.2;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let firstPerson = false;
const keys = {};
let turnDir = 0;

// Player state
let playerPos = new THREE.Vector3(0.6, 0, 8.6);
let playerRotY = Math.PI;
let currentSeat = null;
let currentDrink = null;

// Vintage indie motion feel (default ON ~100ms stepped update)
let vintageMotion = true;
let motionAccumulator = 0;
const VINTAGE_STEP_SECONDS = 0.1;

// Screen sharing state
let screenShareStream = null;
let screenVideoEl = null;
let screenVideoTex = null;

// Speaking detector
let micAnalyser = null;
let micData = null;

const el = (id) => document.getElementById(id);

function findDrinkById(id) {
  for (const cat of Object.values(DRINK_MENU)) {
    const found = cat.find((d) => d.id === id);
    if (found) return found;
  }
  return null;
}

function getRoomCodeFromUrl() {
  const hash = window.location.hash || '';
  const m = hash.match(/room=([A-Za-z0-9-]+)/i);
  if (m) return m[1].toUpperCase();
  if (prefs.lastRoom) return prefs.lastRoom;
  return 'CAFE-' + Math.floor(1000 + Math.random() * 9000);
}

function extractYouTubeId(url) {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/i,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

function renderBodyChips(containerId, currentId, onPick) {
  const wrap = el(containerId);
  if (!wrap) return;
  wrap.innerHTML = '';
  BODY_TYPES.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'body-chip' + (b.id === currentId ? ' active' : '');
    btn.textContent = b.label;
    btn.addEventListener('click', () => {
      wrap.querySelectorAll('.body-chip').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      onPick(b.id);
    });
    wrap.appendChild(btn);
  });
}

// === ENTRY SETUP ===
function initEntryUI() {
  const swatches = el('color-swatches');
  COAT_COLORS.forEach((c) => {
    const d = document.createElement('div');
    d.className = 'swatch' + (c === selectedCoat ? ' active' : '');
    d.style.background = c;
    d.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
      d.classList.add('active');
      selectedCoat = c;
    });
    swatches.appendChild(d);
  });

  renderBodyChips('body-type-row', selectedBody, (id) => (selectedBody = id));
  renderBodyChips('settings-body-row', selectedBody, (id) => {
    selectedBody = id;
    if (localAvatar) localAvatar.setBodyType(id);
  });

  if (prefs.name) el('player-name').value = prefs.name;
  el('room-input').value = getRoomCodeFromUrl();
  el('entry-occupied-msg').value = occupiedMsg;
  el('settings-occupied-msg').value = occupiedMsg;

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

  // Render emote buttons
  const egrid = el('emotes-grid');
  EMOTES.forEach((em) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'emote-btn';
    btn.innerHTML = `<span>${em.emoji}</span><span>${em.label}</span>`;
    btn.addEventListener('click', () => performEmote(em.id));
    egrid.appendChild(btn);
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
  } catch {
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
  occupiedMsg = (el('entry-occupied-msg').value || '').trim() || "Budge off — this seat's taken!";
  el('settings-occupied-msg').value = occupiedMsg;

  prefs = savePrefs({
    name,
    coatColor: selectedCoat,
    bodyType: selectedBody,
    lastRoom: roomCode,
    occupiedMsg,
  });

  window.location.hash = `room=${roomCode}`;
  el('entry-modal').classList.add('hidden');
  el('hud').classList.remove('hidden');
  el('pip-label').textContent = name;
  el('room-status').textContent = `Room: ${roomCode} • 1 online`;

  // Auto-show touch controller on mobile/touch screens
  if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768) {
    el('mobile-pad').classList.remove('hidden');
    el('touch-toggle-btn').classList.add('active');
  }

  // Restore last seat button from cookie
  if (prefs.lastSeatId) {
    el('last-seat-chip').classList.remove('hidden');
    el('last-seat-chip').textContent = `Last: ${prefs.lastSeatLabel || prefs.lastSeatId}`;
  }

  localAvatar = new StickmanAvatar({ id: 'local', name, color: selectedCoat, bodyType: selectedBody });
  localAvatar.group.position.copy(playerPos);
  localAvatar.group.rotation.y = playerRotY;
  scene.add(localAvatar.group);

  showBartenderToast(`Welcome back to Velvet Roast, ${name}! Click any friend to interact or grab a drink.`);
  addChatMessage({ system: true, text: `Joined room ${roomCode}. Invite URL stays persistent across updates.` });

  await setupLocalMedia();
  updateDockMediaButtons();
  jazz.start();

  mp = new MultiplayerManager({
    roomCode,
    profile: { name, color: selectedCoat, bodyType: selectedBody },
    onPeerState: handleRemoteState,
    onPeerStream: handleRemoteStream,
    onPeerLeave: handleRemoteLeave,
    onChat: addChatMessage,
    onEmote: handleRemoteEmote,
    onDrinkGift: handleRemoteDrinkGift,
    onScreenSync: handleScreenSync,
    onStatus: (text) => (el('room-status').textContent = text),
  });
  mp.start(localStream);

  setInterval(() => {
    if (!mp || !localAvatar) return;
    mp.broadcastState({
      name: localAvatar.name,
      color: localAvatar.color,
      bodyType: localAvatar.bodyType,
      x: playerPos.x,
      y: playerPos.y,
      z: playerPos.z,
      rotY: playerRotY,
      seated: localAvatar.seated,
      seatId: currentSeat ? currentSeat.id : null,
      walking: localAvatar.walking,
      sipping: localAvatar.sipping,
      speaking: localAvatar.speaking,
      drink: currentDrink,
    });
  }, 110);
}

// === MULTIPLAYER HANDLERS ===
function tagAvatarClickable(avatar, peerId, name) {
  avatar.group.traverse((child) => {
    if (child.isMesh) {
      child.userData = { type: 'player', peerId, name };
      if (!cafe.interactiveMeshes.includes(child)) {
        cafe.interactiveMeshes.push(child);
      }
    }
  });
}

function handleRemoteState(peerId, st) {
  let entry = remotePeers.get(peerId);
  if (!entry) {
    const avatar = new StickmanAvatar({
      id: peerId,
      name: st.name || 'Friend',
      color: st.color || '#8c4a2f',
      bodyType: st.bodyType || 'classic',
    });
    scene.add(avatar.group);
    tagAvatarClickable(avatar, peerId, st.name || 'Friend');
    entry = { avatar, videoEl: null, seatId: null };
    remotePeers.set(peerId, entry);
  }
  const av = entry.avatar;
  if (st.name && st.name !== av.name) {
    av.setName(st.name);
    tagAvatarClickable(av, peerId, st.name);
  }
  if (st.bodyType && st.bodyType !== av.bodyType) {
    av.setBodyType(st.bodyType);
    tagAvatarClickable(av, peerId, av.name);
  }

  // Sync seat occupancy cleanly across peers!
  if (entry.seatId !== st.seatId) {
    if (entry.seatId) {
      const oldSeat = cafe.seatTargets.find((s) => s.id === entry.seatId);
      if (oldSeat && oldSeat.occupiedBy === peerId) oldSeat.occupiedBy = null;
    }
    entry.seatId = st.seatId || null;
    if (entry.seatId) {
      const newSeat = cafe.seatTargets.find((s) => s.id === entry.seatId);
      if (newSeat) newSeat.occupiedBy = peerId;
    }
  }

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
    tagAvatarClickable(avatar, peerId, 'Friend');
    entry = { avatar, videoEl: null, seatId: null };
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
  if (entry.seatId) {
    const s = cafe.seatTargets.find((seat) => seat.id === entry.seatId);
    if (s && s.occupiedBy === peerId) s.occupiedBy = null;
  }
  scene.remove(entry.avatar.group);
  if (entry.videoEl) entry.videoEl.remove();
  remotePeers.delete(peerId);
  addChatMessage({ system: true, text: 'A friend left the cafe.' });
}

function handleRemoteEmote(payload) {
  const { fromId, fromName, targetId, targetName, emote } = payload;
  const sender = remotePeers.get(fromId)?.avatar;
  if (sender) sender.triggerEmote(emote);

  const isForMe = targetId && targetId === mp?.myPeerId;
  if (isForMe && localAvatar) {
    if (emote === 'slap') {
      localAvatar.triggerEmote('hit');
      jazz.playSlapSound();
      addChatMessage({ system: true, text: `${fromName} slapped you playfully!` });
    } else if (emote === 'splash') {
      localAvatar.triggerEmote('hit');
      jazz.playSplashSound();
      addChatMessage({ system: true, text: `${fromName} threw a drink in your face!` });
    } else if (emote === 'kiss') {
      localAvatar.showReaction('💋', '#6b2038');
      jazz.playKissSound();
      addChatMessage({ system: true, text: `${fromName} blew you a kiss!` });
    } else if (emote === 'lapdance') {
      addChatMessage({ system: true, text: `${fromName} did a lap dance for you!` });
    } else {
      addChatMessage({ system: true, text: `${fromName} sent you ${emote}!` });
    }
  } else if (emote === 'slap') jazz.playSlapSound();
  else if (emote === 'splash') jazz.playSplashSound();
  else if (emote === 'kiss') jazz.playKissSound();
  if (!isForMe && targetName) {
    addChatMessage({ system: true, text: `${fromName} → ${targetName}: ${emote}` });
  }
}

function handleRemoteDrinkGift(payload) {
  const { fromName, targetId, targetName, drink } = payload;
  if (!drink) return;
  if (targetId === mp?.myPeerId) {
    currentDrink = drink;
    localAvatar?.setDrink(drink);
    localAvatar?.triggerSip();
    jazz.playDrinkServeSound();
    showBartenderToast(`${fromName} bought you a ${drink.name}! Cheers!`);
    addChatMessage({ system: true, text: `${fromName} ordered a ${drink.name} for you.` });
  } else {
    addChatMessage({ system: true, text: `${fromName} bought ${targetName} a ${drink.name}.` });
  }
}

function handleScreenSync(payload) {
  if (!payload) return;
  if (payload.mode === 'youtube' && payload.videoId) {
    openYouTubeOverlay(payload.videoId, false);
    addChatMessage({ system: true, text: `${payload.by || 'Someone'} put a YouTube video on the cinema screen.` });
  } else if (payload.mode === 'url' && payload.url) {
    loadVideoUrl(payload.url, false);
  } else if (payload.mode === 'ambient') {
    restoreAmbientScreen(false);
  }
}

// === EMOTES & PLAYER INTERACTION ===
function setTarget(targetObj) {
  selectedTarget = targetObj;
  if (targetObj) {
    el('emote-target-label').textContent = `Target: ${targetObj.name}`;
    el('clear-target-btn').classList.remove('hidden');
    el('emotes-bar').classList.remove('hidden');
  } else {
    el('emote-target-label').textContent = 'Target: Everyone nearby';
    el('clear-target-btn').classList.add('hidden');
  }
}

function performEmote(emoteId) {
  if (!localAvatar) return;
  if (emoteId === 'splash' && !currentDrink) {
    showBartenderToast('Order a drink first so you have something to throw!');
    return;
  }
  localAvatar.triggerEmote(emoteId);
  if (emoteId === 'slap') jazz.playSlapSound();
  else if (emoteId === 'splash') {
    jazz.playSplashSound();
    currentDrink = null;
    localAvatar.setDrink(null);
  } else if (emoteId === 'kiss') jazz.playKissSound();
  else if (emoteId === 'cheers') jazz.playDrinkServeSound();

  // If targeting an NPC, animate reaction locally
  if (selectedTarget?.isNPC) {
    const npc = cafe.npcs.find((n) => n.id === selectedTarget.id);
    if (npc) {
      if (emoteId === 'slap' || emoteId === 'splash') npc.triggerEmote('hit');
      else if (emoteId === 'kiss') npc.showReaction('😳 BLUSH!', '#6b2038');
      else if (emoteId === 'cheers') npc.showReaction('🥂 CHEERS!', '#1e4d3b');
    }
  }

  const targetText = selectedTarget ? ` at ${selectedTarget.name}` : '';
  addChatMessage({ system: true, text: `You did ${emoteId}${targetText}.` });

  mp?.broadcastEmote({
    fromId: mp.myPeerId,
    fromName: localAvatar.name,
    targetId: selectedTarget?.id || null,
    targetName: selectedTarget?.name || null,
    emote: emoteId,
  });
}

// === MENU / BARTENDER / ORDER FOR SOMEONE ===
let toastTimeout = null;
function showBartenderToast(msg) {
  el('bartender-toast-msg').textContent = msg;
  el('bartender-toast').classList.remove('hidden');
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el('bartender-toast').classList.add('hidden'), 5200);
}

function populateOrderRecipients() {
  const sel = el('order-recipient');
  sel.innerHTML = `<option value="self">Myself</option>`;
  remotePeers.forEach((entry, pid) => {
    const opt = document.createElement('option');
    opt.value = pid;
    opt.textContent = `${entry.avatar.name} (Friend)`;
    sel.appendChild(opt);
  });
  cafe.npcs.forEach((npc) => {
    if (npc.isBartender || npc.isWaiter) return;
    const opt = document.createElement('option');
    opt.value = npc.id;
    opt.textContent = `${npc.name} (Patron)`;
    sel.appendChild(opt);
  });
  if (selectedTarget) {
    const match = Array.from(sel.options).find((o) => o.value === selectedTarget.id);
    if (match) sel.value = selectedTarget.id;
  }

  const favId = getFavoriteDrinkId();
  const favDrink = favId ? findDrinkById(favId) : null;
  const favBtn = el('favorite-order-btn');
  if (favDrink) {
    favBtn.classList.remove('hidden');
    const count = loadPrefs().drinkCounts?.[favId] || 1;
    favBtn.textContent = `★ Reorder Favorite: ${favDrink.name} (${count}×)`;
    favBtn.onclick = () => orderDrink(favDrink);
  } else {
    favBtn.classList.add('hidden');
  }
}

function renderDrinkMenu(category = 'coffee') {
  populateOrderRecipients();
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
  const recipientId = el('order-recipient').value;
  recordDrinkOrder(item.id);
  jazz.playDrinkServeSound();

  if (recipientId === 'self') {
    currentDrink = item;
    localAvatar?.setDrink(item);
    localAvatar?.triggerSip();
    const line = BARTENDER_LINES[Math.floor(Math.random() * BARTENDER_LINES.length)];
    showBartenderToast(`${item.name} — ${line}`);
    addChatMessage({ system: true, text: `Arthur handed you a ${item.name}.` });
  } else if (remotePeers.has(recipientId)) {
    const targetName = remotePeers.get(recipientId).avatar.name;
    showBartenderToast(`Sent a ${item.name} over to ${targetName}!`);
    addChatMessage({ system: true, text: `You bought ${targetName} a ${item.name}.` });
    mp?.broadcastDrinkGift({
      fromName: localAvatar?.name || 'Someone',
      targetId: recipientId,
      targetName,
      drink: item,
    });
  } else {
    const npc = cafe.npcs.find((n) => n.id === recipientId);
    if (npc) {
      npc.setDrink(item);
      npc.showReaction('🥂 THANKS!', '#1e4d3b');
      showBartenderToast(`Sent a ${item.name} to ${npc.name}! They raised a glass to you.`);
      addChatMessage({ system: true, text: `You bought ${npc.name} a ${item.name}.` });
    }
  }
  el('order-panel').classList.add('hidden');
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

// === SCREEN SHARING / EMBEDDED YOUTUBE ===
function openYouTubeOverlay(videoId, broadcast = true) {
  el('youtube-iframe').src = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
  el('youtube-overlay').classList.remove('hidden');
  el('screen-panel').classList.add('hidden');
  if (broadcast) {
    mp?.broadcastScreenSync({ mode: 'youtube', videoId, by: localAvatar?.name || 'Someone' });
    showBartenderToast('YouTube video embedded & synced for everyone in the room!');
  }
}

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

function restoreAmbientScreen(broadcast = true) {
  el('youtube-iframe').src = '';
  el('youtube-overlay').classList.add('hidden');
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
  if (broadcast) mp?.broadcastScreenSync({ mode: 'ambient' });
}

async function startScreenShare() {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    restoreAmbientScreen(false);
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
    stream.getVideoTracks()[0].addEventListener('ended', () => restoreAmbientScreen(true));
    showBartenderToast('Screen is live next to the bar!');
  } catch {}
}

async function loadVideoUrl(url, broadcast = true) {
  if (!url) return;
  const ytId = extractYouTubeId(url);
  if (ytId) {
    openYouTubeOverlay(ytId, broadcast);
    return;
  }
  restoreAmbientScreen(false);
  const vid = document.createElement('video');
  vid.crossOrigin = 'anonymous';
  vid.src = url;
  vid.loop = true;
  vid.playsInline = true;
  try {
    await vid.play();
    screenVideoEl = vid;
    attachScreenVideo(vid);
    el('stop-screen-btn').classList.remove('hidden');
    if (broadcast) mp?.broadcastScreenSync({ mode: 'url', url });
    showBartenderToast('Movie rolling on the big screen!');
  } catch {
    showBartenderToast('Could not play that link directly. Try a YouTube URL or Screen Share!');
  }
}

// === SEAT INTERACTION (WITH OCCUPANCY LOCK & CUSTOM MESSAGE) ===
function sitOnSeat(seat) {
  if (!seat) return;
  if (seat.occupiedBy && seat.occupiedBy !== 'local') {
    const msg = occupiedMsg || "Budge off — this seat's taken!";
    showBartenderToast(msg);
    localAvatar?.showReaction('NOPE!', '#7a2518');
    addChatMessage({ system: true, text: `[Occupied Chair] ${msg}` });
    return;
  }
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
  savePrefs({ lastSeatId: seat.id, lastSeatLabel: seat.label });
  el('last-seat-chip').classList.remove('hidden');
  el('last-seat-chip').textContent = `Last: ${seat.label}`;
  showBartenderToast(`Settled into ${seat.label}. Press Space to sip!`);
}

function standUp() {
  if (!currentSeat) return;
  currentSeat.occupiedBy = null;
  currentSeat = null;
  localAvatar.seated = false;
  el('stand-btn').classList.add('hidden');
}

function teleportTo(spotKey) {
  if (spotKey === 'last') {
    const savedId = loadPrefs().lastSeatId;
    const seat = cafe.seatTargets.find((s) => s.id === savedId);
    if (seat) sitOnSeat(seat);
    return;
  }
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
  window.addEventListener('keydown', (e) => {
    if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'SELECT') return;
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
  window.addEventListener('keyup', (e) => (keys[e.code] = false));

  // Mouse / Touch drag to look + click to interact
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
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6 && localAvatar) {
      handleSceneClick(e.clientX, e.clientY);
    }
  });

  // Mobile D-pad touch controls
  document.querySelectorAll('.dpad-btn').forEach((btn) => {
    const k = btn.dataset.key;
    const start = (e) => { e.preventDefault(); keys[k] = true; };
    const end = (e) => { e.preventDefault(); keys[k] = false; };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointerleave', end);
    btn.addEventListener('pointercancel', end);
  });
  el('pad-turn-left').addEventListener('pointerdown', () => (turnDir = 1));
  el('pad-turn-left').addEventListener('pointerup', () => (turnDir = 0));
  el('pad-turn-left').addEventListener('pointerleave', () => (turnDir = 0));
  el('pad-turn-right').addEventListener('pointerdown', () => (turnDir = -1));
  el('pad-turn-right').addEventListener('pointerup', () => (turnDir = 0));
  el('pad-turn-right').addEventListener('pointerleave', () => (turnDir = 0));

  // Top HUD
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

  el('touch-toggle-btn').addEventListener('click', () => {
    const pad = el('mobile-pad');
    pad.classList.toggle('hidden');
    el('touch-toggle-btn').classList.toggle('active', !pad.classList.contains('hidden'));
  });

  el('settings-btn').addEventListener('click', () => {
    const p = loadPrefs();
    el('settings-occupied-msg').value = occupiedMsg;
    const favId = getFavoriteDrinkId();
    const fav = favId ? findDrinkById(favId) : null;
    el('cookie-stats').textContent = `Saved: Name "${p.name || 'Guest'}", Last Booth "${p.lastSeatLabel || 'None'}", Most Ordered "${fav?.name || 'None yet'}".`;
    el('settings-panel').classList.toggle('hidden');
  });

  el('save-settings-btn').addEventListener('click', () => {
    occupiedMsg = (el('settings-occupied-msg').value || '').trim() || "Budge off — this seat's taken!";
    savePrefs({ occupiedMsg, bodyType: selectedBody });
    showBartenderToast('Preferences saved to cookies!');
    el('settings-panel').classList.add('hidden');
  });

  document.querySelectorAll('.nav-chip').forEach((btn) => {
    btn.addEventListener('click', () => teleportTo(btn.dataset.spot));
  });

  // Dock buttons
  el('cam-toggle-btn').addEventListener('click', () => {
    camEnabled = !camEnabled;
    if (localStream) localStream.getVideoTracks().forEach((t) => (t.enabled = camEnabled));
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
    if (localStream) localStream.getAudioTracks().forEach((t) => (t.enabled = micEnabled));
    updateDockMediaButtons();
  });

  el('order-btn').addEventListener('click', () => {
    el('screen-panel').classList.add('hidden');
    el('chat-panel').classList.add('hidden');
    el('settings-panel').classList.add('hidden');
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

  el('emote-toggle-btn').addEventListener('click', () => {
    el('emotes-bar').classList.toggle('hidden');
  });

  el('clear-target-btn').addEventListener('click', () => setTarget(null));
  el('stand-btn').addEventListener('click', standUp);

  el('screen-btn').addEventListener('click', () => {
    el('order-panel').classList.add('hidden');
    el('chat-panel').classList.add('hidden');
    el('settings-panel').classList.add('hidden');
    el('screen-panel').classList.toggle('hidden');
  });

  el('chat-toggle-btn').addEventListener('click', () => {
    el('order-panel').classList.add('hidden');
    el('screen-panel').classList.add('hidden');
    el('settings-panel').classList.add('hidden');
    el('chat-panel').classList.toggle('hidden');
  });

  document.querySelectorAll('.close-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.close) el(btn.dataset.close).classList.add('hidden');
    });
  });

  el('yt-close-btn').addEventListener('click', () => restoreAmbientScreen(true));

  document.querySelectorAll('.tab-btn').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      renderDrinkMenu(tab.dataset.cat);
    });
  });

  el('share-screen-btn').addEventListener('click', startScreenShare);
  el('stop-screen-btn').addEventListener('click', () => restoreAmbientScreen(true));
  el('load-video-btn').addEventListener('click', () => loadVideoUrl(el('video-url-input').value.trim(), true));
  el('ambient-screen-btn').addEventListener('click', () => restoreAmbientScreen(true));
  el('focus-screen-btn').addEventListener('click', () => {
    teleportTo('screen');
    el('screen-panel').classList.add('hidden');
  });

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
  } else if (data.type === 'player') {
    setTarget({ id: data.peerId, name: data.name || 'Friend', isNPC: false });
    showBartenderToast(`Selected ${data.name}. Use Emotes or Order Drink to interact!`);
  }
}

function computeFloorHeight(x, z) {
  if (x >= -14.9 && x <= -11.5 && z <= 14.9 && z >= 7.3) {
    const t = Math.max(0, Math.min(1, (14.8 - z) / (14.8 - 7.4)));
    return t * ROOM.mezzanineY;
  }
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

  let dt;
  if (vintageMotion) {
    motionAccumulator += rawDt;
    if (motionAccumulator < VINTAGE_STEP_SECONDS) return;
    dt = motionAccumulator;
    motionAccumulator = 0;
  } else {
    dt = rawDt;
  }

  if (turnDir !== 0) {
    yaw += turnDir * 2.1 * dt;
  }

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

      const nextX = Math.max(-14.8, Math.min(9.5, playerPos.x + delta.x));
      // Allow walking through the north doorway into the washroom (x -1..2.2, z down to -21.8)
      const inWashroomDoor = nextX > -1.2 && nextX < 2.4;
      const minZ = inWashroomDoor || playerPos.z < -16.2 ? -21.8 : -14.6;
      playerPos.x = playerPos.z < -16.2 ? Math.max(-3.1, Math.min(4.2, nextX)) : nextX;
      playerPos.z = Math.max(minZ, Math.min(14.8, playerPos.z + delta.z));
      playerPos.y = computeFloorHeight(playerPos.x, playerPos.z);
      playerRotY = Math.atan2(delta.x, delta.z);

      localAvatar.group.position.copy(playerPos);
      localAvatar.group.rotation.y = playerRotY;
      localAvatar.walking = true;
    } else {
      localAvatar.walking = false;
    }

    if (micAnalyser && micData && micEnabled) {
      micAnalyser.getByteFrequencyData(micData);
      const avg = micData.reduce((a, b) => a + b, 0) / micData.length;
      localAvatar.setSpeaking(avg > 22);
    } else {
      localAvatar.setSpeaking(false);
    }

    const distBar = playerPos.distanceTo(new THREE.Vector3(10.0, 0, 0.2));
    if (distBar < 3.6 && el('order-panel').classList.contains('hidden')) {
      el('context-prompt').classList.remove('hidden');
      el('context-text').textContent = 'Press E or click Arthur to order coffee / beer';
    } else {
      el('context-prompt').classList.add('hidden');
    }

    const headPos = new THREE.Vector3(playerPos.x, playerPos.y + (localAvatar.seated ? 1.55 : 1.9), playerPos.z);
    if (firstPerson) {
      camera.position.copy(headPos);
      camera.lookAt(
        headPos.x + Math.sin(yaw) * Math.cos(pitch),
        headPos.y + Math.sin(pitch),
        headPos.z + Math.cos(yaw) * Math.cos(pitch)
      );
    } else {
      const dist = 4.2;
      const camX = headPos.x - Math.sin(yaw) * dist * Math.cos(pitch);
      const camY = Math.max(0.8, headPos.y + 0.8 - Math.sin(pitch) * dist * 0.7);
      const camZ = headPos.z - Math.cos(yaw) * dist * Math.cos(pitch);
      camera.position.set(
        Math.max(-15.2, Math.min(15.2, camX)),
        Math.min(ROOM.height - 0.5, camY),
        Math.max(-22.2, Math.min(15.2, camZ))
      );
      camera.lookAt(headPos);
    }

    localAvatar.update(dt, elapsed, camera);
  } else {
    camera.position.set(Math.sin(elapsed * 0.14) * 9.5, 4.6, Math.cos(elapsed * 0.14) * 9.5 + 1.5);
    camera.lookAt(2.5, 2.0, -1.5);
  }

  cafe.updateWaiters(dt);
  cafe.npcs.forEach((npc) => {
    if (!npc.isBartender && !npc.isWaiter && !npc.sipping && Math.random() < 0.008) {
      npc.triggerSip();
    }
    npc.update(dt, elapsed, camera);
  });

  remotePeers.forEach((entry) => entry.avatar.update(dt, elapsed, camera));
  cafe.updateAmbientScreen(elapsed);
  renderer.render(scene, camera);
}

initEntryUI();
initThree();
bindEvents();
requestAnimationFrame(animate);
