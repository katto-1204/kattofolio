import { foley } from './sound';

export interface TourStop {
  /** Viewport normalized coordinates (0..1) where Catherine's cursor glides */
  nx: number;
  ny: number;
  text: string;
}

const TOUR_STOPS: TourStop[] = [
  { nx: 0.50, ny: 0.55, text: 'This is my portfolio folder — click it for my bio, work, orgs & certs.' },
  { nx: 0.54, ny: 0.38, text: 'Underneath is my MacBook with live interactive Chrome tabs of my projects.' },
  { nx: 0.09, ny: 0.34, text: 'Tap my silver iPad for my Visual Archive — or press cmd ⌘ to flip it!' },
  { nx: 0.15, ny: 0.71, text: 'My 3-key Copy Paste Pad: cmd flips iPad, C copies my link, V changes lights.' },
  { nx: 0.27, ny: 0.56, text: 'My HCDC lanyard & acrylic ID badge — click to inspect and flip it.' },
  { nx: 0.50, ny: 0.18, text: 'Poke my 3D figurine to watch her walk, backflip & moonwalk!' },
  { nx: 0.84, ny: 0.28, text: 'Keep clicking the Monster can to crack it open, fizz, and spill it...' },
  { nx: 0.86, ny: 0.63, text: 'Open my iPhone for socials — or tap the Camera icon for a live webcam!' },
  { nx: 0.71, ny: 0.87, text: 'Click the USB drive anytime to open my Résumé PDF. Have fun exploring!' },
];

const HOVER_TIPS: Record<string, string> = {
  folder: 'Click to open my portfolio folder',
  laptop: 'Click to open my MacBook & live projects',
  ipad: 'Click to browse my Visual Archive',
  macropad: 'cmd flips iPad · C copies link · V lights',
  idcard: 'Click to inspect & flip my HCDC badge',
  figurine: 'Poke me for a backflip & moonwalk!',
  coffee: 'Tap to crack open & fizz the Monster can',
  phone: 'Click for socials & live iPhone Camera',
  tools: 'Click to inspect my 40-tool sketchbook',
  usbDrive: 'Click to open my Résumé PDF',
};

export class DeskCursorGuide {
  private readonly el: HTMLDivElement;
  private readonly textEl: HTMLSpanElement;
  private readonly controlsEl: HTMLDivElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly stepCounter: HTMLSpanElement;

  private tourActive = false;
  private tourIdx = 0;
  private typeTimer = 0;
  private autoTimer = 0;

  // Smooth cursor-follow state (lerped at 60fps for silky Figma multiplayer feel!)
  private curX = window.innerWidth * 0.5;
  private curY = window.innerHeight * 0.5;
  private targetX = window.innerWidth * 0.5;
  private targetY = window.innerHeight * 0.5;
  private lastHoverKey: string | null = null;
  private enabledFollow = false;

  constructor() {
    this.el = document.getElementById('katto-cursor') as HTMLDivElement;
    this.textEl = document.getElementById('kc-text') as HTMLSpanElement;
    this.controlsEl = document.getElementById('tour-controls') as HTMLDivElement;
    this.nextBtn = document.getElementById('tour-next') as HTMLButtonElement;
    this.skipBtn = document.getElementById('tour-skip') as HTMLButtonElement;
    this.stepCounter = document.getElementById('tour-step') as HTMLSpanElement;

    this.nextBtn.addEventListener('click', () => this.nextStop());
    this.skipBtn.addEventListener('click', () => this.endTour(false));

    window.addEventListener('pointermove', (e) => {
      if (!this.tourActive) {
        this.targetX = e.clientX;
        this.targetY = e.clientY;
      }
    });
  }

  private typeText(fullText: string, onDone?: () => void) {
    window.clearInterval(this.typeTimer);
    this.textEl.textContent = '';
    let i = 0;
    this.typeTimer = window.setInterval(() => {
      i++;
      this.textEl.textContent = fullText.slice(0, i);
      if (i >= fullText.length) {
        window.clearInterval(this.typeTimer);
        onDone?.();
      }
    }, 22);
  }

