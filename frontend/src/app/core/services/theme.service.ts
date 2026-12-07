import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  init() { this.apply((localStorage.getItem('mfb.theme') as 'system' | 'light' | 'dark') ?? 'system'); }
  apply(theme: 'system' | 'light' | 'dark') {
    localStorage.setItem('mfb.theme', theme);
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }
}
