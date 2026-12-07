import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export const API_BASE = '/api/v1';

type Params = Record<string, string | number | boolean | undefined>;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  url(path: string): string { return path.startsWith('/api/') ? path : API_BASE + path; }

  private params(p?: Params): HttpParams {
    let hp = new HttpParams();
    for (const [k, v] of Object.entries(p ?? {})) if (v !== undefined) hp = hp.set(k, String(v));
    return hp;
  }

  get<T>(path: string, params?: Params): Promise<T> {
    return firstValueFrom(this.http.get<T>(this.url(path), { params: this.params(params) }));
  }
  post<T>(path: string, body: unknown = {}, params?: Params): Promise<T> {
    return firstValueFrom(this.http.post<T>(this.url(path), body, { params: this.params(params) }));
  }
  put<T>(path: string, body: unknown): Promise<T> { return firstValueFrom(this.http.put<T>(this.url(path), body)); }
  patch<T>(path: string, body: unknown): Promise<T> { return firstValueFrom(this.http.patch<T>(this.url(path), body)); }
  delete(path: string): Promise<unknown> { return firstValueFrom(this.http.delete(this.url(path))); }
  blob(path: string): Promise<Blob> { return firstValueFrom(this.http.get(this.url(path), { responseType: 'blob' })); }
}
