import { DEFAULT_DESIGN } from '../physics/presets';
import type { AirMantaDesign } from '../types/airmanta';

export function encodeDesign(design: AirMantaDesign): string {
  try {
    const json = JSON.stringify(design);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeDesign(code: string): AirMantaDesign | null {
  try {
    const trimmed = code.trim();
    if (!trimmed) return null;
    const base64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const bin = atob(base64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<AirMantaDesign>;
    if (!parsed || typeof parsed !== 'object') return null;

    return {
      name: typeof parsed.name === 'string' ? parsed.name : DEFAULT_DESIGN.name,
      envelope: { ...DEFAULT_DESIGN.envelope, ...(parsed.envelope ?? {}) },
      structure: { ...DEFAULT_DESIGN.structure, ...(parsed.structure ?? {}) },
      alimenter: { ...DEFAULT_DESIGN.alimenter, ...(parsed.alimenter ?? {}) },
      distribuer: { ...DEFAULT_DESIGN.distribuer, ...(parsed.distribuer ?? {}) },
      convertir: { ...DEFAULT_DESIGN.convertir, ...(parsed.convertir ?? {}) },
      transmettre: { ...DEFAULT_DESIGN.transmettre, ...(parsed.transmettre ?? {}) },
      env: { ...DEFAULT_DESIGN.env, ...(parsed.env ?? {}) },
    };
  } catch {
    return null;
  }
}
