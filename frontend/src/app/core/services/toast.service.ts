import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly message = signal('');
  private t?: ReturnType<typeof setTimeout>;
  show(msg: string, ms = 2500) {
    this.message.set(msg);
    clearTimeout(this.t);
    this.t = setTimeout(() => this.message.set(''), ms);
  }
}
