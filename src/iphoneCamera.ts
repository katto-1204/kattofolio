import { foley } from './sound';

type FilterPreset = {
  id: string;
  label: string;
  css: string;
};

const FILTERS: FilterPreset[] = [
  { id: 'orig', label: 'Original', css: 'none' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.45) contrast(1.08)' },
  { id: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.28) brightness(0.96)' },
  { id: 'warm', label: 'Warm', css: 'sepia(0.28) saturate(1.25) brightness(1.04)' },
  { id: 'cyber', label: 'Crimson', css: 'contrast(1.18) saturate(1.35) hue-rotate(-14deg)' },
];

export class IphoneCameraController {
  private readonly overlay: HTMLDivElement;
  private readonly video: HTMLVideoElement;
  private readonly fallback: HTMLDivElement;
  private readonly flashEl: HTMLDivElement;
  private readonly gridEl: HTMLDivElement;
  private readonly focusBox: HTMLDivElement;
  private readonly thumbImg: HTMLImageElement;
  private readonly thumbBtn: HTMLButtonElement;
  private readonly shutterBtn: HTMLButtonElement;
  private readonly flipBtn: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly gridBtn: HTMLButtonElement;
  private readonly mirrorBtn: HTMLButtonElement;
  private readonly flashBtn: HTMLButtonElement;
  private readonly filterBar: HTMLDivElement;
  private readonly zoomBtns: NodeListOf<HTMLButtonElement>;
  private readonly modeBtns: NodeListOf<HTMLButtonElement>;
  private readonly vfWrap: HTMLDivElement;

  private stream: MediaStream | null = null;
  private facingMode: 'user' | 'environment' = 'user';
  private mirrored = true;
  private gridOn = true;
  private flashOn = false;
  private zoomLevel = 1;
  private filterIdx = 0;
  private mode: 'photo' | 'portrait' | 'square' = 'photo';
  private lastShotUrl: string | null = null;

  constructor() {
    this.overlay = document.getElementById('iphone-camera-overlay') as HTMLDivElement;
    this.video = document.getElementById('icam-video') as HTMLVideoElement;
    this.fallback = document.getElementById('icam-fallback') as HTMLDivElement;
    this.flashEl = document.getElementById('icam-flash') as HTMLDivElement;
    this.gridEl = document.getElementById('icam-grid') as HTMLDivElement;
    this.focusBox = document.getElementById('icam-focus') as HTMLDivElement;
    this.thumbImg = document.getElementById('icam-thumb-img') as HTMLImageElement;
    this.thumbBtn = document.getElementById('icam-thumb-btn') as HTMLButtonElement;
    this.shutterBtn = document.getElementById('icam-shutter') as HTMLButtonElement;
    this.flipBtn = document.getElementById('icam-flip') as HTMLButtonElement;
    this.closeBtn = document.getElementById('icam-close') as HTMLButtonElement;
    this.retryBtn = document.getElementById('icam-retry') as HTMLButtonElement;
    this.gridBtn = document.getElementById('icam-grid-btn') as HTMLButtonElement;
    this.mirrorBtn = document.getElementById('icam-mirror-btn') as HTMLButtonElement;
    this.flashBtn = document.getElementById('icam-flash-btn') as HTMLButtonElement;
    this.filterBar = document.getElementById('icam-filters') as HTMLDivElement;
    this.vfWrap = document.getElementById('icam-vf') as HTMLDivElement;
    this.zoomBtns = this.overlay.querySelectorAll<HTMLButtonElement>('[data-zoom]');
    this.modeBtns = this.overlay.querySelectorAll<HTMLButtonElement>('[data-mode]');

    this.buildFilters();
    this.bindEvents();
    this.applyViewfinderStyle();
  }

  private buildFilters() {
    this.filterBar.innerHTML = '';
    FILTERS.forEach((f, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'icam-filter-chip' + (idx === 0 ? ' active' : '');
      b.textContent = f.label;
      b.addEventListener('click', () => {
        this.filterIdx = idx;
        foley.playTap(960);
        this.filterBar.querySelectorAll('.icam-filter-chip').forEach((el, i) => {
          el.classList.toggle('active', i === idx);
        });
        this.applyViewfinderStyle();
      });
      this.filterBar.appendChild(b);
    });
  }

