import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildDeskScene, type FolderSheetId, type InteractiveTarget } from './desk';
import type { MacroKeyAction } from './deskExtras';
import type { MegadeskPropId } from './megadeskProps';
import { startArcadeLoader } from './arcadeLoader';
import { LaptopChromeController } from './laptopBrowser';
import { IphoneCameraController } from './iphoneCamera';
import { IphoneGmailController } from './iphoneGmail';
import { DeskCursorGuide } from './deskTour';
import { foley } from './sound';
import {
  BIO_LINK_REGIONS,
  dismissPhoneFaceTimeNotif,
  LAPTOP_PROJECT_REGIONS,
  PHONE_NOTIF_REGIONS,
  type ClickableRegion,
} from './textures';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const hintPill = document.getElementById('hint-pill') as HTMLDivElement;
const backBtn = document.getElementById('back-btn') as HTMLButtonElement;
const soundBtn = document.getElementById('sound-btn') as HTMLButtonElement;
const soundLabel = document.getElementById('sound-label') as HTMLSpanElement;
const ipadOverlay = document.getElementById('ipad-overlay') as HTMLDivElement;
const ipadIframe = document.getElementById('ipad-iframe') as HTMLIFrameElement;
let ipadLoaded = false;

ipadOverlay.addEventListener('click', (e) => {
  if (e.target === ipadOverlay) setActiveTarget(null);
});

soundBtn.addEventListener('click', () => {
  foley.muted = !foley.muted;
  soundBtn.classList.toggle('muted', foley.muted);
  soundLabel.textContent = foley.muted ? 'SFX OFF' : 'SFX ON';
  if (!foley.muted) foley.playTap(1040);
});

// Crisp HiDPI Direct WebGL Renderer (capped at 1.5x DPR for locked 60 FPS across HiDPI screens!)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.84;

// Scene & Studio Environment
const scene = new THREE.Scene();
scene.background = new THREE.Color('#09090b');

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.42;
pmrem.dispose();

// Camera (macro top-down perspective framing the clean curated desk)
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 100);
const DEFAULT_CAM_POS = new THREE.Vector3(-0.48, 11.75, 1.48);
const DEFAULT_TARGET = new THREE.Vector3(-0.48, 0, 0.05);
camera.position.copy(DEFAULT_CAM_POS);

// Controls (orbit + smooth pan across the full 20-object Studio Megadesk!)
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = true;
controls.panSpeed = 0.7;
controls.minDistance = 2.8;
controls.maxDistance = 22.0;
controls.minPolarAngle = 0.05;
controls.maxPolarAngle = 1.46;
controls.minAzimuthAngle = -Infinity;
controls.maxAzimuthAngle = Infinity;
controls.target.copy(DEFAULT_TARGET);

// Cozy Late-Night Walnut Studio Lighting Rig (balanced exposure — zero blown-out white stickers!)
const hemiLight = new THREE.HemisphereLight('#f2dfc6', '#140c08', 0.28);
scene.add(hemiLight);

// Subtle warm golden desk-lamp spotlight pooling gently over the walnut tabletop & felt mat
const gallerySpot = new THREE.SpotLight('#ffd9a0', 18, 24, Math.PI * 0.38, 0.88, 1.4);
gallerySpot.position.set(1.2, 9.8, 1.4);
gallerySpot.target.position.set(-0.35, 0, 0.1);
scene.add(gallerySpot);
scene.add(gallerySpot.target);

// Balanced warm softbox key light
const keyLight = new THREE.DirectionalLight('#ffecd2', 0.92);
keyLight.position.set(3.4, 9.6, 3.1);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 24;
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 6;
keyLight.shadow.camera.bottom = -6;
keyLight.shadow.bias = -0.0003;
keyLight.shadow.normalBias = 0.015;
keyLight.shadow.radius = 2.0;
scene.add(keyLight);

// Cool architectural slate fill
const fillLight = new THREE.DirectionalLight('#b4c8e8', 0.24);
fillLight.position.set(5.5, 4.5, -4.5);
scene.add(fillLight);

// Subtle signature Katto.jsx crimson rim edge light
const crimsonRim = new THREE.DirectionalLight('#ef4444', 0.36);
crimsonRim.position.set(-5.8, 4.0, -3.2);
scene.add(crimsonRim);

// Interaction & Game-Feel State
let rig!: ReturnType<typeof buildDeskScene>;
const laptopChrome = new LaptopChromeController();
const iphoneCamera = new IphoneCameraController();
const iphoneGmail = new IphoneGmailController();
const cursorGuide = new DeskCursorGuide();
type InspectableTarget = 'laptop' | 'folder' | 'tools' | 'phone' | 'idcard' | 'ipad' | null;
let activeTarget: InspectableTarget = null;
let hoveredTarget: InteractiveTarget = null;
let hoveredSheet: FolderSheetId | null = null;
let activeSheet: FolderSheetId | null = null;
let folderScrollTarget = 0;
let folderScroll = 0;
let lastFolderScrollFoley = 0;
let idCardFlipped = false;
let idFlipProgress = 0;
let laptopOpenElapsed = 0;
let phoneWakeLevel = 1.0; // Slowly dims to 0 (sleep) when idle; wakes on hover, click, or incoming lilienne ping!
let phoneIdleTime = 0;
let lastScrollTriggerAt = 0;

// Studio lighting presets toggled via the Macro Pad LIGHT key
const LIGHT_MODES = [
  { name: 'Late-Night Walnut', key: '#ffecd2', keyInt: 0.92, fill: '#b4c8e8', rim: '#ef4444', rimInt: 0.32, bg: '#0c0806' },
  { name: 'Crimson Cyber', key: '#ffccd5', keyInt: 0.86, fill: '#ef4444', rim: '#dc2626', rimInt: 1.15, bg: '#0c0608' },
  { name: 'Midnight Neon', key: '#dbeafe', keyInt: 0.84, fill: '#a855f7', rim: '#38bdf8', rimInt: 1.0, bg: '#070811' },
];
let lightModeIdx = 0;
const tmpColor = new THREE.Color();
let toastMsg: string | null = null;
let toastUntil = 0;

function showDeskToast(msg: string) {
  toastMsg = msg;
  toastUntil = performance.now() + 2600;
}

