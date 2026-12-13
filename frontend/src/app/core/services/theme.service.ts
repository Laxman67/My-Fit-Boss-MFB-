import { Injectable } from '@angular/core';

export type Theme = 'system' | 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private media?: MediaQueryList;

  init() {
    this.media = window.matchMedia('(prefers-color-scheme: dark)');
    this.media.addEventListener('change', () => {
      if (this.current() === 'system') this.apply('system', false);
    });
    this.apply(this.current(), false);
  }

  current(): Theme {
    return (localStorage.getItem('mfb.theme') as Theme) ?? 'system';
  }

  apply(theme: Theme, persist = true) {
    if (persist) localStorage.setItem('mfb.theme', theme);
    const dark = theme === 'dark' || (theme === 'system' && !!this.media?.matches);
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }
}
