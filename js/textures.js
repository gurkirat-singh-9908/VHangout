import * as THREE from 'three';

// Seeded PRNG for deterministic random booth pictures
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWoodFloorTexture(dark = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = dark ? '#24160e' : '#3d2517';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    const shade = (Math.sin(y * 0.13) * 0.5 + 0.5) * 20;
    const baseR = (dark ? 40 : 66) + shade;
    const baseG = (dark ? 24 : 40) + shade * 0.6;
    const baseB = (dark ? 15 : 24) + shade * 0.35;
    ctx.fillStyle = `rgb(${baseR | 0}, ${baseG | 0}, ${baseB | 0})`;
    ctx.fillRect(0, y + 1, 512, plankH - 2);

    // Grain lines
    ctx.strokeStyle = 'rgba(18, 10, 5, 0.28)';
    for (let g = 0; g < 14; g++) {
      ctx.beginPath();
      const gy = y + Math.random() * plankH;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + (Math.random() - 0.5) * 8, 340, gy + (Math.random() - 0.5) * 8, 512, gy);
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(10, 6, 3, 0.6)';
    ctx.fillRect(0, y, 512, 2);
    const jointX = ((y / plankH) * 193) % 440 + 36;
    ctx.fillRect(jointX, y, 2, plankH);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrickWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1d120c';
  ctx.fillRect(0, 0, 512, 512);

  const brickW = 64;
  const brickH = 28;
  for (let row = 0; row < 512 / brickH; row++) {
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col < 512 / brickW + 1; col++) {
      const r = 62 + Math.floor(Math.random() * 26);
      const g = 34 + Math.floor(Math.random() * 14);
      const b = 22 + Math.floor(Math.random() * 10);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(col * brickW + offset + 2, row * brickH + 2, brickW - 4, brickH - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBoothArtTexture(seed) {
  const rand = mulberry32(seed * 997 + 17);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  const palettes = [
    ['#1e2a2f', '#d4a359', '#7d3a2c', '#f4e6d2'],
    ['#2b1b14', '#e09f3e', '#540b0e', '#fff3b0'],
    ['#182923', '#9db4ab', '#d4a359', '#e7d8c9'],
    ['#221c2a', '#c97b63', '#f2cc8f', '#3d405b'],
    ['#2c1f16', '#b08968', '#7f5539', '#ede0d4'],
  ];
  const pal = palettes[seed % palettes.length];
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, 256, 192);

  const style = seed % 4;
  if (style === 0) {
    // Abstract jazz sax / moonlit city vibe
    ctx.fillStyle = pal[1];
    ctx.beginPath();
    ctx.arc(178, 56, 32, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      const bx = i * 30;
      const bh = 40 + rand() * 90;
      ctx.fillStyle = i % 2 === 0 ? pal[2] : '#120d0a';
      ctx.fillRect(bx, 192 - bh, 26, bh);
      // Tiny window lights
      ctx.fillStyle = pal[3];
      for (let wy = 192 - bh + 10; wy < 180; wy += 16) {
        if (rand() > 0.45) ctx.fillRect(bx + 6, wy, 4, 6);
        if (rand() > 0.45) ctx.fillRect(bx + 15, wy, 4, 6);
      }
    }
  } else if (style === 1) {
    // Coffee cup vintage poster
    ctx.fillStyle = pal[1];
    ctx.fillRect(16, 16, 224, 160);
    ctx.fillStyle = pal[0];
    ctx.fillRect(24, 24, 208, 144);
    // Cup
    ctx.fillStyle = pal[3];
    ctx.beginPath();
    ctx.roundRect(96, 86, 64, 52, [6, 6, 24, 24]);
    ctx.fill();
    ctx.strokeStyle = pal[3];
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(160, 108, 13, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    // Steam
    ctx.strokeStyle = pal[1];
    ctx.lineWidth = 3;
    for (let s = 0; s < 3; s++) {
      const sx = 112 + s * 16;
      ctx.beginPath();
      ctx.moveTo(sx, 78);
      ctx.quadraticCurveTo(sx - 8, 62, sx + 4, 46);
      ctx.stroke();
    }
    ctx.fillStyle = pal[1];
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('VELVET ROAST', 128, 156);
  } else if (style === 2) {
    // Vinyl record & gold waves
    ctx.fillStyle = '#0e0b09';
    ctx.beginPath();
    ctx.arc(128, 96, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    for (let r = 26; r < 62; r += 7) {
      ctx.beginPath();
      ctx.arc(128, 96, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = pal[2];
    ctx.beginPath();
    ctx.arc(128, 96, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal[0];
    ctx.beginPath();
    ctx.arc(128, 96, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal[3];
    ctx.font = 'italic 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Late Night Jazz', 128, 24);
  } else {
    // Warm mid-century geometric art
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = pal[i % pal.length];
      ctx.beginPath();
      ctx.arc(40 + rand() * 176, 36 + rand() * 120, 18 + rand() * 42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = pal[3];
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 20, 212, 152);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMenuBoardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 280;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#18241d';
  ctx.fillRect(0, 0, 512, 280);
  ctx.strokeStyle = '#d4a359';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 264);

  ctx.fillStyle = '#ecc27b';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('VELVET ROAST BAR & CAFE', 256, 52);

  ctx.strokeStyle = 'rgba(236, 194, 123, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 68);
  ctx.lineTo(448, 68);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillStyle = '#d4a359';
  ctx.fillText('ESPRESSO & BREW', 44, 102);
  ctx.fillText('DRAFT & CLASSICS', 278, 102);

  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#f4e6d2';
  const left = ['Double Espresso ..... $4.00', 'Caramel Latte ....... $5.50', 'Midnight Mocha ...... $5.75', 'Emerald Matcha ...... $5.25'];
  const right = ['Amber Lager ......... $7.00', 'Midnight Stout ...... $7.50', 'Golden Haze IPA ..... $7.25', 'Old Fashioned ...... $11.00'];
  left.forEach((line, i) => ctx.fillText(line, 44, 136 + i * 30));
  right.forEach((line, i) => ctx.fillText(line, 278, 136 + i * 30));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCafeSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#142a21';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#d4a359';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#f4e6d2';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Velvet Roast', 256, 86);

  ctx.fillStyle = '#d4a359';
  ctx.font = '18px sans-serif';
  ctx.fillText('COFFEE  •  CRAFT BEER  •  SLOW JAZZ  •  CINEMA', 256, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFallbackAvatarTexture(name, color = '#2f6f52') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#241710';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle colored halo circle
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f4e6d2';
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.fill();

  // Initials or cute stickman smile
  const initials = (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || '?';

  ctx.fillStyle = '#241710';
  ctx.font = 'bold 76px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials, 128, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
