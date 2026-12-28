import * as THREE from 'three';
import { foley } from './sound';

export interface PolaroidDesign {
  src: string;
  caption: string;
  tag: string;
}

export const POLAROID_DESIGNS: PolaroidDesign[] = [
  { src: '/designs/pubmat_cet.webp', caption: 'CET Final Pitching', tag: 'PUBMAT // 2026' },
  { src: '/designs/merch_ciphers.webp', caption: 'CIPHERS Streetwear', tag: 'MERCH // DROP' },
  { src: '/designs/roster_redzone.webp', caption: 'REDZONE Esports', tag: 'ROSTER // BANNER' },
  { src: '/designs/pubmat_media.webp', caption: 'CETSO Media Team', tag: 'PUBMAT // ORG' },
  { src: '/designs/merch_red.webp', caption: 'Crimson Jersey #05', tag: 'MERCH // RED' },
  { src: '/designs/pubmat_dpblast.webp', caption: 'Official DP Blast', tag: 'PUBMAT // CAMPAIGN' },
  { src: '/designs/logo_1.webp', caption: 'Brand Mark Study I', tag: 'LOGO // IDENTITY' },
  { src: '/designs/merch_black.webp', caption: 'Obsidian Tee #06', tag: 'MERCH // BLACK' },
  { src: '/designs/roster_1.webp', caption: 'Esports Lineup Card', tag: 'ROSTER // GRAPHIC' },
  { src: '/designs/pubmat_gee.webp', caption: 'GEE Brand Visual', tag: 'PUBMAT // CLIENT' },
  { src: '/designs/logo_2.webp', caption: 'Brand Mark Study II', tag: 'LOGO // IDENTITY' },
  { src: '/designs/film_cebu.webp', caption: 'Cebu–Bohol 35mm', tag: 'FILM // TRAVEL' },
];

export const HOLO_CARDS = [
  { src: '/cards/fgwb_builder.png', title: 'FGWB Builder Card' },
  { src: '/cards/hotwheels_card.png', title: 'Hot Wheels Katto' },
  { src: '/cards/kat_growling3d.webp', title: 'Growling 3D Edition' },
  { src: '/cards/fgwb_member.jpg', title: 'FGWB Member Card' },
];

export type MacroKeyAction = 'cmd' | 'copy' | 'paste';

/**
 * 1. Vintage Instant Polaroid Camera + Ejecting Design Print
 *    - Click camera to flash & print the next design from Catherine's repo.
 *    - Click the printed Polaroid to inspect large at center (and click again to cycle).
 */
export class PolaroidCameraRig {
  public readonly cameraGroup = new THREE.Group();
  public readonly printGroup = new THREE.Group();
  private readonly flashLight: THREE.PointLight;
  private readonly shutterBtn: THREE.Mesh;
  private readonly printCanvas: HTMLCanvasElement;
  private readonly printCtx: CanvasRenderingContext2D;
  private readonly printTex: THREE.CanvasTexture;

  private designIdx = 0;
  private flashEnergy = 0;
  private ejectProgress = 1; // 0 = inside slot, 1 = resting on desk
  private shutterPress = 0;
  private readonly imageCache = new Map<string, HTMLImageElement>();

  public readonly printRestPos = new THREE.Vector3(-4.48, 0.025, -0.32);
  public readonly printRestRotY = 0.16;

