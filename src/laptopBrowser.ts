import * as THREE from 'three';
import { foley } from './sound';

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  displayUrl?: string;
  externalUrl?: string;
  dotColor: string;
  embeddable: boolean;
  mobileMockup?: boolean;
  mobileDesc?: string;
}

export const CHROME_TABS: BrowserTab[] = [
  // Exact curated project order requested by Catherine
  { id: 'kattojsx', title: 'Katto.jsx', url: 'https://kattojsx.vercel.app/', dotColor: '#dc2626', embeddable: true },
  { id: 'tunaeye', title: 'TunaEye', url: 'https://kiosktunaeye.vercel.app/', dotColor: '#f59e0b', embeddable: false },
  { id: 'cetso', title: 'CETSO Voting', url: 'https://cetsoelections2026.vercel.app/', dotColor: '#ef4444', embeddable: true },
  { id: 'secretsanta', title: 'Secret Santa', url: 'https://itscetxmas.vercel.app/', dotColor: '#f43f5e', embeddable: true },
  { id: 'prepcit', title: 'PrepCIT', url: 'https://prepcit-2026.netlify.app/', dotColor: '#22c55e', embeddable: false },
  { id: 'cdshow', title: 'cdAlbumShow', url: 'https://cdshow.vercel.app/', dotColor: '#ec4899', embeddable: true },
  { id: 'flipkard', title: 'FlipKard', url: 'https://flipkardio.vercel.app/', dotColor: '#f97316', embeddable: true },
  { id: 'crosscert', title: 'CROSSCERT', url: 'https://crosscert.vercel.app/', dotColor: '#3b82f6', embeddable: true },
  { id: 'geepos', title: 'GEE POS', url: 'https://grfxpos.vercel.app/', dotColor: '#06b6d4', embeddable: true },
  {
    id: 'kiesis',
    title: 'Kiesis',
    url: '/projects/kiesis/index.html',
    displayUrl: 'github.com/katto-1204/kiesis',
    externalUrl: 'https://github.com/katto-1204/kiesis',
    dotColor: '#a855f7',
    embeddable: true,
  },
  {
    id: 'ggx',
    title: 'GGX',
    url: 'https://quepon.vercel.app/',
    dotColor: '#ef4444',
    embeddable: true,
    mobileMockup: true,
    mobileDesc: 'QUEPON — GGX Command System mobile-first web app previewed live in an iPhone 16 Pro frame.',
  },
  {
    id: 'dormed',
    title: 'U Are Dormed',
    url: 'https://u-are-dormed.vercel.app/',
    dotColor: '#10b981',
    embeddable: true,
    mobileMockup: true,
    mobileDesc: 'Dorm rentals, room discovery & tenant management previewed live in an iPhone 16 Pro frame.',
  },
  { id: 'tuncam', title: 'TunCam', url: 'https://tuncam.vercel.app/', dotColor: '#eab308', embeddable: true },

  // Additional shipped projects + Resume PDF (opened via USB Drive!)
  { id: 'archive', title: 'HCDC Archive', url: 'https://iarchivehcdc.vercel.app/', dotColor: '#a855f7', embeddable: true },
  { id: 'msps', title: 'HCDC-MSPS', url: 'https://hcdcmsps.vercel.app/', dotColor: '#14b8a6', embeddable: true },
  { id: 'identicard', title: 'identicARd', url: 'https://identicard106.vercel.app/', dotColor: '#8b5cf6', embeddable: true },
  {
    id: 'resume',
    title: 'Resume.pdf',
    url: '/docs/Catherine-Arnado-Resume-Clean.pdf',
    displayUrl: 'usb://KATTO-CV/Catherine-Arnado-Resume-Clean.pdf',
    dotColor: '#dc2626',
    embeddable: true,
  },
];

const LOGICAL_W = 1280;
const LOGICAL_H = 820;