const desiredCamPos = DEFAULT_CAM_POS.clone();
const desiredTarget = DEFAULT_TARGET.clone();
const LAPTOP_CAM_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.22, 8.6, 0.85), // 0.0: Smooth overhead zoom onto sticker-bombed lid
  new THREE.Vector3(-0.22, 6.85, 0.55), // 0.3: 3-second clear showcase of all MacBook lid stickers!
  new THREE.Vector3(-4.15, 5.45, 2.55), // 0.65: Sweeping diagonal side-angle showcase as lid opens
  new THREE.Vector3(-0.22, 3.55, 5.1), // 1.0: Gentle straight-on landing into live Chrome screen
]);
const LAPTOP_TARGET_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.22, 0.08, 0.02),
  new THREE.Vector3(-0.22, 0.14, 0.0),
  new THREE.Vector3(-0.12, 0.85, -0.18),
  new THREE.Vector3(-0.22, 1.52, -0.45),
]);
const LAPTOP_LID_HOLD = 3.0; // Show the sticker-bombed top lid for 3 full seconds before opening!
const LAPTOP_SHOWCASE_DURATION = 5.6; // 3.0s top showcase + 2.6s silky side-orbit sweep into Chrome!
const tmpCurvePos = new THREE.Vector3();
const tmpCurveTarget = new THREE.Vector3();
const DESK_GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const tmpFigPos = new THREE.Vector3();
const tmpGroundHit = new THREE.Vector3();
let wasFigurineActive = false;
let isCameraTransitioning = false;
let userIsDragging = false;
const parallaxGoal = { x: 0, y: 0 };
const parallaxCurrent = { x: 0, y: 0 };

const FOCUS_VIEWS: Record<
  Exclude<InspectableTarget, null>,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  laptop: {
    pos: new THREE.Vector3(-0.22, 3.55, 5.1),
    target: new THREE.Vector3(-0.22, 1.52, -0.45),
  },
  folder: {
    pos: new THREE.Vector3(-0.2, 6.45, 1.2),
    target: new THREE.Vector3(-0.2, 0.15, 0.1),
  },
  tools: {
    pos: DEFAULT_CAM_POS.clone(),
    target: DEFAULT_TARGET.clone(),
  },
  phone: {
    pos: DEFAULT_CAM_POS.clone(),
    target: DEFAULT_TARGET.clone(),
  },
  idcard: {
    pos: new THREE.Vector3(-2.42, 3.65, 1.38),
    target: new THREE.Vector3(-2.42, 0.34, 0.56),
  },
  ipad: {
    pos: DEFAULT_CAM_POS.clone(),
    target: DEFAULT_TARGET.clone(),
  },
};

function setActiveTarget(target: InspectableTarget) {
  const prev = activeTarget;
  if (target !== 'idcard') idCardFlipped = false;
  if (target !== 'folder') {
    activeSheet = null;
    folderScrollTarget = 0;
  }
  if (target === 'laptop' && prev !== 'laptop') laptopOpenElapsed = 0;
  activeTarget = target;
  isCameraTransitioning = true;

  // Tactile procedural audio foley matching each physical desk material
  if (target === 'laptop') foley.playLaptop(true);
  else if (prev === 'laptop' && target === null) foley.playLaptop(false);
  else if (target === 'folder' || target === 'tools' || prev === 'folder' || prev === 'tools') foley.playPaper(target === 'tools');
  else if (target === 'phone' || prev === 'phone' || target === 'ipad' || prev === 'ipad') foley.playTap(target ? 920 : 620);
  else if (target === 'idcard' || prev === 'idcard') foley.playCardFlip();

  if (target === 'ipad') {
    if (!ipadLoaded) {
      ipadIframe.src = '/projects/visual-archive/index.html';
      ipadLoaded = true;
    }
    ipadOverlay.hidden = false;
  } else {
    ipadOverlay.hidden = true;
  }

  if (target) {
    const view = FOCUS_VIEWS[target];
    desiredCamPos.copy(view.pos);
    desiredTarget.copy(view.target);
    hintPill.classList.add('hidden');
    backBtn.hidden = false;
  } else {
    desiredCamPos.copy(DEFAULT_CAM_POS);
    desiredTarget.copy(DEFAULT_TARGET);
    hintPill.classList.remove('hidden');
    backBtn.hidden = true;
  }
}

backBtn.addEventListener('click', () => setActiveTarget(null));
hintPill.addEventListener('click', () => {
  const fig = rig?.getFigurine();
  if (fig && fig.getActiveEmoteLabel()) {
    fig.triggerNextEmote();
  }
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeTarget) setActiveTarget(null);
});

// Scroll-Wheel Interactive Triggers (not everything requires clicking!)
// - Open Folder: scroll down smoothly slides main paper down & reveals all 3 back notes across the folder back; scroll up tucks them back!
// - Open ID Card: scroll physically flips the badge front <-> back
// - Hovering iPad on desk: scroll flips the iPad 180° in mid-air
// - Hovering Copy Paste Pad: scroll cycles studio lighting presets
canvas.addEventListener(
  'wheel',
  (e) => {
    const now = performance.now();

    if (activeTarget === 'folder') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (Math.abs(e.deltaY) < 4) return;
      if (activeSheet) {
        if (now - lastScrollTriggerAt < 280 || Math.abs(e.deltaY) < 18) return;
        lastScrollTriggerAt = now;
        activeSheet = null;
        foley.playPaper(false);
        return;
      }
      const prev = folderScrollTarget;
      folderScrollTarget = THREE.MathUtils.clamp(folderScrollTarget + e.deltaY * 0.00145, 0, 1);
      const crossedOut = prev < 0.22 && folderScrollTarget >= 0.22;
      const crossedBack = prev > 0.78 && folderScrollTarget <= 0.78;
      if ((crossedOut || crossedBack) && now - lastFolderScrollFoley > 420) {
        lastFolderScrollFoley = now;
        foley.playPaper(crossedOut);
      }
      return;
    }

    if (Math.abs(e.deltaY) < 12 || now - lastScrollTriggerAt < 340) return;

    if (activeTarget === 'idcard') {
      e.preventDefault();
      e.stopImmediatePropagation();
      lastScrollTriggerAt = now;
      idCardFlipped = !idCardFlipped;
      foley.playCardFlip();
      return;
    }

    if (activeTarget === null && hoveredTarget === 'ipad') {
      e.preventDefault();
      e.stopImmediatePropagation();
      lastScrollTriggerAt = now;
      const faceDown = rig.ipad.toggleFlip();
      foley.playTap(faceDown ? 720 : 980);
      showDeskToast(faceDown ? 'Scroll — iPad flipped face-down' : 'Scroll — iPad flipped face-up');
      return;
    }

    if (activeTarget === null && hoveredTarget === 'macropad') {
      e.preventDefault();
      e.stopImmediatePropagation();
      lastScrollTriggerAt = now;
      const step = e.deltaY > 0 ? 1 : -1;
      lightModeIdx = (lightModeIdx + step + LIGHT_MODES.length) % LIGHT_MODES.length;
      foley.playTap(880);
      showDeskToast(`Scroll — Lighting: ${LIGHT_MODES[lightModeIdx].name}`);
    }
  },
  { passive: false, capture: true }
);

