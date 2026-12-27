import * as THREE from 'three';
import { foley } from './sound';
import { createCanTopTexture } from './textures';

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Soft circular radial sprite for carbonated fizz spray particles */
function createFizzSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.45, 'rgba(232, 245, 255, 0.55)');
  grad.addColorStop(1, 'rgba(220, 240, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Organic glossy translucent Monster Ultra White citrus-silver drink puddle texture */
function createSpillPuddleTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  // Multi-lobed organic liquid spill silhouette (originates near right-bottom mouth & creeps outward)
  const drawBlob = (cx: number, cy: number, rx: number, ry: number, rot: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(-rx * 0.12, -ry * 0.12, rx * 0.1, 0, 0, Math.max(rx, ry));
    // Authentic Monster Ultra White: translucent misty-silver sparkling liquid (lets wet dark felt show through!)
    g.addColorStop(0, 'rgba(220, 236, 246, 0.56)');
    g.addColorStop(0.55, 'rgba(205, 224, 238, 0.44)');
    g.addColorStop(0.84, 'rgba(186, 208, 224, 0.30)');
    g.addColorStop(0.95, 'rgba(244, 250, 255, 0.58)'); // crisp wet surface-tension meniscus highlight
    g.addColorStop(1, 'rgba(210, 230, 245, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawBlob(246, 256, 172, 138, -0.22);
  drawBlob(168, 188, 118, 92, 0.35);
  drawBlob(328, 294, 112, 86, -0.45);
  drawBlob(208, 336, 102, 74, 0.18);
  drawBlob(122, 266, 76, 58, -0.3);
  drawBlob(356, 212, 68, 52, 0.4);

  // Subtle fizzy white carbonated micro-foam bubbles clustered near the spill edges & mouth
  let seed = 7711;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 110; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = 28 + rnd() * 148;
    const bx = 248 + Math.cos(ang) * rad * 0.95;
    const by = 256 + Math.sin(ang) * rad * 0.78;
    const br = 1.6 + rnd() * 4.2;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.28 + rnd() * 0.45})`;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

type FizzParticle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
};

/**
 * Interactive 500ml Monster Energy Ultra White Can Controller.
 * - Clicks 1-2: hollow metallic rattle & pressure buildup
 * - Click 3: 3D aluminum pull-tab lifts & cracks open with loud carbonated PSSHSHHH + mist spray!
 * - Clicks 4-6: tipsy wobbles + extra fizz puffs
 * - Click 7: tips over onto its side on the upper-right felt mat with metallic clank bounce,
 *            and translucent pearlescent Monster Ultra White slowly spills & creeps across the desk!
 * - Click while fallen: cleanly stands the can back up & dries the spill so it can be replayed anytime!
 */
export class MonsterCanController {
  public readonly root = new THREE.Group();
  private readonly fallPivot = new THREE.Group();
  private readonly canSpin = new THREE.Group();
  private readonly pullTabPivot = new THREE.Group();

  private readonly lidMat: THREE.MeshStandardMaterial;
  private readonly sealedTopTex: THREE.CanvasTexture;
  private readonly openTopTex: THREE.CanvasTexture;
  private readonly contactShadow: THREE.Mesh;

  // Carbonated fizz spray burst system
  private readonly fizzCount = 46;
  private readonly fizzParticles: FizzParticle[] = [];
  private readonly fizzPosArr: Float32Array;
  private readonly fizzPoints: THREE.Points;
  private readonly fizzMat: THREE.PointsMaterial;

  // Slowly spreading glossy drink spill puddle & mouth pour stream
  private readonly spillGroup = new THREE.Group();
  private readonly spillPuddle: THREE.Mesh;
  private readonly spillPuddleMat: THREE.MeshPhysicalMaterial;
  private readonly pourStream: THREE.Mesh;
  private readonly pourStreamMat: THREE.MeshPhysicalMaterial;

  private readonly canRadius = 0.495;
  private readonly basePos = new THREE.Vector3(2.96, 0, -1.24);
  private readonly fallYaw = 1.12;

  // Interactive escalation state
  private clickCount = 0;
  private isFallen = false;
  private fallProgress = 0; // 0 = upright, 1 = laying on side
  private fallVel = 0;
  private spillProgress = 0; // slowly creeps 0 -> 1 over ~6.5 seconds!
  private playedImpactSound = false;
  private tabAnimTime = -1; // >= 0 while pull-tab is actively popping open
  private jiggle = 0;
  private jiggleAmp = 0.06;

  constructor(
    monsterWrapMap: THREE.Texture,
    monsterWrapBump: THREE.Texture,
    circleShadowTex: THREE.CanvasTexture
  ) {
    this.root.position.copy(this.basePos);

    // Base shadow under upright can
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.48, 1.48),
      new THREE.MeshBasicMaterial({
        map: circleShadowTex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.004;
    this.contactShadow.raycast = () => {};
    this.root.add(this.contactShadow);

    // Use YXZ order so fallYaw rotates the tip-over direction cleanly WEST-NORTH-WEST onto open charcoal felt
    // (100% aligned with spillGroup & fully visible inside overhead viewport, clear of laptop, phone, and ARNADO3D!)
    this.fallPivot.rotation.order = 'YXZ';
    this.fallPivot.rotation.y = this.fallYaw;
    this.root.add(this.fallPivot);

    // Counter-rotate canSpin so the iconic Monster claw M logo still faces dead-center toward viewer!
    this.canSpin.rotation.y = Math.PI - 0.25 - this.fallYaw;
    this.fallPivot.add(this.canSpin);

    const rawAlumMat = new THREE.MeshStandardMaterial({
      color: '#d4d8df',
      roughness: 0.22,
      metalness: 0.94,
    });

    // 1. Spun-aluminum tapered lower chime base
    const bottomChimePts = [
      new THREE.Vector2(0.0, 0.025),
      new THREE.Vector2(0.37, 0.025),
      new THREE.Vector2(0.405, 0.0),
      new THREE.Vector2(0.435, 0.015),
      new THREE.Vector2(0.488, 0.115),
    ];
    const canBaseMesh = new THREE.Mesh(new THREE.LatheGeometry(bottomChimePts, 64), rawAlumMat);
    canBaseMesh.castShadow = true;
    canBaseMesh.receiveShadow = true;
    this.canSpin.add(canBaseMesh);

    // 2. Tall 500ml embossed matte-white Monster Ultra body + tapered neck shoulder
    const bodyPts: THREE.Vector2[] = [];
    const BODY_STEPS = 32;
    const yStart = 0.115;
    const yEnd = 1.92;
    for (let i = 0; i <= BODY_STEPS; i++) {
      const t = i / BODY_STEPS;
      const y = yStart + (yEnd - yStart) * t;
      let r = this.canRadius;
      if (t < 0.04) {
        r = 0.488 + (this.canRadius - 0.488) * (t / 0.04);
      } else if (t > 0.87) {
        const k = (t - 0.87) / 0.13;
        const smooth = k * k * (3 - 2 * k);
        r = this.canRadius - (this.canRadius - 0.422) * smooth;
      }
      bodyPts.push(new THREE.Vector2(r, y));
    }
    const canBodyMesh = new THREE.Mesh(
      new THREE.LatheGeometry(bodyPts, 72),
      new THREE.MeshPhysicalMaterial({
        map: monsterWrapMap,
        bumpMap: monsterWrapBump,
        bumpScale: 0.014,
        roughness: 0.46,
        metalness: 0.16,
        clearcoat: 0.14,
        clearcoatRoughness: 0.42,
      })
    );
    canBodyMesh.castShadow = true;
    canBodyMesh.receiveShadow = true;
    this.canSpin.add(canBodyMesh);

    // 3. Rolled aluminum top rim & countersink wall
    const topLipRim = new THREE.Mesh(new THREE.TorusGeometry(0.418, 0.019, 20, 64), rawAlumMat);
    topLipRim.rotation.x = Math.PI / 2;
    topLipRim.position.y = 1.945;
    topLipRim.castShadow = true;
    this.canSpin.add(topLipRim);

    const innerCountersink = new THREE.Mesh(
      new THREE.CylinderGeometry(0.41, 0.39, 0.045, 56, 1, true),
      new THREE.MeshStandardMaterial({ color: '#b8bec7', roughness: 0.24, metalness: 0.94, side: THREE.DoubleSide })
    );
    innerCountersink.position.y = 1.922;
    this.canSpin.add(innerCountersink);

    // 4. Swappable Brushed Aluminum Top Lid (starts SEALED -> swaps to CRACKED OPEN on click 3!)
    this.sealedTopTex = createCanTopTexture(false);
    this.openTopTex = createCanTopTexture(true);
    this.lidMat = new THREE.MeshStandardMaterial({
      map: this.sealedTopTex,
      bumpMap: this.sealedTopTex,
      bumpScale: 0.008,
      roughness: 0.25,
      metalness: 0.9,
    });
    const canLidDisk = new THREE.Mesh(new THREE.CircleGeometry(0.398, 64), this.lidMat);
    canLidDisk.rotation.x = -Math.PI / 2;
    canLidDisk.position.y = 1.908;
    canLidDisk.receiveShadow = true;
    this.canSpin.add(canLidDisk);

    // 5. Hinged 3D Dual-Cutout Silver Pull-Tab pivoted right at the center aluminum rivet!
    this.pullTabPivot.position.set(0, 1.918, 0);
    this.canSpin.add(this.pullTabPivot);

    const tabShape = roundedRectShape(0.185, 0.31, 0.072);
    const fingerHole = new THREE.Path();
    fingerHole.absellipse(0, -0.068, 0.056, 0.064, 0, Math.PI * 2, true, 0);
    tabShape.holes.push(fingerHole);
    const frontHole = new THREE.Path();
    frontHole.absellipse(0, 0.075, 0.044, 0.036, 0, Math.PI * 2, true, 0);
    tabShape.holes.push(frontHole);

    const tabGeo = new THREE.ExtrudeGeometry(tabShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    });
    tabGeo.rotateX(-Math.PI / 2);

    const pullTabMesh = new THREE.Mesh(
      tabGeo,
      new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.16, metalness: 0.96 })
    );
    pullTabMesh.position.set(0, 0, 0.065);
    pullTabMesh.castShadow = true;
    this.pullTabPivot.add(pullTabMesh);

    const rivetMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.03, 0.022, 24),
      new THREE.MeshStandardMaterial({ color: '#cfd4dc', roughness: 0.2, metalness: 0.95 })
    );
    rivetMesh.position.set(0, 1.918, 0);
    this.canSpin.add(rivetMesh);

    // 6. Chilled condensation droplets
    const dropletMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.04,
      metalness: 0.02,
      transmission: 0.88,
      thickness: 0.04,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.85,
    });
    const dropGeo = new THREE.SphereGeometry(1, 10, 10);
    [
      [0.2, 1.52, 0.016],
      [0.85, 1.32, 0.012],
      [1.6, 1.66, 0.014],
      [2.35, 1.44, 0.017],
      [2.9, 1.18, 0.013],
      [3.4, 1.58, 0.015],
      [4.1, 1.24, 0.012],
      [5.1, 1.61, 0.016],
      [5.6, 1.38, 0.011],
    ].forEach(([ang, y, sz]) => {
      const d = new THREE.Mesh(dropGeo, dropletMat);
      const rr = 0.496;
      d.position.set(Math.sin(ang) * rr, y, Math.cos(ang) * rr);
      d.scale.set(sz, sz * 1.35, sz * 0.55);
      d.lookAt(Math.sin(ang) * 2, y, Math.cos(ang) * 2);
      this.canSpin.add(d);
    });

    // 7. Carbonated Fizz Mist Spray Particle System mounted right at the mouth opening!
    this.fizzPosArr = new Float32Array(this.fizzCount * 3);
    for (let i = 0; i < this.fizzCount; i++) {
      this.fizzParticles.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
      this.fizzPosArr[i * 3 + 1] = -10;
    }
    const fizzGeo = new THREE.BufferGeometry();
    fizzGeo.setAttribute('position', new THREE.BufferAttribute(this.fizzPosArr, 3));
    this.fizzMat = new THREE.PointsMaterial({
      map: createFizzSpriteTexture(),
      color: '#f2f9ff',
      size: 0.14,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fizzPoints = new THREE.Points(fizzGeo, this.fizzMat);
    this.fizzPoints.frustumCulled = false;
    this.fizzPoints.raycast = () => {};
    this.canSpin.add(this.fizzPoints);

    // 8. Slowly Spreading Glossy Monster Ultra White Spill Puddle (in fallPivot frame right under the fallen mouth!)
    this.spillPuddleMat = new THREE.MeshPhysicalMaterial({
      map: createSpillPuddleTexture(),
      color: '#f5fafe',
      roughness: 0.07,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.spillPuddle = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.75), this.spillPuddleMat);
    this.spillPuddle.rotation.x = -Math.PI / 2;
    this.spillPuddle.position.set(0, 0.008, -2.05);
    this.spillPuddle.scale.set(0.05, 0.05, 1);
    this.spillPuddle.raycast = () => {};
    this.spillGroup.add(this.spillPuddle);

    // Translucent liquid trickle ribbon pouring from the fallen mouth lip onto the expanding puddle
    this.pourStreamMat = new THREE.MeshPhysicalMaterial({
      color: '#eaf4fa',
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.055, 0.42, 16), this.pourStreamMat);
    this.pourStream.position.set(0, 0.22, -1.96);
    this.pourStream.rotation.x = -0.35;
    this.pourStream.raycast = () => {};
    this.spillGroup.add(this.pourStream);

    // Align spillGroup cleanly with the fall direction (local -Z of fallPivot!)
    this.spillGroup.rotation.y = this.fallPivot.rotation.y;
    this.root.add(this.spillGroup);
  }

  private emitFizzBurst(intensity: number) {
    for (let i = 0; i < this.fizzCount; i++) {
      const p = this.fizzParticles[i];
      const ang = Math.random() * Math.PI * 2;
      const spread = (0.14 + Math.random() * 0.42) * intensity;
      // Mouth opening is at local (0, 1.92, -0.14) inside canSpin
      p.x = (Math.random() - 0.5) * 0.07;
      p.y = 1.92;
      p.z = -0.13 + (Math.random() - 0.5) * 0.07;
      p.vx = Math.cos(ang) * spread;
      p.vy = (1.35 + Math.random() * 1.45) * intensity;
      p.vz = Math.sin(ang) * spread;
      p.maxLife = 0.55 + Math.random() * 0.75;
      p.life = p.maxLife;
    }
    this.fizzMat.opacity = Math.min(0.92, 0.75 * intensity);
  }

  public onClick() {
    // Clicking the fallen spilled can cleans up the spill & stands a fresh sealed can back up!
    if (this.isFallen) {
      this.resetCan();
      return;
    }

    this.clickCount++;

    if (this.clickCount < 3) {
      // Clicks 1-2: hollow cold aluminum rattle building tension
      this.jiggle = 1.0;
      this.jiggleAmp = 0.055 + this.clickCount * 0.025;
      foley.playCupClink();
    } else if (this.clickCount === 3) {
      // Click 3: POP THE TAB & FIZZZZZ SHHHHHH!!
      this.tabAnimTime = 0;
      this.jiggle = 1.15;
      this.jiggleAmp = 0.095;
      this.lidMat.map = this.openTopTex;
      this.lidMat.bumpMap = this.openTopTex;
      this.lidMat.needsUpdate = true;
      this.emitFizzBurst(1.15);
      foley.playCanCrackOpen();
    } else if (this.clickCount < 7) {
      // Clicks 4-6: escalating tipsy wobbles + extra fizz puffs!
      const extra = this.clickCount - 3; // 1, 2, 3
      this.jiggle = 1.15;
      this.jiggleAmp = 0.11 + extra * 0.065;
      this.emitFizzBurst(0.62 + extra * 0.14);
      foley.playCupClink();
    } else {
      // Click 7: IT TIPS OVER AND SLOWLY SPILLS!!
      this.isFallen = true;
      this.fallProgress = 0;
      this.fallVel = 0.45;
      this.spillProgress = 0;
      this.playedImpactSound = false;
      this.jiggle = 0;
      this.emitFizzBurst(0.85);
    }
  }

  private resetCan() {
    this.clickCount = 0;
    this.isFallen = false;
    this.fallProgress = 0;
    this.fallVel = 0;
    this.spillProgress = 0;
    this.playedImpactSound = false;
    this.tabAnimTime = -1;
    this.jiggle = 0.7;
    this.jiggleAmp = 0.05;

    this.lidMat.map = this.sealedTopTex;
    this.lidMat.bumpMap = this.sealedTopTex;
    this.lidMat.needsUpdate = true;
    this.pullTabPivot.rotation.x = 0;

    this.fallPivot.rotation.x = 0;
    this.fallPivot.position.set(0, 0, 0);
    this.canSpin.rotation.y = Math.PI - 0.25 - this.fallYaw;
    this.contactShadow.position.set(0, 0.004, 0);
    this.contactShadow.scale.set(1, 1, 1);

    this.spillPuddleMat.opacity = 0;
    this.spillPuddle.scale.set(0.05, 0.05, 1);
    this.pourStreamMat.opacity = 0;

    foley.playFigurinePop();
  }

  public update(dt: number, elapsed: number) {
    const damp = 1 - Math.exp(-9 * dt);

    // 1. Animate 3D aluminum pull-tab lifting up sharply to crack open, then settling
    if (this.tabAnimTime >= 0) {
      this.tabAnimTime += dt;
      const t = this.tabAnimTime;
      if (t < 0.18) {
        // Fast lever lift up to crack the scored seal
        const u = t / 0.18;
        this.pullTabPivot.rotation.x = THREE.MathUtils.lerp(0, 0.88, 1 - Math.pow(1 - u, 3));
      } else if (t < 0.52) {
        // Settle tab down into realistic cracked-open slight tilt
        const u = (t - 0.18) / 0.34;
        this.pullTabPivot.rotation.x = THREE.MathUtils.lerp(0.88, 0.14, u * u * (3 - 2 * u));
      } else {
        this.pullTabPivot.rotation.x = 0.14;
        this.tabAnimTime = -1;
      }
    }

    // 2. Update carbonated fizz spray droplets
    let anyAlive = false;
    for (let i = 0; i < this.fizzCount; i++) {
      const p = this.fizzParticles[i];
      if (p.life > 0) {
        anyAlive = true;
        p.life -= dt;
        p.vy -= 3.8 * dt; // light fine mist gravity
        p.vx *= Math.exp(-1.8 * dt);
        p.vz *= Math.exp(-1.8 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        this.fizzPosArr[i * 3] = p.x;
        this.fizzPosArr[i * 3 + 1] = p.y;
        this.fizzPosArr[i * 3 + 2] = p.z;
      } else {
        this.fizzPosArr[i * 3 + 1] = -20;
      }
    }
    if (anyAlive) {
      (this.fizzPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      this.fizzMat.opacity = Math.max(0, this.fizzMat.opacity - dt * 0.58);
    } else if (this.fizzMat.opacity > 0) {
      this.fizzMat.opacity = 0;
    }

    // 3. Upright rattle / tipsy wobble vs Fallen topple + SLOW DRINK SPILL!
    if (!this.isFallen) {
      if (this.jiggle > 0.001) {
        this.jiggle *= Math.exp(-5.4 * dt);
        this.fallPivot.rotation.x = Math.sin(elapsed * 26) * this.jiggleAmp * this.jiggle;
        this.fallPivot.rotation.z = Math.cos(elapsed * 21) * this.jiggleAmp * 0.65 * this.jiggle;
        this.fallPivot.position.y = Math.abs(Math.sin(elapsed * 20)) * 0.055 * this.jiggle;
      } else {
        this.fallPivot.rotation.x = THREE.MathUtils.lerp(this.fallPivot.rotation.x, 0, damp);
        this.fallPivot.rotation.z = THREE.MathUtils.lerp(this.fallPivot.rotation.z, 0, damp);
        this.fallPivot.position.y = THREE.MathUtils.lerp(this.fallPivot.position.y, 0, damp);
      }
    } else {
      // Gravity-accelerated topple onto side with metallic rebound bounce!
      if (this.fallProgress < 1) {
        this.fallVel += 6.2 * dt;
        this.fallProgress = Math.min(1, this.fallProgress + this.fallVel * dt);

        if (this.fallProgress >= 1 && !this.playedImpactSound) {
          this.playedImpactSound = true;
          foley.playCanFallAndSpill();
        }
      }

      // Compute exact damped bounce on impact
      const impactTime = this.playedImpactSound ? this.spillProgress : 0;
      const bounce =
        this.playedImpactSound && impactTime < 0.14
          ? Math.abs(Math.sin((impactTime / 0.14) * Math.PI * 2)) * 0.095 * (1 - impactTime / 0.14)
          : 0;

      const tiltRad = -(Math.PI / 2) * this.fallProgress + bounce;
      this.fallPivot.rotation.x = tiltRad;
      this.fallPivot.rotation.z = 0;

      // Lift pivot center smoothly to canRadius (0.495) so the fallen cylinder rests flush on the felt mat!
      const sinTilt = Math.sin(Math.abs(tiltRad));
      this.fallPivot.position.y = sinTilt * this.canRadius + bounce * 0.35;

      // Subtle natural damped roll on its side after impact
      if (this.playedImpactSound) {
        const roll = Math.sin(Math.min(1, this.spillProgress * 4.5) * Math.PI * 0.5) * 0.24;
        this.canSpin.rotation.y = Math.PI - 0.25 - this.fallYaw + roll;

        // Elongate shadow under fallen can body
        this.contactShadow.position.set(
          -Math.sin(this.fallPivot.rotation.y) * 0.85 * this.fallProgress,
          0.004,
          -Math.cos(this.fallPivot.rotation.y) * 0.85 * this.fallProgress
        );
        this.contactShadow.scale.set(1.1, 1.85, 1);

        // SLOWLY SPILL & SPREAD MONSTER ULTRA WHITE OVER ~6.5 SECONDS right out of the open fallen mouth!
        this.spillProgress = Math.min(1, this.spillProgress + dt / 6.5);
        const sEase = 1 - Math.pow(1 - this.spillProgress, 2.2);

        const sx = 0.08 + sEase * 0.78;
        const sy = 0.08 + sEase * 0.72;
        this.spillPuddle.scale.set(sx, sy, 1);
        this.spillPuddle.position.set(0, 0.008, -1.94 - sEase * 0.34);
        this.spillPuddleMat.opacity = Math.min(0.76, sEase * 1.2);

        // Trickling pour stream visible while actively pouring (progress 0.02..0.72), then tapers off!
        const streamActive =
          this.spillProgress < 0.75
            ? Math.sin(Math.min(1, this.spillProgress / 0.12) * (Math.PI / 2)) *
              (1 - Math.max(0, (this.spillProgress - 0.48) / 0.27))
            : 0;
        this.pourStreamMat.opacity = streamActive * 0.72;
        this.pourStream.scale.set(
          0.85 + Math.sin(elapsed * 18) * 0.12,
          0.6 + streamActive * 0.5,
          0.85 + Math.cos(elapsed * 15) * 0.12
        );
      }
    }
  }
}
