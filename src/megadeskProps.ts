import * as THREE from 'three';
import { foley } from './sound';

export type MegadeskPropId = 'usbDrive';

export interface MegadeskCallbacks {
  onOpenResume: () => void;
  onToast: (msg: string) => void;
}

function tagProp(obj: THREE.Object3D, id: MegadeskPropId) {
  obj.traverse((c) => {
    c.userData.interactiveId = id;
  });
}

function addShadow(parent: THREE.Object3D, w: number, d: number, y: number, tex: THREE.CanvasTexture, opacity = 0.54) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.raycast = () => {};
  parent.add(m);
}

/**
 * Curated desk accessory: Realistic Anodized USB 3.2 Flash Drive (CV.PDF).
 */
export class MegadeskPropCollection {
  public readonly roots = new Map<MegadeskPropId, THREE.Object3D>();
  private readonly callbacks: MegadeskCallbacks;
  private readonly scene: THREE.Scene;

  // Realistic USB 3.2 Flash Drive (CV.PDF)
  private usbGroup!: THREE.Group;
  private usbLedMat!: THREE.MeshStandardMaterial;
  private usbPlugged = false;

  constructor(
    scene: THREE.Scene,
    rectShadowTex: THREE.CanvasTexture,
    _circleShadowTex: THREE.CanvasTexture,
    callbacks: MegadeskCallbacks
  ) {
    this.scene = scene;
    this.callbacks = callbacks;

    this.buildUsbDrive(rectShadowTex);
  }

  private register(id: MegadeskPropId, obj: THREE.Object3D) {
    tagProp(obj, id);
    this.roots.set(id, obj);
    this.scene.add(obj);
  }