// Raycasting + Direct 3D UV Clickable Regions
const raycaster = new THREE.Raycaster();
raycaster.params.Line.threshold = 0.04;
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

function updatePointer(e: PointerEvent) {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  parallaxGoal.x = pointer.x * 0.18;
  parallaxGoal.y = pointer.y * 0.12;
}

function matchRegion(mesh: THREE.Mesh, regions: ClickableRegion[]): ClickableRegion | null {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(mesh, false);
  if (hits.length === 0 || !hits[0].uv) return null;
  const { x: u, y: v } = hits[0].uv;
  return regions.find((r) => u >= r.uMin && u <= r.uMax && v >= r.vMin && v <= r.vMax) ?? null;
}

function getHoveredActiveLink(): ClickableRegion | null {
  if (!rig || !activeTarget) return null;
  if (activeTarget === 'laptop') return matchRegion(rig.laptopScreenMesh, LAPTOP_PROJECT_REGIONS);
  if (activeTarget === 'phone') return matchRegion(rig.phoneScreenMesh, PHONE_NOTIF_REGIONS);
  if (activeTarget === 'folder' && !activeSheet && folderScroll < 0.45) return matchRegion(rig.bioSheetMesh, BIO_LINK_REGIONS);
  return null;
}

function getHoveredSheet(): FolderSheetId | null {
  if (!rig || activeTarget !== 'folder') return null;
  raycaster.setFromCamera(pointer, camera);
  const folderRoot = rig.interactiveRoots.get('folder');
  if (!folderRoot) return null;
  const hits = raycaster.intersectObject(folderRoot, true);
  for (const h of hits) {
    if (h.object.userData.sheetId) {
      return h.object.userData.sheetId as FolderSheetId;
    }
  }
  return null;
}

function getHoveredTarget(): InteractiveTarget {
  if (!rig) return null;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(Array.from(rig.interactiveRoots.values()), true);
  if (hits.length > 0) {
    return (hits[0].object.userData.interactiveId as InteractiveTarget) ?? null;
  }
  return null;
}

let lastHoverRaycastAt = 0;
canvas.addEventListener('pointermove', (e) => {
  updatePointer(e);
  const now = performance.now();
  if (now - lastHoverRaycastAt < 40) return;
  lastHoverRaycastAt = now;

  hoveredSheet = getHoveredSheet();
  hoveredTarget = getHoveredTarget();

  if (activeTarget) {
    const canInteractInside =
      Boolean(getHoveredActiveLink()) ||
      Boolean(hoveredSheet) ||
      (activeTarget === 'idcard' && hoveredTarget === 'idcard');
    canvas.style.cursor = canInteractInside ? 'pointer' : userIsDragging ? 'grabbing' : 'default';
  } else if (hoveredTarget) {
    canvas.style.cursor = 'pointer';
  } else {
    canvas.style.cursor = userIsDragging ? 'grabbing' : 'grab';
  }
});

canvas.addEventListener('pointerdown', (e) => {
  userIsDragging = true;
  pointerDownPos = { x: e.clientX, y: e.clientY };
  if (!isCameraTransitioning) {
    controls.enabled = true;
  }
});

