import { foley } from './sound';

export class IphoneGmailController {
  private readonly overlay: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly backBtn: HTMLButtonElement;
  private readonly starBtn: HTMLButtonElement;
  private readonly replyBtn: HTMLButtonElement;
  private readonly toastEl: HTMLDivElement;
  private starred = true;
  private toastTimer = 0;

  constructor() {
    this.overlay = document.getElementById('iphone-gmail-overlay') as HTMLDivElement;
    this.closeBtn = document.getElementById('igmail-close') as HTMLButtonElement;
    this.backBtn = document.getElementById('igmail-back') as HTMLButtonElement;
    this.starBtn = document.getElementById('igmail-star') as HTMLButtonElement;
    this.replyBtn = document.getElementById('igmail-reply') as HTMLButtonElement;
    this.toastEl = document.getElementById('igmail-toast') as HTMLDivElement;

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });
    this.closeBtn.addEventListener('click', () => this.close());
    this.backBtn.addEventListener('click', () => this.close());

    this.starBtn.addEventListener('click', () => {
      this.starred = !this.starred;
      this.starBtn.classList.toggle('is-starred', this.starred);
      this.starBtn.textContent = this.starred ? '★' : '☆';
      foley.playTap(this.starred ? 1120 : 760);
      this.showToast(this.starred ? 'Starred in Inbox' : 'Removed star');
    });

    this.replyBtn.addEventListener('click', () => {
      foley.playTap(1040);
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText('katto.jsx@gmail.com').catch(() => {});
      }
      this.showToast('Email copied: katto.jsx@gmail.com ✨');
    });

    this.overlay.querySelectorAll<HTMLAnchorElement>('.igmail-link-card').forEach((card) => {
      card.addEventListener('click', () => foley.playTap(1080));
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen()) {
        e.stopPropagation();
        this.close();
      }
    });
  }

  public isOpen(): boolean {
    return !this.overlay.hidden;
  }

  public open() {
    if (this.isOpen()) return;
    this.overlay.hidden = false;
    foley.playTap(1140);
    requestAnimationFrame(() => this.overlay.classList.add('open'));
  }

  public close() {
    if (!this.isOpen()) return;
    foley.playTap(720);
    this.overlay.classList.remove('open');
    window.setTimeout(() => {
      this.overlay.hidden = true;
    }, 240);
  }

  private showToast(msg: string) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show');
    }, 2200);
  }
}
