import * as THREE from 'three';
import { ROOM, BOOTHS, WAITER_ROUTES } from './config.js';
import {
  createWoodFloorTexture,
  createBrickWallTexture,
  createBoothArtTexture,
  createMenuBoardTexture,
  createCafeSignTexture,
} from './textures.js';
import { StickmanAvatar } from './stickman.js';

export function buildCafeScene(scene) {
  const seatTargets = []; // clickable seats across entrance booth, 8 ground booths, 4 upper booths, bar stools
  const interactiveMeshes = []; // raycast targets
  const npcs = [];

  // Shared materials
  const woodFloorTex = createWoodFloorTexture(false);
  const darkWoodTex = createWoodFloorTexture(true);
  const brickTex = createBrickWallTexture();

  const floorMat = new THREE.MeshStandardMaterial({ map: woodFloorTex, roughness: 0.78, metalness: 0.06 });
  const wallMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9, metalness: 0.02 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: darkWoodTex, roughness: 0.65, metalness: 0.1 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.58, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x24140b, roughness: 0.6, metalness: 0.12 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4f2618, roughness: 0.52, metalness: 0.06 });
  const greenBoothMat = new THREE.MeshStandardMaterial({ color: 0x1e3f31, roughness: 0.62, metalness: 0.05 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.28, metalness: 0.82 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x1a110b, roughness: 0.95 });

  // Warm moody cafe atmosphere & fog
  scene.background = new THREE.Color(0x140d09);
  scene.fog = new THREE.FogExp2(0x1a100a, 0.022);

  // Base Ambient + Warm Hemisphere
  const hemi = new THREE.HemisphereLight(0xffcf96, 0x2d180c, 0.55);
  scene.add(hemi);

  const mainDir = new THREE.DirectionalLight(0xffd7a8, 0.45);
  mainDir.position.set(8, 12, 10);
  mainDir.castShadow = true;
  mainDir.shadow.mapSize.set(1024, 1024);
  scene.add(mainDir);

  // Ground Floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.width, ROOM.depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Ceiling
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.width, ROOM.depth), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = ROOM.height;
  scene.add(ceiling);

  // Outer Walls
  const halfW = ROOM.width / 2;
  const halfD = ROOM.depth / 2;
  const addWall = (w, h, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), wallMat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    scene.add(m);
  };
  addWall(ROOM.width / 2 - 2.0, ROOM.height, -halfW + (ROOM.width / 2 - 2.0) / 2, ROOM.height / 2, -halfD, 0); // North-left (leaves washroom doorway at x=-1..+2.2)
  addWall(ROOM.width / 2 - 2.0, ROOM.height, halfW - (ROOM.width / 2 - 2.0) / 2, ROOM.height / 2, -halfD, 0);   // North-right
  addWall(4.0, ROOM.height - 3.6, 0.6, 3.6 + (ROOM.height - 3.6) / 2, -halfD, 0);                              // Lintel above washroom door
  addWall(ROOM.width, ROOM.height, 0, ROOM.height / 2, halfD, Math.PI);     // South/Entrance
  addWall(ROOM.depth, ROOM.height, -halfW, ROOM.height / 2, 0, Math.PI / 2); // West/Left
  addWall(ROOM.depth, ROOM.height, halfW, ROOM.height / 2, 0, -Math.PI / 2); // East/Right

  // === WASHROOM ALCOVE (Through the north doorway at X=0.6, Z=-16..-22.5) ===
  const wcFloorMat = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.42, metalness: 0.1 });
  const wcWallMat = new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.55 });
  const wcTileMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.25 });
  const wcFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.8), wcFloorMat);
  wcFloor.rotation.x = -Math.PI / 2;
  wcFloor.position.set(0.6, 0.01, -19.4);
  scene.add(wcFloor);
  const wcCeil = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.8), wcWallMat);
  wcCeil.rotation.x = Math.PI / 2;
  wcCeil.position.set(0.6, 4.0, -19.4);
  scene.add(wcCeil);
  // Washroom back & side walls
  const wcBack = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 0.35), wcWallMat);
  wcBack.position.set(0.6, 2.1, -22.7);
  scene.add(wcBack);
  [-3.6, 4.8].forEach((wx) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.2, 6.8), wcWallMat);
    sw.position.set(wx, 2.1, -19.4);
    scene.add(sw);
  });
  // Doorframe + glowing RESTROOM sign
  const wcFrame = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.6, 0.46), trimMat);
  wcFrame.position.set(0.6, 1.8, -halfD);
  scene.add(wcFrame);
  // Hollow visual opening
  const wcOpening = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.25, 0.55), new THREE.MeshBasicMaterial({ color: 0x1a1510, visible: false }));
  wcOpening.position.set(0.6, 1.65, -halfD);
  scene.add(wcOpening);
  // Sign canvas
  const wcSignCanvas = document.createElement('canvas');
  wcSignCanvas.width = 256;
  wcSignCanvas.height = 72;
  const wctx = wcSignCanvas.getContext('2d');
  wctx.fillStyle = '#18241d';
  wctx.fillRect(0, 0, 256, 72);
  wctx.strokeStyle = '#d4a359';
  wctx.lineWidth = 4;
  wctx.strokeRect(4, 4, 248, 64);
  wctx.fillStyle = '#f4e6d2';
  wctx.font = 'bold 26px sans-serif';
  wctx.textAlign = 'center';
  wctx.textBaseline = 'middle';
  wctx.fillText('RESTROOM', 128, 36);
  const wcSignTex = new THREE.CanvasTexture(wcSignCanvas);
  const wcSign = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.62, 0.12), new THREE.MeshBasicMaterial({ map: wcSignTex }));
  wcSign.position.set(0.6, 4.15, -halfD + 0.3);
  scene.add(wcSign);
  // Two brass sinks + mirrors
  [-1.1, 0.4].forEach((sx) => {
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.65), walnutMat);
    vanity.position.set(sx, 0.45, -22.15);
    scene.add(vanity);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.14, 14), wcTileMat);
    basin.position.set(sx, 0.96, -22.12);
    scene.add(basin);
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.28, 8), brassMat);
    faucet.position.set(sx, 1.06, -22.35);
    scene.add(faucet);
    const mirror = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.15),
      new THREE.MeshStandardMaterial({ color: 0xaab4b8, roughness: 0.06, metalness: 0.92 })
    );
    mirror.position.set(sx, 1.9, -22.48);
    scene.add(mirror);
  });
  // Two stall partitions
  [2.2, 3.6].forEach((px) => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 1.9), trimMat);
    part.position.set(px, 1.05, -21.6);
    scene.add(part);
  });
  const toilet = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.68), wcTileMat);
  toilet.position.set(2.9, 0.26, -22.0);
  scene.add(toilet);
  const wcLight = new THREE.PointLight(0xffe6c2, 3.2, 9);
  wcLight.position.set(0.6, 3.4, -19.5);
  scene.add(wcLight);

  // Entrance Double Door (South wall)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 0.55), trimMat);
  doorFrame.position.set(0.6, 1.7, halfD - 0.1);
  scene.add(doorFrame);
  const doorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 2.9, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x0f1916, roughness: 0.2, metalness: 0.5, transparent: true, opacity: 0.72 })
  );
  doorGlass.position.set(0.6, 1.65, halfD - 0.1);
  scene.add(doorGlass);

  // Velvet Roast Neon/Brass Sign above entrance
  const signTex = createCafeSignTexture();
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.6, 0.14),
    new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x33200f, emissiveIntensity: 0.35 })
  );
  signMesh.position.set(0.6, 5.2, halfD - 0.35);
  signMesh.rotation.y = Math.PI;
  scene.add(signMesh);

  // === NARROW HALLWAY DIVISION ===
  // Subtle wooden arch pillars & divider runner framing the narrow hallway down the center
  const runner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 20.5),
    new THREE.MeshStandardMaterial({ color: 0x3b1714, roughness: 0.92 })
  );
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(-1.3, 0.015, -2.5);
  scene.add(runner);

  // Low wooden divider screen / columns creating a cozy narrow hallway feel
  [-7.2, -2.2, 2.8, 7.6].forEach((zPos) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.2, 0.32), trimMat);
    pillar.position.set(-3.2, 2.1, zPos);
    scene.add(pillar);
    const pillarRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.2, 0.32), trimMat);
    pillarRight.position.set(1.1, 1.1, zPos);
    if (zPos < 6) scene.add(pillarRight);
  });

  // === FIRST FLOOR MEZZANINE (Upper Division) ===
  const mezW = ROOM.mezzanineXMax - ROOM.mezzanineXMin;
  const mezD = ROOM.mezzanineZMax - ROOM.mezzanineZMin;
  const mezDeck = new THREE.Mesh(new THREE.BoxGeometry(mezW, 0.34, mezD), darkWoodMat);
  mezDeck.position.set(
    (ROOM.mezzanineXMin + ROOM.mezzanineXMax) / 2,
    ROOM.mezzanineY - 0.17,
    (ROOM.mezzanineZMin + ROOM.mezzanineZMax) / 2
  );
  mezDeck.receiveShadow = true;
  mezDeck.castShadow = true;
  scene.add(mezDeck);

  // Brass railing along East edge of mezzanine (overlooking bar & movie screen!)
  const addRailing = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(x2 - x1, z2 - z1);
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, len, 10), brassMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.rotation.y = ang - Math.PI / 2;
    topBar.position.set((x1 + x2) / 2, ROOM.mezzanineY + 1.05, (z1 + z2) / 2);
    scene.add(topBar);

    const midBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), brassMat);
    midBar.rotation.z = Math.PI / 2;
    midBar.rotation.y = ang - Math.PI / 2;
    midBar.position.set((x1 + x2) / 2, ROOM.mezzanineY + 0.55, (z1 + z2) / 2);
    scene.add(midBar);

    const steps = Math.max(2, Math.floor(len / 2.2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), trimMat);
      post.position.set(x1 + (x2 - x1) * t, ROOM.mezzanineY + 0.55, z1 + (z2 - z1) * t);
      scene.add(post);
    }
  };
  addRailing(ROOM.mezzanineXMax - 0.12, ROOM.mezzanineZMin, ROOM.mezzanineXMax - 0.12, ROOM.mezzanineZMax - 0.12);
  addRailing(-10.5, ROOM.mezzanineZMax - 0.12, ROOM.mezzanineXMax - 0.12, ROOM.mezzanineZMax - 0.12);

  // === STAIRWAY TO FIRST FLOOR ===
  const stairX = -13.2;
  const stairStartZ = 14.8;
  const stairEndZ = 7.4;
  const stairSteps = 14;
  const stairWidth = 2.6;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 0.5) / stairSteps;
    const stepY = t * ROOM.mezzanineY;
    const stepZ = stairStartZ + (stairEndZ - stairStartZ) * t;
    const step = new THREE.Mesh(new THREE.BoxGeometry(stairWidth, 0.28, 0.62), walnutMat);
    step.position.set(stairX, stepY - 0.12, stepZ);
    step.receiveShadow = true;
    step.castShadow = true;
    scene.add(step);
  }
  // Stair stringer / handrail
  const stairLen = Math.hypot(stairEndZ - stairStartZ, ROOM.mezzanineY);
  const stairAngle = Math.atan2(ROOM.mezzanineY, Math.abs(stairEndZ - stairStartZ));
  const handrail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, stairLen, 10), brassMat);
  handrail.position.set(stairX + stairWidth / 2 - 0.1, ROOM.mezzanineY / 2 + 0.95, (stairStartZ + stairEndZ) / 2);
  handrail.rotation.x = Math.PI / 2 - stairAngle;
  scene.add(handrail);

  // Helper to build a warm pendant lamp
  const addPendantLight = (x, y, z, intensity = 3.2, distance = 9, color = 0xffb86b) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 6), trimMat);
    cord.position.set(x, y + 0.45, z);
    scene.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 16, 1, true), brassMat);
    shade.position.set(x, y, z);
    scene.add(shade);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe0a8 })
    );
    bulb.position.set(x, y - 0.08, z);
    scene.add(bulb);
    const light = new THREE.PointLight(color, intensity, distance, 1.8);
    light.position.set(x, y - 0.2, z);
    scene.add(light);
  };

  // Helper to register clickable seat
  const registerSeat = (seatId, label, worldPos, sitRotY, floorY, meshParent, localPos) => {
    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.06, 14),
      new THREE.MeshStandardMaterial({
        color: 0xd4a359,
        roughness: 0.4,
        transparent: true,
        opacity: 0.16,
      })
    );
    marker.position.set(localPos.x, localPos.y + 0.04, localPos.z);
    marker.userData = { type: 'seat', seatId };
    meshParent.add(marker);
    interactiveMeshes.push(marker);

    seatTargets.push({
      id: seatId,
      label,
      x: worldPos.x,
      y: floorY,
      z: worldPos.z,
      rotY: sitRotY,
      occupiedBy: null,
      marker,
    });
  };

  // === BUILD THE 12 BOOTHS (8 Ground + 4 First Floor) WITH RANDOM PICTURES ===
  BOOTHS.forEach((b) => {
    const baseY = b.floor === 1 ? ROOM.mezzanineY : 0;
    const g = new THREE.Group();
    g.position.set(b.x, baseY, b.z);
    g.rotation.y = b.rotY;
    scene.add(g);

    const benchMat = b.artSeed % 2 === 0 ? leatherMat : greenBoothMat;

    // Back wall divider panel behind booth
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 0.18), trimMat);
    backPanel.position.set(0, 1.1, -1.65);
    g.add(backPanel);

    // Random vintage picture mounted on the booth!
    const artTex = createBoothArtTexture(b.artSeed);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.15, 0.08), brassMat);
    frame.position.set(0, 1.55, -1.53);
    g.add(frame);
    const painting = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.0),
      new THREE.MeshBasicMaterial({ map: artTex })
    );
    painting.position.set(0, 1.55, -1.48);
    g.add(painting);

    // Table in center
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.1, 1.15), walnutMat);
    tableTop.position.set(0, 0.8, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    g.add(tableTop);
    const tablePed = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.25, 0.78, 10), trimMat);
    tablePed.position.set(0, 0.39, 0);
    g.add(tablePed);

    // Two opposing cushioned benches
    [-1.08, 1.08].forEach((benchZ) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.48, 0.65), benchMat);
      seat.position.set(0, 0.24, benchZ);
      seat.receiveShadow = true;
      g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.92, 0.18), benchMat);
      back.position.set(0, 0.66, benchZ + (benchZ < 0 ? -0.28 : 0.28));
      g.add(back);
    });

    // Register 4 clickable seats inside the booth
    const localSeats = [
      { lx: -0.46, lz: -0.98, lr: 0 },
      { lx: 0.46, lz: -0.98, lr: 0 },
      { lx: -0.46, lz: 0.98, lr: Math.PI },
      { lx: 0.46, lz: 0.98, lr: Math.PI },
    ];
    localSeats.forEach((s, idx) => {
      const localV = new THREE.Vector3(s.lx, 0, s.lz);
      const worldV = localV.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), b.rotY).add(new THREE.Vector3(b.x, 0, b.z));
      registerSeat(`${b.id}-s${idx}`, `${b.label} (Seat ${idx + 1})`, worldV, b.rotY + s.lr, baseY, g, {
        x: s.lx,
        y: 0.48,
        z: s.lz,
      });
    });

    // Warm dim pendant lamp over each booth
    addPendantLight(b.x, baseY + 2.9, b.z, 2.6, 7.5, 0xffb363);
  });

  // === MASSIVE ENTRANCE BOOTH (10 SEATS, >8 people!) ===
  const bigBooth = new THREE.Group();
  bigBooth.position.set(0.6, 0, 11.8);
  scene.add(bigBooth);

  // Huge walnut communal table
  const bigTable = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.12, 1.8), walnutMat);
  bigTable.position.set(0, 0.82, 0);
  bigTable.castShadow = true;
  bigTable.receiveShadow = true;
  bigBooth.add(bigTable);
  [-2.3, 2.3].forEach((tx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, 0.8, 12), trimMat);
    leg.position.set(tx, 0.4, 0);
    bigBooth.add(leg);
  });

  // Wrap-around leather benches on North & South & ends (seats 10 comfortably!)
  [-1.35, 1.35].forEach((bz) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.48, 0.72), leatherMat);
    bench.position.set(0, 0.24, bz);
    bigBooth.add(bench);
    const back = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.96, 0.2), leatherMat);
    back.position.set(0, 0.68, bz + (bz < 0 ? -0.32 : 0.32));
    bigBooth.add(back);
  });
  // Register 10 seats (4 south, 4 north, 1 west, 1 east)
  const bigSeatXs = [-2.4, -0.8, 0.8, 2.4];
  bigSeatXs.forEach((sx, i) => {
    registerSeat(`ent-n${i}`, `Entrance Booth (N${i + 1})`, new THREE.Vector3(0.6 + sx, 0, 11.8 - 1.32), 0, 0, bigBooth, {
      x: sx,
      y: 0.48,
      z: -1.32,
    });
    registerSeat(`ent-s${i}`, `Entrance Booth (S${i + 1})`, new THREE.Vector3(0.6 + sx, 0, 11.8 + 1.32), Math.PI, 0, bigBooth, {
      x: sx,
      y: 0.48,
      z: 1.32,
    });
  });
  // 2 end chairs for 10 total!
  [-4.05, 4.05].forEach((ex, i) => {
    const chair = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.68), greenBoothMat);
    chair.position.set(ex, 0.24, 0);
    bigBooth.add(chair);
    registerSeat(
      `ent-e${i}`,
      `Entrance Booth (Head ${i + 1})`,
      new THREE.Vector3(0.6 + ex, 0, 11.8),
      i === 0 ? Math.PI / 2 : -Math.PI / 2,
      0,
      bigBooth,
      { x: ex, y: 0.48, z: 0 }
    );
  });
  addPendantLight(0.6, 3.6, 11.8, 4.8, 12, 0xffc680);

  // === RIGHT-SIDE BARTENDER BAR & ESPRESSO / BEER COUNTER ===
  const barGroup = new THREE.Group();
  barGroup.position.set(11.6, 0, 0.2);
  scene.add(barGroup);

  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.12, 10.6), trimMat);
  counterBody.position.set(-1.1, 0.56, 0);
  counterBody.castShadow = true;
  counterBody.receiveShadow = true;
  barGroup.add(counterBody);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 11.0), walnutMat);
  counterTop.position.set(-1.1, 1.16, 0);
  counterTop.receiveShadow = true;
  barGroup.add(counterTop);

  // Back bar shelving with bottles & coffee espresso machine
  const backShelf = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.2, 10.2), darkWoodMat);
  backShelf.position.set(2.4, 2.1, 0);
  barGroup.add(backShelf);

  // Colorful bottles along shelves
  const bottleColors = [0x8b4513, 0x2e6f40, 0xd4a359, 0x6e1e1e, 0x45301f];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 12; i++) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.09, 0.48, 8),
        new THREE.MeshStandardMaterial({
          color: bottleColors[(i + row) % bottleColors.length],
          roughness: 0.25,
          metalness: 0.2,
          transparent: true,
          opacity: 0.85,
        })
      );
      bottle.position.set(1.9, 1.7 + row * 1.1, -4.1 + i * 0.75);
      barGroup.add(bottle);
    }
  }

  // Brass Espresso Machine on bar counter
  const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 1.1), brassMat);
  espresso.position.set(-0.9, 1.48, -2.5);
  barGroup.add(espresso);

  // Beer Tap Tower with 4 Handles (classic bar look!)
  const tapTower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.68, 12), brassMat);
  tapTower.position.set(-0.9, 1.54, 1.8);
  barGroup.add(tapTower);
  [-0.22, -0.07, 0.08, 0.23].forEach((tz, i) => {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.03, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x24140b : 0x1e4d3b, roughness: 0.4 })
    );
    handle.position.set(-1.02, 1.86, 1.8 + tz);
    handle.rotation.z = 0.25;
    barGroup.add(handle);
  });

  // Glowing amber under-bar strip light
  const underBarStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.06, 10.4),
    new THREE.MeshBasicMaterial({ color: 0xffb347 })
  );
  underBarStrip.position.set(-1.82, 1.06, 0);
  barGroup.add(underBarStrip);

  // Glowing "BAR • OPEN" neon-style sign above shelves
  const barSignCanvas = document.createElement('canvas');
  barSignCanvas.width = 256;
  barSignCanvas.height = 72;
  const bctx = barSignCanvas.getContext('2d');
  bctx.fillStyle = '#180d08';
  bctx.fillRect(0, 0, 256, 72);
  bctx.strokeStyle = '#ff9f43';
  bctx.lineWidth = 4;
  bctx.strokeRect(4, 4, 248, 64);
  bctx.fillStyle = '#ffd285';
  bctx.font = 'bold 34px Georgia, serif';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillText('BAR • OPEN', 128, 37);
  const barSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.85, 3.0),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(barSignCanvas) })
  );
  barSign.position.set(2.15, 6.75, 0);
  barSign.rotation.y = Math.PI;
  barGroup.add(barSign);

  // Menu Chalkboard behind bartender
  const menuTex = createMenuBoardTexture();
  const menuBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.6, 5.2),
    new THREE.MeshStandardMaterial({ map: menuTex, emissive: 0x16241a, emissiveIntensity: 0.25 })
  );
  menuBoard.position.set(2.1, 4.9, 0);
  menuBoard.rotation.y = Math.PI;
  barGroup.add(menuBoard);

  // 4 Bar Stools in front of counter
  [-3.2, -1.1, 1.1, 3.2].forEach((sz, idx) => {
    const stool = new THREE.Group();
    stool.position.set(-2.65, 0, sz);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 0.68, 10), brassMat);
    base.position.y = 0.34;
    stool.add(base);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14), leatherMat);
    cushion.position.y = 0.72;
    stool.add(cushion);
    barGroup.add(stool);
    registerSeat(
      `bar-s${idx}`,
      `Bar Stool ${idx + 1}`,
      new THREE.Vector3(11.6 - 2.65, 0, 0.2 + sz),
      Math.PI / 2,
      0,
      stool,
      { x: 0, y: 0.78, z: 0 }
    );
  });

  // Bar pendant lights
  addPendantLight(10.5, 3.6, -2.6, 4.2, 10, 0xffc680);
  addPendantLight(10.5, 3.6, 0.2, 4.2, 10, 0xffc680);
  addPendantLight(10.5, 3.6, 3.0, 4.2, 10, 0xffc680);

  // === NPC BARTENDER ("Arthur") ===
  const bartender = new StickmanAvatar({
    id: 'npc-bartender',
    name: 'Arthur (Bartender)',
    color: '#1e4d3b',
    isNPC: true,
    isBartender: true,
  });
  bartender.group.position.set(12.1, 0, 0.2);
  bartender.group.rotation.y = -Math.PI / 2;
  scene.add(bartender.group);
  // Make bartender clickable to open menu
  bartender.group.traverse((child) => {
    if (child.isMesh) {
      child.userData = { type: 'bartender' };
      interactiveMeshes.push(child);
    }
  });
  npcs.push(bartender);

  // === MOVIE / SCREEN-SHARING WALL SCREEN (Right next to the bartender!) ===
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 960;
  screenCanvas.height = 540;
  const screenCtx = screenCanvas.getContext('2d');
  const ambientScreenTex = new THREE.CanvasTexture(screenCanvas);
  ambientScreenTex.colorSpace = THREE.SRGBColorSpace;

  const screenGroup = new THREE.Group();
  screenGroup.position.set(11.4, 4.0, -11.4);
  screenGroup.rotation.y = -Math.PI / 4.2; // Angled toward booths & upper floor!
  scene.add(screenGroup);

  const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(7.9, 4.6, 0.22), trimMat);
  screenGroup.add(screenFrame);
  const screenMat = new THREE.MeshBasicMaterial({ map: ambientScreenTex });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.16), screenMat);
  screenMesh.position.z = 0.13;
  screenMesh.userData = { type: 'screen' };
  screenGroup.add(screenMesh);
  interactiveMeshes.push(screenMesh);

  // Subtle screen glow light
  const screenGlow = new THREE.PointLight(0xffcf99, 3.0, 12);
  screenGlow.position.set(0, 0, 1.5);
  screenGroup.add(screenGlow);

  // === COZY NPC PATRONS (So cafe feels alive right away) ===
  const npcConfigs = [
    { name: 'Clara', seatId: 'g1-s0', color: '#8c4a2f', drink: { type: 'coffee', cupColor: '#1e4d3b' } },
    { name: 'Miles', seatId: 'g6-s2', color: '#3e546d', drink: { type: 'beer', color: '#c97b24' } },
    { name: 'Nora', seatId: 'u2-s0', color: '#6e2f2b', drink: { type: 'coffee', cupColor: '#efe6d8' } },
  ];
  npcConfigs.forEach((cfg) => {
    const seat = seatTargets.find((s) => s.id === cfg.seatId);
    if (!seat) return;
    const npc = new StickmanAvatar({
      id: `npc-${cfg.name.toLowerCase()}`,
      name: cfg.name,
      color: cfg.color,
      isNPC: true,
    });
    npc.seated = true;
    npc.setDrink(cfg.drink);
    npc.group.position.set(seat.x, seat.y, seat.z);
    npc.group.rotation.y = seat.rotY;
    scene.add(npc.group);
    seat.occupiedBy = npc.id;
    npcs.push(npc);
  });

  // Ambient noir cinema animation drawer
  function updateAmbientScreen(time) {
    if (screenMat.map !== ambientScreenTex) return;
    const w = screenCanvas.width;
    const h = screenCanvas.height;
    screenCtx.fillStyle = '#120d0a';
    screenCtx.fillRect(0, 0, w, h);

    // Warm sunset / jazz lounge silhouette gradient
    const grad = screenCtx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, 480);
    grad.addColorStop(0, '#7c4820');
    grad.addColorStop(0.55, '#2b180e');
    grad.addColorStop(1, '#0d0806');
    screenCtx.fillStyle = grad;
    screenCtx.fillRect(0, 0, w, h);

    // Animated film reel circles & warm floating motes
    screenCtx.strokeStyle = 'rgba(236, 194, 123, 0.16)';
    screenCtx.lineWidth = 2;
    const r = 130 + Math.sin(time * 0.8) * 18;
    screenCtx.beginPath();
    screenCtx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    screenCtx.stroke();

    for (let i = 0; i < 16; i++) {
      const px = ((i * 97 + time * 18) % w);
      const py = ((i * 61 + Math.sin(time * 0.5 + i) * 30 + h) % h);
      screenCtx.fillStyle = `rgba(255, 220, 160, ${0.15 + (i % 3) * 0.08})`;
      screenCtx.beginPath();
      screenCtx.arc(px, py, 2 + (i % 4), 0, Math.PI * 2);
      screenCtx.fill();
    }

    screenCtx.fillStyle = '#f4e6d2';
    screenCtx.font = 'bold 54px Georgia, serif';
    screenCtx.textAlign = 'center';
    screenCtx.fillText('Velvet Roast Cinema', w / 2, h / 2 - 14);

    screenCtx.fillStyle = '#d4a359';
    screenCtx.font = '22px sans-serif';
    screenCtx.fillText('Click "Screen" to share your screen or play a movie', w / 2, h / 2 + 34);

    ambientScreenTex.needsUpdate = true;
  }

  // === ROAMING WAITERS ===
  const waiters = WAITER_ROUTES.map((route, idx) => {
    const w = new StickmanAvatar({
      id: `npc-waiter-${idx}`,
      name: route.name,
      color: route.color,
      isNPC: true,
      isWaiter: true,
    });
    const startPt = route.waypoints[0];
    w.group.position.set(startPt.x, 0, startPt.z);
    w.walking = true;
    scene.add(w.group);
    npcs.push(w);
    return { avatar: w, waypoints: route.waypoints, targetIdx: 1, speed: 1.5 + idx * 0.25, pauseTimer: 0 };
  });

  function updateWaiters(dt) {
    waiters.forEach((w) => {
      if (w.pauseTimer > 0) {
        w.pauseTimer -= dt;
        w.avatar.walking = false;
        return;
      }
      const target = w.waypoints[w.targetIdx];
      const pos = w.avatar.group.position;
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.35) {
        w.targetIdx = (w.targetIdx + 1) % w.waypoints.length;
        w.pauseTimer = 1.4 + Math.random() * 1.6;
        w.avatar.walking = false;
      } else {
        const step = w.speed * dt;
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        w.avatar.group.rotation.y = Math.atan2(dx, dz);
        w.avatar.walking = true;
      }
    });
  }

  return {
    seatTargets,
    interactiveMeshes,
    npcs,
    waiters,
    updateWaiters,
    bartender,
    screenMat,
    ambientScreenTex,
    updateAmbientScreen,
  };
}
