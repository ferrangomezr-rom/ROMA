import { SHORT_LABELS } from './mapAreas';

type AnyRec = Record<string, any>;

const PROV: Record<string, string> = {
  fact: 'Hecho',
  memory: 'Recuerdo',
  interpretation: 'Interpretación',
  hypothesis: 'Hipótesis',
  expectation: 'Expectativa',
  decision: 'Decisión',
};

function when(iso: string | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}

function roomName(id: string, rooms: AnyRec[]) {
  if (SHORT_LABELS[id]) return SHORT_LABELS[id];
  return rooms.find((r) => r.id === id)?.name ?? id;
}

function continuations(e: AnyRec): AnyRec[] {
  const raw = e.extensions?.continuations;
  return Array.isArray(raw) ? raw.filter((c) => c && typeof c.text === 'string') : [];
}

/** Copia legible en Markdown. No cifra el archivo: se avisa al exportar. */
export function exportToMarkdown(json: string): string {
  const data = JSON.parse(json) as AnyRec;
  const rooms: AnyRec[] = Array.isArray(data.rooms) ? data.rooms : [];
  const entries: AnyRec[] = Array.isArray(data.entries) ? data.entries : [];
  const lines: string[] = [];
  lines.push('# ROMA · mis datos');
  lines.push('');
  lines.push('Exportado el ' + when(data.exportedAt) + '.');
  lines.push('');
  lines.push('## Áreas');
  lines.push('');
  for (const r of rooms) {
    lines.push('- ' + roomName(r.id, rooms) + (r.archived ? ' (archivada)' : ''));
  }
  const journal = entries.filter((e) => e.kind === 'journal');
  const words = entries.filter((e) => e.kind === 'map_word');
  const other = entries.filter((e) => e.kind !== 'journal' && e.kind !== 'map_word');
  lines.push('');
  lines.push('## Diario');
  lines.push('');
  if (!journal.length) lines.push('No hay registros.');
  for (const e of journal) {
    const branches = (e.roomIds ?? []).map((id: string) => roomName(id, rooms));
    lines.push('### ' + when(e.occurredAt));
    lines.push('');
    lines.push(String(e.text ?? '').trim());
    lines.push('');
    lines.push('- Procedencia: ' + (PROV[e.provenance] ?? e.provenance ?? 'Hecho'));
    lines.push('- Ramas: ' + (branches.length ? branches.join(', ') : 'sin rama'));
    if (e.place?.name) lines.push('- Lugar: ' + e.place.name);
    const cont = continuations(e);
    if (cont.length) {
      lines.push('- Continuaciones:');
      for (const c of cont) lines.push('  - ' + when(c.at) + ': ' + String(c.text).trim());
    }
    lines.push('');
  }
  lines.push('## Palabras del Mapa');
  lines.push('');
  if (!words.length) lines.push('No hay palabras del Mapa.');
  for (const e of words) {
    const branches = (e.roomIds ?? []).map((id: string) => roomName(id, rooms));
    lines.push('- ' + when(e.updatedAt || e.occurredAt) + ' · ' + (branches.join(', ') || 'sin rama') + ': ' + String(e.text ?? '').trim());
  }
  if (other.length) {
    lines.push('');
    lines.push('## Otros registros');
    lines.push('');
    for (const e of other) lines.push('- ' + when(e.occurredAt) + ' · ' + e.kind + ': ' + String(e.text ?? '').trim());
  }
  const revisions: AnyRec[] = Array.isArray(data.revisions) ? data.revisions : [];
  if (revisions.length) {
    lines.push('');
    lines.push('## Versiones anteriores');
    lines.push('');
    for (const r of revisions) lines.push('- ' + when(r.changedAt) + ': ' + String(r.text ?? '').trim());
  }
  lines.push('');
  return lines.join('\n');
}