  public startTour(guestName: string) {
    this.tourActive = true;
    this.enabledFollow = true;
    this.tourIdx = 0;
    this.el.hidden = false;
    this.el.classList.add('tour-mode', 'visible');
    this.controlsEl.hidden = false;
    document.getElementById('hint-pill')?.classList.add('hidden');
    this.showStop(0, guestName);
  }

  public enableCursorFollow() {
    this.enabledFollow = true;
  }

  private showStop(idx: number, guestName?: string) {
    window.clearTimeout(this.autoTimer);
    const stop = TOUR_STOPS[idx];
    if (!stop) {
      this.endTour();
      return;
    }
    this.targetX = stop.nx * window.innerWidth;
    this.targetY = stop.ny * window.innerHeight;
    this.stepCounter.textContent = `${idx + 1} / ${TOUR_STOPS.length}`;
    this.nextBtn.textContent = idx === TOUR_STOPS.length - 1 ? 'Done ✓' : 'Next →';
    foley.playTap(940);

    const msg =
      idx === TOUR_STOPS.length - 1 && guestName && guestName !== 'friend'
        ? stop.text.replace('Have fun exploring!', `Have fun exploring, ${guestName}!`)
        : stop.text;

    this.typeText(msg, () => {
      this.autoTimer = window.setTimeout(() => {
        if (this.tourActive && this.tourIdx === idx) {
          this.nextStop();
        }
      }, 3600);
    });
  }

  private nextStop() {
    this.tourIdx++;
    if (this.tourIdx >= TOUR_STOPS.length) {
      this.endTour(true);
    } else {
      this.showStop(this.tourIdx);
    }
  }

  private playOutroChat() {
    const outro = document.getElementById('tour-outro') as HTMLDivElement | null;
    const b1 = document.getElementById('outro-b1') as HTMLDivElement | null;
    const b2 = document.getElementById('outro-b2') as HTMLDivElement | null;
    if (!outro || !b1 || !b2) return;

    outro.hidden = false;
    outro.classList.remove('fading');
    b1.classList.remove('show');
    b2.classList.remove('show');

    window.setTimeout(() => {
      b1.classList.add('show');
      foley.playTap(860);
    }, 220);

    window.setTimeout(() => {
      b2.classList.add('show');
      foley.playTap(980);
    }, 1050);

    window.setTimeout(() => {
      outro.classList.add('fading');
    }, 5200);

    window.setTimeout(() => {
      outro.hidden = true;
    }, 5800);
  }

  public endTour(completed = false) {
    this.tourActive = false;
    window.clearInterval(this.typeTimer);
    window.clearTimeout(this.autoTimer);
    this.el.classList.remove('tour-mode', 'visible');
    this.controlsEl.hidden = true;
    document.getElementById('hint-pill')?.classList.remove('hidden');
    this.lastHoverKey = null;
    if (completed) this.playOutroChat();
  }

  /** Called every frame in main.ts animate() — glides cursor in tour mode, or docks bottom-left iMessage tip when exploring */
  public update(dt: number, hoveredKey: string | null, isDeskIdle: boolean) {
    if (!this.enabledFollow) return;

    if (this.tourActive) {
      const damp = 1 - Math.exp(-6.5 * dt);
      this.curX += (this.targetX - this.curX) * damp;
      this.curY += (this.targetY - this.curY) * damp;
      const clampedX = Math.min(Math.max(this.curX, 18), window.innerWidth - 290);
      const clampedY = Math.min(Math.max(this.curY, 18), window.innerHeight - 96);
      this.el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
      return;
    }

    const outro = document.getElementById('tour-outro');
    const outroVisible = outro && !outro.hidden;
    const tip = isDeskIdle && !outroVisible && hoveredKey ? HOVER_TIPS[hoveredKey] ?? null : null;
    if (tip) {
      if (this.lastHoverKey !== hoveredKey) {
        this.lastHoverKey = hoveredKey;
        this.el.hidden = false;
        this.el.classList.add('visible');
        this.typeText(tip);
      }
    } else if (this.lastHoverKey !== null) {
      this.lastHoverKey = null;
      window.clearInterval(this.typeTimer);
      this.el.classList.remove('visible');
    }
  }
}
