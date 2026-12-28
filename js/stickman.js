import * as THREE from 'three';
import { createFallbackAvatarTexture } from './textures.js';

export class StickmanAvatar {
  constructor({ id, name, color = '#2f6f52', isNPC = false, isBartender = false }) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.isNPC = isNPC;
    this.isBartender = isBartender;

    this.group = new THREE.Group();
    this.seated = false;
    this.walking = false;
    this.sipping = false;
    this.sipTimer = 0;
    this.drink = null;
    this.videoTexture = null;
    this.hasLiveVideo = false;
    this.speaking = false;
    this.phase = Math.random() * Math.PI * 2;

    this._buildMesh();
  }

  _buildMesh() {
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
    this.group.add(this.bodyPivot);

    // Torso (slim stickman + subtle coat vest)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.72, 10), coatMat);
    torso.position.y = 1.08;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // Bartender white shirt + bow tie / apron accent
    if (this.isBartender) {
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.56, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.8 })
      );
      apron.position.set(0, 0.94, 0.12);
      this.bodyPivot.add(apron);

      const bow = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.05, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.4 })
      );
      bow.position.set(0, 1.38, 0.11);
      this.bodyPivot.add(bow);
    }

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 8), lineMat);
    neck.position.y = 1.5;
    this.bodyPivot.add(neck);

    // Circular Head (replaces blank circle with LIVE webcam video!)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.82, 0);
    this.bodyPivot.add(this.headGroup);

    // Brass / speaking glow ring behind the circular face
    this.headRingMat = new THREE.MeshBasicMaterial({
      color: this.isBartender ? 0xd4a359 : 0x5d442b,
      side: THREE.DoubleSide,
    });
    const headRing = new THREE.Mesh(new THREE.RingGeometry(0.275, 0.315, 32), this.headRingMat);
    headRing.position.z = -0.01;
    this.headGroup.add(headRing);

    // Head disc front & back (DoubleSide so visible from any angle)
    this.fallbackTex = createFallbackAvatarTexture(this.name, this.isBartender ? '#1e4d3b' : this.color);
    this.faceMat = new THREE.MeshBasicMaterial({
      map: this.fallbackTex,
      side: THREE.DoubleSide,
    });
    this.faceMesh = new THREE.Mesh(new THREE.CircleGeometry(0.275, 32), this.faceMat);
    this.headGroup.add(this.faceMesh);

    // Thin dark backing disc slightly behind so it feels like a physical coin/sticker head
    const backDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.272, 32),
      new THREE.MeshStandardMaterial({ color: 0x1a120d, roughness: 0.9, side: THREE.DoubleSide })
    );
    backDisc.position.z = -0.018;
    this.headGroup.add(backDisc);

    // Nameplate sprite above head
    this.nameSprite = this._createNameplate(this.name);
    this.nameSprite.position.set(0, 2.34, 0);
    this.bodyPivot.add(this.nameSprite);

    // Left Arm
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.15, 1.38, 0);
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.56, 8), lineMat);
    leftArm.position.y = -0.26;
    this.leftArmPivot.add(leftArm);
    this.bodyPivot.add(this.leftArmPivot);

    // Right Arm (holds the coffee/beer glass!)
    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.15, 1.38, 0);
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.56, 8), lineMat);
    rightArm.position.y = -0.26;
    this.rightArmPivot.add(rightArm);

    // Hand mount for drink prop
    this.drinkMount = new THREE.Group();
    this.drinkMount.position.set(0, -0.52, 0.09);
    this.rightArmPivot.add(this.drinkMount);
    this.bodyPivot.add(this.rightArmPivot);

    // Left Leg
    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.08, 0.72, 0);
    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.72, 8), lineMat);
    leftLeg.position.y = -0.36;
    this.leftLegPivot.add(leftLeg);
    this.bodyPivot.add(this.leftLegPivot);

    // Right Leg
    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.08, 0.72, 0);
    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.72, 8), lineMat);
    rightLeg.position.y = -0.36;
    this.rightLegPivot.add(rightLeg);
    this.bodyPivot.add(this.rightLegPivot);
  }

  _createNameplate(label) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 56;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(18, 11, 7, 0.72)';
    ctx.beginPath();
    ctx.roundRect(12, 8, 232, 40, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 163, 89, 0.55)';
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

  setName(name) {
    this.name = name;
    this.bodyPivot.remove(this.nameSprite);
    this.nameSprite.material.map.dispose();
    this.nameSprite.material.dispose();
    this.nameSprite = this._createNameplate(name);
    this.nameSprite.position.set(0, 2.34, 0);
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
    if (this.videoTexture) {
      this.videoTexture.dispose();
    }
    const tex = new THREE.VideoTexture(videoEl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    // Mirror horizontally for natural webcam look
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
    this.headRingMat.color.setHex(isSpeaking ? 0x4ade80 : this.isBartender ? 0xd4a359 : 0x5d442b);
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
      // Lid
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
      // Whiskey / Old fashioned rocks glass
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
    // Billboard the circular head toward the viewer camera slightly so the face sticker reads cleanly
    if (camera) {
      const camPos = new THREE.Vector3();
      camera.getWorldPosition(camPos);
      this.headGroup.lookAt(camPos.x, this.headGroup.getWorldPosition(new THREE.Vector3()).y, camPos.z);
    }

    if (this.sipTimer > 0) {
      this.sipTimer -= dt;
      if (this.sipTimer <= 0) this.sipping = false;
    }

    // Subtle idle breathing / bobbing
    const breathe = Math.sin(time * 2.1 + this.phase) * 0.015;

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
      this.leftArmPivot.rotation.x = -swing * 0.65;
      this.rightArmPivot.rotation.x = this.drink ? -0.95 : swing * 0.65;
      this.rightArmPivot.rotation.z = 0;
    } else {
      this.bodyPivot.position.y = breathe;
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.leftArmPivot.rotation.x = this.isBartender ? -0.35 + Math.sin(time * 1.6) * 0.12 : 0;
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