canvas.addEventListener('pointerup', (e) => {
  userIsDragging = false;
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 6) return;
  updatePointer(e);

  // 1. Folder back note sheet inspection
  if (activeTarget === 'folder') {
    const clickedSheet = getHoveredSheet();
    if (clickedSheet) {
      activeSheet = activeSheet === clickedSheet ? null : clickedSheet;
      foley.playPaper(true);
      return;
    }
    if (activeSheet) {
      activeSheet = null;
      foley.playPaper(false);
      return;
    }
  }

  // 2. Direct clickable links on open Laptop screen, Phone lockscreen, or Folder bio sheet
  //    (External navigation runs in the native 'click' handler below so browsers NEVER popup-block it!)
  const linkHit = getHoveredActiveLink();
  if (linkHit) {
    foley.playTap(1150);
    if (linkHit.action === 'phone') {
      setActiveTarget('phone');
    } else if (linkHit.action === 'camera') {
      iphoneCamera.open();
    } else if (linkHit.action === 'gmail') {
      iphoneGmail.open();
    } else if (linkHit.action === 'facetime') {
      dismissPhoneFaceTimeNotif();
      foley.playTap(980);
      showDeskToast('FaceTime — Missed call cleared');
    } else if (linkHit.action === 'resume') {
      setActiveTarget('laptop');
      laptopChrome.selectTab('resume');
    }
    return;
  }

  // 3. Physical prop interactions
  const hit = getHoveredTarget();

  // When an item is currently open/inspected, clicking ANYWHERE outside it goes cleanly back to desk!
  if (activeTarget) {
    if (hit === activeTarget) {
      if (activeTarget === 'idcard') {
        idCardFlipped = !idCardFlipped;
        foley.playCardFlip();
      } else if (activeTarget === 'tools') {
        setActiveTarget(null);
      }
      return;
    }
    setActiveTarget(null);
    return;
  }

  if (hit === 'figurine') {
    rig.getFigurine()?.triggerNextEmote();
    return;
  }
  // While ARNADO3D is awake, clicking ANYWHERE on the desk (even on top of folder/laptop/phone/ID) sends her sprinting right there!
  const fig = rig.getFigurine();
  if (fig && fig.getActiveEmoteLabel()) {
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(DESK_GROUND_PLANE, tmpGroundHit)) {
      fig.runTo(tmpGroundHit.x, tmpGroundHit.z);
    }
    return;
  }
  if (hit === 'coffee') {
    rig.monsterCan.onClick();
    return;
  }
  if (hit === 'macropad') {
    raycaster.setFromCamera(pointer, camera);
    const keyHits = raycaster.intersectObjects(rig.macroPad.keyMeshes, true);
    let kObj: THREE.Object3D | null = keyHits[0]?.object ?? null;
    while (kObj && kObj.userData.macroAction === undefined) kObj = kObj.parent;
    const action = (kObj?.userData.macroAction as MacroKeyAction) ?? 'cmd';
    const idx = (kObj?.userData.macroIdx as number) ?? 0;
    rig.macroPad.pressKey(idx);

    if (action === 'cmd') {
      const nowDown = rig.ipad.toggleFlip();
      showDeskToast(nowDown ? '⌘ cmd — iPad flipped face-down' : '⌘ cmd — iPad flipped face-up');
    } else if (action === 'copy') {
      navigator.clipboard?.writeText('https://kattojsx.vercel.app/').catch(() => {});
      showDeskToast('⌘C — Copied https://kattojsx.vercel.app/');
    } else if (action === 'paste') {
      lightModeIdx = (lightModeIdx + 1) % LIGHT_MODES.length;
      showDeskToast(`⌘V — Lighting: ${LIGHT_MODES[lightModeIdx].name}`);
    }
    return;
  }
  if (
    hit === 'laptop' ||
    hit === 'folder' ||
    hit === 'tools' ||
    hit === 'phone' ||
    hit === 'idcard' ||
    hit === 'ipad'
  ) {
    setActiveTarget(hit);
    return;
  }
  if (hit && rig.megadesk.roots.has(hit as MegadeskPropId)) {
    rig.megadesk.handleClick(hit as MegadeskPropId);
  }
});