function solveHomographyMatrix3d(
  w: number,
  h: number,
  tl: [number, number],
  tr: [number, number],
  bl: [number, number],
  br: [number, number]
): string {
  const src: [number, number][] = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ];
  const dst: [number, number][] = [tl, tr, bl, br];

  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [X, Y] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y, X]);
    A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y, Y]);
  }

  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let r = col + 1; r < 8; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    }
    [A[col], A[pivot]] = [A[pivot], A[col]];
    const div = A[col][col] || 1e-12;
    for (let c = col; c <= 8; c++) A[col][c] /= div;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let c = col; c <= 8; c++) A[r][c] -= factor * A[col][c];
    }
  }

  const [a, b, c, d, e, f, g, hVal] = A.map((row) => row[8]);
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${hVal},0,0,1,0,${c},${f},0,1)`;
}

export class LaptopChromeController {
  private container: HTMLDivElement;
  private viewportEl: HTMLDivElement;
  private msimTitle: HTMLHeadingElement;
  private msimDesc: HTMLParagraphElement;
  private tabsRow: HTMLDivElement;
  private urlText: HTMLSpanElement;
  private openExtLink: HTMLAnchorElement;
  private reloadBtn: HTMLButtonElement;
  private scrollLeftBtn: HTMLButtonElement;
  private scrollRightBtn: HTMLButtonElement;
  private iframe: HTMLIFrameElement;
  private siteLoader: HTMLDivElement;
  private cslTitle: HTMLHeadingElement;
  private cslUrl: HTMLSpanElement;
  private cslStatus: HTMLSpanElement;
  private loadingBar: HTMLDivElement;
  private statusTimer: number | null = null;
  private safetyTimer: number | null = null;

  private activeTabId: string = CHROME_TABS[0].id;
  private hasLoadedOnce = false;
  private isVisible = false;

  private corners = [
    new THREE.Vector3(-2.21, 1.41, 0),
    new THREE.Vector3(2.21, 1.41, 0),
    new THREE.Vector3(-2.21, -1.41, 0),
    new THREE.Vector3(2.21, -1.41, 0),
  ];
  private tmp = new THREE.Vector3();
  private tmpCenter = new THREE.Vector3();
  private tmpNormal = new THREE.Vector3();
  private tmpToCam = new THREE.Vector3();

  constructor() {
    this.container = document.getElementById('laptop-browser') as HTMLDivElement;
    this.viewportEl = document.getElementById('chrome-viewport') as HTMLDivElement;
    this.msimTitle = document.getElementById('msim-title') as HTMLHeadingElement;
    this.msimDesc = document.getElementById('msim-desc') as HTMLParagraphElement;
    this.tabsRow = document.getElementById('chrome-tabs') as HTMLDivElement;
    this.urlText = document.getElementById('chrome-url') as HTMLSpanElement;
    this.openExtLink = document.getElementById('chrome-open-ext') as HTMLAnchorElement;
    this.reloadBtn = document.getElementById('chrome-reload') as HTMLButtonElement;
    this.scrollLeftBtn = document.getElementById('tabs-scroll-left') as HTMLButtonElement;
    this.scrollRightBtn = document.getElementById('tabs-scroll-right') as HTMLButtonElement;
    this.iframe = document.getElementById('chrome-iframe') as HTMLIFrameElement;
    this.siteLoader = document.getElementById('chrome-site-loader') as HTMLDivElement;
    this.cslTitle = document.getElementById('csl-title') as HTMLHeadingElement;
    this.cslUrl = document.getElementById('csl-url') as HTMLSpanElement;
    this.cslStatus = document.getElementById('csl-status') as HTMLSpanElement;
    this.loadingBar = document.getElementById('chrome-loading-bar') as HTMLDivElement;

    this.container.style.width = `${LOGICAL_W}px`;
    this.container.style.height = `${LOGICAL_H}px`;

    this.renderTabs();

    this.reloadBtn.addEventListener('click', () => {
      foley.playTap(980);
      this.selectTab(this.activeTabId);
    });

    this.scrollLeftBtn?.addEventListener('click', () => {
      this.tabsRow.scrollBy({ left: -260, behavior: 'smooth' });
    });
    this.scrollRightBtn?.addEventListener('click', () => {
      this.tabsRow.scrollBy({ left: 260, behavior: 'smooth' });
    });

    // Horizontal wheel scrolling across all Chrome tabs
    this.tabsRow.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          this.tabsRow.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );

    this.iframe.addEventListener('load', () => {
      this.finishLoading();
    });
  }

  private finishLoading() {
    this.loadingBar.classList.remove('loading');
    if (this.statusTimer) {
      window.clearInterval(this.statusTimer);
      this.statusTimer = null;
    }
    if (this.safetyTimer) {
      window.clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    this.cslStatus.textContent = 'READY // ONLINE';
    window.setTimeout(() => {
      this.siteLoader.classList.remove('active');
    }, 200);
  }

  private renderTabs() {
    this.tabsRow.innerHTML = '';
    CHROME_TABS.forEach((tab) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chrome-tab${tab.id === this.activeTabId ? ' active' : ''}`;
      const badge = !tab.embeddable
        ? ' <span style="opacity:0.65;font-size:11px">↗</span>'
        : tab.mobileMockup
          ? ' <span style="opacity:0.75;font-size:11px">📱</span>'
          : '';
      btn.innerHTML = `<span class="tab-dot" style="background:${tab.dotColor}"></span><span class="tab-title">${tab.title}${badge}</span>`;
      btn.addEventListener('click', () => {
        foley.playTap(1060);
        // Frame-restricted hosts (TunaEye, PrepCIT, Kiesis) open directly in a new tab immediately!
        if (!tab.embeddable) {
          window.open(tab.url, '_blank', 'noopener,noreferrer');
          return;
        }
        if (this.activeTabId === tab.id) return;
        this.selectTab(tab.id);
        btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
      });
      this.tabsRow.appendChild(btn);
    });
  }

  public selectTab(id: string) {
    const tab = CHROME_TABS.find((t) => t.id === id) ?? CHROME_TABS[0];
    if (!tab.embeddable) {
      window.open(tab.url, '_blank', 'noopener,noreferrer');
      return;
    }

    this.activeTabId = tab.id;
    const shownUrl = tab.displayUrl ?? tab.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    this.urlText.textContent = shownUrl;
    this.openExtLink.href = tab.externalUrl ?? tab.url;
    this.renderTabs();

    // Toggle iPhone 16 Pro Mobile Device Simulator mode for mobile-first apps (GGX & U Are Dormed)
    const isMobile = Boolean(tab.mobileMockup);
    this.viewportEl.classList.toggle('mobile-mode', isMobile);
    this.viewportEl.style.setProperty('--tab-accent', tab.dotColor);
    if (isMobile) {
      this.msimTitle.textContent = tab.title;
      this.msimDesc.textContent =
        tab.mobileDesc ?? 'Mobile-first live preview rendered inside an iPhone 16 Pro viewport.';
    }

    this.iframe.hidden = false;
    this.loadingBar.classList.add('loading');

    // Show dynamic accent-matched loading screen while iframe connects & hydrates
    this.siteLoader.style.setProperty('--tab-accent', tab.dotColor);
    this.cslTitle.textContent = tab.title;
    this.cslUrl.textContent = shownUrl;
    const phases = ['RESOLVING EDGE HOST...', 'LOADING INTERFACE...', 'HYDRATING LIVE APP...'];
    let phaseIdx = 0;
    this.cslStatus.textContent = phases[0];
    if (this.statusTimer) window.clearInterval(this.statusTimer);
    this.statusTimer = window.setInterval(() => {
      phaseIdx = (phaseIdx + 1) % phases.length;
      this.cslStatus.textContent = phases[phaseIdx];
    }, 650);

    // Guarantee loader never stays stuck even if a slow external socket delays window.load
    if (this.safetyTimer) window.clearTimeout(this.safetyTimer);
    this.safetyTimer = window.setTimeout(() => {
      this.finishLoading();
    }, 3400);

    this.siteLoader.classList.add('active');
    this.iframe.src = tab.url;
  }

  public setOpen(open: boolean) {
    if (open && !this.hasLoadedOnce) {
      this.hasLoadedOnce = true;
      this.selectTab(this.activeTabId);
    }
    if (this.isVisible !== open) {
      this.isVisible = open;
      this.container.classList.toggle('visible', open);
    }
  }

  public syncToMesh(screenMesh: THREE.Mesh, camera: THREE.Camera) {
    if (!this.isVisible) return;

    screenMesh.updateWorldMatrix(true, false);

    // 3D Backface culling: hide HTML Chrome overlay when user orbits behind the laptop lid!
    this.tmpCenter.set(0, 0, 0).applyMatrix4(screenMesh.matrixWorld);
    this.tmpNormal.set(0, 0, 1).transformDirection(screenMesh.matrixWorld).normalize();
    this.tmpToCam.subVectors(camera.position, this.tmpCenter).normalize();
    if (this.tmpNormal.dot(this.tmpToCam) <= 0.06) {
      this.container.style.visibility = 'hidden';
      this.container.style.pointerEvents = 'none';
      return;
    }
    this.container.style.visibility = '';
    this.container.style.pointerEvents = '';

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const projected: [number, number][] = this.corners.map((c) => {
      this.tmp.copy(c).applyMatrix4(screenMesh.matrixWorld).project(camera);
      return [(this.tmp.x * 0.5 + 0.5) * vw, (-this.tmp.y * 0.5 + 0.5) * vh];
    });

    const [p0, p1, p2, p3] = projected;
    const isP0Top = p0[1] < p2[1];
    const topPair = isP0Top ? [p0, p1] : [p2, p3];
    const botPair = isP0Top ? [p2, p3] : [p0, p1];

    const tl = topPair[0][0] < topPair[1][0] ? topPair[0] : topPair[1];
    const tr = topPair[0][0] < topPair[1][0] ? topPair[1] : topPair[0];
    const bl = botPair[0][0] < botPair[1][0] ? botPair[0] : botPair[1];
    const br = botPair[0][0] < botPair[1][0] ? botPair[1] : botPair[0];

    this.container.style.transform = solveHomographyMatrix3d(LOGICAL_W, LOGICAL_H, tl, tr, bl, br);
  }
}
