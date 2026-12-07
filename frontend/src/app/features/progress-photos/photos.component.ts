import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Photo } from '../../core/models';
import { API_BASE, ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, localDate } from '../../core/services/util';

/** Downscale large phone photos so uploads stay small and under the server's 8 MB limit. */
async function downscale(file: File, maxEdge = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process image'))), 'image/jpeg', 0.85));
}

@Component({
  selector: 'app-photos',
  imports: [FormsModule],
  template: `
    <h1>Transformation photos</h1>
    <p class="muted">Private to your account. Stored securely and shown through short-lived links.</p>
    @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
    <section class="card">
      <h2>Weekly photo</h2>
      <div class="grid2">
        <div><label for="pd">Date</label><input id="pd" type="date" [max]="today" [(ngModel)]="date"></div>
        <div><label for="pp">Pose</label><select id="pp" [(ngModel)]="pose"><option value="front">Front</option><option value="side">Side</option><option value="back">Back</option></select></div>
      </div>
      <label for="pf" class="btn primary block" style="margin-top:.7rem">{{ busy() ? 'Uploading…' : '📸 Take or choose photo' }}</label>
      <input id="pf" class="sr" type="file" accept="image/*" capture="environment" (change)="upload($event)" [disabled]="busy()">
    </section>

    @if (cmp().length === 2) {
      <section class="card"><div class="row between"><h2 style="margin:0">Compare</h2><button class="small" (click)="cmp.set([])">Close</button></div>
        <div class="grid2" style="margin-top:.6rem">@for (p of cmp(); track p.id) { <figure style="margin:0"><img class="photo" [src]="src(p)" [alt]="p.pose + ' photo from ' + p.date"><figcaption class="muted center">{{ p.date }}</figcaption></figure> }</div>
      </section>
    } @else if (cmp().length === 1) { <p class="muted">Pick one more photo to compare.</p> }

    <div class="grid2">
      @for (p of photos(); track p.id) {
        <figure class="card" style="margin:0 0 .9rem;padding:.5rem">
          <img class="photo" [src]="src(p)" [alt]="p.pose + ' photo from ' + p.date" loading="lazy">
          <figcaption class="row between" style="margin-top:.4rem"><span class="muted">{{ p.date }} · {{ p.pose }}</span></figcaption>
          <div class="row"><button class="small grow" [class.primary]="isPicked(p)" (click)="pick(p)">{{ isPicked(p) ? 'Selected' : 'Compare' }}</button><button class="small danger" (click)="remove(p)" aria-label="Delete photo">✕</button></div>
        </figure>
      } @empty { <p class="muted">No photos yet. Add your first one above.</p> }
    </div>
  `,
})
export class PhotosComponent implements OnInit {
  private api = inject(ApiService);
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  today = localDate(); date = this.today; pose = 'front';
  photos = signal<Photo[]>([]); cmp = signal<Photo[]>([]); error = signal(''); busy = signal(false);
  async ngOnInit() { await this.load(); }
  private async load() { try { this.photos.set(await this.api.get<Photo[]>('/progress-photos')); } catch (e) { this.error.set(errMsg(e)); } }
  src(p: Photo) { return p.url.startsWith('/api/') ? p.url : API_BASE + p.url; }
  isPicked(p: Photo) { return this.cmp().some((x) => x.id === p.id); }
  pick(p: Photo) { this.cmp.update((c) => (this.isPicked(p) ? c.filter((x) => x.id !== p.id) : [...c, p].slice(-2))); }
  async upload(ev: Event) {
    const input = ev.target as HTMLInputElement, file = input.files?.[0];
    if (!file) return;
    this.busy.set(true); this.error.set('');
    try {
      const blob = await downscale(file);
      const fd = new FormData();
      fd.set('date', this.date); fd.set('pose', this.pose); fd.set('photo', blob, 'photo.jpg');
      await firstValueFrom(this.http.post(`${API_BASE}/progress-photos`, fd));
      this.toast.show('Photo saved'); await this.load();
    } catch (e) { this.error.set(errMsg(e)); }
    finally { this.busy.set(false); input.value = ''; }
  }
  async remove(p: Photo) {
    if (!confirm('Delete this photo permanently?')) return;
    try { await this.api.delete(`/progress-photos/${p.id}`); this.cmp.update((c) => c.filter((x) => x.id !== p.id)); await this.load(); } catch (e) { this.error.set(errMsg(e)); }
  }
}