  constructor(rectShadowTex: THREE.CanvasTexture) {
    // === High-Detail Sculpted Polaroid OneStep+ / Now+ Instant Camera (Katto.jsx Obsidian Edition) ===
    this.cameraGroup.position.set(-4.58, 0.01, -1.68);
    this.cameraGroup.rotation.y = 0.22;

    // Procedural micro-pebble leatherette bump texture for authentic camera grip
    const gripCanvas = document.createElement('canvas');
    gripCanvas.width = 128;
    gripCanvas.height = 128;
    const gctx = gripCanvas.getContext('2d')!;
    gctx.fillStyle = '#808080';
    gctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1600; i++) {
      const gx = Math.random() * 128;
      const gy = Math.random() * 128;
      const gv = 95 + Math.floor(Math.random() * 65);
      gctx.fillStyle = `rgb(${gv},${gv},${gv})`;
      gctx.fillRect(gx, gy, 2, 2);
    }
    const gripBump = new THREE.CanvasTexture(gripCanvas);
    gripBump.wrapS = gripBump.wrapT = THREE.RepeatWrapping;
    gripBump.repeat.set(3, 3);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#1b1b20',
      roughness: 0.44,
      metalness: 0.14,
      bumpMap: gripBump,
      bumpScale: 0.008,
    });
    const satinMat = new THREE.MeshStandardMaterial({ color: '#282830', roughness: 0.34, metalness: 0.24 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#e4e4e7', roughness: 0.18, metalness: 0.9 });
    const darkAnodized = new THREE.MeshStandardMaterial({ color: '#101014', roughness: 0.3, metalness: 0.65 });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.28, metalness: 0.2 });

    // 1. Iconic Polaroid Side-Profile Wedge Chassis (rounded bevels!)
    const sideProfile = new THREE.Shape();
    sideProfile.moveTo(-0.56, 0.0);    // bottom-rear
    sideProfile.lineTo(0.56, 0.0);     // bottom-front chin
    sideProfile.lineTo(0.60, 0.14);    // front ejection lip flare
    sideProfile.lineTo(0.46, 0.28);    // slanted front deck
    sideProfile.lineTo(0.32, 0.66);    // iconic slanted Polaroid upper brow!
    sideProfile.lineTo(-0.46, 0.66);   // top rear deck
    sideProfile.lineTo(-0.56, 0.54);   // rear chamfer
    sideProfile.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(sideProfile, {
      depth: 1.14,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.038,
      bevelSegments: 5,
    });
    // Align width along X, height along Y, front along +Z
    bodyGeo.rotateY(-Math.PI / 2);
    bodyGeo.translate(0.57, 0.04, 0);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    this.cameraGroup.add(bodyMesh);

    // 2. Sculpted Satin-Graphite Upper Faceplate + Recessed Brow Trim
    const faceplate = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.36, 0.12), satinMat);
    faceplate.position.set(0, 0.51, 0.37);
    faceplate.rotation.x = -0.34;
    faceplate.castShadow = true;
    this.cameraGroup.add(faceplate);

    // 3. Signature Polaroid x Katto.jsx Racing Stripe + Silkscreen Nameplate on Front Face
    const stripeCanvas = document.createElement('canvas');
    stripeCanvas.width = 256;
    stripeCanvas.height = 128;
    const sctx = stripeCanvas.getContext('2d')!;
    sctx.fillStyle = '#1b1b20';
    sctx.fillRect(0, 0, 256, 128);
    const cols = ['#dc2626', '#ef4444', '#f97316', '#f4f4f5', '#a855f7'];
    cols.forEach((col, i) => {
      sctx.fillStyle = col;
      sctx.fillRect(102 + i * 11, 0, 9, 128);
    });
    sctx.fillStyle = '#e4e4e7';
    sctx.font = '700 18px "JetBrains Mono", monospace';
    sctx.fillText('KATTO+', 14, 72);
    sctx.fillStyle = '#a1a1aa';
    sctx.font = '600 13px "JetBrains Mono", monospace';
    sctx.fillText('i-TYPE', 176, 72);
    const stripeTex = new THREE.CanvasTexture(stripeCanvas);
    stripeTex.colorSpace = THREE.SRGBColorSpace;
    const frontBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.98, 0.22),
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.4 })
    );
    frontBadge.position.set(0, 0.24, 0.545);
    frontBadge.rotation.x = -0.78;
    this.cameraGroup.add(frontBadge);

    // Subtle top racing stripe accent
    const topStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.72), crimsonMat);
    topStripe.position.set(-0.34, 0.742, -0.08);
    this.cameraGroup.add(topStripe);

    // 4. 5-Layer Stepped Optical Glass Lens Assembly
    const lensGroup = new THREE.Group();
    lensGroup.position.set(0, 0.44, 0.44);
    lensGroup.rotation.x = -0.14;

    // Outer bayonet flange
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.305, 0.08, 36), darkAnodized);
    flange.rotation.x = Math.PI / 2;
    lensGroup.add(flange);

    // Brushed aluminum stepped focus ring with printed optical specs
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.14, 36), chromeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = 0.07;
    ring.castShadow = true;
    lensGroup.add(ring);

    // Matte-black inner lens barrel
    const innerBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.16, 32), darkAnodized);
    innerBarrel.rotation.x = Math.PI / 2;
    innerBarrel.position.z = 0.095;
    lensGroup.add(innerBarrel);

    // Subtle crimson anodized lens accent ring (Canon L / Katto signature!)
    const redRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.012, 12, 36), crimsonMat);
    redRing.position.z = 0.165;
    lensGroup.add(redRing);

    // Deep dark aperture cavity
    const cavity = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.04, 28),
      new THREE.MeshBasicMaterial({ color: '#040407' })
    );
    cavity.rotation.x = Math.PI / 2;
    cavity.position.z = 0.15;
    lensGroup.add(cavity);

    // Multi-coated convex curved optical glass meniscus!
    const glassDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45),
      new THREE.MeshPhysicalMaterial({
        color: '#0e1726',
        roughness: 0.04,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        iridescence: 0.85,
        iridescenceIOR: 1.5,
        reflectivity: 1.0,
      })
    );
    glassDome.rotation.x = Math.PI / 2;
    glassDome.position.z = 0.07;
    lensGroup.add(glassDome);
    this.cameraGroup.add(lensGroup);

    // 5. Ribbed Fresnel Flash Diffuser Unit (Top-Left of Faceplate)
    const flashCanvas = document.createElement('canvas');
    flashCanvas.width = 128;
    flashCanvas.height = 64;
    const fctx = flashCanvas.getContext('2d')!;
    fctx.fillStyle = '#e8e8ee';
    fctx.fillRect(0, 0, 128, 64);
    for (let x = 0; x < 128; x += 6) {
      fctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(140,145,165,0.45)';
      fctx.fillRect(x, 0, 3, 64);
    }
    fctx.strokeStyle = 'rgba(255,255,255,0.55)';
    fctx.lineWidth = 2;
    fctx.strokeRect(4, 4, 120, 56);
    const flashTex = new THREE.CanvasTexture(flashCanvas);
    flashTex.colorSpace = THREE.SRGBColorSpace;

    const flashBezel = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.17, 0.06), chromeMat);
    flashBezel.position.set(-0.36, 0.56, 0.41);
    flashBezel.rotation.x = -0.34;
    this.cameraGroup.add(flashBezel);

    const flashGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.31, 0.13, 0.07),
      new THREE.MeshStandardMaterial({
        map: flashTex,
        emissive: '#fff8ec',
        emissiveIntensity: 0.25,
        roughness: 0.16,
      })
    );
    flashGlass.position.set(-0.36, 0.56, 0.415);
    flashGlass.rotation.x = -0.34;
    this.cameraGroup.add(flashGlass);

    // 6. Optical Viewfinder Window + Chrome Surround + AF Sensor Dot (Top-Right)
    const vfBezel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.06), chromeMat);
    vfBezel.position.set(0.39, 0.56, 0.41);
    vfBezel.rotation.x = -0.34;
    this.cameraGroup.add(vfBezel);

    const vfGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.13, 0.07),
      new THREE.MeshPhysicalMaterial({ color: '#070910', roughness: 0.06, metalness: 0.4, clearcoat: 1 })
    );
    vfGlass.position.set(0.39, 0.56, 0.415);
    vfGlass.rotation.x = -0.34;
    this.cameraGroup.add(vfGlass);

    // Tiny glowing AF rangefinder sensor dot
    const afDot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.03, 14),
      new THREE.MeshStandardMaterial({ color: '#101014', emissive: '#dc2626', emissiveIntensity: 0.55 })
    );
    afDot.rotation.x = Math.PI / 2 - 0.34;
    afDot.position.set(0.39, 0.40, 0.465);
    this.cameraGroup.add(afDot);

    // 7. Tactile Red Concave Shutter Button inside Brushed Aluminum Collar Ring
    const shutterCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.138, 0.045, 24), chromeMat);
    shutterCollar.position.set(0.37, 0.745, 0.11);
    this.cameraGroup.add(shutterCollar);

    this.shutterBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.098, 0.085, 24), crimsonMat);
    this.shutterBtn.position.set(0.37, 0.77, 0.11);
    this.cameraGroup.add(this.shutterBtn);

    // 8. Top-Rear LED Film Counter Window ("08") + Knurled Exposure Dial + Steel Strap Lugs
    const counterCanvas = document.createElement('canvas');
    counterCanvas.width = 96;
    counterCanvas.height = 64;
    const cctx = counterCanvas.getContext('2d')!;
    cctx.fillStyle = '#070709';
    cctx.fillRect(0, 0, 96, 64);
    cctx.fillStyle = '#ef4444';
    cctx.font = '700 36px "JetBrains Mono", monospace';
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.fillText('08', 48, 34);
    const counterTex = new THREE.CanvasTexture(counterCanvas);
    counterTex.colorSpace = THREE.SRGBColorSpace;
    const counterScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.12),
      new THREE.MeshBasicMaterial({ map: counterTex })
    );
    counterScreen.rotation.x = -Math.PI / 2;
    counterScreen.position.set(0.36, 0.743, -0.26);
    this.cameraGroup.add(counterScreen);

    // Knurled exposure wheel on left top shoulder
    const expDial = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 18), darkAnodized);
    expDial.position.set(-0.08, 0.75, -0.22);
    this.cameraGroup.add(expDial);

    // Side steel strap lugs
    [-0.62, 0.62].forEach((sx) => {
      const lug = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 16), chromeMat);
      lug.rotation.y = Math.PI / 2;
      lug.position.set(sx, 0.44, -0.18);
      this.cameraGroup.add(lug);
    });

    // 9. Front Recessed Film Ejection Slot & Frog-Tongue Shield
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.055, 0.09),
      new THREE.MeshStandardMaterial({ color: '#050507', roughness: 0.92 })
    );
    slot.position.set(0, 0.11, 0.605);
    this.cameraGroup.add(slot);

    // Contact shadow
    const camShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.62, 1.5),
      new THREE.MeshBasicMaterial({ map: rectShadowTex, transparent: true, opacity: 0.62, depthWrite: false })
    );
    camShadow.rotation.x = -Math.PI / 2;
    camShadow.position.y = 0.004;
    camShadow.raycast = () => {};
    this.cameraGroup.add(camShadow);

    // Real flash PointLight!
    this.flashLight = new THREE.PointLight('#fff8f0', 0, 7.5, 1.6);
    this.flashLight.position.set(0, 0.75, 0.68);
    this.cameraGroup.add(this.flashLight);

    // === Ejected Glossy Polaroid Print ===
    this.printCanvas = document.createElement('canvas');
    this.printCanvas.width = 640;
    this.printCanvas.height = 768;
    this.printCtx = this.printCanvas.getContext('2d')!;
    this.printTex = new THREE.CanvasTexture(this.printCanvas);
    this.printTex.colorSpace = THREE.SRGBColorSpace;
    this.printTex.anisotropy = 16;

    const printGeo = new THREE.BoxGeometry(1.12, 0.016, 1.34);
    const paperEdge = new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.72 });
    const photoTop = new THREE.MeshPhysicalMaterial({
      map: this.printTex,
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const printMesh = new THREE.Mesh(printGeo, [
      paperEdge,
      paperEdge,
      photoTop,
      paperEdge,
      paperEdge,
      paperEdge,
    ]);
    printMesh.castShadow = true;
    printMesh.receiveShadow = true;
    this.printGroup.add(printMesh);

    const pShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 1.54),
      new THREE.MeshBasicMaterial({ map: rectShadowTex, transparent: true, opacity: 0.45, depthWrite: false })
    );
    pShadow.rotation.x = -Math.PI / 2;
    pShadow.position.y = -0.012;
    pShadow.raycast = () => {};
    this.printGroup.add(pShadow);

    this.printGroup.position.copy(this.printRestPos);
    this.printGroup.rotation.y = this.printRestRotY;

    // Preload initial Polaroid design immediately
    this.renderPolaroid(0);
  }

  private renderPolaroid(idx: number) {
    const item = POLAROID_DESIGNS[idx % POLAROID_DESIGNS.length];
    const ctx = this.printCtx;
    const w = this.printCanvas.width;
    const h = this.printCanvas.height;

    // Warm satin white Polaroid frame
    ctx.fillStyle = '#f6f4ef';
    ctx.fillRect(0, 0, w, h);

    // Subtle paper grain
    ctx.fillStyle = 'rgba(0,0,0,0.03)';
    ctx.fillRect(36, 40, w - 72, w - 72);

    const drawArtwork = (img?: HTMLImageElement) => {
      const px = 38;
      const py = 42;
      const pw = w - 76;
      const ph = w - 76;

      ctx.fillStyle = '#121216';
      ctx.fillRect(px, py, pw, ph);

      if (img && img.naturalWidth > 0) {
        // Cover-fit artwork cleanly into square Polaroid window
        const ir = img.naturalWidth / img.naturalHeight;
        let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
        if (ir > 1) {
          sw = img.naturalHeight;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth;
          sy = (img.naturalHeight - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, px, py, pw, ph);
      }

      // Subtle inner bevel border
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);

      // Clear bottom chin
      ctx.fillStyle = '#f6f4ef';
      ctx.fillRect(0, py + ph + 2, w, h - (py + ph + 2));

      // Handwritten Caveat caption + crimson category stamp
      ctx.fillStyle = '#18181b';
      ctx.font = '700 44px "Caveat", cursive';
      ctx.textAlign = 'left';
      ctx.fillText(item.caption, 42, py + ph + 68);

      ctx.fillStyle = '#dc2626';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(item.tag, w - 42, py + ph + 106);

      ctx.fillStyle = '#71717a';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${String((idx % POLAROID_DESIGNS.length) + 1).padStart(2, '0')} / ${POLAROID_DESIGNS.length}  ·  CLICK FOR NEXT`, 42, py + ph + 106);

      this.printTex.needsUpdate = true;
    };

    const cached = this.imageCache.get(item.src);
    if (cached && cached.complete) {
      drawArtwork(cached);
    } else {
      drawArtwork();
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.imageCache.set(item.src, img);
        if (this.designIdx % POLAROID_DESIGNS.length === idx % POLAROID_DESIGNS.length) {
          drawArtwork(img);
        }
      };
      img.src = item.src;
    }
  }

  public snapNext(): string {
    this.designIdx = (this.designIdx + 1) % POLAROID_DESIGNS.length;
    this.renderPolaroid(this.designIdx);
    this.flashEnergy = 1.0;
    this.shutterPress = 1.0;
    this.ejectProgress = 0;
    foley.playShutter();
    return POLAROID_DESIGNS[this.designIdx].caption;
  }

  public cycleWhileInspected(): string {
    this.designIdx = (this.designIdx + 1) % POLAROID_DESIGNS.length;
    this.renderPolaroid(this.designIdx);
    foley.playPaper(true);
    return POLAROID_DESIGNS[this.designIdx].caption;
  }

  public update(dt: number, isInspected: boolean, isHoveredCam: boolean, isHoveredPrint: boolean) {
    // Flash decay
    if (this.flashEnergy > 0.001) {
      this.flashEnergy *= Math.exp(-12 * dt);
      this.flashLight.intensity = this.flashEnergy * 18.0;
    } else {
      this.flashLight.intensity = 0;
    }

    // Shutter button press bounce
    this.shutterPress *= Math.exp(-16 * dt);
    this.shutterBtn.position.y = 0.77 - this.shutterPress * 0.035;

    // Camera hover lift
    const camHoverY = isHoveredCam ? 0.04 : 0.01;
    this.cameraGroup.position.y = THREE.MathUtils.lerp(this.cameraGroup.position.y, camHoverY, 1 - Math.exp(-11 * dt));

    // Print ejection slide out of camera slot -> rest pos, or fly-to-center when inspected!
    if (this.ejectProgress < 1) {
      this.ejectProgress = Math.min(1, this.ejectProgress + dt * 1.45);
    }
    const damp = 1 - Math.exp(-7.5 * dt);
    if (isInspected) {
      this.printGroup.position.x = THREE.MathUtils.lerp(this.printGroup.position.x, 0.06, damp);
      this.printGroup.position.y = THREE.MathUtils.lerp(this.printGroup.position.y, 4.15, damp);
      this.printGroup.position.z = THREE.MathUtils.lerp(this.printGroup.position.z, 0.56, damp);
      this.printGroup.rotation.x = THREE.MathUtils.lerp(this.printGroup.rotation.x, 0.13, damp);
      this.printGroup.rotation.y = THREE.MathUtils.lerp(this.printGroup.rotation.y, 0, damp);
      const s = THREE.MathUtils.lerp(this.printGroup.scale.x, 1.58, damp);
      this.printGroup.scale.setScalar(s);
    } else {
      const slotX = this.cameraGroup.position.x + Math.sin(this.cameraGroup.rotation.y) * 0.48;
      const slotZ = this.cameraGroup.position.z + Math.cos(this.cameraGroup.rotation.y) * 0.48;
      const e = 1 - Math.pow(1 - this.ejectProgress, 3);
      const tx = THREE.MathUtils.lerp(slotX, this.printRestPos.x, e);
      const tz = THREE.MathUtils.lerp(slotZ, this.printRestPos.z, e);
      const ty = (isHoveredPrint ? 0.07 : 0.025) + Math.sin(e * Math.PI) * 0.04;
      this.printGroup.position.x = THREE.MathUtils.lerp(this.printGroup.position.x, tx, damp * 1.4);
      this.printGroup.position.y = THREE.MathUtils.lerp(this.printGroup.position.y, ty, damp * 1.4);
      this.printGroup.position.z = THREE.MathUtils.lerp(this.printGroup.position.z, tz, damp * 1.4);
      this.printGroup.rotation.x = THREE.MathUtils.lerp(this.printGroup.rotation.x, 0, damp);
      this.printGroup.rotation.y = THREE.MathUtils.lerp(this.printGroup.rotation.y, this.printRestRotY, damp);
      const s = THREE.MathUtils.lerp(this.printGroup.scale.x, 1.0, damp);
      this.printGroup.scale.setScalar(s);
    }
  }
}

/**
 * 2. Holographic Acrylic Collector Card Slab Stack
 *    - Displays Catherine's real FGWB Builder, Hot Wheels, Growling 3D & Member cards.
 *    - Click to lift & inspect; click while inspected to riffle/flip to the next collectible card!
 */
export class HoloCardDeckRig {
  public readonly group = new THREE.Group();
  private readonly slabPivot = new THREE.Group();
  private readonly frontMat: THREE.MeshPhysicalMaterial;
  private readonly textures: THREE.Texture[] = [];
  private cardIdx = 0;
  private spinFlip = 0;

  constructor(loader: THREE.TextureLoader, rectShadowTex: THREE.CanvasTexture) {
    this.group.position.set(-4.48, 0.045, 1.58);
    this.group.rotation.y = 0.14;

    HOLO_CARDS.forEach((c) => {
      const t = loader.load(c.src);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 16;
      this.textures.push(t);
    });

    // Subtle under-cards peeking out beneath the main PSA acrylic slab
    const backCardMat = new THREE.MeshStandardMaterial({ color: '#16161b', roughness: 0.45, metalness: 0.2 });
    const subCard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.022, 1.66), backCardMat);
    subCard.position.set(0.06, -0.024, 0.04);
    subCard.rotation.y = -0.11;
    subCard.castShadow = true;
    this.group.add(subCard);

    // Crystal-clear acrylic slab casing with rainbow holographic iridescence
    const slabMat = new THREE.MeshPhysicalMaterial({
      color: '#e4e4ec',
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.9,
      iridescenceIOR: 1.45,
      depthWrite: false,
    });
    const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.055, 1.78), slabMat);
    slabMesh.castShadow = true;
    this.slabPivot.add(slabMesh);

    // Top collector label bar ("KATTO.JSX // COLLECTOR EDITION")
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 96;
    const lctx = labelCanvas.getContext('2d')!;
    lctx.fillStyle = '#09090b';
    lctx.fillRect(0, 0, 512, 96);
    lctx.fillStyle = '#dc2626';
    lctx.fillRect(0, 0, 512, 10);
    lctx.fillStyle = '#f4f4f5';
    lctx.font = '700 26px "JetBrains Mono", monospace';
    lctx.textAlign = 'center';
    lctx.fillText('KATTO.JSX // MINT 10', 256, 52);
    lctx.fillStyle = '#a1a1aa';
    lctx.font = '600 17px "JetBrains Mono", monospace';
    lctx.fillText('COLLECTOR DECK · CLICK TO CYCLE', 256, 80);
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const labelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.2),
      new THREE.MeshBasicMaterial({ map: labelTex })
    );
    labelMesh.rotation.x = -Math.PI / 2;
    labelMesh.position.set(0, 0.029, -0.74);
    this.slabPivot.add(labelMesh);

    // Inner holographic collectible card face
    this.frontMat = new THREE.MeshPhysicalMaterial({
      map: this.textures[0],
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 0.85,
      iridescence: 0.72,
      iridescenceIOR: 1.35,
    });
    const cardFace = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.38), this.frontMat);
    cardFace.rotation.x = -Math.PI / 2;
    cardFace.position.set(0, 0.028, 0.11);
    this.slabPivot.add(cardFace);

    this.group.add(this.slabPivot);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 2.08),
      new THREE.MeshBasicMaterial({ map: rectShadowTex, transparent: true, opacity: 0.52, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.04;
    shadow.raycast = () => {};
    this.group.add(shadow);
  }

  public nextCard(): string {
    this.cardIdx = (this.cardIdx + 1) % HOLO_CARDS.length;
    this.frontMat.map = this.textures[this.cardIdx];
    this.frontMat.needsUpdate = true;
    this.spinFlip += Math.PI * 2;
    foley.playCardFlip();
    return HOLO_CARDS[this.cardIdx].title;
  }

  public update(dt: number, isInspected: boolean, isHovered: boolean, elapsed: number) {
    const damp = 1 - Math.exp(-7.2 * dt);
    if (isInspected) {
      this.group.position.x = THREE.MathUtils.lerp(this.group.position.x, 0.06, damp);
      this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, 4.18 + Math.sin(elapsed * 2.2) * 0.03, damp);
      this.group.position.z = THREE.MathUtils.lerp(this.group.position.z, 0.56, damp);
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0.14, damp);
      this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, Math.sin(elapsed * 1.4) * 0.1, damp);
      const s = THREE.MathUtils.lerp(this.group.scale.x, 1.42, damp);
      this.group.scale.setScalar(s);
    } else {
      const hov = isHovered ? 0.06 : 0;
      this.group.position.x = THREE.MathUtils.lerp(this.group.position.x, -4.48, damp);
      this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, 0.045 + hov, damp);
      this.group.position.z = THREE.MathUtils.lerp(this.group.position.z, 1.58, damp);
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, damp);
      this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, 0.14, damp);
      const s = THREE.MathUtils.lerp(this.group.scale.x, 1.0, damp);
      this.group.scale.setScalar(s);
    }
    this.slabPivot.rotation.z = THREE.MathUtils.lerp(this.slabPivot.rotation.z, this.spinFlip, 1 - Math.exp(-10 * dt));
  }
}

/**
 * 3. Mini Die-Cast Ferrari (ferrari.glb) — Click to rev & drift a lap around the desk!
 */
export class DiecastFerrariRig {
  public readonly group = new THREE.Group();
  private readonly carPivot = new THREE.Group();
  private readonly brakeGlow: THREE.PointLight;
  private isDrifting = false;
  private driftT = 0;

  private readonly restPos = new THREE.Vector3(1.52, 0.005, -2.25);
  private readonly restYaw = -0.35;

  private readonly trackCurve: THREE.CatmullRomCurve3;

  constructor(model: THREE.Object3D, rectShadowTex: THREE.CanvasTexture) {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 1.48 / maxDim;

    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    model.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    this.carPivot.add(model);

    // Fast invisible collider for effortless clicking
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.5, 1.55),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitBox.position.set(0, 0.25, 0);
    this.carPivot.add(hitBox);

    this.group.add(this.carPivot);

    // Ground contact shadow
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.85),
      new THREE.MeshBasicMaterial({ map: rectShadowTex, transparent: true, opacity: 0.62, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.006;
    shadow.raycast = () => {};
    this.group.add(shadow);

    // Crimson underglow / brake light flare during drift
    this.brakeGlow = new THREE.PointLight('#ef4444', 0, 3.2, 1.8);
    this.brakeGlow.position.set(0, 0.22, -0.55);
    this.group.add(this.brakeGlow);

    this.group.position.copy(this.restPos);
    this.group.rotation.y = this.restYaw;

    // Closed perimeter drift loop around the desk mat!
    this.trackCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1.52, 0.005, -2.25),
        new THREE.Vector3(-0.9, 0.005, -2.55),
        new THREE.Vector3(-3.3, 0.005, -2.25),
        new THREE.Vector3(-3.3, 0.005, 0.0),
        new THREE.Vector3(-2.6, 0.005, 2.38),
        new THREE.Vector3(0.4, 0.005, 2.48),
        new THREE.Vector3(2.35, 0.005, 2.2),
        new THREE.Vector3(2.25, 0.005, -0.4),
        new THREE.Vector3(1.95, 0.005, -1.85),
      ],
      true
    );
  }

  public triggerDrift() {
    this.isDrifting = true;
    this.driftT = 0;
    foley.playCarRev();
  }

  public update(dt: number, isHovered: boolean, elapsed: number) {
    if (!this.isDrifting) {
      const revVib = isHovered ? Math.sin(elapsed * 42) * 0.008 : 0;
      this.carPivot.position.y = THREE.MathUtils.lerp(this.carPivot.position.y, isHovered ? 0.025 + revVib : 0, 0.2);
      this.carPivot.rotation.z = THREE.MathUtils.lerp(this.carPivot.rotation.z, 0, 0.12);
      this.brakeGlow.intensity = THREE.MathUtils.lerp(this.brakeGlow.intensity, isHovered ? 0.8 : 0, 0.14);
      return;
    }

    const lapDur = 4.8;
    this.driftT += dt / lapDur;
    if (this.driftT >= 1) {
      this.isDrifting = false;
      this.group.position.copy(this.restPos);
      this.group.rotation.y = this.restYaw;
      this.carPivot.rotation.set(0, 0, 0);
      this.brakeGlow.intensity = 0;
      return;
    }

    // Smooth ease-in-out speed curve around the loop
    const u = this.driftT < 0.5 ? 2 * this.driftT * this.driftT : 1 - Math.pow(-2 * this.driftT + 2, 2) / 2;
    const pt = this.trackCurve.getPointAt(u % 1);
    const tangent = this.trackCurve.getTangentAt(u % 1);
    const nextTan = this.trackCurve.getTangentAt((u + 0.02) % 1);

    this.group.position.copy(pt);
    // Add playful drift oversteer angle on sharp corners!
    const turnCross = tangent.x * nextTan.z - tangent.z * nextTan.x;
    const baseYaw = Math.atan2(tangent.x, tangent.z);
    this.group.rotation.y = baseYaw + THREE.MathUtils.clamp(turnCross * 2.8, -0.34, 0.34);
    this.carPivot.rotation.z = THREE.MathUtils.clamp(-turnCross * 1.4, -0.14, 0.14);
    this.carPivot.position.y = Math.abs(Math.sin(this.driftT * 52)) * 0.012;
    this.brakeGlow.intensity = 1.6 + Math.min(2.2, Math.abs(turnCross) * 14);
  }
}

/**
 * 4. Minimalist Brushed-Aluminum 3-Key Copy Paste Pad (Pin UI Style: [cmd ⌘] [C] [V] + curved USB cable)
 */
export class MacroPadRig {
  public readonly group = new THREE.Group();
  public readonly cableGroup = new THREE.Group();
  public readonly keyMeshes: THREE.Mesh[] = [];
  private readonly keyRestY: number[] = [];
  private readonly keyPress: number[] = [];

  constructor(rectShadowTex: THREE.CanvasTexture) {
    // Compact true-to-life scale right in front of the Polaroid Camera & Print!
    this.group.position.set(-4.18, 0.01, 1.48);
    this.group.rotation.y = 0.14;
    this.group.scale.setScalar(0.56);

    const caseW = 2.82;
    const caseD = 0.94;
    const caseH = 0.12;

    // Helper for rounded rectangle Three.js Shape
    const makeRoundedRect = (w: number, d: number, r: number) => {
      const s = new THREE.Shape();
      const hw = w / 2;
      const hd = d / 2;
      s.moveTo(-hw + r, -hd);
      s.lineTo(hw - r, -hd);
      s.quadraticCurveTo(hw, -hd, hw, -hd + r);
      s.lineTo(hw, hd - r);
      s.quadraticCurveTo(hw, hd, hw - r, hd);
      s.lineTo(-hw + r, hd);
      s.quadraticCurveTo(-hw, hd, -hw, hd - r);
      s.lineTo(-hw, -hd + r);
      s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      return s;
    };

    // 1. Brushed Silver CNC Aluminum Unibody Frame
    const chassisGeo = new THREE.ExtrudeGeometry(makeRoundedRect(caseW, caseD, 0.14), {
      depth: caseH,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: 5,
    });
    chassisGeo.rotateX(-Math.PI / 2);
    chassisGeo.translate(0, 0.022, 0);

    const aluMat = new THREE.MeshStandardMaterial({
      color: '#d8d9df',
      roughness: 0.19,
      metalness: 0.9,
    });
    const housing = new THREE.Mesh(chassisGeo, aluMat);
    housing.castShadow = true;
    housing.receiveShadow = true;
    this.group.add(housing);

    // 2. Recessed Dark Switch Plate Well inside the aluminum rim
    const wellGeo = new THREE.ExtrudeGeometry(makeRoundedRect(caseW - 0.18, caseD - 0.18, 0.08), {
      depth: 0.02,
      bevelEnabled: false,
    });
    wellGeo.rotateX(-Math.PI / 2);
    const well = new THREE.Mesh(
      wellGeo,
      new THREE.MeshStandardMaterial({ color: '#1b1b20', roughness: 0.72, metalness: 0.15 })
    );
    well.position.y = caseH + 0.032;
    this.group.add(well);

    // 3. Curved Matte Off-White USB-C Cable connecting directly from the Pad into the MacBook's left USB-C port!
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.046, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: '#c8c9d0', roughness: 0.45, metalness: 0.15 })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0.68, 0.08, -caseD / 2 - 0.05);
    this.group.add(collar);

    // Compute exact world position of the pad's rear-right collar
    this.group.updateMatrixWorld(true);
    const padPortWorld = new THREE.Vector3(0.68, 0.08, -caseD / 2 - 0.1).applyMatrix4(this.group.matrixWorld);

    // MacBook left-side USB-C port world position (front-left aluminum edge, clearly visible!)
    const laptopPortWorld = new THREE.Vector3(-2.56, 0.068, 1.22);

    const cableCurve = new THREE.CatmullRomCurve3([
      padPortWorld,
      new THREE.Vector3(padPortWorld.x + 0.14, 0.042, padPortWorld.z - 0.36),
      new THREE.Vector3(-3.32, 0.032, 0.78),
      new THREE.Vector3(-2.95, 0.04, 1.18),
      new THREE.Vector3(laptopPortWorld.x - 0.14, 0.068, laptopPortWorld.z + 0.01),
      laptopPortWorld,
    ]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 40, 0.026, 12, false),
      new THREE.MeshStandardMaterial({ color: '#d8d9e0', roughness: 0.56, metalness: 0.06 })
    );
    cable.castShadow = true;
    cable.raycast = () => {};
    this.cableGroup.add(cable);

    // Sleek off-white USB-C plug housing seated right into the MacBook's left aluminum edge
    const usbPlug = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.068, 0.11),
      new THREE.MeshStandardMaterial({ color: '#e4e5ec', roughness: 0.34, metalness: 0.15 })
    );
    usbPlug.position.set(laptopPortWorld.x - 0.07, laptopPortWorld.y, laptopPortWorld.z);
    usbPlug.rotation.y = 0.045;
    usbPlug.castShadow = true;
    usbPlug.raycast = () => {};
    this.cableGroup.add(usbPlug);

    // 4. Three Beveled Soft-Touch Off-White Scissor Keys: [cmd ⌘]  [C]  [V]
    const buildKey = (
      x: number,
      w: number,
      d: number,
      action: MacroKeyAction,
      drawLegend: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void
    ) => {
      const cw = Math.round(w * 320);
      const ch = Math.round(d * 320);
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext('2d')!;

      // Clean Apple-style matte off-white keycap surface with ultra-subtle concave shading
      const grad = ctx.createLinearGradient(0, 0, 0, ch);
      grad.addColorStop(0, '#ededf0');
      grad.addColorStop(1, '#dcdde2');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);

      // Subtle inner specular highlight border
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, cw - 12, ch - 12);

      drawLegend(ctx, cw, ch);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 16;

      // Softly beveled keycap geometry via ExtrudeGeometry
      const capGeo = new THREE.ExtrudeGeometry(makeRoundedRect(w, d, 0.06), {
        depth: 0.068,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.014,
        bevelSegments: 4,
      });
      capGeo.rotateX(-Math.PI / 2);

      const sideMat = new THREE.MeshStandardMaterial({ color: '#c4c5cc', roughness: 0.42, metalness: 0.06 });
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.36, metalness: 0.04 });

      const cap = new THREE.Mesh(capGeo, sideMat);
      const topPlane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, d - 0.02), topMat);
      topPlane.rotation.x = -Math.PI / 2;
      topPlane.position.y = 0.083;
      cap.add(topPlane);

      const restY = caseH + 0.052;
      cap.position.set(x, restY, 0);
      cap.castShadow = true;
      cap.receiveShadow = true;

      const idx = this.keyMeshes.length;
      cap.userData.macroAction = action;
      cap.userData.macroIdx = idx;
      topPlane.userData.macroAction = action;
      topPlane.userData.macroIdx = idx;

      this.group.add(cap);
      this.keyMeshes.push(cap);
      this.keyRestY.push(restY);
      this.keyPress.push(0);
    };

    const keyD = 0.72;

    // Key 1: Wide [cmd ⌘] key (left)
    buildKey(-0.71, 1.04, keyD, 'cmd', (ctx, cw, ch) => {
      ctx.fillStyle = '#52525b';
      ctx.font = '500 54px "Inter", -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('⌘', cw - 30, 26);

      ctx.font = '500 44px "Inter", -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('cmd', 32, ch - 26);
    });

    // Key 2: [C] key (middle)
    buildKey(0.20, 0.66, keyD, 'copy', (ctx, cw, ch) => {
      ctx.fillStyle = '#52525b';
      ctx.font = '500 62px "Inter", -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('C', cw * 0.5, ch * 0.5);
    });

    // Key 3: [V] key (right)
    buildKey(0.92, 0.66, keyD, 'paste', (ctx, cw, ch) => {
      ctx.fillStyle = '#52525b';
      ctx.font = '500 62px "Inter", -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('V', cw * 0.5, ch * 0.5);
    });

    // Soft contact shadow
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(caseW + 0.4, caseD + 0.4),
      new THREE.MeshBasicMaterial({ map: rectShadowTex, transparent: true, opacity: 0.6, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.004;
    shadow.raycast = () => {};
    this.group.add(shadow);
  }

  public pressKey(idx: number) {
    if (idx >= 0 && idx < this.keyPress.length) {
      this.keyPress[idx] = 1.0;
    }
    foley.playKeyThock();
  }

  public update(dt: number) {
    for (let i = 0; i < this.keyMeshes.length; i++) {
      this.keyPress[i] *= Math.exp(-18 * dt);
      this.keyMeshes[i].position.y = this.keyRestY[i] - this.keyPress[i] * 0.042;
    }
  }
}

/**
 * 5. Space-Black iPad Pro + Magnetic Apple Pencil Pro — Hosts Catherine's Interactive Visual Archive!
 *    - Sits cleanly in the bottom-left-center felt space (between Copy Paste Pad and USB drive).
 *    - Click to lift & open the full interactive VHS/Spine Visual Archive inside the iPad frame!
 */
export class IpadTabletRig {
  public readonly group = new THREE.Group();
  private readonly flipPivot = new THREE.Group();
  private readonly screenMat: THREE.MeshStandardMaterial;
  private readonly restPos = new THREE.Vector3(-5.06, 0.045, -1.05);
  private readonly restRotY = 0.08;
  private faceDown = true;
  private flipHop = 0;

  constructor(rectShadowTex: THREE.CanvasTexture) {
    this.group.position.copy(this.restPos);
    this.group.rotation.y = this.restRotY;
    this.flipPivot.rotation.z = Math.PI; // Starts face-down! Press cmd ⌘ to flip!
    this.group.add(this.flipPivot);

    const w = 1.98;
    const d = 1.44;
    const h = 0.054;

    const makeRoundedRect = (rw: number, rd: number, r: number) => {
      const s = new THREE.Shape();
      const hw = rw / 2;
      const hd = rd / 2;
      s.moveTo(-hw + r, -hd);
      s.lineTo(hw - r, -hd);
      s.quadraticCurveTo(hw, -hd, hw, -hd + r);
      s.lineTo(hw, hd - r);
      s.quadraticCurveTo(hw, hd, hw - r, hd);
      s.lineTo(-hw + r, hd);
      s.quadraticCurveTo(-hw, hd, -hw, hd - r);
      s.lineTo(-hw, -hd + r);
      s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      return s;
    };

    // 1. Machined Anodized Silver Aluminum Unibody Frame (matching reference in Silver!)
    const silverAluMat = new THREE.MeshStandardMaterial({ color: '#d8dae0', roughness: 0.24, metalness: 0.88 });
    const chassisGeo = new THREE.ExtrudeGeometry(makeRoundedRect(w, d, 0.13), {
      depth: h,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 4,
    });
    chassisGeo.rotateX(-Math.PI / 2);
    chassisGeo.translate(0, -h / 2, 0);
    const body = new THREE.Mesh(chassisGeo, silverAluMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this.flipPivot.add(body);

    // 1b. Authentic Sleek Silver iPad Pro Backside: Compact Rounded-Square Camera Plateau, Dual Lenses (left col), Flash + Mic + LiDAR (right col)!
    const bumpX = w / 2 - 0.24;
    const bumpZ = -d / 2 + 0.24;
    const bumpSurfaceY = -h / 2 - 0.036; // exact top surface of the extruded camera plateau when face-down!

    const bumpGeo = new THREE.ExtrudeGeometry(makeRoundedRect(0.30, 0.30, 0.068), {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 4,
    });
    bumpGeo.rotateX(Math.PI / 2);
    const camBump = new THREE.Mesh(
      bumpGeo,
      new THREE.MeshStandardMaterial({ color: '#c4c7cf', roughness: 0.22, metalness: 0.88 })
    );
    camBump.position.set(bumpX, -h / 2 - 0.01, bumpZ);
    this.flipPivot.add(camBump);

    // Dual stacked Pro camera lenses (outer-left column when viewed face-down: local +0.068!)
    [
      [0.068, -0.068],
      [0.068, 0.068],
    ].forEach(([lx, lz]) => {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.06, 0.02, 24),
        new THREE.MeshStandardMaterial({ color: '#8f949e', roughness: 0.18, metalness: 0.92 })
      );
      ring.position.set(bumpX + lx, bumpSurfaceY - 0.005, bumpZ + lz);
      this.flipPivot.add(ring);

      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.041, 0.041, 0.022, 20),
        new THREE.MeshPhysicalMaterial({ color: '#070a14', roughness: 0.04, clearcoat: 1, iridescence: 0.85 })
      );
      lens.position.set(bumpX + lx, bumpSurfaceY - 0.007, bumpZ + lz);
      this.flipPivot.add(lens);

      // Tiny inner sapphire pupil glint
      const pupil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.024, 16),
        new THREE.MeshBasicMaterial({ color: '#172554' })
      );
      pupil.position.set(bumpX + lx, bumpSurfaceY - 0.008, bumpZ + lz);
      this.flipPivot.add(pupil);
    });

    // True Tone LED Flash (top-right when face-down: local -0.068, -0.068)
    const flashBezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.01, 18),
      new THREE.MeshStandardMaterial({ color: '#9ea2ac', roughness: 0.2, metalness: 0.9 })
    );
    flashBezel.position.set(bumpX - 0.068, bumpSurfaceY - 0.002, bumpZ - 0.068);
    this.flipPivot.add(flashBezel);

    const flashDot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.013, 16),
      new THREE.MeshStandardMaterial({ color: '#fef9e7', emissive: '#fffbeb', emissiveIntensity: 0.15, roughness: 0.18 })
    );
    flashDot.position.set(bumpX - 0.068, bumpSurfaceY - 0.003, bumpZ - 0.068);
    this.flipPivot.add(flashDot);

    // Dark glossy LiDAR Scanner (bottom-right when face-down: local -0.068, +0.068)
    const lidarRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.01, 18),
      new THREE.MeshStandardMaterial({ color: '#8f949e', roughness: 0.2, metalness: 0.9 })
    );
    lidarRing.position.set(bumpX - 0.068, bumpSurfaceY - 0.002, bumpZ + 0.068);
    this.flipPivot.add(lidarRing);

    const lidarDot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.014, 18),
      new THREE.MeshPhysicalMaterial({ color: '#0d0e12', roughness: 0.08, clearcoat: 1 })
    );
    lidarDot.position.set(bumpX - 0.068, bumpSurfaceY - 0.004, bumpZ + 0.068);
    this.flipPivot.add(lidarDot);

    // Tiny Microphone pinhole (middle-right between Flash and LiDAR)
    const micDot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.014, 12),
      new THREE.MeshBasicMaterial({ color: '#141418' })
    );
    micDot.position.set(bumpX - 0.068, bumpSurfaceY - 0.003, bumpZ);
    this.flipPivot.add(micDot);

    // Mirror-polished chrome Apple logo centered on the silver aluminum back + 3-dot Smart Connector at edge!
    const backCanvas = document.createElement('canvas');
    backCanvas.width = 512;
    backCanvas.height = 512;
    const bctx = backCanvas.getContext('2d')!;
    bctx.clearRect(0, 0, 512, 512);

    // Clean iconic Apple silhouette (chrome-silver sheen, scaled sleek & compact like a real iPad Pro!)
    bctx.save();
    bctx.translate(256, 256);
    bctx.scale(0.64, 0.64);
    bctx.translate(-256, -256);
    const ag = bctx.createLinearGradient(180, 160, 330, 350);
    ag.addColorStop(0, '#ffffff');
    ag.addColorStop(0.5, '#9ca3af');
    ag.addColorStop(1, '#52525b');
    bctx.fillStyle = ag;
    // Main apple body
    bctx.beginPath();
    bctx.moveTo(256, 206);
    bctx.bezierCurveTo(226, 184, 178, 198, 176, 250);
    bctx.bezierCurveTo(174, 304, 212, 352, 236, 352);
    bctx.bezierCurveTo(246, 352, 251, 344, 260, 344);
    bctx.bezierCurveTo(269, 344, 274, 352, 286, 352);
    bctx.bezierCurveTo(308, 352, 334, 318, 340, 290);
    bctx.bezierCurveTo(312, 278, 308, 234, 336, 218);
    bctx.bezierCurveTo(322, 196, 286, 188, 256, 206);
    bctx.closePath();
    bctx.fill();
    // Leaf
    bctx.beginPath();
    bctx.moveTo(256, 196);
    bctx.bezierCurveTo(256, 168, 278, 146, 300, 146);
    bctx.bezierCurveTo(302, 174, 280, 196, 256, 196);
    bctx.closePath();
    bctx.fill();
    bctx.restore();

    // 3-dot Smart Connector pins near bottom center
    [-26, 0, 26].forEach((dx) => {
      bctx.fillStyle = '#71717a';
      bctx.beginPath();
      bctx.arc(256 + dx, 486, 6, 0, Math.PI * 2);
      bctx.fill();
    });

    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;
    const backLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshStandardMaterial({ map: backTex, transparent: true, roughness: 0.14, metalness: 0.92 })
    );
    backLabel.rotation.x = Math.PI / 2;
    backLabel.rotation.z = Math.PI;
    backLabel.position.y = -h / 2 - 0.014;
    this.flipPivot.add(backLabel);

    // 2. Edge-to-Edge Black Glass Front Bezel
    const glassGeo = new THREE.ExtrudeGeometry(makeRoundedRect(w - 0.04, d - 0.04, 0.11), {
      depth: 0.008,
      bevelEnabled: false,
    });
    glassGeo.rotateX(-Math.PI / 2);
    const glass = new THREE.Mesh(
      glassGeo,
      new THREE.MeshPhysicalMaterial({ color: '#070709', roughness: 0.08, metalness: 0.1, clearcoat: 1 })
    );
    glass.position.y = h / 2 + 0.009;
    this.flipPivot.add(glass);

    // 3. Crisp OLED Screen Texture previewing Catherine's Colophon/VHS Visual Archive spines!
    const sc = document.createElement('canvas');
    sc.width = 1024;
    sc.height = 720;
    const ctx = sc.getContext('2d')!;
    ctx.fillStyle = '#0e0e11';
    ctx.fillRect(0, 0, 1024, 720);

    // Top iPadOS bar + Visual Archive header
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('9:41', 36, 36);
    ctx.textAlign = 'right';
    ctx.fillText('Wi-Fi · 98%', 988, 36);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 22px "Inter", sans-serif';
    ctx.fillText('視覚作品  KATTO.JSX // VISUAL ARCHIVE', 512, 84);

    // Category filter bar preview
    const cats = ['ALL', 'PUBMATS', 'MERCH', 'ROSTERS', 'LOGOS', 'FILM'];
    let fx = 212;
    cats.forEach((cat, i) => {
      const cw = i === 0 ? 78 : 104;
      ctx.fillStyle = i === 0 ? '#f4f4f5' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(fx, 108, cw, 32);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.strokeRect(fx, 108, cw, 32);
      ctx.fillStyle = i === 0 ? '#09090b' : '#d4d4d8';
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillText(cat, fx + cw / 2, 129);
      fx += cw + 2;
    });

    // Colophon x Monotype colorful vertical spines!
    const spineColors = [
      { bg: '#1d4ed8', fg: '#fff', t: 'CET PITCH', h: 390 },
      { bg: '#dc2626', fg: '#fff', t: 'CIPHERS', h: 425 },
      { bg: '#f4f4f5', fg: '#111', t: 'MEDIA TEAM', h: 400 },
      { bg: '#eab308', fg: '#111', t: 'JERSEY #05', h: 438 },
      { bg: '#0f766e', fg: '#fff', t: 'DP BLAST', h: 385 },
      { bg: '#7c3aed', fg: '#fff', t: 'BRAND MARK', h: 418 },
      { bg: '#18181b', fg: '#ef4444', t: 'REDZONE', h: 395 },
      { bg: '#ea580c', fg: '#fff', t: 'ESPORTS', h: 428 },
      { bg: '#e4e4e7', fg: '#dc2626', t: 'GEE VISUAL', h: 392 },
      { bg: '#be123c', fg: '#fff', t: 'MONOGRAM', h: 412 },
      { bg: '#d97706', fg: '#fff', t: 'CEBU 35MM', h: 396 },
    ];
    spineColors.forEach((sp, i) => {
      const sx = 94 + i * 76;
      const sy = 626 - sp.h;
      ctx.save();
      if (i === 3) {
        ctx.translate(sx + 32, sy + sp.h / 2);
        ctx.rotate(-0.08);
        ctx.translate(-(sx + 32), -(sy + sp.h / 2));
      }
      ctx.fillStyle = sp.bg;
      ctx.fillRect(sx, sy, 64, sp.h);
      ctx.fillStyle = sp.fg;
      ctx.save();
      ctx.translate(sx + 32, sy + sp.h / 2);
      ctx.rotate(Math.PI / 2);
      ctx.font = '900 24px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.t, 0, 0);
      ctx.restore();
      ctx.restore();
    });

    // Bottom iPadOS home indicator bar + hint
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TAP TO OPEN FULL VISUAL ARCHIVE (25 WORKS)', 512, 668);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.roundRect(412, 694, 200, 7, 4);
    ctx.fill();

    const screenTex = new THREE.CanvasTexture(sc);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = 16;

    this.screenMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      map: screenTex,
      emissiveMap: screenTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.06,
    });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.18, d - 0.18), this.screenMat);
    screenMesh.rotation.x = -Math.PI / 2;
    screenMesh.position.y = h / 2 + 0.019;
    this.flipPivot.add(screenMesh);

    // 4. Magnetic Matte-White Apple Pencil Pro snapped to the top aluminum edge!
    const pencilGroup = new THREE.Group();
    pencilGroup.position.set(0, 0.008, -d / 2 - 0.055);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 1.56, 16),
      new THREE.MeshStandardMaterial({ color: '#f4f4f6', roughness: 0.32, metalness: 0.05 })
    );
    barrel.rotation.z = Math.PI / 2;
    barrel.castShadow = true;
    pencilGroup.add(barrel);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.036, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: '#e4e4e7', roughness: 0.28 })
    );
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.85;
    pencilGroup.add(tip);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#f4f4f6', roughness: 0.32 })
    );
    cap.position.x = -0.78;
    pencilGroup.add(cap);
    this.flipPivot.add(pencilGroup);

    // Contact shadow
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.36, d + 0.36),
      new THREE.MeshBasicMaterial({ map: rectShadowTex, transparent: true, opacity: 0.6, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -h / 2 - 0.014;
    shadow.raycast = () => {};
    this.group.add(shadow);
  }

  public toggleFlip(): boolean {
    this.faceDown = !this.faceDown;
    this.flipHop = 1.0;
    foley.playCardFlip();
    return this.faceDown;
  }

  public update(dt: number, isOpen: boolean, isHovered: boolean, makeRoom = false) {
    const damp = 1 - Math.exp(-6.5 * dt);
    if (isOpen && this.faceDown) {
      this.faceDown = false;
    }
    this.flipHop *= Math.exp(-7.5 * dt);
    const hopY = Math.sin(this.flipHop * Math.PI) * 0.45;
    const hoverLift = !isOpen && isHovered ? 0.055 : 0;

    // Politely scoot up-left when ID card or folder slides aside so nothing ever overlaps!
    const restX = makeRoom ? this.restPos.x - 0.68 : this.restPos.x;
    const restZ = makeRoom ? this.restPos.z - 1.05 : this.restPos.z;

    this.group.position.x = THREE.MathUtils.lerp(this.group.position.x, isOpen ? -0.2 : restX, damp);
    this.group.position.y = THREE.MathUtils.lerp(
      this.group.position.y,
      isOpen ? 3.2 : this.restPos.y + hoverLift + hopY,
      damp * 1.4
    );
    this.group.position.z = THREE.MathUtils.lerp(this.group.position.z, isOpen ? 0.6 : restZ, damp);
    this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, isOpen ? 0 : this.restRotY, damp);
    this.flipPivot.rotation.z = THREE.MathUtils.lerp(this.flipPivot.rotation.z, this.faceDown ? Math.PI : 0, damp);
    this.screenMat.emissiveIntensity = THREE.MathUtils.lerp(this.screenMat.emissiveIntensity, isOpen ? 1.0 : 0.72, damp);
  }
}