// Native 'click' event for external links (iPhone notifications & Bio Résumé) so browsers never block popups!
canvas.addEventListener('click', (e) => {
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 6) return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  const linkHit = getHoveredActiveLink();
  if (!linkHit || !linkHit.href) return;
  if (linkHit.href.startsWith('mailto:')) {
    const email = linkHit.href.replace('mailto:', '');
    navigator.clipboard?.writeText(email).catch(() => {});
    showDeskToast(`✉ Opening Mail · copied ${email}`);
    window.location.href = linkHit.href;
  } else {
    showDeskToast(`↗ Opening ${linkHit.label}…`);
    window.open(linkHit.href, '_blank', 'noopener,noreferrer');
  }
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  // Pause WebGL rendering while full-screen iPad Visual Archive overlay is open (0% background GPU!)
  if (activeTarget === 'ipad' && !isCameraTransitioning) return;

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  const damp = 1 - Math.exp(-4.8 * dt);
  const hoverDamp = 1 - Math.exp(-8.5 * dt);

  // Silky Continuous-Spline MacBook Opening Showcase:
  //   0.00 - 3.00s: Glide overhead & showcase the full sticker-bombed top lid for 3 seconds
  //   3.00 - 5.60s: Smooth curved diagonal side-orbit arc as the lid opens into the live Chrome browser!
  const isLaptopActive = activeTarget === 'laptop';
  if (isLaptopActive) {
    laptopOpenElapsed += dt;
    let curveT = 0;
    if (laptopOpenElapsed <= LAPTOP_LID_HOLD) {
      const p = laptopOpenElapsed / LAPTOP_LID_HOLD;
      const easeTop = 1 - Math.pow(1 - p, 2.2);
      curveT = easeTop * 0.30;
    } else {
      const p = THREE.MathUtils.clamp(
        (laptopOpenElapsed - LAPTOP_LID_HOLD) / (LAPTOP_SHOWCASE_DURATION - LAPTOP_LID_HOLD),
        0,
        1
      );
      const easeSweep = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      curveT = 0.30 + easeSweep * 0.70;
    }
    LAPTOP_CAM_CURVE.getPoint(curveT, tmpCurvePos);
    LAPTOP_TARGET_CURVE.getPoint(curveT, tmpCurveTarget);
    desiredCamPos.copy(tmpCurvePos);
    desiredTarget.copy(tmpCurveTarget);
    if (laptopOpenElapsed < LAPTOP_SHOWCASE_DURATION) isCameraTransitioning = true;
  }

  // Camera transition or gentle living studio parallax when idle
  if (isCameraTransitioning) {
    controls.enabled = false;
    const camDamp = isLaptopActive ? 1 - Math.exp(-3.4 * dt) : damp;
    camera.position.lerp(desiredCamPos, camDamp);
    controls.target.lerp(desiredTarget, camDamp);
    if (
      (!isLaptopActive || laptopOpenElapsed >= LAPTOP_SHOWCASE_DURATION + 0.15) &&
      camera.position.distanceTo(desiredCamPos) < 0.04 &&
      controls.target.distanceTo(desiredTarget) < 0.04
    ) {
      camera.position.copy(desiredCamPos);
      controls.target.copy(desiredTarget);
      isCameraTransitioning = false;
      controls.enabled = true;
    }
  } else if (!userIsDragging && activeTarget === null && !wasFigurineActive) {
    parallaxCurrent.x = THREE.MathUtils.lerp(parallaxCurrent.x, parallaxGoal.x, 1 - Math.exp(-3.5 * dt));
    parallaxCurrent.y = THREE.MathUtils.lerp(parallaxCurrent.y, parallaxGoal.y, 1 - Math.exp(-3.5 * dt));
    controls.target.x = THREE.MathUtils.lerp(controls.target.x, DEFAULT_TARGET.x + parallaxCurrent.x, 0.08);
    controls.target.z = THREE.MathUtils.lerp(controls.target.z, DEFAULT_TARGET.z - parallaxCurrent.y, 0.08);
  }

  // === Physical 2-Stage Choreography (ID card sits ON TOP of folder, folder sits ON TOP of laptop) ===
  const isLaptop = activeTarget === 'laptop';
  const isFolder = activeTarget === 'folder';
  const isId = activeTarget === 'idcard';

  const idCleared = rig.idCardGroup.position.x < -3.15 || rig.idCardGroup.position.z > 1.85;
  const folderClosed = rig.folderCoverPivot.rotation.x < 0.03;
  const laptopClosed = rig.laptopLidPivot.rotation.x > -0.1;

  // 1. Studio Credential ID Card:
  //    - Stays right at its physical desk location when inspected (camera zooms TO the ID!)
  //    - Realistic physical flip: lifts off the desk in a parabolic arc with subtle wrist-tilt, turns 180°, and settles back down!
  //    - Hovering OR opening folder/laptop -> ALWAYS move ID away FIRST; closing -> wait until folder cover is closed before ID returns!
  const idHover = activeTarget === null && hoveredTarget === 'idcard' ? 0.065 : 0;
  const isFolderHovered = activeTarget === null && hoveredTarget === 'folder';
  const folderRoot = rig.interactiveRoots.get('folder');
  const folderAtRest = !folderRoot || folderRoot.position.x > -0.45;
  const idShouldStayAside =
    isFolder || isLaptop || isFolderHovered || !folderClosed || !folderAtRest || !laptopClosed;
  // Real-time 5-point footprint surface-height awareness so the ID card NEVER clips through
  // the Folder, MacBook, Copy Paste Pad, or Silver iPad — even mid-slide!
  const sampleSurfaceY = (px: number, pz: number): number => {
    let h = 0.02; // Felt desk mat
    // 1. Portfolio Folder (uses live folderRoot position!)
    if (folderRoot) {
      const fx = folderRoot.position.x;
      const fz = folderRoot.position.z;
      if (Math.abs(px - fx) < 2.12 && Math.abs(pz - fz) < 1.44) {
        h = Math.max(h, folderClosed ? 0.49 : 0.24);
      }
    }
    // 2. MacBook Pro chassis
    if (Math.abs(px - -0.22) < 2.42 && Math.abs(pz - 0.12) < 1.66) {
      h = Math.max(h, 0.21);
    }
    // 3. Copy Paste Pad (front-left)
    if (Math.abs(px - -4.4) < 0.88 && Math.abs(pz - 1.48) < 0.38) {
      h = Math.max(h, 0.22);
    }
    // 4. Silver iPad Pro (top-left)
    if (Math.abs(px - -5.06) < 1.04 && Math.abs(pz - -1.05) < 0.76) {
      h = Math.max(h, 0.11);
    }
    return h;
  };

  const getIdCardSupportY = (cx: number, cz: number, rotY: number): number => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    // Center + 4 corners of the rotated 1.66 x 2.20 acrylic ID card
    const hw = 0.84;
    const hd = 1.12;
    const pts: [number, number][] = [
      [0, 0],
      [-hw, -hd],
      [hw, -hd],
      [-hw, hd],
      [hw, hd],
    ];
    let maxH = 0.02;
    for (const [lx, lz] of pts) {
      const wx = cx + lx * cos + lz * sin;
      const wz = cz - lx * sin + lz * cos;
      const sh = sampleSurfaceY(wx, wz);
      if (sh > maxH) maxH = sh;
    }
    return maxH + 0.052;
  };

  const idRestX = isLaptop ? -3.35 : idShouldStayAside ? -3.88 : -2.42;
  const idRestZ = isLaptop ? 2.48 : idShouldStayAside ? 0.06 : 0.62;
  const idTargetRotY = isLaptop ? 0.22 : idShouldStayAside ? 0.1 : 0.54;

  const flipTarget = isId && idCardFlipped ? 1 : 0;
  const flipSpeed = 1 - Math.exp(-5.4 * dt);
  idFlipProgress = THREE.MathUtils.lerp(idFlipProgress, flipTarget, flipSpeed);
  const flipArc = Math.sin(idFlipProgress * Math.PI); // 0 on desk -> 1.0 at mid-flip -> 0 back on desk!

  rig.idCardGroup.position.x = THREE.MathUtils.lerp(rig.idCardGroup.position.x, idRestX, damp * 1.35);
  rig.idCardGroup.position.z = THREE.MathUtils.lerp(rig.idCardGroup.position.z, idRestZ, damp * 1.35);
  rig.idCardGroup.rotation.y = THREE.MathUtils.lerp(rig.idCardGroup.rotation.y, idTargetRotY, damp * 1.35);

  const idBaseY = getIdCardSupportY(
    rig.idCardGroup.position.x,
    rig.idCardGroup.position.z,
    rig.idCardGroup.rotation.y
  );
  rig.idCardGroup.position.y = THREE.MathUtils.lerp(
    rig.idCardGroup.position.y,
    idBaseY + idHover + flipArc * 0.72,
    damp * 1.8
  );
  rig.idCardGroup.rotation.x = THREE.MathUtils.lerp(rig.idCardGroup.rotation.x, flipArc * 0.22, damp * 1.4);
  rig.idCardPivot.rotation.y = idFlipProgress * Math.PI;
  rig.idCardPivot.rotation.x = -Math.PI / 2 + flipArc * 0.16;

  // 2. Folder position & cover flip (cover ONLY peeks/opens AFTER ID has moved completely clear; opens flat onto desk at 3.16 rad!)
  const folderHoverPeek = isFolderHovered && idCleared ? 0.08 : 0;
  const targetFolderCoverRot = isFolder && idCleared ? 3.16 : folderHoverPeek;
  rig.folderCoverPivot.rotation.x = THREE.MathUtils.lerp(
    rig.folderCoverPivot.rotation.x,
    targetFolderCoverRot,
    damp * 1.15
  );

  if (folderRoot) {
    const folderTargetX = isLaptop && idCleared ? -5.45 : !isLaptop && laptopClosed ? -0.22 : folderRoot.position.x;
    const folderTargetY = isLaptop && idCleared ? 0.24 : 0.198;
    const folderTargetZ = isLaptop && idCleared ? -0.22 : 0.16;
    folderRoot.position.x = THREE.MathUtils.lerp(folderRoot.position.x, folderTargetX, damp * 1.1);
    folderRoot.position.y = THREE.MathUtils.lerp(folderRoot.position.y, folderTargetY, hoverDamp);
    folderRoot.position.z = THREE.MathUtils.lerp(folderRoot.position.z, folderTargetZ, damp * 1.1);
    const innerClip = folderRoot.getObjectByName('bioBulldogClip');
    if (innerClip) innerClip.visible = rig.folderCoverPivot.rotation.x > 0.22;
  }

  // 3. Laptop lid, backlit keyboard, pulsing power LED, and dynamic screen PointLight spill:
  //    - Opening laptop -> wait until folder has slid clear AND smooth sticker-lid showcase beat finishes!
  const folderClearedLaptop = !folderRoot || folderRoot.position.x < -3.8;
  const openLidNow = isLaptop && folderClearedLaptop && laptopOpenElapsed >= LAPTOP_LID_HOLD;
  const lidDamp = 1 - Math.exp(-(openLidNow ? 2.6 : 4.2) * dt);
  rig.laptopLidPivot.rotation.x = THREE.MathUtils.lerp(rig.laptopLidPivot.rotation.x, openLidNow ? -1.82 : 0, lidDamp);
  rig.laptopScreenMat.emissiveIntensity = THREE.MathUtils.lerp(
    rig.laptopScreenMat.emissiveIntensity,
    openLidNow ? 0.94 : 0.0,
    damp
  );
  rig.kbMat.emissiveIntensity = THREE.MathUtils.lerp(rig.kbMat.emissiveIntensity, openLidNow ? 0.42 : 0.0, damp);
  rig.laptopLight.intensity = THREE.MathUtils.lerp(rig.laptopLight.intensity, openLidNow ? 2.4 : 0.0, damp);
  rig.powerLedMat.emissiveIntensity = 1.1 + Math.sin(elapsed * 2.6) * 0.7;

  // Smooth scroll-down folder choreography:
  // Main Bio paper STAYS in place on top; scrolling down slides ALL 3 notes UNDERNEATH the main paper
  // and glides them smoothly DOWNWARD (+Z) along the open lower folder flap to reveal themselves!
  const targetFolderScroll = activeTarget === 'folder' ? folderScrollTarget : 0;
  folderScroll = THREE.MathUtils.lerp(folderScroll, targetFolderScroll, 1 - Math.exp(-6.5 * dt));
  const revealEase = folderScroll * folderScroll * (3 - 2 * folderScroll);

  // Smoothly scroll the camera downward & pull slightly higher so all 3 fanned notes breathe with generous margin!
  if (activeTarget === 'folder' && !isCameraTransitioning && !userIsDragging) {
    const baseView = FOCUS_VIEWS.folder;
    const scrollOffsetZ = revealEase * 2.42;
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, baseView.pos.y + revealEase * 1.55, 1 - Math.exp(-7 * dt));
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, baseView.pos.z + scrollOffsetZ, 1 - Math.exp(-7 * dt));
    controls.target.z = THREE.MathUtils.lerp(controls.target.z, baseView.target.z + scrollOffsetZ, 1 - Math.exp(-7 * dt));
  }

  // All 3 back note sheets slide UNDERNEATH the main bio sheet and glide downward (+Z) onto the open lower folder flap!
  const fanXs = [-1.66, 0.0, 1.66];
  const fanRots = [0.022, 0.0, -0.022];
  rig.folderSheets.forEach((s, idx) => {
    const isSelected = activeTarget === 'folder' && activeSheet === s.id;
    const isHov = activeTarget === 'folder' && !activeSheet && hoveredSheet === s.id;

    // Gentle staggered downward cascade across the 3 sheets
    const rawP = THREE.MathUtils.clamp((folderScroll - idx * 0.055) / 0.89, 0, 1);
    const sEase = rawP * rawP * (3 - 2 * rawP);

    // Stay strictly BELOW bioSheetMesh (y=0.132) while sliding underneath it, then settle cleanly ON TOP of the flat open lower flap!
    const clearOfBio = THREE.MathUtils.smoothstep(sEase, 0.54, 0.88);
    const spreadX = THREE.MathUtils.lerp(s.restPos.x, fanXs[idx] ?? s.restPos.x, sEase);
    const spreadY =
      THREE.MathUtils.lerp(s.restPos.y, 0.105, sEase * (1 - clearOfBio)) +
      clearOfBio * (0.24 + idx * 0.014 - s.restPos.y) +
      (isHov && clearOfBio > 0.5 ? 0.05 : 0);
    const spreadZ = THREE.MathUtils.lerp(s.restPos.z, 2.74, sEase) - (isHov ? (sEase > 0.2 ? 0.14 : 0.18) : 0);
    const spreadRot = THREE.MathUtils.lerp(s.restRotZ, fanRots[idx] ?? 0, sEase);
    const spreadScale = THREE.MathUtils.lerp(1.0, 1.02, clearOfBio);

    const tx = isSelected ? 0 : spreadX;
    const ty = isSelected ? 0.88 : spreadY;
    const tz = isSelected ? 0.05 + revealEase * 2.42 : spreadZ;
    const tr = isSelected ? 0 : spreadRot;
    const ts = isSelected ? 1.48 : spreadScale;

    s.mesh.position.x = THREE.MathUtils.lerp(s.mesh.position.x, tx, damp);
    s.mesh.position.y = THREE.MathUtils.lerp(s.mesh.position.y, ty, hoverDamp);
    s.mesh.position.z = THREE.MathUtils.lerp(s.mesh.position.z, tz, hoverDamp);
    s.mesh.rotation.z = THREE.MathUtils.lerp(s.mesh.rotation.z, tr, damp);
    const nextScale = THREE.MathUtils.lerp(s.mesh.scale.x, ts, damp);
    s.mesh.scale.setScalar(nextScale);
  });

  // Phone auto-sleep (slowly turns OLED screen off when idle) + wakes smoothly on hover, click, or periodic lilienne ping!
  const isPhone = activeTarget === 'phone';
  const isPhoneHovered = activeTarget === null && hoveredTarget === 'phone';
  const phoneHoverLift = isPhoneHovered ? 0.065 : 0;

  if (isPhone || isPhoneHovered) {
    phoneIdleTime = 0;
  } else {
    phoneIdleTime += dt;
  }

  // Periodic gentle wake pulse (~every 18s for 3s) as if lilienne's Messenger ping lit up the lockscreen!
  const notifWakePulse = !isPhone && !isPhoneHovered && phoneIdleTime > 7 && (phoneIdleTime % 18) < 3.0;
  const targetWake = isPhone ? 1.0 : isPhoneHovered ? 0.85 : notifWakePulse ? 0.65 : phoneIdleTime < 4.5 ? 0.72 : 0.0;
  const wakeDamp = 1 - Math.exp(-(targetWake > phoneWakeLevel ? 6.5 : 1.15) * dt); // Quick crisp wake, slow sleepy fade-off!
  phoneWakeLevel = THREE.MathUtils.lerp(phoneWakeLevel, targetWake, wakeDamp);

  // Phone politely scoots right when inspecting or hovering the Tools sheet underneath it!
  const isToolsOpen = activeTarget === 'tools';
  const isToolsHovered = activeTarget === null && hoveredTarget === 'tools';
  const phoneDeskX = isToolsOpen ? 4.82 : isToolsHovered ? 3.64 : 3.42;

  rig.phoneGroup.position.x = THREE.MathUtils.lerp(rig.phoneGroup.position.x, isPhone ? -0.48 : phoneDeskX, damp);
  rig.phoneGroup.position.y = THREE.MathUtils.lerp(rig.phoneGroup.position.y, isPhone ? 4.35 : 0.075 + phoneHoverLift, damp);
  rig.phoneGroup.position.z = THREE.MathUtils.lerp(rig.phoneGroup.position.z, isPhone ? 0.56 : 0.98, damp);
  rig.phoneGroup.rotation.x = THREE.MathUtils.lerp(rig.phoneGroup.rotation.x, isPhone ? 0.13 : 0, damp);
  rig.phoneGroup.rotation.y = THREE.MathUtils.lerp(rig.phoneGroup.rotation.y, isPhone ? 0 : -0.05, damp);

  // Drive OLED screen from pitch-black sleeping glass (0) -> bright awake lockscreen (0.96)
  rig.phoneScreenMat.emissiveIntensity = phoneWakeLevel * (isPhone ? 0.96 : 0.62);
  rig.phoneScreenMat.color.setScalar(0.02 + phoneWakeLevel * 0.12);
  rig.phoneLight.intensity = phoneWakeLevel * (isPhone ? 0.65 : 0.12);

  // Tools slip fly-to-center + hover micro-lift
  const toolsRoot = rig.interactiveRoots.get('tools');
  if (toolsRoot) {
    const isTools = activeTarget === 'tools';
    const toolsHover = activeTarget === null && hoveredTarget === 'tools' ? 0.04 : 0;
    toolsRoot.position.x = THREE.MathUtils.lerp(toolsRoot.position.x, isTools ? 0.06 : 3.15, damp);
    toolsRoot.position.y = THREE.MathUtils.lerp(toolsRoot.position.y, isTools ? 3.85 : 0.015 + toolsHover, damp);
    toolsRoot.position.z = THREE.MathUtils.lerp(toolsRoot.position.z, isTools ? 0.48 : 0.92, damp);
    toolsRoot.rotation.z = THREE.MathUtils.lerp(toolsRoot.rotation.z, isTools ? 0 : -0.05, damp);
  }

  // Step ARNADO3D multi-emote animation, dynamic wide follow-camera across the desk, and bottom emote pill
  const fig = rig.getFigurine();
  if (fig) {
    fig.update(dt, activeTarget === null && hoveredTarget === 'figurine', elapsed);
    const emoteLabel = fig.getActiveEmoteLabel();
    const isFigActive = Boolean(emoteLabel);

    if (activeTarget === null) {
      if (isFigActive) {
        fig.getWorldPosition(tmpFigPos);
        if (!userIsDragging) {
          const followCamX = THREE.MathUtils.clamp(tmpFigPos.x * 0.38, -1.6, 1.6);
          const followCamZ = THREE.MathUtils.clamp(5.65 + tmpFigPos.z * 0.25, 4.7, 6.4);
          desiredCamPos.set(followCamX, 5.95, followCamZ);
          desiredTarget.set(tmpFigPos.x * 0.58, 0.72 + tmpFigPos.y * 0.4, tmpFigPos.z * 0.58);
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-3.6 * dt));
          controls.target.lerp(desiredTarget, 1 - Math.exp(-4.5 * dt));
        }
      } else if (wasFigurineActive) {
        desiredCamPos.copy(DEFAULT_CAM_POS);
        desiredTarget.copy(DEFAULT_TARGET);
        isCameraTransitioning = true;
      }
      wasFigurineActive = isFigActive;

      const activeToast = toastMsg && performance.now() < toastUntil ? toastMsg : null;
      const desiredHint = emoteLabel
        ? `✦ ${emoteLabel} — click desk to run there • click her for next emote`
        : activeToast
          ? `✦ ${activeToast}`
          : 'Drag to look around. Click things to open them.';
      if (hintPill.textContent !== desiredHint) {
        hintPill.textContent = desiredHint;
      }
      hintPill.classList.toggle('emote-active', isFigActive || Boolean(activeToast));
    } else {
      wasFigurineActive = false;
      hintPill.classList.remove('emote-active');
    }
  }

  // Smoothly blend studio lighting preset (controlled by Macro Pad LIGHT key)
  const lm = LIGHT_MODES[lightModeIdx];
  const lightDamp = 1 - Math.exp(-5.0 * dt);
  keyLight.color.lerp(tmpColor.set(lm.key), lightDamp);
  keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, lm.keyInt, lightDamp);
  fillLight.color.lerp(tmpColor.set(lm.fill), lightDamp);
  crimsonRim.color.lerp(tmpColor.set(lm.rim), lightDamp);
  crimsonRim.intensity = THREE.MathUtils.lerp(crimsonRim.intensity, lm.rimInt, lightDamp);
  (scene.background as THREE.Color).lerp(tmpColor.set(lm.bg), lightDamp);

  // Step static woven HCDC lanyard + Monster can + curated desk props!
  rig.hcdcLanyard.update(dt, rig.collarAnchor);
  rig.monsterCan.update(dt, elapsed);
  rig.macroPad.update(dt);
  rig.ipad.update(
    dt,
    activeTarget === 'ipad',
    activeTarget === null && hoveredTarget === 'ipad',
    isLaptop
  );
  rig.megadesk.update(dt);

  // Step Figma-style Catherine cursor guide (both guided tour & live hover follow!)
  cursorGuide.update(dt, hoveredTarget, activeTarget === null && !iphoneCamera.isOpen() && !iphoneGmail.isOpen());

  controls.update();
  renderer.render(scene, camera);

  // Sync live interactive Chrome Browser overlay AFTER 3s top-lid showcase + lid sweep settles!
  const showChrome = isLaptop && laptopOpenElapsed >= 5.15 && rig.laptopLidPivot.rotation.x < -1.62;
  laptopChrome.setOpen(showChrome);
  if (showChrome) {
    camera.updateMatrixWorld();
    laptopChrome.syncToMesh(rig.laptopScreenMesh, camera);
  }
}

