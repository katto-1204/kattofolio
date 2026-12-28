import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildKattoIdCardAssembly } from './idCard';
import { HcdcVerletLanyard } from './hcdcLanyard';
import { ArnadoFigurineController } from './figurine';
import { MonsterCanController } from './monsterCan';
import { IpadTabletRig, MacroPadRig } from './deskExtras';
import { MegadeskPropCollection, type MegadeskCallbacks, type MegadeskPropId } from './megadeskProps';
import {
  createBadgeStickerTexture,
  createBioSheetTexture,
  createBottomRibbonTexture,
  createContactShadowTexture,
  createWalnutDeskTexture,
  createFolderCoverTexture,
  createGitHubContribStickerTexture,
  createKeyboardTexture,
  createLaptopScreenTexture,
  createNoteSheetTexture,
  createPageStackEdgeTexture,
  createPaperNormalMap,
  createPhoneScreenTexture,
  createStickyFlagTexture,
  createToolsSlipTexture,
} from './textures';

export type InteractiveTarget =
  | 'laptop'
  | 'folder'
  | 'tools'
  | 'phone'
  | 'idcard'
  | 'coffee'
  | 'figurine'
  | 'macropad'
  | 'ipad'
  | MegadeskPropId
  | null;
export type FolderSheetId = 'experience' | 'organizations' | 'school';

export interface FolderSheetEntry {
  id: FolderSheetId;
  mesh: THREE.Mesh;
  restPos: THREE.Vector3;
  restRotZ: number;
}

export interface DeskSceneRig {
  interactiveRoots: Map<Exclude<InteractiveTarget, null>, THREE.Object3D>;
  laptopLidPivot: THREE.Group;
  folderCoverPivot: THREE.Group;
  folderSheets: FolderSheetEntry[];
  phoneGroup: THREE.Group;
  idCardGroup: THREE.Group;
  idCardPivot: THREE.Group;
  collarAnchor: THREE.Object3D;
  hcdcLanyard: HcdcVerletLanyard;
  monsterCan: MonsterCanController;
  laptopScreenMesh: THREE.Mesh;
  phoneScreenMesh: THREE.Mesh;
  bioSheetMesh: THREE.Mesh;
  laptopScreenMat: THREE.MeshStandardMaterial;
  phoneScreenMat: THREE.MeshStandardMaterial;
  kbMat: THREE.MeshStandardMaterial;
  powerLedMat: THREE.MeshStandardMaterial;
  laptopLight: THREE.PointLight;
  phoneLight: THREE.PointLight;
  macroPad: MacroPadRig;
  ipad: IpadTabletRig;
  megadesk: MegadeskPropCollection;
  getFigurine: () => ArnadoFigurineController | null;
}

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

function makeRoundedSlab(w: number, d: number, h: number, r: number): THREE.BufferGeometry {
  const shape = roundedRectShape(w, d, r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: Math.min(0.014, h * 0.25),
    bevelSize: Math.min(0.014, r * 0.25),
    bevelSegments: 4,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function makeTabbedFolderGeo(w: number, d: number, h: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  const tabW = w * 0.34;
  const tabH = 0.22;
  s.moveTo(-hw, -hd);
  s.lineTo(hw, -hd);
  s.lineTo(hw, hd - tabH);
  s.lineTo(-hw + tabW + 0.16, hd - tabH);
  s.quadraticCurveTo(-hw + tabW + 0.04, hd - tabH, -hw + tabW - 0.04, hd);
  s.lineTo(-hw + 0.08, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - 0.08);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: Math.min(0.022, h * 0.42),
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + hw) / w, 1 - (pos.getZ(i) + hd) / d);
  }
  uv.needsUpdate = true;
  return geo;
}

function addContactShadow(
  parent: THREE.Object3D,
  w: number,
  d: number,
  y: number,
  tex: THREE.CanvasTexture,
  opacity = 0.65
) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.raycast = () => {};
  parent.add(mesh);
}

function tagInteractive(obj: THREE.Object3D, id: Exclude<InteractiveTarget, null>) {
  obj.traverse((child) => {
    child.userData.interactiveId = id;
  });
}

