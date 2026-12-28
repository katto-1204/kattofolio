import * as THREE from 'three';
import { foley } from './sound';

export type FigurineEmoteId = 'combo' | 'run' | 'backflip' | 'spin' | 'moonwalk';

interface EmoteMeta {
  id: FigurineEmoteId;
  label: string;
  duration: number;
}

const EMOTE_ROSTER: EmoteMeta[] = [
  { id: 'combo', label: 'Walk · Backflip · Moonwalk', duration: 99 },
  { id: 'run', label: 'Desk Zoomies', duration: 9.2 },
  { id: 'backflip', label: '360° Super Backflip', duration: 2.75 },
  { id: 'spin', label: 'Tornado Pirouette', duration: 3.25 },
  { id: 'moonwalk', label: 'Moonwalk Slide', duration: 3.85 },
];

const DESK_BOUNDS = { minX: -3.55, maxX: 3.45, minZ: -2.2, maxZ: 2.15 };
const OBSTACLES = [
  { x: 3.18, z: -1.78, r: 0.96 }, // Monster Energy Ultra White tallboy can
  { x: -5.06, z: -1.05, r: 1.32 }, // Silver iPad Pro
  { x: -4.18, z: 1.48, r: 0.88 }, // Pin UI 3-Key Copy Paste Pad
  { x: 1.65, z: 2.74, r: 0.68 }, // CV.PDF USB 3.2 Flash Drive
];

function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

function lerpAngle(from: number, to: number, t: number): number {
  return from + wrapAngle(to - from) * t;
}

/** Accurate physical height of every desk prop so she smoothly steps onto stuffed folder, ID, laptop, iPad & iPhone */
function getDeskSurfaceY(x: number, z: number): number {
  let y = 0;
  // Acrylic ID badge lying on left edge of folder
  if (x >= -3.35 && x <= -1.48 && z >= -0.4 && z <= 1.75) {
    y = Math.max(y, 0.48);
  }
  // Laptop + thick 3D stuffed portfolio folder stack in center
  if (x >= -2.55 && x <= 2.25 && z >= -1.55 && z <= 1.55) {
    y = Math.max(y, 0.42);
  }
  // iPhone 16 Pro on bottom-right
  if (x >= 2.7 && x <= 4.12 && z >= -0.15 && z <= 2.15) {
    y = Math.max(y, 0.18);
  }
  // Silver iPad Pro on upper-left
  if (x >= -6.1 && x <= -4.0 && z >= -1.85 && z <= -0.25) {
    y = Math.max(y, 0.12);
  }
  return y;
}

/** Keep waypoints and movement cleanly outside tall desk obstacles (Monster can, lamp, camera) */
function clampAwayFromCan(x: number, z: number): { x: number; z: number } {
  let cx = THREE.MathUtils.clamp(x, DESK_BOUNDS.minX, DESK_BOUNDS.maxX);
  let cz = THREE.MathUtils.clamp(z, DESK_BOUNDS.minZ, DESK_BOUNDS.maxZ);
  for (const obs of OBSTACLES) {
    const dx = cx - obs.x;
    const dz = cz - obs.z;
    const dist = Math.hypot(dx, dz);
    if (dist < obs.r) {
      const nx = dist > 0.001 ? dx / dist : -1;
      const nz = dist > 0.001 ? dz / dist : 0;
      cx = THREE.MathUtils.clamp(obs.x + nx * obs.r, DESK_BOUNDS.minX, DESK_BOUNDS.maxX);
      cz = THREE.MathUtils.clamp(obs.z + nz * obs.r, DESK_BOUNDS.minZ, DESK_BOUNDS.maxZ);
    }
  }
  return { x: cx, z: cz };
}

type EmoteUniforms = {
  uWalkPhase: { value: number };
  uWalkAmp: { value: number };
  uDancePhase: { value: number };
  uDanceAmp: { value: number };
  uWavePhase: { value: number };
  uWaveAmp: { value: number };
  uArmsUp: { value: number };
  uFlipTuck: { value: number };
  uSquat: { value: number };
  uLayPose: { value: number };
  uBreathPhase: { value: number };
};

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBounceSoft(t: number): number {
  if (t < 0.78) {
    const k = t / 0.78;
    return k * k;
  }
  const k = (t - 0.78) / 0.22;
  return 1 - Math.sin(k * Math.PI) * 0.075;
}

type Stage = 'laying' | 'standing' | 'performing' | 'returning' | 'layingDown';

/**
 * Interactive Multi-Emote 3D Figurine Controller for ARNADO3D.glb.
 * - Rests flat west-to-east behind the laptop.
 * - Click to stand up & perform an emote (Walk Patrol, Happy Wave, Hype Dance,
 *   360° Backflip, Tornado Pirouette, Moonwalk Slide).
 * - Click again while standing/performing to immediately chain into the next emote!
 * - When an emote finishes with no extra clicks, she automatically lays back down.
 */
export class ArnadoFigurineController {
  public readonly group = new THREE.Group();
  private readonly pivot = new THREE.Group();
  private readonly shadowMesh: THREE.Mesh;

  private readonly restFootX: number;
  private readonly restZ = -2.14;
  private readonly restYaw = Math.PI / 2 - 0.1;
  private readonly restPivotRotX = -Math.PI / 2;
  private readonly restPivotRotY = -0.82;
  private readonly restPivotRotZ = 0;
  private readonly layBackY: number;

  private readonly uniforms: EmoteUniforms = {
    uWalkPhase: { value: 0 },
    uWalkAmp: { value: 0 },
    uDancePhase: { value: 0 },
    uDanceAmp: { value: 0 },
    uWavePhase: { value: 0 },
    uWaveAmp: { value: 0 },
    uArmsUp: { value: 0 },
    uFlipTuck: { value: 0 },
    uSquat: { value: 0 },
    uLayPose: { value: 1 },
    uBreathPhase: { value: 0 },
  };

  private stage: Stage = 'laying';
  private stageTime = 0;
  private nextEmoteIdx = 0;
  private currentEmote: EmoteMeta = EMOTE_ROSTER[0];
  private emoteStartPos = new THREE.Vector3();
  private emoteStartYaw = 0;
  private layStartPos = new THREE.Vector3();
  private layStartYaw = 0;

