import * as THREE from 'three';
import { BODY_TYPES } from './config.js';
import { createFallbackAvatarTexture } from './textures.js';

export class StickmanAvatar {
  constructor({ id, name, color = '#2f6f52', bodyType = 'classic', isNPC = false, isBartender = false, isWaiter = false }) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.bodyType = bodyType;
    this.isNPC = isNPC;
    this.isBartender = isBartender;
    this.isWaiter = isWaiter;

    this.group = new THREE.Group();
    this.seated = false;
    this.walking = false;
    this.sipping = false;
    this.sipTimer = 0;
    this.emote = null;
    this.emoteTimer = 0;
    this.drink = null;
    this.videoTexture = null;
    this.hasLiveVideo = false;
    this.speaking = false;
    this.phase = Math.random() * Math.PI * 2;
    this.reactionSprite = null;
    this.reactionTimer = 0;

    this._buildMesh();
  }

  _getBodySpec() {
    return BODY_TYPES.find((b) => b.id === this.bodyType) || BODY_TYPES[0];
  }

  _buildMesh() {
    const spec = this._getBodySpec();
    const lineMat = new THREE.MeshStandardMaterial({
      color: this.isBartender ? 0x16110d : 0x1d140f,
      roughness: 0.7,
      metalness: 0.1,
    });
    const coatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.isBartender ? '#1e4d3b' : this.color),
      roughness: 0.65,
      metalness: 0.08,
    });

    this.bodyPivot = new THREE.Group();
    this.bodyPivot.scale.setScalar(spec.scale);
    this.group.add(this.bodyPivot);

    const hipY = spec.legH;
    const torsoCenterY = hipY + spec.torsoH / 2;
    const shoulderY = hipY + spec.torsoH;

    // Torso shaped by chosen bodyType
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.torsoTop, spec.torsoBot, spec.torsoH, 12),
      coatMat
    );
    torso.position.y = torsoCenterY;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // Bartender / waiter apron & bow tie
    if (this.isBartender || this.isWaiter) {
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(spec.torsoTop * 2.1, spec.torsoH * 0.78, 0.04),
        new THREE.MeshStandardMaterial({ color: this.isWaiter ? 0x181210 : 0x3b2416, roughness: 0.8 })
      );
      apron.position.set(0, torsoCenterY - 0.1, spec.torsoBot + 0.02);
      this.bodyPivot.add(apron);

      const bow = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.05, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.4 })
      );
      bow.position.set(0, shoulderY - 0.06, spec.torsoTop + 0.02);
      this.bodyPivot.add(bow);
    }

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 8), lineMat);
    neck.position.y = shoulderY + 0.06;
    this.bodyPivot.add(neck);

    // Circular Head (live webcam VideoTexture or initials fallback)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, shoulderY + 0.38, 0);
    this.bodyPivot.add(this.headGroup);

    this.headRingMat = new THREE.MeshBasicMaterial({
      color: this.isBartender || this.isWaiter ? 0xd4a359 : 0x5d442b,
      side: THREE.DoubleSide,
    });
    const headRing = new THREE.Mesh(new THREE.RingGeometry(0.275, 0.315, 32), this.headRingMat);
    headRing.position.z = -0.01;
    this.headGroup.add(headRing);

    this.fallbackTex = createFallbackAvatarTexture(this.name, this.isBartender ? '#1e4d3b' : this.color);
    this.faceMat = new THREE.MeshBasicMaterial({
      map: this.fallbackTex,
      side: THREE.DoubleSide,
    });
    this.faceMesh = new THREE.Mesh(new THREE.CircleGeometry(0.275, 32), this.faceMat);
    this.headGroup.add(this.faceMesh);

    const backDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.272, 32),
      new THREE.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.9, side: THREE.DoubleSide })
    );
    backDisc.position.z = -0.018;
    this.headGroup.add(backDisc);

    // Nameplate sprite
    this.nameSprite = this._createNameplate(this.name);
    this.nameSprite.position.set(0, shoulderY + 0.9, 0);
    this.bodyPivot.add(this.nameSprite);

    // Left Arm
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-spec.shoulderW, shoulderY - 0.04, 0);
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.56, 8), lineMat);
    leftArm.position.y = -0.26;
    this.leftArmPivot.add(leftArm);
    this.bodyPivot.add(this.leftArmPivot);

    // Waiter serving tray on left hand!
    if (this.isWaiter) {
      const tray = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.24, 0.035, 16),
        new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.25, metalness: 0.8 })
      );
      tray.position.set(0, -0.5, 0.24);
      this.leftArmPivot.add(tray);

      const glass1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.04, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0xc97b24, roughness: 0.2, transparent: true, opacity: 0.85 })
      );
      glass1.position.set(-0.08, -0.42, 0.24);
      this.leftArmPivot.add(glass1);

      const mug2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.045, 0.11, 10),
        new THREE.MeshStandardMaterial({ color: 0xf4e6d2, roughness: 0.4 })
      );
      mug2.position.set(0.09, -0.43, 0.22);
      this.leftArmPivot.add(mug2);
    }

    // Right Arm
    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(spec.shoulderW, shoulderY - 0.04, 0);
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.56, 8), lineMat);
    rightArm.position.y = -0.26;
    this.rightArmPivot.add(rightArm);

    this.drinkMount = new THREE.Group();
    this.drinkMount.position.set(0, -0.52, 0.09);
    this.rightArmPivot.add(this.drinkMount);
    this.bodyPivot.add(this.rightArmPivot);

    // Legs
    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.08, hipY, 0);
    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, spec.legH, 8), lineMat);
    leftLeg.position.y = -spec.legH / 2;
    this.leftLegPivot.add(leftLeg);
    this.bodyPivot.add(this.leftLegPivot);

    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.08, hipY, 0);
    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, spec.legH, 8), lineMat);
    rightLeg.position.y = -spec.legH / 2;
    this.rightLegPivot.add(rightLeg);
    this.bodyPivot.add(this.rightLegPivot);
  }

  _createNameplate(label) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 56;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(18, 11, 7, 0.76)';
    ctx.beginPath();
    ctx.roundRect(12, 8, 232, 40, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f4e6d2';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 18), 128, 29);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.15, 0.25, 1);
    return sprite;
  }

  showReaction(text, bg = '#2b180e') {
    if (this.reactionSprite) {
      this.bodyPivot.remove(this.reactionSprite);
      this.reactionSprite.material.map.dispose();
      this.reactionSprite.material.dispose();
      this.reactionSprite = null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(16, 14, 224, 68, 26);
    ctx.fill();
    ctx.strokeStyle = '#ecc27b';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#fff5e0';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 49);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sprite.scale.set(1.45, 0.54, 1);
    sprite.position.set(0, 2.75, 0);
    this.bodyPivot.add(sprite);
    this.reactionSprite = sprite;
    this.reactionTimer = 2.0;
  }

  triggerEmote(emoteId) {
    this.emote = emoteId;
    this.emoteTimer = emoteId === 'lapdance' ? 3.2 : 1.5;
    if (emoteId === 'kiss') this.showReaction('💋 MWAH!', '#6b2038');
    else if (emoteId === 'slap') this.showReaction('👋 SLAP!', '#7a2518');
    else if (emoteId === 'splash') this.showReaction('💦 SPLASH!', '#1d4d6b');
    else if (emoteId === 'lapdance') this.showReaction('💃 GROOVE!', '#4c265c');
    else if (emoteId === 'cheers') this.showReaction('🥂 CHEERS!', '#1e4d3b');
    else if (emoteId === 'wave') this.showReaction('✋ HEY!', '#5a3822');
    else if (emoteId === 'hit') this.showReaction('😵 OUCH!', '#7a2518');
  }

  setBodyType(bodyType) {
    if (this.bodyType === bodyType) return;
    this.bodyType = bodyType;
    const wasDrink = this.drink;
    const wasVid = this.videoTexture;
    this.group.remove(this.bodyPivot);
    this._buildMesh();
    if (wasDrink) this.setDrink(wasDrink);
    if (wasVid) {
      this.videoTexture = wasVid;
      this.faceMat.map = wasVid;
      this.faceMat.needsUpdate = true;
      this.hasLiveVideo = true;
    }
  }

  setName(name) {
    this.name = name;
    this.bodyPivot.remove(this.nameSprite);
    this.nameSprite.material.map.dispose();
    this.nameSprite.material.dispose();
    this.nameSprite = this._createNameplate(name);
    this.nameSprite.position.set(0, this._getBodySpec().legH + this._getBodySpec().torsoH + 0.9, 0);
    this.bodyPivot.add(this.nameSprite);
    if (!this.hasLiveVideo) {
      this.fallbackTex.dispose();
      this.fallbackTex = createFallbackAvatarTexture(name, this.color);
      this.faceMat.map = this.fallbackTex;
      this.faceMat.needsUpdate = true;
    }
  }

  attachVideoElement(videoEl) {
    if (!videoEl) {
      this.clearVideo();
      return;
    }
    if (this.videoTexture) this.videoTexture.dispose();
    const tex = new THREE.VideoTexture(videoEl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.repeat.x = -1;
    tex.offset.x = 1;
    this.videoTexture = tex;
    this.faceMat.map = tex;
    this.faceMat.needsUpdate = true;
    this.hasLiveVideo = true;
  }

  clearVideo() {
    if (this.videoTexture) {
      this.videoTexture.dispose();
      this.videoTexture = null;
    }
    this.hasLiveVideo = false;
    this.faceMat.map = this.fallbackTex;
    this.faceMat.needsUpdate = true;
  }

  setSpeaking(isSpeaking) {
    this.speaking = isSpeaking;
    this.headRingMat.color.setHex(isSpeaking ? 0x4ade80 : this.isBartender || this.isWaiter ? 0xd4a359 : 0x5d442b);
  }

  setDrink(drinkObj) {
    this.drink = drinkObj;
    while (this.drinkMount.children.length > 0) {
      this.drinkMount.remove(this.drinkMount.children[0]);
    }
    if (!drinkObj) return;

    if (drinkObj.type === 'coffee') {
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.068, 0.16, 12),
        new THREE.MeshStandardMaterial({ color: drinkObj.cupColor || 0x1e4d3b, roughness: 0.45 })
      );
      mug.position.set(0, 0.02, 0.05);
      this.drinkMount.add(mug);
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.03, 12),
        new THREE.MeshStandardMaterial({ color: 0xf4e6d2, roughness: 0.5 })
      );
      lid.position.set(0, 0.105, 0.05);
      this.drinkMount.add(lid);
    } else if (drinkObj.type === 'beer') {
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.06, 0.24, 12),
        new THREE.MeshStandardMaterial({ color: drinkObj.color || 0xc97b24, roughness: 0.2, transparent: true, opacity: 0.88 })
      );
      glass.position.set(0, 0.06, 0.05);
      this.drinkMount.add(glass);
      const foam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.077, 0.075, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: 0xfff5e0, roughness: 0.9 })
      );
      foam.position.set(0, 0.185, 0.05);
      this.drinkMount.add(foam);
    } else {
      const rocks = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.07, 0.13, 10),
        new THREE.MeshStandardMaterial({ color: drinkObj.color || 0xa84f18, roughness: 0.2, transparent: true, opacity: 0.82 })
      );
      rocks.position.set(0, 0.02, 0.05);
      this.drinkMount.add(rocks);
    }
  }

  triggerSip() {
    if (!this.drink) return;
    this.sipping = true;
    this.sipTimer = 1.4;
  }

  update(dt, time, camera) {
    if (camera) {
      const camPos = new THREE.Vector3();
      camera.getWorldPosition(camPos);
      this.headGroup.lookAt(camPos.x, this.headGroup.getWorldPosition(new THREE.Vector3()).y, camPos.z);
    }

    if (this.sipTimer > 0) {
      this.sipTimer -= dt;
      if (this.sipTimer <= 0) this.sipping = false;
    }

    if (this.emoteTimer > 0) {
      this.emoteTimer -= dt;
      if (this.emoteTimer <= 0) this.emote = null;
    }

    if (this.reactionTimer > 0) {
      this.reactionTimer -= dt;
      if (this.reactionSprite) {
        this.reactionSprite.position.y += dt * 0.28;
      }
      if (this.reactionTimer <= 0 && this.reactionSprite) {
        this.bodyPivot.remove(this.reactionSprite);
        this.reactionSprite.material.map.dispose();
        this.reactionSprite.material.dispose();
        this.reactionSprite = null;
      }
    }

    const breathe = Math.sin(time * 2.1 + this.phase) * 0.015;
    this.bodyPivot.rotation.z = 0;
    this.bodyPivot.rotation.x = 0;

    // Special Emote Overrides
    if (this.emote === 'lapdance') {
      this.bodyPivot.position.y = Math.abs(Math.sin(time * 9)) * 0.12 - (this.seated ? 0.22 : 0);
      this.bodyPivot.rotation.z = Math.sin(time * 6) * 0.22;
      this.bodyPivot.rotation.x = Math.sin(time * 3) * 0.16;
      this.leftArmPivot.rotation.x = -2.1 + Math.sin(time * 8) * 0.35;
      this.rightArmPivot.rotation.x = -2.1 - Math.sin(time * 8) * 0.35;
      this.leftLegPivot.rotation.x = this.seated ? -1.4 : Math.sin(time * 6) * 0.25;
      this.rightLegPivot.rotation.x = this.seated ? -1.4 : -Math.sin(time * 6) * 0.25;
      return;
    }

    if (this.emote === 'slap') {
      this.rightArmPivot.rotation.x = -1.6;
      this.rightArmPivot.rotation.z = Math.sin(time * 28) * 0.9;
      this.bodyPivot.rotation.y = Math.sin(time * 18) * 0.2;
      return;
    }

    if (this.emote === 'hit') {
      this.bodyPivot.rotation.z = Math.sin(time * 26) * 0.28;
      this.bodyPivot.rotation.x = -0.22;
      return;
    }

    if (this.emote === 'kiss') {
      this.bodyPivot.rotation.x = 0.22;
      this.rightArmPivot.rotation.x = -1.85;
      this.rightArmPivot.rotation.z = -0.3;
      return;
    }

    if (this.emote === 'wave') {
      this.rightArmPivot.rotation.x = -2.5;
      this.rightArmPivot.rotation.z = Math.sin(time * 12) * 0.45;
      return;
    }

    if (this.emote === 'cheers') {
      this.rightArmPivot.rotation.x = -2.1;
      this.rightArmPivot.rotation.z = -0.1;
      return;
    }

    if (this.emote === 'splash') {
      this.rightArmPivot.rotation.x = -1.9;
      this.rightArmPivot.rotation.z = -0.4;
      this.bodyPivot.rotation.x = 0.18;
      return;
    }

    // Normal states
    if (this.seated) {
      this.bodyPivot.position.y = -0.24 + breathe;
      this.leftLegPivot.rotation.x = -Math.PI / 2 + 0.12;
      this.rightLegPivot.rotation.x = -Math.PI / 2 + 0.12;
      this.leftArmPivot.rotation.x = -0.55;
      if (this.sipping) {
        this.rightArmPivot.rotation.x = -2.25;
        this.rightArmPivot.rotation.z = -0.18;
      } else if (this.drink) {
        this.rightArmPivot.rotation.x = -0.95 + Math.sin(time * 1.4 + this.phase) * 0.05;
        this.rightArmPivot.rotation.z = 0;
      } else {
        this.rightArmPivot.rotation.x = -0.5;
        this.rightArmPivot.rotation.z = 0;
      }
    } else if (this.walking) {
      const swing = Math.sin(time * 7.5 + this.phase) * 0.55;
      this.bodyPivot.position.y = Math.abs(Math.sin(time * 7.5 + this.phase)) * 0.04;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = this.isWaiter ? -1.15 : -swing * 0.65;
      this.rightArmPivot.rotation.x = this.drink ? -0.95 : swing * 0.65;
      this.rightArmPivot.rotation.z = 0;
    } else {
      this.bodyPivot.position.y = breathe;
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.leftArmPivot.rotation.x = this.isWaiter ? -1.15 : this.isBartender ? -0.35 + Math.sin(time * 1.6) * 0.12 : 0;
      if (this.sipping) {
        this.rightArmPivot.rotation.x = -2.25;
        this.rightArmPivot.rotation.z = -0.18;
      } else if (this.drink) {
        this.rightArmPivot.rotation.x = -0.95;
        this.rightArmPivot.rotation.z = 0;
      } else if (this.isBartender) {
        this.rightArmPivot.rotation.x = -0.55 + Math.sin(time * 2.3) * 0.15;
        this.rightArmPivot.rotation.z = 0;
      } else {
        this.rightArmPivot.rotation.x = 0;
        this.rightArmPivot.rotation.z = 0;
      }
    }
  }
}
