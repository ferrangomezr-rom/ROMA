// Estado del árbol vivo de ROMA. Todo se calcula en el móvil a partir de los registros.
// Sin red, sin IA. No hay puntuaciones: solo un brillo por rama entre 0 y 1.

import type { Entry, StoredMemory } from './db';
import { localDateOf } from './dates';

export const DAY_MS = 24 * 60 * 60 * 1000;
/** Días con brillo pleno tras el último registro del área. */
export const FULL_DAYS = 7;
/** Días tras los que la rama vuelve a estar del todo apagada (plateado tenue). */
export const FADE_DAYS = 21;
/** Una propuesta sin confirmar brilla algo menos que un área confirmada. */
export const PROPOSED_WEIGHT = 0.7;
/** Horas tras un registro durante las que la punta muestra un brote. */
export const SPROUT_HOURS = 48;

/**
 * Una señal de vida de un área. Hoy vienen del Diario (confirmadas o propuestas).
 * Más adelante podrán venir del reloj u otras fuentes (source: 'watch', ...),
 * sin cambiar el cálculo del brillo.
 */
export type AreaSignal = {
  areaId: string;
  at: string; // ISO
  weight: number; // 0..1
  source: 'journal' | 'journal-proposed' | 'map' | string;
  entryId?: string;
};

export type BranchState = {
  areaId: string;
  /** 0 = apagada (plateado tenue), 1 = dorado pleno. */
  glow: number;
  lastAt: string | null;
  sprout: { word: string; entryId: string; at: string } | null;
};

/** Momento en que la persona contó algo. En el Mapa, editar la palabra solo cambia updatedAt. */
export function entryTime(e: Pick<Entry, 'kind' | 'occurredAt' | 'updatedAt'>): string {
  return e.kind === 'map_word' && e.updatedAt ? e.updatedAt : e.occurredAt;
}

/** Del más reciente al más antiguo, Diario y Mapa juntos. */
export function sortByTime<T extends Pick<Entry, 'kind' | 'occurredAt' | 'updatedAt'>>(entries: T[]): T[] {
  return [...entries].sort((a, b) => new Date(entryTime(b)).getTime() - new Date(entryTime(a)).getTime());
}

export function signalsFromEntries(entries: Entry[]): AreaSignal[] {
  const out: AreaSignal[] = [];
  for (const e of entries) {
    const at = entryTime(e);
    for (const id of e.roomIds)
      out.push({ areaId: id, at, weight: 1, source: e.kind === 'map_word' ? 'map' : 'journal', entryId: e.id });
    for (const id of e.proposedRoomIds)
      out.push({ areaId: id, at, weight: PROPOSED_WEIGHT, source: 'journal-proposed', entryId: e.id });
  }
  return out;
}

/** Brillo según los días transcurridos: pleno hasta FULL_DAYS, luego baja en línea recta hasta FADE_DAYS. */
export function glowForAge(days: number): number {
  if (days <= FULL_DAYS) return 1;
  if (days >= FADE_DAYS) return 0;
  return 1 - (days - FULL_DAYS) / (FADE_DAYS - FULL_DAYS);
}

/** Brote: el área tiene algún registro (confirmado o propuesto) en las últimas SPROUT_HOURS horas. */
function recentSprout(signals: AreaSignal[], areaId: string, now: number): BranchState['sprout'] {
  let best: AreaSignal | null = null;
  for (const s of signals) {
    if (s.areaId !== areaId) continue;
    const at = new Date(s.at).getTime();
    if (now - at > SPROUT_HOURS * 60 * 60 * 1000 || at > now + DAY_MS) continue;
    if (!best || s.at > best.at) best = s;
  }
  return best ? { word: '', entryId: best.entryId ?? '', at: best.at } : null;
}

export function computeTree(areaIds: string[], entries: Entry[], signals: AreaSignal[], now = new Date()): BranchState[] {
  const t = now.getTime();
  return areaIds.map((areaId) => {
    let glow = 0;
    let lastAt: string | null = null;
    for (const s of signals) {
      if (s.areaId !== areaId) continue;
      const at = new Date(s.at).getTime();
      const days = Math.max(0, (t - at) / DAY_MS);
      glow = Math.max(glow, glowForAge(days) * s.weight);
      if (!lastAt || s.at > lastAt) lastAt = s.at;
    }
    return { areaId, glow, lastAt, sprout: recentSprout(signals, areaId, t) };
  });
}

/** Crecimiento sutil de las raíces según el total de registros: de 0 (sin registros) a 1. Sin cifras visibles. */
export function rootsGrowth(totalEntries: number): number {
  return 1 - Math.exp(-totalEntries / 25);
}

export type MemoryMark = {
  id: string;
  at: string;
  kind: 'journal' | 'map' | 'memory';
  /** 1 = de hoy, baja hacia 0 con los días. */
  warmth: number;
};

/** Una marca por cada cosa guardada, de la más reciente a la más antigua. */
export function computeRootMarks(entries: Entry[], memories: StoredMemory[] = [], now = new Date()): MemoryMark[] {
  const marks: Omit<MemoryMark, 'warmth'>[] = [
    ...entries.map((e) => ({
      id: 'entry-' + e.id,
      at: entryTime(e),
      kind: (e.kind === 'map_word' ? 'map' : 'journal') as MemoryMark['kind'],
    })),
    ...memories.map((m) => ({ id: 'memory-' + m.id, at: m.at, kind: 'memory' as const })),
  ];
  return marks
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .map((m) => {
      const days = Math.max(0, (now.getTime() - new Date(m.at).getTime()) / DAY_MS);
      return { ...m, warmth: Math.max(0, 1 - days / 21) };
    });
}

/** El núcleo: si hoy ha contado algo, en el Diario o en el Mapa. No puntúa ni juzga. */
export function computeCore(entries: Entry[], memories: StoredMemory[] = [], now = new Date()): { toldToday: boolean } {
  const today = localDateOf(now);
  const isToday = (at: string) => {
    const d = new Date(at);
    return !Number.isNaN(d.getTime()) && localDateOf(d) === today;
  };
  return { toldToday: entries.some((e) => isToday(entryTime(e))) || memories.some((m) => isToday(m.at)) };
}
