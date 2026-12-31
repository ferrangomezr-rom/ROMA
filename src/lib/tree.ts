// Estado del árbol vivo de ROMA. Todo se calcula en el móvil a partir de los registros.
// Sin red, sin IA. No hay puntuaciones: solo un brillo por rama entre 0 y 1.

import { normalize } from './areas';
import { Entry } from './db';

export const DAY_MS = 24 * 60 * 60 * 1000;
/** Días con brillo pleno tras el último registro del área. */
export const FULL_DAYS = 2;
/** Días tras los que la rama vuelve a estar del todo apagada (plateado tenue). */
export const FADE_DAYS = 12;
/** Una propuesta sin confirmar brilla algo menos que un área confirmada. */
export const PROPOSED_WEIGHT = 0.7;
/** Días que dura visible un brote. */
export const SPROUT_DAYS = 4;
/** Ventana hacia atrás para decidir si una palabra es nueva en el área. */
export const NOVELTY_DAYS = 30;

/**
 * Una señal de vida de un área. Hoy vienen del Diario (confirmadas o propuestas).
 * Más adelante podrán venir del reloj u otras fuentes (source: 'watch', ...),
 * sin cambiar el cálculo del brillo.
 */
export type AreaSignal = {
  areaId: string;
  at: string; // ISO
  weight: number; // 0..1
  source: 'journal' | 'journal-proposed' | string;
  entryId?: string;
};

export type BranchState = {
  areaId: string;
  /** 0 = apagada (plateado tenue), 1 = dorado pleno. */
  glow: number;
  lastAt: string | null;
  sprout: { word: string; entryId: string; at: string } | null;
};

export function signalsFromEntries(entries: Entry[]): AreaSignal[] {
  const out: AreaSignal[] = [];
  for (const e of entries) {
    for (const id of e.roomIds) out.push({ areaId: id, at: e.occurredAt, weight: 1, source: 'journal', entryId: e.id });
    for (const id of e.proposedRoomIds)
      out.push({ areaId: id, at: e.occurredAt, weight: PROPOSED_WEIGHT, source: 'journal-proposed', entryId: e.id });
  }
  return out;
}

/** Brillo según los días transcurridos: pleno hasta FULL_DAYS, luego baja en línea recta hasta FADE_DAYS. */
export function glowForAge(days: number): number {
  if (days <= FULL_DAYS) return 1;
  if (days >= FADE_DAYS) return 0;
  return 1 - (days - FULL_DAYS) / (FADE_DAYS - FULL_DAYS);
}

const STOP = new Set(
  (
    'sobre desde hasta porque cuando donde aunque tambien despues antes luego ahora entonces siempre nunca mucho mucha muchos muchas ' +
    'poco poca algo alguien nada todo toda todos todas otro otra otros otras mismo misma cada entre hacia segun durante ' +
    'estoy estas estamos estan estaba estaban estuvo sido siendo tengo tienes tiene tenemos tienen tenia tenian habia ' +
    'hacer hice hecho hacer hago hace hacen hacia puedo puede pueden quiero quiere queria siento sentir creo creo ' +
    'cosas cosa dias dia tarde noche manana hoy ayer semana tiempo horas hora minutos minuto veces luego ' +
    'pero para como esta este esto estos estas eso esa ese esos esas aqui alli muy mas menos bien mal ' +
    'con sin por del las los una uno unos unas que mis tus sus nos les ella ellos ellas nosotros ' +
    'molt molt molt despres abans tambe pero perque quan on aqui alla avui ahir tarda vespre mati setmana ' +
    'estic estava tinc tenia fer fet vull volia sento coses dies hores'
  ).split(/\s+/),
);

/** Palabras significativas de un texto: normalizadas, de 4 letras o más, sin palabras vacías ni números. */
export function significantWords(text: string): string[] {
  const seen = new Set<string>();
  for (const w of normalize(text).split(' ')) {
    const clean = w.replace(/'/g, '');
    if (clean.length < 4 || STOP.has(clean) || /^\d+$/.test(clean)) continue;
    seen.add(clean);
  }
  return [...seen];
}

/** Nombres propios: palabras con mayúscula que no abren frase. Devuelve la forma normalizada. */
export function properNames(text: string): string[] {
  const out = new Set<string>();
  const re = /(^|[.!?;:\n]\s*|[¿¡]\s*|\s)(\p{Lu}[\p{L}'’-]{2,})/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const startsSentence = m[1] !== '' && m[1] !== ' ' ? true : m.index === 0;
    if (startsSentence) continue;
    out.add(normalize(m[2]).replace(/'/g, ''));
  }
  return [...out];
}

type AreaEntry = { entry: Entry; proposed: boolean };

function entriesOfArea(entries: Entry[], areaId: string): AreaEntry[] {
  const list: AreaEntry[] = [];
  for (const e of entries) {
    if (e.roomIds.includes(areaId)) list.push({ entry: e, proposed: false });
    else if (e.proposedRoomIds.includes(areaId)) list.push({ entry: e, proposed: true });
  }
  return list.sort((a, b) => a.entry.occurredAt.localeCompare(b.entry.occurredAt));
}

/**
 * Brote: en los últimos SPROUT_DAYS, algún registro del área trae una palabra significativa
 * (o un nombre propio) que no había salido en esa área durante los NOVELTY_DAYS anteriores.
 * Si el área no tenía nada antes en esa ventana, la primera vez también cuenta como brote.
 */
function findSprout(list: AreaEntry[], now: number): BranchState['sprout'] {
  for (let i = list.length - 1; i >= 0; i--) {
    const { entry } = list[i];
    const t = new Date(entry.occurredAt).getTime();
    if (now - t > SPROUT_DAYS * DAY_MS) break;
    if (t > now + DAY_MS) continue;
    const previous = new Set<string>();
    for (let j = 0; j < i; j++) {
      const pt = new Date(list[j].entry.occurredAt).getTime();
      if (t - pt > NOVELTY_DAYS * DAY_MS) continue;
      for (const w of significantWords(list[j].entry.text)) previous.add(w);
      for (const w of properNames(list[j].entry.text)) previous.add(w);
    }
    const names = properNames(entry.text);
    const candidates = [...names, ...significantWords(entry.text)];
    const fresh = candidates.find((w) => !previous.has(w));
    if (fresh) return { word: fresh, entryId: entry.id, at: entry.occurredAt };
  }
  return null;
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
    return { areaId, glow, lastAt, sprout: findSprout(entriesOfArea(entries, areaId), t) };
  });
}

/** Crecimiento sutil de las raíces según el total de registros: de 0 (sin registros) a 1. Sin cifras visibles. */
export function rootsGrowth(totalEntries: number): number {
  return 1 - Math.exp(-totalEntries / 25);
}
