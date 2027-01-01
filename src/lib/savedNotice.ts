// Aviso breve tras guardar en «Cuéntame».
// «Cuéntame» deja aquí el registro recién guardado y vuelve al árbol;
// el árbol lo recoge al recuperar el foco y muestra un aviso discreto.
// Vive solo en memoria mientras la app está abierta: no se guarda nada extra.

import type { PlaceInput, Provenance } from './db';

export type SavedNotice = {
  id: string;
  text: string;
  confirmed: string[];
  proposed: string[];
  provenance: Provenance;
  place: PlaceInput | null;
};

let pending: SavedNotice | null = null;

export function setSavedNotice(notice: SavedNotice) {
  pending = notice;
}

/** Devuelve el aviso pendiente (si lo hay) y lo vacía. */
export function takeSavedNotice(): SavedNotice | null {
  const n = pending;
  pending = null;
  return n;
}

/** Áreas que el árbol enciende por este registro: confirmadas y propuestas. */
export function noticeAreaIds(n: Pick<SavedNotice, 'confirmed' | 'proposed'>): string[] {
  return [...new Set([...n.confirmed, ...n.proposed])];
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1];
}

/** «Guardado en Cuerpo», «Guardado en Movimiento y Escritura» o «Guardado en tu memoria». */
export function savedNoticeLabel(n: Pick<SavedNotice, 'confirmed' | 'proposed'>, shortNames: Record<string, string>): string {
  const names = noticeAreaIds(n).map((id) => shortNames[id] ?? id);
  if (!names.length) return 'Guardado en tu memoria';
  return 'Guardado en ' + joinNames(names);
}