  private bindEvents() {
    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
    this.closeBtn.addEventListener('click', () => this.close());
    this.retryBtn.addEventListener('click', () => this.startStream());

    this.gridBtn.addEventListener('click', () => {
      this.gridOn = !this.gridOn;
      this.gridBtn.classList.toggle('active', this.gridOn);
      this.gridEl.hidden = !this.gridOn;
      foley.playTap(900);
    });

    this.mirrorBtn.addEventListener('click', () => {
      this.mirrored = !this.mirrored;
      this.mirrorBtn.classList.toggle('active', this.mirrored);
      this.applyViewfinderStyle();
      foley.playTap(920);
    });

    this.flashBtn.addEventListener('click', () => {
      this.flashOn = !this.flashOn;
      this.flashBtn.classList.toggle('active', this.flashOn);
      this.flashBtn.textContent = this.flashOn ? '⚡ ON' : '⚡ OFF';
      foley.playTap(980);
    });

    this.zoomBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.zoomLevel = Number(btn.dataset.zoom || 1);
        this.zoomBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.applyViewfinderStyle();
        foley.playTap(1040);
      });
    });

    this.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.mode = (btn.dataset.mode as 'photo' | 'portrait' | 'square') || 'photo';
        this.modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.vfWrap.classList.toggle('mode-square', this.mode === 'square');
        this.vfWrap.classList.toggle('mode-portrait', this.mode === 'portrait');
        foley.playTap(940);
      });
    });

    // Tap-to-focus yellow iOS square inside viewfinder
    this.vfWrap.addEventListener('click', (e) => {
      const rect = this.vfWrap.getBoundingClientRect();
      this.focusBox.style.left = `${e.clientX - rect.left}px`;
      this.focusBox.style.top = `${e.clientY - rect.top}px`;
      this.focusBox.classList.remove('pulse');
      void this.focusBox.offsetWidth;
      this.focusBox.classList.add('pulse');
      foley.playTap(1180);
    });

    this.flipBtn.addEventListener('click', () => {
      this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';
      this.mirrored = this.facingMode === 'user';
      this.mirrorBtn.classList.toggle('active', this.mirrored);
      foley.playTap(860);
      this.startStream();
    });

    this.shutterBtn.addEventListener('click', () => this.capturePhoto());

    this.thumbBtn.addEventListener('click', () => {
      if (!this.lastShotUrl) return;
      const a = document.createElement('a');
      a.href = this.lastShotUrl;
      a.download = `katto-iphone-shot-${Date.now()}.png`;
      a.click();
      foley.playTap(1100);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.overlay.hidden) this.close();
    });
  }

  private applyViewfinderStyle() {
    const scaleX = (this.mirrored ? -1 : 1) * this.zoomLevel;
    const scaleY = this.zoomLevel;
    this.video.style.transform = `scale(${scaleX}, ${scaleY})`;
    this.video.style.filter = FILTERS[this.filterIdx].css;
  }

  private async startStream() {
    this.stopStream();
    this.fallback.hidden = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: this.facingMode,
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();
      this.applyViewfinderStyle();
    } catch {
      this.fallback.hidden = false;
    }
  }

  private stopStream() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.video.srcObject = null;
  }

  private capturePhoto() {
    foley.playTap(1420);
    this.flashEl.classList.remove('fire');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('fire');

    if (!this.video.videoWidth || !this.video.videoHeight) return;

    const canvas = document.createElement('canvas');
    const vw = this.video.videoWidth;
    const vh = this.video.videoHeight;
    if (this.mode === 'square') {
      const s = Math.min(vw, vh);
      canvas.width = s;
      canvas.height = s;
    } else {
      canvas.width = vw;
      canvas.height = vh;
    }
    const ctx = canvas.getContext('2d')!;
    ctx.filter = FILTERS[this.filterIdx].css;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale((this.mirrored ? -1 : 1) * this.zoomLevel, this.zoomLevel);
    ctx.drawImage(this.video, -vw / 2, -vh / 2, vw, vh);

    this.lastShotUrl = canvas.toDataURL('image/png');
    this.thumbImg.src = this.lastShotUrl;
    this.thumbBtn.classList.add('has-shot');
  }

  public isOpen(): boolean {
    return !this.overlay.hidden;
  }

  public open() {
    this.overlay.hidden = false;
    requestAnimationFrame(() => this.overlay.classList.add('open'));
    this.startStream();
  }

  public close() {
    this.stopStream();
    this.overlay.classList.remove('open');
    window.setTimeout(() => {
      this.overlay.hidden = true;
    }, 240);
  }
}