  /** Realistic Anodized Metal + Crimson USB 3.2 Flash Drive (CV.PDF — Plugs into Laptop!) */
  private buildUsbDrive(shadowTex: THREE.CanvasTexture) {
    const g = new THREE.Group();
    // Placed clearly far away from the laptop in open felt space
    g.position.set(1.65, 0.045, 2.74);
    g.rotation.y = 0.28;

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

    const gunmetalMat = new THREE.MeshStandardMaterial({ color: '#22232a', roughness: 0.28, metalness: 0.78 });
    const crimsonMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32, metalness: 0.28 });
    const nickelMat = new THREE.MeshStandardMaterial({ color: '#d4d6dc', roughness: 0.16, metalness: 0.92 });
    const darkCavityMat = new THREE.MeshBasicMaterial({ color: '#09090c' });

    // 1. Sculpted Chamfered Gunmetal Unibody Shell
    const bodyGeo = new THREE.ExtrudeGeometry(makeRoundedRect(0.32, 0.76, 0.055), {
      depth: 0.082,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 4,
    });
    bodyGeo.rotateX(-Math.PI / 2);
    bodyGeo.translate(0, -0.041, 0);
    const body = new THREE.Mesh(bodyGeo, gunmetalMat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // 2. Crimson Anodized Side Accent Band + Rear Keyring Eyelet Loop
    const accentBand = new THREE.Mesh(new THREE.BoxGeometry(0.352, 0.042, 0.62), crimsonMat);
    accentBand.position.set(0, 0, 0.02);
    g.add(accentBand);

    // Integrated brushed-steel keyring loop at the back end (+Z)
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.022, 10, 24), nickelMat);
    loop.rotation.x = Math.PI / 2;
    loop.position.set(0, 0, 0.45);
    loop.castShadow = true;
    g.add(loop);

    // 3. Stamped Brushed-Nickel USB-A 3.2 Connector Plug (-Z front)
    const plugOuter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.068, 0.26), nickelMat);
    plugOuter.position.set(0, -0.002, -0.51);
    plugOuter.castShadow = true;
    g.add(plugOuter);

    // Front recessed dark cavity + iconic USB 3.2 blue internal tongue + 4 tiny gold pins
    const plugFace = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.048), darkCavityMat);
    plugFace.rotation.y = Math.PI;
    plugFace.position.set(0, -0.002, -0.641);
    g.add(plugFace);

    const usb3Tongue = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.016, 0.04),
      new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 })
    );
    usb3Tongue.position.set(0, -0.012, -0.625);
    g.add(usb3Tongue);

    // Two iconic stamped square retention cutouts on the top of the metal USB-A plug!
    [-0.052, 0.052].forEach((hx) => {
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.046), darkCavityMat);
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(hx, 0.033, -0.53);
      g.add(hole);
    });

    // Subtle metal collar seam where plug meets body
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.08, 0.035),
      new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.5 })
    );
    collar.position.set(0, 0, -0.39);
    g.add(collar);

    // 4. Tactile Ribbed Thumb-Grip Ridges + Laser-Etched Top Silkscreen ("KATTO // CV.PDF // 128GB")
    const lc = document.createElement('canvas');
    lc.width = 256;
    lc.height = 512;
    const lctx = lc.getContext('2d')!;
    lctx.fillStyle = '#1b1c22';
    lctx.fillRect(0, 0, 256, 512);

    // Brushed metallic sheen lines
    lctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < 512; y += 4) lctx.fillRect(0, y, 256, 1);

    // Top crimson racing stripe
    lctx.fillStyle = '#dc2626';
    lctx.fillRect(0, 0, 256, 22);

    // Grip ridges
    lctx.fillStyle = '#2d2f38';
    for (let i = 0; i < 4; i++) {
      lctx.fillRect(48, 56 + i * 20, 160, 8);
    }

    // Laser-etched crisp typography
    lctx.fillStyle = '#f4f4f5';
    lctx.font = '800 36px "JetBrains Mono", monospace';
    lctx.textAlign = 'center';
    lctx.fillText('CV.PDF', 128, 248);

    lctx.fillStyle = '#ef4444';
    lctx.font = '700 22px "JetBrains Mono", monospace';
    lctx.fillText('KATTO.JSX', 128, 294);

    lctx.fillStyle = '#71717a';
    lctx.font = '600 18px "JetBrains Mono", monospace';
    lctx.fillText('128GB · USB 3.2', 128, 438);

    const lTex = new THREE.CanvasTexture(lc);
    lTex.colorSpace = THREE.SRGBColorSpace;
    lTex.anisotropy = 16;

    const topPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.68),
      new THREE.MeshStandardMaterial({ map: lTex, roughness: 0.34, metalness: 0.45 })
    );
    topPlate.rotation.x = -Math.PI / 2;
    topPlate.position.set(0, 0.058, 0);
    g.add(topPlate);

    // Tiny activity status LED near rear
    this.usbLedMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#ef4444',
      emissiveIntensity: 0.35,
    });
    const led = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 12), this.usbLedMat);
    led.position.set(0, 0.058, 0.18);
    g.add(led);

    addShadow(g, 0.62, 1.38, -0.042, shadowTex, 0.52);
    this.usbGroup = g;
    this.register('usbDrive', g);
  }

  public handleClick(id: MegadeskPropId) {
    if (id === 'usbDrive') {
      this.usbPlugged = !this.usbPlugged;
      foley.playTap(1040);
      if (this.usbPlugged) {
        this.callbacks.onOpenResume();
        this.callbacks.onToast('USB Plugged In — Opening Catherine-Arnado-Resume-Clean.pdf');
      }
    }
  }

  public update(dt: number) {
    const damp = 1 - Math.exp(-9 * dt);
    this.usbGroup.position.z = THREE.MathUtils.lerp(this.usbGroup.position.z, this.usbPlugged ? 2.58 : 2.74, damp);
    this.usbLedMat.emissiveIntensity = THREE.MathUtils.lerp(
      this.usbLedMat.emissiveIntensity,
      this.usbPlugged ? 2.4 : 0.35,
      damp
    );
  }
}