const WELCOME_STORAGE_KEY = 'katto_welcome_seen_at';
const WELCOME_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
let welcomeTimers: number[] = [];
let welcomeBound = false;

function initDevWelcome(forceShow = false) {
  const overlay = document.getElementById('dev-welcome') as HTMLDivElement | null;
  const skipBtn = document.getElementById('dev-skip') as HTMLButtonElement | null;
  const form = document.getElementById('dev-name-form') as HTMLFormElement | null;
  const input = document.getElementById('dev-name-input') as HTMLInputElement | null;
  const messagesWrap = document.getElementById('dev-messages') as HTMLDivElement | null;
  const typingEl = document.getElementById('dev-typing') as HTMLDivElement | null;
  const guestSpan = document.getElementById('dev-guest-name') as HTMLSpanElement | null;
  const noTourBtn = document.getElementById('dev-no-tour') as HTMLButtonElement | null;
  const yesTourBtn = document.getElementById('dev-yes-tour') as HTMLButtonElement | null;
  const replayBtn = document.getElementById('replay-welcome-btn') as HTMLButtonElement | null;
  if (!overlay || !form || !input || !messagesWrap || !guestSpan || !noTourBtn || !yesTourBtn) return;

  let guestName = 'friend';

  const clearWelcomeTimers = () => {
    welcomeTimers.forEach((id) => window.clearTimeout(id));
    welcomeTimers = [];
  };

  const openWelcome = () => {
    clearWelcomeTimers();
    cursorGuide.endTour(false);
    setActiveTarget(null);
    form.hidden = false;
    input.value = '';
    messagesWrap.hidden = true;
    if (typingEl) typingEl.hidden = true;
    messagesWrap.querySelectorAll<HTMLElement>('[data-delay]').forEach((el) => el.classList.remove('show'));

    overlay.classList.remove('leaving', 'visible');
    overlay.hidden = false;
    requestAnimationFrame(() => {
      overlay.classList.add('visible');
      input.focus();
    });
  };

  const closeWelcome = (startTour = false) => {
    clearWelcomeTimers();
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, String(Date.now()));
    } catch {
      // ignore storage quota/privacy errors
    }
    overlay.classList.add('leaving');
    window.setTimeout(() => {
      overlay.hidden = true;
      if (startTour) cursorGuide.startTour(guestName);
      else cursorGuide.enableCursorFollow();
    }, 420);
  };

  if (!welcomeBound) {
    welcomeBound = true;
    replayBtn?.addEventListener('click', () => {
      foley.playTap(980);
      openWelcome();
    });
    skipBtn?.addEventListener('click', () => closeWelcome(false));
    noTourBtn.addEventListener('click', () => {
      foley.playTap(880);
      closeWelcome(false);
    });
    yesTourBtn.addEventListener('click', () => {
      foley.playTap(1080);
      closeWelcome(true);
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearWelcomeTimers();
      guestName = input.value.trim() || 'friend';
      guestSpan.textContent = guestName;
      foley.playTap(980);

      form.hidden = true;
      messagesWrap.hidden = false;
      if (typingEl) typingEl.hidden = false;

      const items = messagesWrap.querySelectorAll<HTMLElement>('[data-delay]');
      let maxDelay = 0;
      items.forEach((el) => {
        const delay = Number(el.dataset.delay || 0);
        if (delay > maxDelay) maxDelay = delay;
        welcomeTimers.push(
          window.setTimeout(() => {
            el.classList.add('show');
            if (el.classList.contains('dev-bubble')) foley.playTap(820);
          }, delay)
        );
      });

      welcomeTimers.push(
        window.setTimeout(() => {
          if (typingEl) typingEl.hidden = true;
        }, Math.max(0, maxDelay - 260))
      );
    });
  }

  // Skip auto-opening if the same visitor saw it within the last 10 minutes
  let recentlySeen = false;
  if (!forceShow) {
    try {
      const lastSeen = Number(localStorage.getItem(WELCOME_STORAGE_KEY) || '0');
      recentlySeen = lastSeen > 0 && Date.now() - lastSeen < WELCOME_COOLDOWN_MS;
    } catch {
      recentlySeen = false;
    }
  }

  if (recentlySeen) {
    cursorGuide.enableCursorFollow();
    return;
  }

  openWelcome();
}

async function init() {
  // Start Catherine's exact Arcade LifeBar Loader immediately while fonts & 3D scene load underneath!
  startArcadeLoader(() => initDevWelcome());

  await Promise.race([
    Promise.all([
      document.fonts.load('800 64px "Brier"'),
      document.fonts.load('normal 64px "Raider Crusader"'),
      document.fonts.load('700 64px "Caveat"'),
      document.fonts.load('500 36px "Caveat"'),
      document.fonts.ready,
    ]).catch(() => {}),
    new Promise((r) => setTimeout(r, 1200)),
  ]);

  rig = buildDeskScene(scene, {
    onOpenResume: () => {
      setActiveTarget('laptop');
      laptopChrome.selectTab('resume');
    },
    onToast: showDeskToast,
  });
  animate();
}

init();