export function buildDeskScene(scene: THREE.Scene, megadeskCallbacks: MegadeskCallbacks): DeskSceneRig {
  const interactiveRoots = new Map<Exclude<InteractiveTarget, null>, THREE.Object3D>();
  const loader = new THREE.TextureLoader();

  // Configure GLTFLoader with local DRACOLoader so ARNADO3D.glb & ferrari.glb load with zero errors!
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  const loadPhotoTex = (url: string, repeatX = 1, repeatY = 1, isColor = true) => {
    const t = loader.load(url);
    t.anisotropy = 16;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    if (repeatX !== 1 || repeatY !== 1) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
    }
    return t;
  };

  const feltPhotoMap = loadPhotoTex('/textures/felt.jpg', 7, 5, true);
  const feltPhotoBump = loadPhotoTex('/textures/felt.jpg', 7, 5, false);
  const paperPhotoBump = loadPhotoTex('/textures/paper_creased.jpg', 1, 1, false);
  const monsterWrapMap = loadPhotoTex('/textures/monster_ultra_wrap.jpg', 1, 1, true);
  const monsterWrapBump = loadPhotoTex('/textures/monster_ultra_wrap.jpg', 1, 1, false);

  const paperNormal = createPaperNormalMap();
  const rectShadowTex = createContactShadowTexture(false);
  const circleShadowTex = createContactShadowTexture(true);

  // 1. Cozy Late-Night Dark Walnut Wood Studio Tabletop + Centered Charcoal Wool Felt Desk Mat!
  const walnutTex = createWalnutDeskTexture();
  const walnutTable = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 24),
    new THREE.MeshStandardMaterial({
      map: walnutTex,
      roughness: 0.62,
      metalness: 0.05,
    })
  );
  walnutTable.rotation.x = -Math.PI / 2;
  walnutTable.position.y = -0.032;
  walnutTable.receiveShadow = true;
  scene.add(walnutTable);

  // Centered rounded charcoal wool felt desk mat (warm tactile weave contrasting cleanly with the walnut wood!)
  const deskMat = new THREE.Mesh(
    makeRoundedSlab(10.85, 5.75, 0.024, 0.34),
    new THREE.MeshStandardMaterial({
      color: '#6b6b70',
      map: feltPhotoMap,
      bumpMap: feltPhotoBump,
      bumpScale: 0.028,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  deskMat.position.set(-0.48, -0.014, 0.08);
  deskMat.receiveShadow = true;
  scene.add(deskMat);

  // Soft warm ambient shadow under the felt mat onto the walnut wood
  const matShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(11.35, 6.25),
    new THREE.MeshBasicMaterial({ map: rectShadowTex, transparent: true, opacity: 0.62, depthWrite: false })
  );
  matShadow.rotation.x = -Math.PI / 2;
  matShadow.position.set(-0.48, -0.029, 0.12);
  matShadow.raycast = () => {};
  scene.add(matShadow);

  // 2. Anodized Space-Grey Laptop with Keyboard & Katto.jsx Vinyl Stickers
  const laptopGroup = new THREE.Group();
  laptopGroup.position.set(-0.22, 0.055, -0.02);
  laptopGroup.rotation.y = 0.045;
  scene.add(laptopGroup);
  addContactShadow(laptopGroup, 5.25, 3.75, -0.05, rectShadowTex, 0.72);

  const alumMat = new THREE.MeshStandardMaterial({
    color: '#4e5057',
    roughness: 0.28,
    metalness: 0.86,
  });

  const baseMesh = new THREE.Mesh(makeRoundedSlab(4.75, 3.25, 0.09, 0.14), alumMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  laptopGroup.add(baseMesh);

  const kbTex = createKeyboardTexture();
  const kbMat = new THREE.MeshStandardMaterial({
    map: kbTex,
    emissiveMap: kbTex,
    emissive: new THREE.Color('#ff3b3b'),
    emissiveIntensity: 0.0,
    roughness: 0.58,
    metalness: 0.14,
  });
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(4.05, 1.45), kbMat);
  kb.rotation.x = -Math.PI / 2;
  kb.position.set(0, 0.06, -0.35);
  laptopGroup.add(kb);

  // Machined black rubber hinge clutch bar + crimson status power LED
  const hingeBar = new THREE.Mesh(
    new THREE.BoxGeometry(3.25, 0.055, 0.12),
    new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.55, metalness: 0.3 })
  );
  hingeBar.position.set(0, 0.055, -1.56);
  laptopGroup.add(hingeBar);

  const powerLedMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: new THREE.Color('#ff2a2a'),
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const powerLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), powerLedMat);
  powerLed.position.set(2.05, 0.06, 1.42);
  laptopGroup.add(powerLed);

  const trackpad = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.012, 0.9),
    new THREE.MeshStandardMaterial({ color: '#3b3d42', roughness: 0.22, metalness: 0.76 })
  );
  trackpad.position.set(0, 0.055, 0.94);
  laptopGroup.add(trackpad);

  const laptopLidPivot = new THREE.Group();
  laptopLidPivot.position.set(0, 0.06, -1.6);
  laptopGroup.add(laptopLidPivot);

  const lidMesh = new THREE.Mesh(makeRoundedSlab(4.75, 3.22, 0.06, 0.14), alumMat);
  lidMesh.position.set(0, 0.03, 1.6);
  lidMesh.castShadow = true;
  lidMesh.receiveShadow = true;
  laptopLidPivot.add(lidMesh);

  // Lightweight crisp matte-satin vinyl stickers on MacBook lid (MeshStandardMaterial = zero clearcoat lag & zero white glare!)
  const addLidSticker = (
    tex: THREE.Texture,
    w: number,
    h: number,
    x: number,
    z: number,
    rotZ: number,
    yOffset = 0.074,
    transparent = false
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.58,
        metalness: 0.02,
        transparent,
        alphaTest: transparent ? 0.08 : 0,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotZ;
    m.position.set(x, yOffset, z);
    laptopLidPivot.add(m);
  };

  // Helper: wrap any image URL in a crisp white die-cut vinyl sticker border!
  const makeDieCutStickerTex = (url: string, aspect = 1, rounded = true) => {
    const cw = 512;
    const ch = Math.round(512 / aspect);
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = ch;
    const ctx = cv.getContext('2d')!;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, cw, ch);
      const pad = 16;
      const rad = rounded ? 34 : 14;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(4, 4, cw - 8, ch - 8, rad);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad, pad, cw - pad * 2, ch - pad * 2, Math.max(8, rad - 10));
      ctx.clip();
      ctx.drawImage(img, pad, pad, cw - pad * 2, ch - pad * 2);
      ctx.restore();
      tex.needsUpdate = true;
    };
    img.src = url;
    return tex;
  };

  // 1. GitHub Contributions Heatmap Sticker (wide hero banner across top-center!)
  addLidSticker(createGitHubContribStickerTexture(), 2.42, 0.8, 0.34, 0.66, -0.02, 0.075, true);

  // 2. Imported Antigravity Rainbow "A" Sticker (top-left, transparent PNG!)
  const agyTex = loadPhotoTex('/stickers/antigravity.png', 1, 1, true);
  addLidSticker(agyTex, 0.78, 0.78, -1.62, 0.74, -0.14, 0.076, true);

  // 3. Imported "if (🌍 🤔) → Developer" Sticker (bottom-left hero!)
  addLidSticker(makeDieCutStickerTex('/stickers/if_developer.jpg', 1.85, false), 1.72, 0.92, -1.16, 2.34, 0.05, 0.075, true);

  // 4. Imported GDG <> Sticker (mid-right!)
  addLidSticker(makeDieCutStickerTex('/stickers/gdg.png', 1.0, true), 0.8, 0.8, 1.56, 1.54, 0.12, 0.076, true);

  // 5. Imported 3D "404" Sticker (bottom-right!)
  addLidSticker(makeDieCutStickerTex('/stickers/404_sticker.jpg', 1.32, true), 1.16, 0.88, 1.12, 2.42, -0.07, 0.077, true);

  // 6. DAVAO 7.19° N Badge (mid-left)
  addLidSticker(createBadgeStickerTexture('DAVAO', '7.19° N', '#b91c1c'), 0.84, 0.42, -1.58, 1.54, -0.08, 0.075, false);

  const laptopScreenTex = createLaptopScreenTexture();
  const laptopScreenMat = new THREE.MeshStandardMaterial({
    map: laptopScreenTex,
    emissiveMap: laptopScreenTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.0,
    roughness: 0.42,
    metalness: 0.05,
  });
  const laptopScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.42, 2.82), laptopScreenMat);
  laptopScreenMesh.rotation.x = Math.PI / 2;
  laptopScreenMesh.position.set(0, -0.022, 1.6);
  laptopLidPivot.add(laptopScreenMesh);

  // Subtle webcam lens on top bezel
  const webcam = new THREE.Mesh(
    new THREE.CircleGeometry(0.026, 16),
    new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.1, metalness: 0.9 })
  );
  webcam.rotation.x = Math.PI / 2;
  webcam.position.set(0, -0.023, 3.09);
  laptopLidPivot.add(webcam);

  // Real-time screen light spill mounted on keyboard deck (zero self-glare on screen!)
  const laptopLight = new THREE.PointLight('#ffdede', 0, 5.5, 1.8);
  laptopLight.position.set(0, 0.55, 0.1);
  laptopGroup.add(laptopLight);

  tagInteractive(laptopGroup, 'laptop');
  interactiveRoots.set('laptop', laptopGroup);

  // 3. Obsidian Katto.jsx Portfolio Folder with Torn-Edge Sheets & Bio Sheet
  // Seated cleanly above closed laptop lid (y=0.198) with no oversized black backing slab
  const folderGroup = new THREE.Group();
  folderGroup.position.set(-0.22, 0.198, 0.16);
  folderGroup.rotation.y = -0.02;
  scene.add(folderGroup);

  const sheets: {
    id: FolderSheetId;
    x: number;
    z: number;
    rot: number;
    y: number;
    bg: string;
    title: string;
    lines: string[];
  }[] = [
    {
      id: 'experience',
      x: -1.16,
      z: -0.62,
      rot: 0.02,
      y: 0.268,
      bg: '#e4e4e7',
      title: 'experience',
      lines: [
        'Full-Stack & AI Engineer',
        'Visual & 3D Web Designer',
        '• TunaEye Kiosk (CNN/YOLO)',
        '• Secret Santa 3D (Three.js)',
        '• CROSSCERT (HCDC OVPAA)',
        '• CETSO Voting (500+ votes)',
        '• HCDC Archive & ITS Hub',
        '• U Are Dormed (Next.js)',
        'Davao City, Philippines',
      ],
    },
    {
      id: 'organizations',
      x: 0.02,
      z: -0.66,
      rot: -0.03,
      y: 0.288,
      bg: '#f4f4f5',
      title: 'organizations',
      lines: [
        'HCDC ITS',
        'Info Technology Society',
        'CETSO',
        'Eng & Tech Students Org',
        'For Girls Who Build PH',
        'Builder Card #FGWB-34799',
        'GDG Davao',
        'Google Developer Groups',
      ],
    },
    {
      id: 'school',
      x: 1.18,
      z: -0.58,
      rot: -0.04,
      y: 0.308,
      bg: '#fee2e2',
      title: 'school & certs',
      lines: [
        'Holy Cross of Davao College',
        'BS Information Technology',
        'Davao City, Philippines',
        'Focus Areas:',
        '• Full-Stack Web Apps',
        '• Machine Learning & CV',
        '• Interactive 3D / WebGL',
        '• UI/UX & Brand Systems',
      ],
    },
  ];

  const folderSheets: FolderSheetEntry[] = [];

  // Helper: 3D Mirror-Chrome Bulldog Binder Clip (Reference #1 — wide curved jaw + tapered neck + circular hanging eyelet!)
  const makeBulldogClip = (scale = 1, tint = '#f4f4f7', metalness = 0.96, roughness = 0.1) => {
    const g = new THREE.Group();
    const chromeMat = new THREE.MeshStandardMaterial({ color: tint, metalness, roughness });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#27272a', metalness: 0.85, roughness: 0.25 });

    // Wide rounded clamping jaw (front lip hugging the paper)
    const jawBar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.52, 14), chromeMat);
    jawBar.rotation.z = Math.PI / 2;
    jawBar.position.set(0, 0.03, 0.06);
    g.add(jawBar);

    const jawLip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.022, 0.095), chromeMat);
    jawLip.position.set(0, 0.044, 0.095);
    jawLip.rotation.x = 0.14;
    g.add(jawLip);

    // Tapered metallic neck connecting jaw to circular eyelet handle
    const neckShape = new THREE.Shape();
    neckShape.moveTo(-0.14, 0);
    neckShape.lineTo(0.14, 0);
    neckShape.lineTo(0.105, 0.22);
    neckShape.lineTo(-0.105, 0.22);
    neckShape.closePath();
    const neckGeo = new THREE.ExtrudeGeometry(neckShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    neckGeo.rotateX(-Math.PI / 2);
    const neck = new THREE.Mesh(neckGeo, chromeMat);
    neck.position.set(0, 0.048, 0.04);
    neck.rotation.x = -0.14;
    g.add(neck);

    // Side spring hinge pin nubs peeking out from the neck
    const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 10), darkMat);
    hingePin.rotation.z = Math.PI / 2;
    hingePin.position.set(0, 0.056, -0.05);
    g.add(hingePin);

    // Circular top handle with real punched hanging eyelet hole!
    const handleShape = new THREE.Shape();
    handleShape.absarc(0, 0, 0.13, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.046, 0, Math.PI * 2, true);
    handleShape.holes.push(hole);
    const handleGeo = new THREE.ExtrudeGeometry(handleShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 2,
    });
    handleGeo.rotateX(-Math.PI / 2);
    const handle = new THREE.Mesh(handleGeo, chromeMat);
    handle.position.set(0, 0.072, -0.22);
    handle.rotation.x = -0.08;
    g.add(handle);

    g.scale.setScalar(scale);
    return g;
  };

  // Index divider tabs removed for a cleaner, lighter folder silhouette.

  // Real 3D Portfolio Folder Volume: Heavy Cardstock Back Flap + Rounded Folded Spine Gusset!
  const cardstockMat = new THREE.MeshStandardMaterial({
    color: '#171518',
    bumpMap: paperPhotoBump,
    bumpScale: 0.046,
    normalMap: paperNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.9,
  });

  const folderBackFlap = new THREE.Mesh(makeRoundedSlab(4.14, 2.76, 0.068, 0.09), cardstockMat);
  folderBackFlap.position.set(0, 0.044, 0.11);
  folderBackFlap.castShadow = true;
  folderBackFlap.receiveShadow = true;
  folderGroup.add(folderBackFlap);

  // Single ultra-lightweight 1-draw-call chunky page block with striped 50-sheet edge texture (60 FPS!)
  const pageEdgeTex = createPageStackEdgeTexture();
  const pageEdgeMat = new THREE.MeshStandardMaterial({ map: pageEdgeTex, roughness: 0.94 });
  const pageTopMat = new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.95 });
  const pageBlock = new THREE.Mesh(
    new THREE.BoxGeometry(3.86, 0.168, 2.48),
    [pageEdgeMat, pageEdgeMat, pageTopMat, pageTopMat, pageEdgeMat, pageEdgeMat]
  );
  pageBlock.position.set(0, 0.172, 0.13);
  pageBlock.receiveShadow = true;
  folderGroup.add(pageBlock);

  sheets.forEach((s) => {
    const tex = createNoteSheetTexture(s.bg, s.title, s.lines);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: paperPhotoBump,
      bumpScale: 0.034,
      normalMap: paperNormal,
      normalScale: new THREE.Vector2(0.92, 0.92),
      roughness: 0.93,
      transparent: true,
      alphaTest: 0.45,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 2.15), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = s.rot;
    mesh.position.set(s.x, s.y, s.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.sheetId = s.id;

    // Physical cardstock backing slab underneath each sheet so paper thickness is visible from low angles!
    const edgeColor = s.id === 'school' ? '#e5d6be' : s.id === 'experience' ? '#dce4ee' : '#eef0f4';
    const sheetSlab = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 2.12, 0.012),
      new THREE.MeshStandardMaterial({ color: edgeColor, roughness: 0.95 })
    );
    sheetSlab.position.z = -0.007;
    sheetSlab.raycast = () => {};
    mesh.add(sheetSlab);

    folderGroup.add(mesh);
    folderSheets.push({
      id: s.id,
      mesh,
      restPos: new THREE.Vector3(s.x, s.y, s.z),
      restRotZ: s.rot,
    });
  });

  // Attach a sleek mini Matte-Black & Chrome Bulldog Clip directly onto the Education kraft sheet (moves with it!)
  const eduSheetEntry = folderSheets.find((s) => s.id === 'school');
  if (eduSheetEntry) {
    const miniClip = makeBulldogClip(0.55, '#18181b', 0.72, 0.24);
    miniClip.rotation.x = Math.PI / 2; // align onto PlaneGeometry local XY plane
    miniClip.position.set(0.36, 1.06, 0.01);
    miniClip.rotation.z = -0.14;
    eduSheetEntry.mesh.add(miniClip);
  }

  const bioSheetMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.45, 2.35),
    new THREE.MeshStandardMaterial({
      map: createBioSheetTexture(),
      bumpMap: paperPhotoBump,
      bumpScale: 0.042,
      normalMap: paperNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.95,
    })
  );
  bioSheetMesh.rotation.x = -Math.PI / 2;
  bioSheetMesh.rotation.z = -0.015;
  bioSheetMesh.position.set(-0.04, 0.332, 0.22);
  bioSheetMesh.receiveShadow = true;

  // Thick archival white cardstock slab under Bio Card
  const bioSlab = new THREE.Mesh(
    new THREE.BoxGeometry(3.44, 2.34, 0.018),
    new THREE.MeshStandardMaterial({ color: '#f1f1ef', roughness: 0.94 })
  );
  bioSlab.position.z = -0.010;
  bioSlab.raycast = () => {};
  bioSheetMesh.add(bioSlab);

  // 3 Cute 3D Colorful Sticky-Note Page Flags peeking out along the right edge of the main Bio paper!
  const stickyFlags = [
    { label: 'Creative', c1: '#3b82f6', c2: '#60a5fa', txt: '#1e3a8a', y: 0.34, rot: 0.018 },
    { label: 'Curious', c1: '#f97316', c2: '#fb923c', txt: '#7c2d12', y: 0.06, rot: -0.012 },
    { label: 'Meticulous', c1: '#facc15', c2: '#fde047', txt: '#713f12', y: -0.22, rot: 0.014 },
  ];
  stickyFlags.forEach((flag) => {
    const flagTex = createStickyFlagTexture(flag.c1, flag.c2, flag.txt, flag.label);
    const flagMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.2),
      new THREE.MeshStandardMaterial({
        map: flagTex,
        roughness: 0.9,
        side: THREE.DoubleSide,
      })
    );
    // PlaneGeometry local X is right (+1.725 is right edge of 3.45-wide bioSheetMesh), Y is up, Z is out-of-page!
    flagMesh.position.set(1.82, flag.y, 0.008);
    flagMesh.rotation.z = flag.rot;
    flagMesh.rotation.y = -0.035; // Subtle realistic paper-flag lift at the outer tip!
    flagMesh.raycast = () => {};
    bioSheetMesh.add(flagMesh);
  });

  // Royal-blue satin/washi ribbon strip taped right along the bottom edge below the main Bio paper!
  const bottomRibbon = new THREE.Mesh(
    new THREE.PlaneGeometry(3.66, 0.25),
    new THREE.MeshStandardMaterial({
      map: createBottomRibbonTexture(),
      transparent: true,
      roughness: 0.72,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );
  bottomRibbon.position.set(0.02, -1.17, 0.014);
  bottomRibbon.rotation.z = 0.016;
  bottomRibbon.raycast = () => {};
  bioSheetMesh.add(bottomRibbon);

  folderGroup.add(bioSheetMesh);

  // Hero 3D Mirror-Chrome Bulldog Binder Clip clamping the top edge of the Bio ID-Dossier card!
  const bioBulldogClip = makeBulldogClip(0.84, '#f4f4f7', 0.98, 0.08);
  bioBulldogClip.name = 'bioBulldogClip';
  bioBulldogClip.position.set(0.74, 0.336, -0.94);
  bioBulldogClip.rotation.y = 0.09;
  folderGroup.add(bioBulldogClip);

  // Bottom-hinged thick beveled hardcover folder lid resting over the chunky stuffed stack!
  const folderCoverPivot = new THREE.Group();
  folderCoverPivot.position.set(0, 0.352, 1.48);
  folderGroup.add(folderCoverPivot);

  const coverMat = new THREE.MeshStandardMaterial({
    map: createFolderCoverTexture(),
    bumpMap: paperPhotoBump,
    bumpScale: 0.056,
    normalMap: paperNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.88,
  });
  const coverMesh = new THREE.Mesh(makeTabbedFolderGeo(4.14, 2.68, 0.056), coverMat);
  coverMesh.position.set(0, 0.014, -1.34);
  coverMesh.rotation.x = -0.016; // Subtle stuffed-folder lift at the open mouth!
  coverMesh.castShadow = true;
  coverMesh.receiveShadow = true;
  folderCoverPivot.add(coverMesh);

  // Classic Silver Mirror-Chrome Bulldog Clip clamped on the top-left tab of the closed folder cover!
  const coverBulldogClip = makeBulldogClip(0.95, '#f8fafc', 0.98, 0.07);
  coverBulldogClip.position.set(-1.18, 0.072, -2.62);
  coverBulldogClip.rotation.y = -0.16;
  folderCoverPivot.add(coverBulldogClip);

  // Bent silver wire paperclip on the top-right edge of the folder cover
  const clipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.52, 0.076, -2.52),
    new THREE.Vector3(1.5, 0.076, -2.18),
    new THREE.Vector3(1.6, 0.076, -2.16),
    new THREE.Vector3(1.63, 0.076, -2.56),
    new THREE.Vector3(1.55, 0.076, -2.6),
    new THREE.Vector3(1.52, 0.076, -2.32),
  ]);
  const paperclip = new THREE.Mesh(
    new THREE.TubeGeometry(clipCurve, 22, 0.013, 8, false),
    new THREE.MeshStandardMaterial({ color: '#e4e4e7', roughness: 0.14, metalness: 0.98 })
  );
  folderCoverPivot.add(paperclip);

  tagInteractive(folderGroup, 'folder');
  interactiveRoots.set('folder', folderGroup);

  // 4. Interactive 500ml Monster Energy Ultra White Can (sealed -> crack open & fizz -> fall & slow spill!)
  const monsterCan = new MonsterCanController(monsterWrapMap, monsterWrapBump, circleShadowTex);
  scene.add(monsterCan.root);
  tagInteractive(monsterCan.root, 'coffee');
  interactiveRoots.set('coffee', monsterCan.root);

  // 5. Torn-Edge Categorized Tools Slip + iPhone with Live Lockscreen
  const toolsSlip = new THREE.Mesh(
    new THREE.PlaneGeometry(1.85, 2.85),
    new THREE.MeshStandardMaterial({
      map: createToolsSlipTexture(),
      normalMap: paperNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.9,
      transparent: true,
      alphaTest: 0.45,
    })
  );
  toolsSlip.rotation.x = -Math.PI / 2;
  toolsSlip.rotation.z = -0.05;
  toolsSlip.position.set(3.15, 0.015, 0.92);
  toolsSlip.receiveShadow = true;
  scene.add(toolsSlip);
  tagInteractive(toolsSlip, 'tools');
  interactiveRoots.set('tools', toolsSlip);

  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(3.42, 0.075, 0.98);
  phoneGroup.rotation.y = -0.05;
  scene.add(phoneGroup);
  addContactShadow(phoneGroup, 1.5, 2.7, -0.065, rectShadowTex, 0.68);

  const phoneBody = new THREE.Mesh(
    makeRoundedSlab(1.22, 2.48, 0.1, 0.22),
    new THREE.MeshStandardMaterial({ color: '#1b1b1f', roughness: 0.24, metalness: 0.92 })
  );
  phoneBody.castShadow = true;
  phoneBody.receiveShadow = true;
  phoneGroup.add(phoneBody);

  const phoneScreenTex = createPhoneScreenTexture();
  // True OLED physics: dark glass base prevents overhead keyLight diffuse washout while emissiveMap renders true-to-color portrait pixels
  const phoneScreenMat = new THREE.MeshStandardMaterial({
    map: phoneScreenTex,
    color: new THREE.Color('#18181b'),
    emissiveMap: phoneScreenTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.06,
    transparent: true,
  });
  const phoneScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 2.36), phoneScreenMat);
  phoneScreenMesh.rotation.x = -Math.PI / 2;
  phoneScreenMesh.position.y = 0.072;
  phoneGroup.add(phoneScreenMesh);

  // Subtle neutral-warm OLED screen glow UNDER the phone (zero specular glare dot on the glass!)
  const phoneLight = new THREE.PointLight('#f5ede8', 0, 4.5, 1.8);
  phoneLight.position.set(0, -0.35, 0);
  phoneGroup.add(phoneLight);

  tagInteractive(phoneGroup, 'phone');
  interactiveRoots.set('phone', phoneGroup);

  // 6. Catherine's 3D Figurine (ARNADO3D.glb) LAYING FLAT behind the laptop — click to stand, walk & lay back down!
  let figurine: ArnadoFigurineController | null = null;
  gltfLoader.load(
    '/models/ARNADO3D.glb',
    (gltf) => {
      figurine = new ArnadoFigurineController(gltf.scene, circleShadowTex);
      scene.add(figurine.group);
      tagInteractive(figurine.group, 'figurine');
      interactiveRoots.set('figurine', figurine.group);
    },
    undefined,
    (err) => console.error('Failed to load ARNADO3D.glb:', err)
  );

  // 7. Left Side: Clean Catherine Arnado LanyardIdCard + Tactical Carabiner + Static Sculpted HCDC ID Lace
  const { root: idCardGroup, cardPivot: idCardPivot, collarAnchor } = buildKattoIdCardAssembly();
  idCardGroup.position.set(-2.42, 0.74, 0.62);
  idCardGroup.rotation.y = 0.54;
  scene.add(idCardGroup);
  addContactShadow(idCardGroup, 1.9, 2.55, -0.05, rectShadowTex, 0.42);

  idCardGroup.updateMatrixWorld(true);
  const initCollarPos = new THREE.Vector3();
  const initCollarQuat = new THREE.Quaternion();
  collarAnchor.getWorldPosition(initCollarPos);
  collarAnchor.getWorldQuaternion(initCollarQuat);

  const hcdcLanyard = new HcdcVerletLanyard(initCollarPos, initCollarQuat);
  scene.add(hcdcLanyard.mesh);

  tagInteractive(idCardGroup, 'idcard');
  interactiveRoots.set('idcard', idCardGroup);

  // 8. Front-Left: Pin UI Brushed-Aluminum 3-Key Copy Paste Pad + USB-C Cable into MacBook
  const macroPad = new MacroPadRig(rectShadowTex);
  scene.add(macroPad.group);
  scene.add(macroPad.cableGroup);
  tagInteractive(macroPad.group, 'macropad');
  interactiveRoots.set('macropad', macroPad.group);

  // 9. Front-Left-Center: Space-Black iPad Pro + Magnetic Apple Pencil (Interactive Visual Archive!)
  const ipad = new IpadTabletRig(rectShadowTex);
  scene.add(ipad.group);
  tagInteractive(ipad.group, 'ipad');
  interactiveRoots.set('ipad', ipad.group);

  // 10. Curated Accessories: Desk Clamp Architect Lamp and CV.PDF USB Drive
  const megadesk = new MegadeskPropCollection(scene, rectShadowTex, circleShadowTex, megadeskCallbacks);
  megadesk.roots.forEach((root, id) => {
    interactiveRoots.set(id, root);
  });

  return {
    interactiveRoots,
    laptopLidPivot,
    folderCoverPivot,
    folderSheets,
    phoneGroup,
    idCardGroup,
    idCardPivot,
    collarAnchor,
    hcdcLanyard,
    monsterCan,
    laptopScreenMesh,
    phoneScreenMesh,
    bioSheetMesh,
    laptopScreenMat,
    phoneScreenMat,
    kbMat,
    powerLedMat,
    laptopLight,
    phoneLight,
    macroPad,
    ipad,
    megadesk,
    getFigurine: () => figurine,
  };
}
