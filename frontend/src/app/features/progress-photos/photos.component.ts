import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCamera,
  lucideCheck,
  lucideImage,
  lucideTrash2,
  lucideUpload,
  lucideX,
} from '@ng-icons/lucide';
import { firstValueFrom } from 'rxjs';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { Photo } from '../../core/models';
import { API_BASE, ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { errMsg, localDate } from '../../core/services/util';

/** Downscale large phone photos so uploads stay small and under the server's 8 MB limit. */
async function downscale(file: File, maxEdge = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process image'))), 'image/jpeg', 0.85));
}

@Component({
  selector: 'app-photos',
  imports: [FormsModule, NgIcon, HlmButton, HlmInput, HlmLabel, ...HlmCardImports, ...HlmSelectImports],
  providers: [provideIcons({ lucideCamera, lucideImage, lucideUpload, lucideTrash2, lucideX, lucideCheck })],
  template: `
    <div class="space-y-6">
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-[0.25em] text-primary">Progress</p>
        <h1 class="text-3xl font-black tracking-tight sm:text-4xl">Transformation photos</h1>
        <p class="text-muted-foreground">Private to your account and shown through short-lived links.</p>
      </header>

      @if (error()) {
        <p class="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {{ error() }}
        </p>
      }

      <section hlmCard>
        <div hlmCardHeader>
          <h2 hlmCardTitle class="flex items-center gap-2">
            <ng-icon name="lucideImage" class="text-[18px] text-primary" /> Weekly photo
          </h2>
          <p hlmCardDescription>Take a fresh one in the same light and pose.</p>
        </div>
        <div hlmCardContent class="space-y-4">
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-2">
              <label hlmLabel for="pd">Date</label>
              <input hlmInput id="pd" type="date" [max]="today" [(ngModel)]="date" class="h-10" />
            </div>
            <div class="space-y-2">
              <label hlmLabel for="pp">Pose</label>
              <hlm-select [(ngModel)]="pose" class="w-full">
                <hlm-select-trigger class="w-full">
                  <hlm-select-value placeholder="Pose" />
                </hlm-select-trigger>
                <hlm-select-content *hlmSelectPortal>
                  <hlm-select-item value="front">Front</hlm-select-item>
                  <hlm-select-item value="side">Side</hlm-select-item>
                  <hlm-select-item value="back">Back</hlm-select-item>
                </hlm-select-content>
              </hlm-select>
            </div>
          </div>

          <input #fileInput type="file" accept="image/*" capture="environment" (change)="upload($event)" class="hidden" />
          <button hlmBtn class="w-full" (click)="fileInput.click()" [disabled]="busy()">
            <ng-icon [name]="busy() ? 'lucideUpload' : 'lucideCamera'" class="text-[17px]" />
            {{ busy() ? 'Uploading…' : 'Take or choose photo' }}
          </button>
        </div>
      </section>

      @if (cmp().length === 2) {
        <section hlmCard>
          <div hlmCardHeader>
            <div class="flex items-center justify-between">
              <h2 hlmCardTitle>Compare</h2>
              <button hlmBtn size="sm" variant="ghost" (click)="cmp.set([])">
                <ng-icon name="lucideX" class="text-[15px]" /> Close
              </button>
            </div>
          </div>
          <div hlmCardContent>
            <div class="grid grid-cols-2 gap-3">
              @for (p of cmp(); track p.id) {
                <figure class="m-0">
                  <img class="aspect-[3/4] w-full rounded-lg object-cover" [src]="src(p)" [alt]="p.pose + ' photo from ' + p.date" />
                  <figcaption class="mt-1 text-center text-xs text-muted-foreground">{{ p.date }}</figcaption>
                </figure>
              }
            </div>
          </div>
        </section>
      } @else if (cmp().length === 1) {
        <p class="text-sm text-muted-foreground">Pick one more photo to compare.</p>
      }

      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        @for (p of photos(); track p.id) {
          <figure class="group m-0 overflow-hidden rounded-xl border bg-card">
            <div class="relative">
              <img class="aspect-[3/4] w-full object-cover" [src]="src(p)" [alt]="p.pose + ' photo from ' + p.date" loading="lazy" />
              <button
                hlmBtn
                size="icon-sm"
                variant="destructive"
                class="absolute right-2 top-2 opacity-90"
                (click)="remove(p)"
                aria-label="Delete photo"
              >
                <ng-icon name="lucideTrash2" class="text-[15px]" />
              </button>
              @if (isPicked(p)) {
                <span class="absolute left-2 top-2 grid size-7 place-items-center rounded-full bg-primary text-primary-foreground">
                  <ng-icon name="lucideCheck" class="text-[15px]" />
                </span>
              }
            </div>
            <figcaption class="space-y-2 p-2">
              <p class="text-xs text-muted-foreground">{{ p.date }} · {{ p.pose }}</p>
              <button hlmBtn size="sm" class="w-full" [variant]="isPicked(p) ? 'default' : 'outline'" (click)="pick(p)">
                {{ isPicked(p) ? 'Selected' : 'Compare' }}
              </button>
            </figcaption>
          </figure>
        } @empty {
          <div class="col-span-full rounded-xl border border-dashed p-10 text-center">
            <span class="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
              <ng-icon name="lucideCamera" class="text-[24px]" />
            </span>
            <p class="mt-3 font-semibold">No photos yet</p>
            <p class="text-sm text-muted-foreground">Add your first one above.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class PhotosComponent implements OnInit {
  private api = inject(ApiService);
  private http = inject(HttpClient);
  private toast = inject(ToastService);
  today = localDate();
  date = this.today;
  pose = 'front';
  photos = signal<Photo[]>([]);
  cmp = signal<Photo[]>([]);
  error = signal('');
  busy = signal(false);
  async ngOnInit() {
    await this.load();
  }
  private async load() {
    try {
      this.photos.set(await this.api.get<Photo[]>('/progress-photos'));
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
  src(p: Photo) {
    return p.url.startsWith('/api/') ? p.url : API_BASE + p.url;
  }
  isPicked(p: Photo) {
    return this.cmp().some((x) => x.id === p.id);
  }
  pick(p: Photo) {
    this.cmp.update((c) => (this.isPicked(p) ? c.filter((x) => x.id !== p.id) : [...c, p].slice(-2)));
  }
  async upload(ev: Event) {
    const input = ev.target as HTMLInputElement,
      file = input.files?.[0];
    if (!file) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const blob = await downscale(file);
      const fd = new FormData();
      fd.set('date', this.date);
      fd.set('pose', this.pose);
      fd.set('photo', blob, 'photo.jpg');
      await firstValueFrom(this.http.post(`${API_BASE}/progress-photos`, fd));
      this.toast.show('Photo saved');
      await this.load();
    } catch (e) {
      this.error.set(errMsg(e));
    } finally {
      this.busy.set(false);
      input.value = '';
    }
  }
  async remove(p: Photo) {
    if (!confirm('Delete this photo permanently?')) return;
    try {
      await this.api.delete(`/progress-photos/${p.id}`);
      this.cmp.update((c) => c.filter((x) => x.id !== p.id));
      await this.load();
    } catch (e) {
      this.error.set(errMsg(e));
    }
  }
}