  // Choreographed 1-click show: Walk to random spot -> Stop & Backflip -> Walk to runway -> Moonwalk back to rest!
  private comboStep = 0; // 0: walk1, 1: pause+backflip, 2: walk2, 3: moonwalkBack
  private comboStepTime = 0;
  private comboLabel = 'Walking...';
  private comboStartPos = new THREE.Vector3();
  private comboStartYaw = 0;
  private comboFlipSpot = new THREE.Vector2(-0.35, -0.35);
  private comboRunwaySpot = new THREE.Vector2(-1.85, -2.14);
  private walkPhase = 0;
  private lastStepCount = 0;
  private playedFlipSfx = false;
  private playedLandSfx = false;
  private playedLayThud = false;

  // Free-roam & click-to-run navigation state
  private runTarget = new THREE.Vector2();
  private userDirectedRun = false;
  private runIdleTimer = 0;
  private surfaceY = 0;
  private stuckCheckPos = new THREE.Vector2();
  private stuckTimer = 0;

  constructor(model: THREE.Object3D, circleShadowTex: THREE.CanvasTexture) {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.25 / maxDim;

    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    this.layBackY = Math.max(0.24, Math.abs(box.min.z) * scale + 0.01);
    this.restFootX = -0.4 + (size.y * scale) * 0.48;

    // Multi-emote GPU vertex shader: natural arm-pumping run, hip-hop bounce/sway, cheer, and side-lounge!
    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        // Skip per-frame shadow-map pass on the high-poly mesh (our dynamic contact shadowMesh handles grounding at 60fps!)
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        mesh.raycast = () => {};
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          m.onBeforeCompile = (shader) => {
            shader.uniforms.uWalkPhase = this.uniforms.uWalkPhase;
            shader.uniforms.uWalkAmp = this.uniforms.uWalkAmp;
            shader.uniforms.uDancePhase = this.uniforms.uDancePhase;
            shader.uniforms.uDanceAmp = this.uniforms.uDanceAmp;
            shader.uniforms.uWavePhase = this.uniforms.uWavePhase;
            shader.uniforms.uWaveAmp = this.uniforms.uWaveAmp;
            shader.uniforms.uArmsUp = this.uniforms.uArmsUp;
            shader.uniforms.uFlipTuck = this.uniforms.uFlipTuck;
            shader.uniforms.uSquat = this.uniforms.uSquat;
            shader.uniforms.uLayPose = this.uniforms.uLayPose;
            shader.uniforms.uBreathPhase = this.uniforms.uBreathPhase;

            shader.vertexShader =
              `uniform float uWalkPhase;\nuniform float uWalkAmp;\n` +
              `uniform float uDancePhase;\nuniform float uDanceAmp;\n` +
              `uniform float uWavePhase;\nuniform float uWaveAmp;\n` +
              `uniform float uArmsUp;\nuniform float uFlipTuck;\nuniform float uSquat;\n` +
              `uniform float uLayPose;\nuniform float uBreathPhase;\n` +
              shader.vertexShader;

            shader.vertexShader = shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
              #include <begin_vertex>
              float sideSign = smoothstep(-0.045, 0.045, transformed.x) * 2.0 - 1.0;
              float legMask = smoothstep(0.02, -0.52, transformed.y);
              float upperBend = smoothstep(-0.12, 0.85, transformed.y);

              // 0. Sassy Side-Lounging Pose (Mixamo "Male Laying Pose" vibe: propped upper torso, relaxed bent knee, chill breathing!)
              if (uLayPose > 0.001) {
                float chestProp = smoothstep(-0.05, 0.88, transformed.y);
                float headTilt = smoothstep(0.42, 0.92, transformed.y);
                float breath = sin(uBreathPhase) * 0.018;

                // Prop upper torso & head upward off the desk (+Z is UP while laying!) and angle playfully toward viewer
                transformed.z += (chestProp * 0.30 + headTilt * 0.14 + chestProp * breath) * uLayPose;
                transformed.x -= chestProp * 0.07 * uLayPose;

                // Relaxed staggered lounge legs: top leg bends gently at the knee, bottom leg rests stretched & slightly crossed
                float kneeArch = sin(clamp((-transformed.y) / 0.92, 0.0, 1.0) * 3.14159);
                float footMask = smoothstep(-0.45, -0.92, transformed.y);
                float topLeg = clamp(-sideSign, 0.0, 1.0);
                float botLeg = clamp(sideSign, 0.0, 1.0);

                transformed.z += (topLeg * kneeArch * 0.22 - botLeg * kneeArch * 0.06) * legMask * uLayPose;
                transformed.x += (topLeg * 0.06 - botLeg * 0.05) * legMask * uLayPose;
                // Subtle chill sneaker sway while lounging
                transformed.z += topLeg * footMask * sin(uBreathPhase * 1.4) * 0.035 * uLayPose;
              }

              // 1. Natural Running Stride: alternating legs + tear-free rigid upper-body shoulder/arm counter-twist!
              if (uWalkAmp > 0.001) {
                float stride = sin(uWalkPhase) * sideSign * uWalkAmp;
                float footLift = max(0.0, cos(uWalkPhase) * sideSign) * uWalkAmp;
                transformed.z += stride * legMask * 0.26;
                transformed.y += footLift * legMask * 0.10;

                // Rigid Y-axis upper-body counter-twist swings both shoulders & arms naturally with ZERO jersey tearing!
                float twist = sin(uWalkPhase) * upperBend * uWalkAmp * 0.28;
                float ct = cos(twist);
                float st = sin(twist);
                float rx = transformed.x * ct - transformed.z * st;
                float rz = transformed.x * st + transformed.z * ct;
                transformed.x = rx;
                transformed.z = rz;
              }

              // 2. Hype Dance smooth S-curve groove (whole torso + hip sway, zero tearing!)
              if (uDanceAmp > 0.001) {
                float midSway = sin(transformed.y * 2.4 + 0.6);
                transformed.x += sin(uDancePhase) * (0.06 + upperBend * 0.11) * uDanceAmp;
                transformed.z += cos(uDancePhase * 2.0) * upperBend * uDanceAmp * 0.075 * midSway;
                transformed.z += sin(uDancePhase) * sideSign * legMask * uDanceAmp * 0.09;
              }

              // 3. Happy Cheer playful side-to-side upper-body bounce & excited bow nod (100% clean silhouette!)
              if (uWaveAmp > 0.001) {
                transformed.x += sin(uWavePhase * 0.55) * upperBend * uWaveAmp * 0.13;
                transformed.z += (0.05 + sin(uWavePhase) * 0.065) * upperBend * uWaveAmp;
              }

              // 4. Heroic chest arch & full-body athletic backflip tuck (knees tucked up, torso curled, arms swept!)
              if (uArmsUp > 0.001) {
                transformed.z -= upperBend * uArmsUp * 0.11;
              }
              if (uFlipTuck > 0.001) {
                float kneeCurve = sin(clamp((-transformed.y) / 0.92, 0.0, 1.0) * 3.14159);
                // Pull knees cleanly forward & up toward chest + curl upper spine smoothly (zero arm tearing!)
                transformed.z += kneeCurve * legMask * uFlipTuck * 0.34;
                transformed.y += kneeCurve * legMask * uFlipTuck * 0.22;
                transformed.z += upperBend * uFlipTuck * 0.16;
              }
              // 5. Deep Athletic Knee-Bend Squat (feet stay planted on ground, knees drive forward, hips drop down & back!)
              if (uSquat > 0.001) {
                float aboveFeet = smoothstep(-0.84, -0.42, transformed.y);
                float kneePeak = exp(-pow((transformed.y + 0.48) / 0.24, 2.0));
                float hipBand = exp(-pow((transformed.y + 0.06) / 0.28, 2.0));
                float torsoDrop = smoothstep(-0.78, -0.05, transformed.y);

                // Drive knees unmistakably forward (+Z), sit hips back (-Z), and drop upper body smoothly down (-Y)!
                transformed.z += kneePeak * uSquat * 0.36;
                transformed.z -= hipBand * uSquat * 0.16;
                transformed.y -= torsoDrop * uSquat * 0.28;
                transformed.z += aboveFeet * upperBend * uSquat * 0.14;
              }
              `
            );
          };
          m.needsUpdate = true;
        });
      }
    });

    this.pivot.add(model);

    // Fast 12-triangle invisible collider for instant hover & clicks
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 2.3, 0.58),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitBox.position.set(0, 1.15, 0);
    this.pivot.add(hitBox);

    this.group.add(this.pivot);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: circleShadowTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.set(0, 0.006, 0);
    this.shadowMesh.raycast = () => {};
    this.group.add(this.shadowMesh);

    this.applyRestPose();
  }

  private resetUniforms() {
    this.uniforms.uWalkAmp.value = 0;
    this.uniforms.uDanceAmp.value = 0;
    this.uniforms.uWaveAmp.value = 0;
    this.uniforms.uArmsUp.value = 0;
    this.uniforms.uFlipTuck.value = 0;
    this.uniforms.uSquat.value = 0;
    this.uniforms.uLayPose.value = 0;
  }

  private applyRestPose() {
    this.group.position.set(this.restFootX, 0, this.restZ);
    this.group.rotation.set(0, this.restYaw, 0);
    this.surfaceY = 0;
    this.userDirectedRun = false;
    this.pivot.position.set(0, this.layBackY + 0.04, 0);
    this.pivot.rotation.set(this.restPivotRotX, this.restPivotRotY, this.restPivotRotZ);
    this.pivot.scale.set(1, 1, 1);
    this.resetUniforms();
    this.uniforms.uLayPose.value = 1;
    this.shadowMesh.position.set(0, 0.006, -1.05);
    this.shadowMesh.scale.set(1.22, 2.15, 1);
  }

  public getActiveEmoteLabel(): string | null {
    if (this.stage === 'laying') return null;
    if (this.stage === 'returning') return 'Running Home';
    if (this.currentEmote.id === 'combo') return this.comboLabel;
    return this.currentEmote.label;
  }

  public getWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.group.position);
  }

  private isClearOfObstacles(x: number, z: number, extraMargin = 0.45): boolean {
    for (const obs of OBSTACLES) {
      if (Math.hypot(x - obs.x, z - obs.z) < obs.r + extraMargin) return false;
    }
    return true;
  }

  private pickNextRandomWaypoint() {
    let bestX = -0.3;
    let bestZ = 0.2;
    let bestDist = -1;
    // Sample 10 clear points across the entire desk (strictly outside all obstacle margins!)
    for (let i = 0; i < 10; i++) {
      const rx = THREE.MathUtils.lerp(DESK_BOUNDS.minX, DESK_BOUNDS.maxX, Math.random());
      const rz = THREE.MathUtils.lerp(DESK_BOUNDS.minZ, DESK_BOUNDS.maxZ, Math.random());
      if (!this.isClearOfObstacles(rx, rz, 0.5)) continue;
      const d = Math.hypot(rx - this.group.position.x, rz - this.group.position.z);
      if (d > bestDist) {
        bestDist = d;
        bestX = rx;
        bestZ = rz;
      }
    }
    this.runTarget.set(bestX, bestZ);
    this.stuckTimer = 0;
    this.stuckCheckPos.set(this.group.position.x, this.group.position.z);
  }

  /** Direct her to sprint immediately to any clicked (x, z) spot on the desk! */
  public runTo(x: number, z: number) {
    if (this.stage === 'laying') return;
    const safe = clampAwayFromCan(x, z);
    this.runTarget.set(safe.x, safe.z);
    this.userDirectedRun = true;
    this.runIdleTimer = 0;

    if (this.stage === 'standing') {
      this.currentEmote = EMOTE_ROSTER[1]; // Desk Zoomies free-run
      foley.playTap(1040);
      return;
    }

    this.pivot.rotation.set(0, 0, 0);
    this.pivot.position.set(0, 0, 0);
    this.shadowMesh.position.set(0, 0.006, 0);
    this.shadowMesh.scale.set(0.9, 0.9, 1);
    this.currentEmote = EMOTE_ROSTER[1]; // Desk Zoomies free-run
    this.stage = 'performing';
    this.stageTime = 0;
    this.pivot.scale.set(1, 1, 1);
    this.resetUniforms();
    foley.playTap(1040);
  }

  private pickClearSpotAwayFrom(refX: number, refZ: number, minDist = 1.6): THREE.Vector2 {
    let bestX = -0.35;
    let bestZ = -0.35;
    let bestScore = -1;
    for (let i = 0; i < 14; i++) {
      const rx = THREE.MathUtils.lerp(-2.75, 2.35, Math.random());
      const rz = THREE.MathUtils.lerp(-1.95, 1.55, Math.random());
      if (!this.isClearOfObstacles(rx, rz, 0.55)) continue;
      const d = Math.hypot(rx - refX, rz - refZ);
      if (d >= minDist && d > bestScore) {
        bestScore = d;
        bestX = rx;
        bestZ = rz;
      }
    }
    return new THREE.Vector2(bestX, bestZ);
  }

  private startEmoteNow(emote: EmoteMeta) {
    this.currentEmote = emote;
    this.stage = 'performing';
    this.stageTime = 0;
    this.walkPhase = 0;
    this.lastStepCount = 0;
    this.playedFlipSfx = false;
    this.playedLandSfx = false;
    this.emoteStartPos.copy(this.group.position);
    this.emoteStartYaw = this.group.rotation.y;
    this.pivot.scale.set(1, 1, 1);
    this.resetUniforms();

    // Trigger signature SFX & pick fresh randomized spots for the Walk -> Backflip -> Walk -> Moonwalk routine!
    if (emote.id === 'combo') {
      this.comboStep = 0;
      this.comboStepTime = 0;
      this.comboLabel = 'Walking...';
      this.comboStartPos.copy(this.group.position);
      this.comboStartYaw = this.group.rotation.y;
      this.comboFlipSpot.copy(this.pickClearSpotAwayFrom(this.group.position.x, this.group.position.z, 1.5));
      this.comboRunwaySpot.copy(this.pickClearSpotAwayFrom(this.restFootX, this.restZ, 1.9));
    }
    if (emote.id === 'run' && !this.userDirectedRun) {
      this.pickNextRandomWaypoint();
    }
    if (emote.id === 'spin') foley.playSpinChime();
    else if (emote.id === 'backflip') foley.playFigurinePop();
  }

  /**
   * Click handler:
   * - Every click runs the full Walk -> Stop & 360° Backflip -> Walk -> Moonwalk Back routine
   *   at a fresh random backflip spot & runway across the desk!
   */
  public triggerNextEmote(): string {
    this.userDirectedRun = false;
    const emote = EMOTE_ROSTER[0]; // Always the randomized Walk -> Backflip -> Walk -> Moonwalk show!

    if (this.stage === 'laying') {
      this.currentEmote = emote;
      this.stage = 'standing';
      this.stageTime = 0;
      foley.playFigurinePop();
    } else if (this.stage === 'standing') {
      this.currentEmote = emote;
      foley.playTap(980);
    } else {
      this.pivot.rotation.set(0, 0, 0);
      this.pivot.position.set(0, 0, 0);
      this.shadowMesh.position.set(0, 0.006, 0);
      this.shadowMesh.scale.set(0.9, 0.9, 1);
      this.startEmoteNow(emote);
      foley.playFigurinePop();
    }
    return emote.label;
  }

  /** Alias kept for compatibility */
  public triggerWalkCycle() {
    this.triggerNextEmote();
  }

  private beginReturnHomeOrLay() {
    const distHome = Math.hypot(this.group.position.x - this.restFootX, this.group.position.z - this.restZ);
    if (distHome > 0.25) {
      this.stage = 'returning';
      this.stageTime = 0;
      this.resetUniforms();
      this.pivot.scale.set(1, 1, 1);
    } else {
      this.beginLayDown();
    }
  }

  private beginLayDown() {
    this.stage = 'layingDown';
    this.stageTime = 0;
    this.playedLayThud = false;
    this.layStartPos.copy(this.group.position);
    this.layStartYaw = this.group.rotation.y;
  }

  public update(dt: number, isHovered: boolean, elapsed: number) {
    this.uniforms.uBreathPhase.value = elapsed * 2.1;

    if (this.stage === 'laying') {
      this.uniforms.uLayPose.value = 1;
      const targetHoverRoll = this.restPivotRotZ + (isHovered ? Math.sin(elapsed * 9) * 0.045 : 0);
      const targetHoverLift = isHovered ? 0.025 : 0;
      this.pivot.rotation.z = THREE.MathUtils.lerp(this.pivot.rotation.z, targetHoverRoll, 1 - Math.exp(-12 * dt));
      this.pivot.position.y = THREE.MathUtils.lerp(
        this.pivot.position.y,
        this.layBackY + 0.04 + targetHoverLift,
        1 - Math.exp(-12 * dt)
      );
      return;
    }

    this.stageTime += dt;

    // 1. STAND UP FROM SASSY SIDE-LOUNGE
    if (this.stage === 'standing') {
      const dur = 0.78;
      const u = Math.min(1, this.stageTime / dur);
      const ease = easeOutBack(u);
      const smooth = easeInOutCubic(u);
      this.uniforms.uLayPose.value = 1 - smooth;
      this.pivot.rotation.x = THREE.MathUtils.lerp(this.restPivotRotX, 0, Math.min(ease, 1.08));
      this.pivot.rotation.y = THREE.MathUtils.lerp(this.restPivotRotY, 0, smooth);
      this.pivot.rotation.z = THREE.MathUtils.lerp(this.restPivotRotZ, 0, smooth);
      this.pivot.position.y = THREE.MathUtils.lerp(this.layBackY + 0.04, 0, smooth) + Math.sin(u * Math.PI) * 0.08;
      const squash = Math.sin(u * Math.PI) * 0.07;
      this.pivot.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5);

      this.shadowMesh.position.set(0, 0.006, THREE.MathUtils.lerp(-1.05, 0, easeInOutCubic(u)));
      this.shadowMesh.scale.set(
        THREE.MathUtils.lerp(1.15, 0.9, u),
        THREE.MathUtils.lerp(2.15, 0.9, u),
        1
      );

      if (u >= 1) {
        this.startEmoteNow(this.currentEmote);
      }
      return;
    }

    // 2. PERFORM ACTIVE EMOTE
    if (this.stage === 'performing') {
      const t = this.stageTime;
      const dur = this.currentEmote.duration;
      this.shadowMesh.position.set(0, 0.006, 0);

      switch (this.currentEmote.id) {
        case 'combo':
          this.stepComboRoutine(dt);
          return;
        case 'run':
          this.stepRunAnywhereEmote(dt);
          break;
        case 'backflip':
          this.stepBackflipEmote(t);
          break;
        case 'spin':
          this.stepSpinEmote(t);
          break;
        case 'moonwalk':
          this.stepMoonwalkEmote(t, dt);
          break;
      }

      if (this.currentEmote.id === 'run' && this.userDirectedRun) {
        // After reaching a user-clicked spot, pause briefly then head home unless clicked again
        if (this.runIdleTimer > 1.8) {
          this.userDirectedRun = false;
          this.beginReturnHomeOrLay();
        }
      } else if (t >= dur) {
        this.beginReturnHomeOrLay();
      }
      return;
    }

    // 2.5. SPRINT BACK TO REST SPOT BEHIND THE LAPTOP BEFORE LAYING DOWN
    if (this.stage === 'returning') {
      const arrived = this.moveTowardPoint(this.restFootX, this.restZ, 3.85, dt);
      if (arrived || this.stageTime > 4.5) {
        this.beginLayDown();
      }
      return;
    }

    // 3. AUTOMATICALLY RETURN HOME & LAY BACK DOWN FLAT WEST-TO-EAST
    if (this.stage === 'layingDown') {
      const dur = 1.05;
      const raw = Math.min(1, this.stageTime / dur);
      const u = Math.max(0, (raw - 0.14) / 0.86);
      const b = easeOutBounceSoft(u);

      const retEase = easeInOutCubic(Math.min(1, raw / 0.45));
      this.group.position.x = THREE.MathUtils.lerp(this.layStartPos.x, this.restFootX, retEase);
      this.group.position.y = THREE.MathUtils.lerp(this.layStartPos.y, 0, retEase);
      this.group.position.z = THREE.MathUtils.lerp(this.layStartPos.z, this.restZ, retEase);
      this.group.rotation.y = lerpAngle(this.layStartYaw, this.restYaw, retEase);

      this.pivot.rotation.x = THREE.MathUtils.lerp(0, this.restPivotRotX, b);
      this.pivot.rotation.y = THREE.MathUtils.lerp(0, this.restPivotRotY, b);
      this.pivot.rotation.z = THREE.MathUtils.lerp(0, this.restPivotRotZ, b);
      this.pivot.position.y = THREE.MathUtils.lerp(0, this.layBackY + 0.04, b);
      this.pivot.scale.set(1, 1, 1);
      this.uniforms.uLayPose.value = b;

      this.uniforms.uWalkAmp.value *= Math.exp(-14 * dt);
      this.uniforms.uDanceAmp.value *= Math.exp(-14 * dt);
      this.uniforms.uWaveAmp.value *= Math.exp(-14 * dt);
      this.uniforms.uArmsUp.value *= Math.exp(-14 * dt);
      this.uniforms.uFlipTuck.value *= Math.exp(-14 * dt);
      this.uniforms.uSquat.value *= Math.exp(-14 * dt);

      this.shadowMesh.position.set(0, 0.006, THREE.MathUtils.lerp(0, -1.05, b));
      this.shadowMesh.scale.set(
        THREE.MathUtils.lerp(0.9, 1.15, b),
        THREE.MathUtils.lerp(0.9, 2.15, b),
        1
      );

      if (u >= 0.78 && !this.playedLayThud) {
        this.playedLayThud = true;
        foley.playPaper(false);
      }

      if (raw >= 1) {
        this.stage = 'laying';
        this.applyRestPose();
      }
    }
  }

  /** Shared energetic sprint locomotion with smooth Monster-can steering & prop climbing */
  private moveTowardPoint(tx: number, tz: number, speed: number, dt: number): boolean {
    let dx = tx - this.group.position.x;
    let dz = tz - this.group.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.14) {
      this.uniforms.uWalkAmp.value *= Math.exp(-14 * dt);
      this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, 0, 1 - Math.exp(-14 * dt));
      this.pivot.rotation.set(
        THREE.MathUtils.lerp(this.pivot.rotation.x, 0, 1 - Math.exp(-12 * dt)),
        0,
        THREE.MathUtils.lerp(this.pivot.rotation.z, 0, 1 - Math.exp(-12 * dt))
      );
      return true;
    }

    // Smooth tangential steering ONLY when heading directly toward an obstacle (never stalls!)
    for (const obs of OBSTACLES) {
      const cdx = this.group.position.x - obs.x;
      const cdz = this.group.position.z - obs.z;
      const cdist = Math.hypot(cdx, cdz);
      const avoidR = obs.r + 0.34;
      if (cdist < avoidR && cdist > 0.001) {
        const nx = cdx / cdist;
        const nz = cdz / cdist;
        // Only steer if current direction is moving INTO the obstacle
        const intoObs = -(dx * nx + dz * nz);
        if (intoObs > 0) {
          const t1x = -nz;
          const t1z = nx;
          const sign = dx * t1x + dz * t1z >= 0 ? 1 : -1;
          const strength = (avoidR - cdist) / avoidR;
          dx += (nx * 0.9 + t1x * sign * 2.4) * strength * Math.max(1.2, dist);
          dz += (nz * 0.9 + t1z * sign * 2.4) * strength * Math.max(1.2, dist);
        }
      }
    }

    const dirLen = Math.hypot(dx, dz) || 1;
    const vx = (dx / dirLen) * speed;
    const vz = (dz / dirLen) * speed;
    const stepDist = Math.min(dist, speed * dt);

    const safeNext = clampAwayFromCan(
      this.group.position.x + (vx / speed) * stepDist,
      this.group.position.z + (vz / speed) * stepDist
    );
    const nextX = safeNext.x;
    const nextZ = safeNext.z;
    this.group.position.x = nextX;
    this.group.position.z = nextZ;

    // Smoothly climb onto laptop/folder/ID/phone surfaces!
    const targetY = getDeskSurfaceY(nextX, nextZ);
    const prevY = this.surfaceY;
    this.surfaceY = THREE.MathUtils.lerp(this.surfaceY, targetY, 1 - Math.exp(-14 * dt));
    const climbHop = Math.min(0.22, Math.abs(targetY - prevY) * 1.1);
    this.group.position.y = this.surfaceY;

    // Face travel direction with snappy banking into turns
    const targetYaw = Math.atan2(vx, vz);
    const turnDiff = wrapAngle(targetYaw - this.group.rotation.y);
    this.group.rotation.y = lerpAngle(this.group.rotation.y, targetYaw, 1 - Math.exp(-12 * dt));

    // Rapid energetic sprint stride + bounce!
    this.walkPhase += dt * 19.2;
    this.uniforms.uWalkPhase.value = this.walkPhase;
    this.uniforms.uWalkAmp.value = THREE.MathUtils.lerp(this.uniforms.uWalkAmp.value, 1.0, 1 - Math.exp(-14 * dt));

    const bounce = Math.abs(Math.sin(this.walkPhase)) * 0.16 + climbHop;
    this.pivot.position.y = bounce;
    this.pivot.rotation.set(
      0.22 + Math.sin(this.walkPhase * 2) * 0.04,
      0,
      THREE.MathUtils.clamp(-turnDiff * 0.32, -0.26, 0.26) + Math.sin(this.walkPhase) * 0.09
    );
    this.shadowMesh.scale.setScalar(Math.max(0.55, 0.92 - bounce * 0.65));

    const sc = Math.floor(this.walkPhase / Math.PI);
    if (sc > this.lastStepCount) {
      this.lastStepCount = sc;
      foley.playFootstep(sc % 2 === 0);
    }
    return false;
  }

  /**
   * Signature 1-Click Choreographed Show (Randomized every click!):
   * Step 0: Walk cleanly out to a fresh random spot on the desk
   * Step 1: Stop & nail a full-body 360° Super Backflip!
   * Step 2: Walk smoothly to a fresh random moonwalk runway spot
   * Step 3: Face away from home & silky Moonwalk straight backwards all the way to her exact first position -> lay down!
   */
  private stepComboRoutine(dt: number) {
    this.comboStepTime += dt;

    // STEP 0: Walk to random backflip spot
    if (this.comboStep === 0) {
      this.comboLabel = 'Walking...';
      const arrived = this.moveTowardPoint(this.comboFlipSpot.x, this.comboFlipSpot.y, 2.55, dt);
      if (arrived || this.comboStepTime > 3.2) {
        this.comboStep = 1;
        this.comboStepTime = 0;
        this.emoteStartYaw = this.group.rotation.y;
        this.playedFlipSfx = false;
        this.playedLandSfx = false;
        this.resetUniforms();
        this.pivot.position.set(0, 0, 0);
        this.pivot.rotation.set(0, 0, 0);
      }
      return;
    }

    // STEP 1: Brief pause -> 360° Super Backflip!
    if (this.comboStep === 1) {
      this.comboLabel = '360° Super Backflip!';
      if (this.comboStepTime < 0.35) {
        const u = this.comboStepTime / 0.35;
        this.group.rotation.y = lerpAngle(this.emoteStartYaw, 0.0, easeInOutCubic(u));
        this.uniforms.uWalkAmp.value *= Math.exp(-16 * dt);
        this.pivot.position.y = THREE.MathUtils.lerp(this.pivot.position.y, 0, 0.25);
        this.pivot.rotation.set(0, 0, 0);
      } else {
        const flipT = this.comboStepTime - 0.35;
        this.stepBackflipEmote(flipT);
        if (flipT >= 2.65) {
          this.comboStep = 2;
          this.comboStepTime = 0;
          this.resetUniforms();
          this.pivot.position.set(0, 0, 0);
          this.pivot.rotation.set(0, 0, 0);
          this.pivot.scale.set(1, 1, 1);
        }
      }
      return;
    }

    // STEP 2: Walk over to a fresh random moonwalk runway spot
    if (this.comboStep === 2) {
      this.comboLabel = 'Walking to Runway...';
      const arrived = this.moveTowardPoint(this.comboRunwaySpot.x, this.comboRunwaySpot.y, 2.65, dt);
      if (arrived || this.comboStepTime > 3.2) {
        this.comboStep = 3;
        this.comboStepTime = 0;
        this.comboStartPos.copy(this.group.position);
        this.comboStartYaw = this.group.rotation.y;
        this.resetUniforms();
      }
      return;
    }

    // STEP 3: Silky Backwards Moonwalk straight back to her exact first position from anywhere!
    if (this.comboStep === 3) {
      this.comboLabel = 'Moonwalking Home...';
      const t = this.comboStepTime;
      const toHomeX = this.restFootX - this.comboStartPos.x;
      const toHomeZ = this.restZ - this.comboStartPos.z;
      // Face exact opposite of travel vector so gliding toward (restFootX, restZ) is a true backwards moonwalk!
      const moonFaceYaw = Math.atan2(toHomeX, toHomeZ) + Math.PI;

      if (t < 0.35) {
        const u = t / 0.35;
        this.group.rotation.y = lerpAngle(this.comboStartYaw, moonFaceYaw, easeInOutCubic(u));
        this.pivot.rotation.set(0.14 * u, 0, 0);
      } else if (t < 2.65) {
        const u = (t - 0.35) / 2.3;
        const ease = easeInOutCubic(u);
        this.walkPhase -= dt * 10.8;
        this.uniforms.uWalkPhase.value = this.walkPhase;
        this.uniforms.uWalkAmp.value =
          Math.sin(Math.min(1, u * 6) * (Math.PI / 2)) * Math.sin(Math.min(1, (1 - u) * 6) * (Math.PI / 2));

        this.group.position.x = THREE.MathUtils.lerp(this.comboStartPos.x, this.restFootX, ease);
        this.group.position.z = THREE.MathUtils.lerp(this.comboStartPos.z, this.restZ, ease);
        this.group.position.y = THREE.MathUtils.lerp(
          this.group.position.y,
          getDeskSurfaceY(this.group.position.x, this.group.position.z),
          1 - Math.exp(-12 * dt)
        );
        this.group.rotation.y = moonFaceYaw;
        this.pivot.position.y = Math.abs(Math.sin(this.walkPhase * 0.5)) * 0.04;
        this.pivot.rotation.set(0.15, 0, Math.sin(this.walkPhase) * 0.05);
      } else {
        const u = Math.min(1, (t - 2.65) / 0.55);
        this.uniforms.uWalkAmp.value = 0;
        this.pivot.position.y = Math.sin(u * Math.PI) * 0.12;
        this.pivot.rotation.set(0, 0, 0);
        if (u >= 1) {
          this.beginLayDown();
        }
      }
    }
  }

  /** Emote 1: Free-roam Desk Zoomies — sprints anywhere across the entire desk! */
  private stepRunAnywhereEmote(dt: number) {
    const arrived = this.moveTowardPoint(this.runTarget.x, this.runTarget.y, 3.65, dt);
    if (arrived) {
      this.stuckTimer = 0;
      if (this.userDirectedRun) {
        this.runIdleTimer += dt;
        // Turn excitedly toward viewer when arriving at clicked spot
        this.group.rotation.y = lerpAngle(this.group.rotation.y, 0.0, 1 - Math.exp(-8 * dt));
      } else {
        this.pickNextRandomWaypoint();
      }
      return;
    }

    // Fail-safe anti-stuck watchdog: if she ever stalls for >0.45s, immediately pick a clean new target!
    this.stuckTimer += dt;
    if (this.stuckTimer >= 0.45) {
      const moved = Math.hypot(
        this.group.position.x - this.stuckCheckPos.x,
        this.group.position.z - this.stuckCheckPos.y
      );
      this.stuckCheckPos.set(this.group.position.x, this.group.position.z);
      this.stuckTimer = 0;
      if (moved < 0.2) {
        if (this.userDirectedRun) {
          this.runTarget.set(this.group.position.x, this.group.position.z);
        } else {
          this.pickNextRandomWaypoint();
        }
      }
    }
  }

  /** Emote 2: Face Viewer, Enthusiastic Happy Cheer & Joyful Double Hops (right where she stands!) */
  private stepWaveEmote(t: number) {
    const faceFront = 0.04;
    const turnIn = Math.min(1, t / 0.35);
    this.group.rotation.y = lerpAngle(this.emoteStartYaw, faceFront, easeInOutCubic(turnIn));

    const env = Math.sin(Math.min(1, t / 0.3) * (Math.PI / 2)) * Math.sin(Math.min(1, Math.max(0, (3.1 - t) / 0.35)) * (Math.PI / 2));
    this.uniforms.uWavePhase.value = t * 18.0;
    this.uniforms.uWaveAmp.value = env;

    // 3 cheerful springy double-hops!
    const hopCycle = (t - 0.35) * 2.2;
    const hop = t > 0.35 && t < 2.75 ? Math.max(0, Math.sin(hopCycle * Math.PI)) * 0.24 : 0;
    this.pivot.position.y = hop;
    this.pivot.rotation.set(-hop * 0.18, 0, Math.sin(t * 7.5) * 0.09 * env);
    const stretch = hop * 0.22;
    this.pivot.scale.set(1 - stretch * 0.4, 1 + stretch, 1 - stretch * 0.4);
    this.shadowMesh.scale.setScalar(0.9 - hop * 0.65);
  }

  /** Emote 3: 128 BPM Hip-Hop Hype Dance with Sway, Knee Bounce & Pumping Arms (right where she stands!) */
  private stepDanceEmote(t: number, dt: number) {
    const turnIn = Math.min(1, t / 0.32);
    this.group.rotation.y = lerpAngle(this.emoteStartYaw, 0.0, easeInOutCubic(turnIn)) + Math.sin(t * 6.7) * 0.24;
    this.group.position.x = this.emoteStartPos.x + Math.sin(t * 3.35) * 0.24;

    const env = Math.sin(Math.min(1, t / 0.28) * (Math.PI / 2)) * Math.sin(Math.min(1, Math.max(0, (3.6 - t) / 0.35)) * (Math.PI / 2));
    this.uniforms.uDancePhase.value += dt * 13.4;
    this.uniforms.uDanceAmp.value = env;

    const groove = Math.abs(Math.sin(t * 13.4));
    this.pivot.position.y = groove * 0.14 * env;
    this.pivot.rotation.set(Math.sin(t * 13.4) * 0.09 * env, 0, Math.sin(t * 6.7) * 0.14 * env);
    const sq = (1 - groove) * 0.08 * env;
    this.pivot.scale.set(1 + sq * 0.7, 1 - sq, 1 + sq * 0.7);
    this.shadowMesh.scale.setScalar(0.92 - groove * 0.15);
  }

  /** Emote: Deep Knee-Bend Squat Prep -> High Full-Body Tucked 360° Backflip -> Knee-Bend Shock-Absorbing Landing */
  private stepBackflipEmote(t: number) {
    const turnIn = Math.min(1, t / 0.32);
    this.group.rotation.y = lerpAngle(this.emoteStartYaw, 0.0, easeInOutCubic(turnIn));

    if (t < 0.52) {
      // 1. Deep unmistakable knee-bend squat anticipation (feet planted, knees driven forward, hips dropped!)
      const u = t / 0.52;
      const coil = Math.sin(u * (Math.PI / 2));
      this.pivot.position.set(0, 0, 0);
      this.pivot.rotation.set(coil * 0.14, 0, 0);
      this.pivot.scale.set(1 + coil * 0.05, 1 - coil * 0.06, 1 + coil * 0.05);
      this.uniforms.uSquat.value = coil * 1.15;
      this.uniforms.uFlipTuck.value = 0;
      this.uniforms.uArmsUp.value = 0;
    } else if (t < 1.76) {
      // 2. Explosive spring launch -> tight full-body mid-air tuck -> layout extension before landing!
      if (!this.playedFlipSfx) {
        this.playedFlipSfx = true;
        foley.playBackflipWhoosh();
      }
      const u = (t - 0.52) / 1.24;
      const jumpH = Math.sin(u * Math.PI) * 1.46;
      const rotProgress = u - Math.sin(u * Math.PI * 2) * 0.055;
      const angle = -rotProgress * Math.PI * 2;
      this.pivot.rotation.set(angle, Math.sin(u * Math.PI) * 0.18, 0);
      this.pivot.position.set(0, jumpH + 1.08 - Math.cos(angle) * 1.08, -Math.sin(angle) * 1.08);

      // Snap out of squat on launch, pull tightly into mid-air gymnast tuck!
      this.uniforms.uSquat.value = Math.max(0, 1 - u * 5.5) * 1.15;
      const tuckEnv = Math.sin(Math.pow(u, 0.85) * Math.PI);
      this.uniforms.uFlipTuck.value = tuckEnv * 1.15;
      this.uniforms.uArmsUp.value = Math.max(0, 1 - tuckEnv * 1.4) * 0.9;

      const stretch = Math.abs(Math.cos(u * Math.PI)) * 0.1;
      this.pivot.scale.set(1 - stretch * 0.4, 1 + stretch, 1 - stretch * 0.4);
      this.shadowMesh.scale.setScalar(Math.max(0.28, 0.92 - jumpH * 0.34));
    } else {
      // 3. Knee-bend shock-absorbing touchdown squat -> elastic rise to standing!
      if (!this.playedLandSfx) {
        this.playedLandSfx = true;
        foley.playFootstep(true);
      }
      const u = Math.min(1, (t - 1.76) / 0.98);
      const impact = Math.exp(-u * 5.8);
      const rebound = Math.sin(Math.min(1, Math.max(0, (u - 0.25) / 0.55)) * Math.PI);

      this.pivot.position.set(0, rebound * 0.05, 0);
      this.pivot.rotation.set(impact * 0.14 - rebound * 0.06, 0, 0);
      this.pivot.scale.set(1 + impact * 0.06, 1 - impact * 0.07 + rebound * 0.04, 1 + impact * 0.06);
      this.uniforms.uSquat.value = impact * 1.05;
      this.uniforms.uFlipTuck.value = 0;
      this.uniforms.uArmsUp.value = rebound * 0.95;
      this.shadowMesh.scale.setScalar(0.96 + impact * 0.12);
    }
  }

  /** Emote 5: Rapid 720°+ Tornado Pirouette Spin + Cute Dizzy Wobble Recovery */
  private stepSpinEmote(t: number) {

    if (t < 2.1) {
      // Fast accelerating -> decelerating 3 full rotations (1080°!) with arms flared outward
      const u = t / 2.1;
      const spinAngle = easeInOutCubic(u) * Math.PI * 6;
      const lift = Math.sin(u * Math.PI) * 0.26;
      this.group.rotation.y = this.emoteStartYaw + spinAngle;
      this.pivot.position.y = lift;
      this.pivot.rotation.set(0, 0, Math.sin(u * Math.PI) * 0.08);
      this.uniforms.uArmsUp.value = Math.sin(u * Math.PI);
      this.shadowMesh.scale.setScalar(0.9 - lift * 0.5);
    } else {
      // Cute dizzy sway wobble catching her balance!
      const u = Math.min(1, (t - 2.1) / 1.15);
      const dizzy = Math.sin(u * Math.PI * 3.5) * (1 - u) * 0.24;
      this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, 0.0, 0.08);
      this.pivot.position.y = 0;
      this.pivot.rotation.set(Math.cos(u * Math.PI * 3.5) * (1 - u) * 0.1, 0, dizzy);
      this.uniforms.uArmsUp.value = 0;
      this.shadowMesh.scale.setScalar(0.9);
    }
  }

  /** Emote 6: Smooth Backwards Moonwalk Slide + Toe-Stand Finish Pose */
  private stepMoonwalkEmote(t: number, dt: number) {
    const startX = this.emoteStartPos.x;
    const endX = Math.max(DESK_BOUNDS.minX + 0.4, startX - 1.9);

    if (t < 0.35) {
      // Face EAST (+PI/2) so sliding WEST (-X) is a genuine backwards moonwalk!
      const u = t / 0.35;
      this.group.rotation.y = lerpAngle(this.emoteStartYaw, Math.PI / 2, easeInOutCubic(u));
      this.pivot.rotation.set(0.14 * u, 0, 0);
    } else if (t < 2.65) {
      // Silky backwards glide while legs stride smoothly in reverse!
      const u = (t - 0.35) / 2.3;
      this.walkPhase -= dt * 10.5; // reverse stride!
      this.uniforms.uWalkPhase.value = this.walkPhase;
      this.uniforms.uWalkAmp.value = Math.sin(Math.min(1, u * 6) * (Math.PI / 2)) * Math.sin(Math.min(1, (1 - u) * 6) * (Math.PI / 2));

      this.group.position.x = THREE.MathUtils.lerp(startX, endX, easeInOutCubic(u));
      this.group.position.y = THREE.MathUtils.lerp(
        this.group.position.y,
        getDeskSurfaceY(this.group.position.x, this.group.position.z),
        1 - Math.exp(-12 * dt)
      );
      this.group.rotation.y = Math.PI / 2;
      this.pivot.position.y = Math.abs(Math.sin(this.walkPhase * 0.5)) * 0.04;
      this.pivot.rotation.set(0.16, 0, Math.sin(this.walkPhase) * 0.05);
    } else {
      // Spin sharply to face viewer + sleek toe-stand finish pop!
      const u = Math.min(1, (t - 2.65) / 1.2);
      const pop = Math.sin(Math.min(1, u * 1.5) * Math.PI);
      this.group.rotation.y = lerpAngle(Math.PI / 2, 0.0, Math.min(1, easeOutBack(Math.min(1, u * 2.2))));
      this.pivot.position.y = pop * 0.16;
      this.pivot.rotation.set(-0.08 * pop, 0, 0.08 * pop);
      this.uniforms.uWalkAmp.value = 0;
      this.uniforms.uArmsUp.value = pop * 0.85;
    }
  }
}
