import { normalize } from './areas';
import { MAP_AREAS, SHORT_LABELS } from './mapAreas';
import { Entry, PROVENANCE_LABELS, Room } from './db';
import { entryTime } from './tree';

function continuationsOf(e: Entry | null | undefined): { text: string; at: string }[] {
  const raw = e?.extensions?.continuations;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is { text: string; at: string } => !!c && typeof c === 'object' && typeof c.text === 'string' && typeof c.at === 'string')
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}


import { localDateOf, weekStartOf } from './dates';

// Intérprete local de preguntas para RECORDAR. Sin LLM y sin red.
// Entiende franjas de tiempo, «la última/primera vez», palabras clave, áreas y lugares,
// en español y, de forma básica, en catalán.

export type RecallHit = {
  id: string;
  when: string;
  place: string | null;
  provenance: string;
  excerpt: string;
  proposed: string[];
  branches: string[];
  provenanceLabel: string;
  kind: 'journal' | 'map_word';
  continuations: { text: string; at: string }[];
};

export type RecallAnswer = {
  summary: string;
  hits: RecallHit[];
  suggestion?: string;
  understood: {
    time: string | null;
    order: 'last' | 'first' | null;
    keywords: string[];
    rooms: string[];
    place: string | null;
  };
};

type Range = { from: Date; to: Date; label: string; partOfDay?: boolean };

const MONTHS: Record<string, number> = {
  enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7,
  septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11,
  gener: 0, febrer: 1, marc: 2, maig: 4, juny: 5, juliol: 6, agost: 7, setembre: 8,
  novembre: 10, desembre: 11,
};

const WEEKDAYS: Record<string, number> = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
  diumenge: 0, dilluns: 1, dimarts: 2, dimecres: 3, dijous: 4, divendres: 5, dissabte: 6,
};

const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
function atHour(d: Date, h: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);
}

function dayLabel(d: Date, now: Date): string {
  const today = startOfDay(now).getTime();
  const t = startOfDay(d).getTime();
  if (t === today) return 'Hoy';
  if (t === addDays(now, -1).getTime()) return 'Ayer';
  if (t === addDays(now, -2).getTime()) return 'Anteayer';
  const sameYear = d.getFullYear() === now.getFullYear();
  const date = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: sameYear ? undefined : 'numeric' }).format(d);
  return `El ${DAY_NAMES[d.getDay()]} ${date}`;
}

function timeOf(iso: string) {
  return new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

function removeSpan(text: string, match: string) {
  return text.replace(match, ' ');
}

/** Detecta la franja de tiempo y devuelve el texto sin esa franja. */
export function parseTime(q: string, now: Date): { range: Range | null; rest: string } {
  let rest = ' ' + q + ' ';
  const today = startOfDay(now);

  const partOf = (day: Date, part: 'manana' | 'tarde' | 'noche', label: string): Range => {
    if (part === 'manana') return { from: atHour(day, 5), to: atHour(day, 12), label, partOfDay: true };
    if (part === 'tarde') return { from: atHour(day, 12), to: atHour(day, 20), label, partOfDay: true };
    return { from: atHour(day, 20), to: atHour(addDays(day, 1), 5), label, partOfDay: true };
  };

  // Fechas numéricas: 30/12, 30/12/2026, 30-12
  let m = rest.match(/\b(\d{1,2})\s+(\d{1,2})(?:\s+(\d{2,4}))?\b/);
  if (m && !(Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[1]) >= 1 && Number(m[1]) <= 31)) m = null;
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    let year = m[3] ? Number(m[3]) : now.getFullYear();
    if (year < 100) year += 2000;
    const d = new Date(year, month, day);
    if (d.getMonth() === month && day >= 1) {
      rest = removeSpan(rest, m[0]);
      return { range: { from: d, to: addDays(d, 1), label: dayLabel(d, now) }, rest };
    }
  }

  // «30 de diciembre», «el 3 de gener»
  m = rest.match(/\b(\d{1,2})\s+(?:de\s+|d')?([a-z]+)\b/);
  if (m && MONTHS[m[2]] !== undefined) {
    const day = Number(m[1]);
    const month = MONTHS[m[2]];
    let d = new Date(now.getFullYear(), month, day);
    if (d.getTime() > addDays(today, 1).getTime()) d = new Date(now.getFullYear() - 1, month, day);
    rest = removeSpan(rest, m[0]);
    return { range: { from: d, to: addDays(d, 1), label: dayLabel(d, now) }, rest };
  }

  const parts: [RegExp, 'manana' | 'tarde' | 'noche', string][] = [
    [/\b(?:por la|de|a la|al)?\s*(?:manana|mati)\b/, 'manana', 'por la mañana'],
    [/\b(?:por la|de|a la|al)?\s*(?:tarde|tarda)\b/, 'tarde', 'por la tarde'],
    [/\b(?:por la|de|a la|al)?\s*(?:noche|nit|vespre)\b/, 'noche', 'por la noche'],
  ];

  const dayWords: [RegExp, number, string][] = [
    [/\banteayer\b|\babans d'ahir\b|\babans-d'ahir\b/, -2, 'Anteayer'],
    [/\bayer\b|\bahir\b/, -1, 'Ayer'],
    [/\bhoy\b|\bavui\b/, 0, 'Hoy'],
  ];

  for (const [re, offset, label] of dayWords) {
    const dm = rest.match(re);
    if (!dm) continue;
    rest = removeSpan(rest, dm[0]);
    const day = addDays(today, offset);
    for (const [pre, part, partLabel] of parts) {
      const pm = rest.match(pre);
      if (pm && pm[0].trim()) {
        rest = removeSpan(rest, pm[0]);
        const r = partOf(day, part, `${label} ${partLabel}`);
        return { range: r, rest };
      }
    }
    return { range: { from: day, to: addDays(day, 1), label }, rest };
  }

  // Franjas de hoy: «esta mañana», «aquest matí», «esta noche»
  const todayParts: [RegExp, 'manana' | 'tarde' | 'noche', string][] = [
    [/\b(?:esta|aquest|este)\s+(?:manana|mati)\b/, 'manana', 'Esta mañana'],
    [/\b(?:esta|aquesta|este)\s+(?:tarde|tarda)\b/, 'tarde', 'Esta tarde'],
    [/\b(?:esta|aquesta|aquest|este)\s+(?:noche|nit|vespre)\b/, 'noche', 'Esta noche'],
  ];
  for (const [re, part, label] of todayParts) {
    const pm = rest.match(re);
    if (!pm) continue;
    rest = removeSpan(rest, pm[0]);
    let day = today;
    // De madrugada, «esta noche» suele ser la noche que acaba de pasar.
    if (part === 'noche' && now.getHours() < 5) day = addDays(today, -1);
    return { range: partOf(day, part, label), rest };
  }

  // Semanas y meses
  m = rest.match(/\b(?:la\s+)?(?:semana|setmana)\s+pasada\b|\b(?:la\s+)?setmana\s+passada\b/);
  if (m) {
    rest = removeSpan(rest, m[0]);
    const [y, mo, d] = weekStartOf(localDateOf(today)).split('-').map(Number);
    const thisMonday = new Date(y, mo - 1, d);
    return { range: { from: addDays(thisMonday, -7), to: thisMonday, label: 'La semana pasada' }, rest };
  }
  m = rest.match(/\b(?:esta|aquesta)\s+(?:semana|setmana)\b/);
  if (m) {
    rest = removeSpan(rest, m[0]);
    const [y, mo, d] = weekStartOf(localDateOf(today)).split('-').map(Number);
    const monday = new Date(y, mo - 1, d);
    return { range: { from: monday, to: addDays(monday, 7), label: 'Esta semana' }, rest };
  }
  m = rest.match(/\b(?:el\s+)?(?:mes)\s+(?:pasado|passat)\b/);
  if (m) {
    rest = removeSpan(rest, m[0]);
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { range: { from, to: new Date(now.getFullYear(), now.getMonth(), 1), label: 'El mes pasado' }, rest };
  }
  m = rest.match(/\b(?:este|aquest)\s+mes\b/);
  if (m) {
    rest = removeSpan(rest, m[0]);
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return { range: { from, to: new Date(now.getFullYear(), now.getMonth() + 1, 1), label: 'Este mes' }, rest };
  }
  // «en diciembre»
  m = rest.match(/\b(?:en|al)\s+([a-z]+)\b/);
  if (m && MONTHS[m[1]] !== undefined) {
    rest = removeSpan(rest, m[0]);
    const month = MONTHS[m[1]];
    const year = month > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear();
    const name = new Intl.DateTimeFormat('es', { month: 'long' }).format(new Date(year, month, 1));
    return { range: { from: new Date(year, month, 1), to: new Date(year, month + 1, 1), label: `En ${name}` }, rest };
  }

  // Días de la semana: «el martes», «el dimarts passat»
  m = rest.match(/\b(?:el\s+|la\s+)?(domingo|lunes|martes|miercoles|jueves|viernes|sabado|diumenge|dilluns|dimarts|dimecres|dijous|divendres|dissabte)(\s+(?:pasado|passat))?\b/);
  if (m) {
    rest = removeSpan(rest, m[0]);
    const target = WEEKDAYS[m[1]];
    let diff = (today.getDay() - target + 7) % 7;
    if (m[2] && diff === 0) diff = 7;
    const day = addDays(today, -diff);
    for (const [pre, part, partLabel] of parts) {
      const pm = rest.match(pre);
      if (pm && pm[0].trim()) {
        rest = removeSpan(rest, pm[0]);
        return { range: partOf(day, part, `${dayLabel(day, now)} ${partLabel}`), rest };
      }
    }
    return { range: { from: day, to: addDays(day, 1), label: dayLabel(day, now) }, rest };
  }

  return { range: null, rest };
}

const STOP = new Set(
  `que qué hice hizo hacer hacia he has ha habia estaba estuve estuve estado fue fui era soy estoy
  cuando donde como cual cuales quien cuanto cuantos cuantas
  la el los las un una unos unas lo le les me mi mis tu tus su sus se
  de del al a en con por para sobre y o u e ni
  vez veces ultima ultimo ultimas ultimos primera primero
  area areas habitacion habitaciones habitacio roma dime di recuerda recuerdas recuerdame sabes cuentame muestrame muestra busca
  algo alguna alguno cosa cosas registrado registre dije
  conte contado contaste hablado hable hablaste dicho ultimo ultimos reciente recientes segui seguiste seguimos palabra palabras puse pusiste
  yo tu dia dias anote anotado guarde guardado tome tomado
  vaig vas vam fer fet estava era soc
  que quan on com quin quina qui
  la el els les un una uns unes ho em et es
  de del al a en amb per per a sobre i o
  vegada vegades ultima ultim darrera darrer primera primer
  digues recorda saps explica mostra
  alguna cosa coses registrat
  jo dia dies`
    .split(/\s+/)
    .filter(Boolean)
    .map(normalize),
);

const SYNONYMS: string[][] = [
  ['correr', 'corri', 'carrera', 'running', 'rodaje', 'trote', 'cinta', 'cursa', 'corregut'],
  ['entrenar', 'entrene', 'entreno', 'entrenamiento', 'sesion', 'entrenament', 'sessio'],
  ['doble sesion', 'dobles sesiones', 'doble', 'dos sesiones', 'doble sessio'],
  ['escribir', 'escribi', 'escrito', 'escribiendo', 'escriure', 'escrit'],
  ['leer', 'lei', 'leyendo', 'lectura', 'llegir', 'llegit'],
  ['comer', 'comi', 'comida', 'menjar'],
  ['dormir', 'dormi', 'sueno', 'descansar', 'descanso', 'dormit', 'son'],
  ['trabajar', 'trabaje', 'trabajo', 'trabajando', 'treballar', 'feina', 'treball'],
  ['caminar', 'camine', 'paseo', 'andar', 'caminata', 'passeig', 'passejar'],
  ['bici', 'bicicleta', 'bici', 'ciclismo'],
  ['nadar', 'nade', 'natacion', 'natacio'],
  ['amigo', 'amiga', 'amigos', 'amigas', 'amic', 'amics'],
  ['familia', 'familiar'],
  ['casa', 'hogar'],
  ['rio', 'rios', 'ribera', 'riu'],
  ['padre', 'papa', 'papi', 'pare'],
  ['madre', 'mama', 'mami', 'mare'],
  ['hermano', 'hermanos', 'germa', 'germans'],
  ['hermana', 'hermanas', 'germana', 'germanes'],
].map((g) => g.map(normalize));

function stem(w: string) {
  let s = w;
  if (s.length > 5 && s.endsWith('es')) s = s.slice(0, -2);
  else if (s.length > 4 && s.endsWith('s')) s = s.slice(0, -1);
  for (const end of ['ariamos', 'eriamos', 'iriamos', 'iendo', 'yendo', 'ando', 'aron', 'ieron', 'aste', 'iste', 'ados', 'idos', 'ado', 'ido', 'aba', 'ara', 'eria']) {
    if (s.length - end.length >= 3 && s.endsWith(end)) {
      s = s.slice(0, -end.length);
      break;
    }
  }
  return s;
}

function searchableText(e: Entry): string {
  return normalize([e.text, ...continuationsOf(e).map((c) => c.text)].join(' '));
}

function matchesKeyword(hay: string, k: string): boolean {
  if (variantsOf(k).some((v) => containsWord(hay, v))) return true;
  const root = stem(k);
  if (root.length < 4) return false;
  return hay.split(' ').some((w) => w.length >= 4 && stem(w) === root);
}

function variantsOf(word: string): string[] {
  const out = new Set<string>([word, stem(word)]);
  for (const group of SYNONYMS) {
    if (group.some((g) => g === word || stem(g) === stem(word))) {
      for (const g of group) {
        out.add(g);
        out.add(stem(g));
      }
    }
  }
  return [...out].filter((w) => w.length >= 2);
}

function containsWord(haystack: string, needle: string) {
  const h = ' ' + haystack + ' ';
  if (needle.includes(' ')) return h.includes(' ' + needle + ' ');
  const re = new RegExp('(^|[^a-z0-9])' + needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es|n|ron)?([^a-z0-9]|$)');
  return re.test(h);
}

const ROOM_ALIASES: Record<string, string[]> = {
  familiar: ['familiar', 'familia'],
  social: ['social', 'amistades', 'comunidad', 'personas'],
  voluntariado: ['voluntariado', 'voluntariat', 'servicio'],
  personal: ['personal'],
  mental: ['mental', 'casa interior', 'interior'],
  fisica: ['fisica', 'salud', 'salut', 'cuerpo'],
  intelectual: ['intelectual', 'intel·lectual', 'aprender'],
  creativa: ['creativa', 'escritura'],
  espiritual: ['espiritual', 'sentido'],
  deportiva: ['deportiva', 'deporte', 'movimiento', 'juego', 'esportiva', 'esport'],
  economica: ['economica', 'economia', 'recursos'],
  oficios: ['oficios', 'profesiones', 'oficis', 'professions', 'trabajo'],
};

function excerptOf(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 160 ? clean.slice(0, 157).trimEnd() + '…' : clean;
}

function hitOf(e: Entry, rooms: Room[]): RecallHit {
  const at = entryTime(e);
  const d = new Date(at);
  const day = new Intl.DateTimeFormat('es', { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
  const names = e.roomIds.map((id) => rooms.find((r) => r.id === id)?.name).filter((n): n is string => !!n);
  return {
    id: e.id,
    when: `${day.charAt(0).toUpperCase() + day.slice(1)} · ${timeOf(at)}` + (e.kind === 'map_word' ? ' · del Mapa' : ''),
    branches: names,
    provenanceLabel: e.kind === 'map_word' ? 'Palabra del Mapa' : PROVENANCE_LABELS[e.provenance],
    kind: e.kind === 'map_word' ? 'map_word' : 'journal',
    continuations: continuationsOf(e).map((c) => ({ text: c.text, at: c.at })),
    place: e.place?.name ?? null,
    provenance: PROVENANCE_LABELS[e.provenance] + (names.length ? ' · ' + names.join(', ') : ''),
    excerpt: excerptOf(e.text),
    proposed: e.proposedRoomIds.map((id) => rooms.find((r) => r.id === id)?.name ?? '').filter(Boolean),
  };
}

let provLabel = '';

export function answerQuestion(question: string, entries: Entry[], rooms: Room[], now = new Date()): RecallAnswer {
  // Las fechas numéricas (30/12) se convierten antes de normalizar, porque la normalización quita «/» y «-».
  provLabel = '';
  const q = normalize(
    question
      .replace(/[¿?¡!]/g, ' ')
      .replace(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/g, (_, d, m, y) => [d, m, y].filter(Boolean).join(' ')),
  );
  const { range, rest: afterTime } = parseTime(q, now);
  let rest = ' ' + afterTime.replace(/\s+/g, ' ').trim() + ' ';

  // Orden: última / primera vez
  let order: 'last' | 'first' | null = null;
  const lastM = rest.match(/\b(?:la\s+)?(?:ultima|ultim|darrera|darrer)\s+(?:vez|vegada)\b|\b(?:la\s+|lo\s+)?(?:ultima|ultimo|ultim|darrera|darrer)\b/);
  const firstM = rest.match(/\b(?:la\s+)?(?:primera|primer)\s+(?:vez|vegada)\b|\b(?:la\s+)?primera\b/);
  if (lastM) {
    order = 'last';
    rest = removeSpan(rest, lastM[0]);
  } else if (firstM) {
    order = 'first';
    rest = removeSpan(rest, firstM[0]);
  }

  // Áreas: «en el área creativa», «del área física», nombre del área
  const roomIds: string[] = [];
  // Una pregunta explícita por un área del Mapa incluye sus dos ramas.
  let parentName = '';
  const parentM = rest.match(/\b(?:area del mapa|area)\s+(?:de\s+|la\s+)?(fisica|mental|social|intelectual|espiritual|financiera|financera|intel·lectual)\b/);
  if (parentM) {
    const word = parentM[1] === 'financera' ? 'financiera' : parentM[1] === 'intel·lectual' ? 'intelectual' : parentM[1];
    const parent = MAP_AREAS.find((a) => a.id === word);
    if (parent) {
      parentName = parent.name;
      for (const id of parent.branches) if (rooms.some((r) => r.id === id)) roomIds.push(id);
      rest = removeSpan(rest, parentM[0]);
    }
  }
  const branchM = rest.match(/\b(?:rama|area)\s+(?:de\s+|la\s+)?(cuerpo|interior|personas|aprender|escritura|sentido|trabajo)\b/);
  if (branchM) {
    const branch = Object.keys(SHORT_LABELS).find((id) => normalize(SHORT_LABELS[id]) === branchM[1]);
    if (branch && rooms.some((r) => r.id === branch)) {
      if (!roomIds.includes(branch)) roomIds.push(branch);
      rest = removeSpan(rest, branchM[0]);
    }
  }
  const areaM = rest.match(/\b(?:area|habitacion|habitacio)\s+(?:de\s+|la\s+)?([a-z]+)/);
  for (const room of rooms) {
    const aliases = ROOM_ALIASES[room.id] ?? [normalize(room.name)];
    const hit = aliases.some((a) => containsWord(rest, normalize(a)));
    if (!roomIds.includes(room.id) && (hit || (areaM && aliases.includes(areaM[1])))) {
      roomIds.push(room.id);
      for (const a of aliases) rest = rest.replace(new RegExp('\\b' + a + '\\b', 'g'), ' ');
      if (areaM) rest = removeSpan(rest, areaM[0]);
    }
  }

  // Lugar: «en casa», «en la oficina», «a casa»
  let place: string | null = null;
  const placeM = rest.match(/\b(?:en|a)\s+(?:la\s+|el\s+|mi\s+|casa\s+de\s+)?([a-z0-9]+(?:\s+[a-z0-9]+)?)\s*$/);
  if (placeM && !roomIds.length) {
    const candidate = placeM[1].trim();
    const words = candidate.split(' ').filter((w) => !STOP.has(w));
    if (words.length) {
      place = words.join(' ');
      rest = removeSpan(rest, placeM[0]);
    }
  } else if (/\ben casa\b|\ba casa\b/.test(rest)) {
    place = 'casa';
    rest = rest.replace(/\b(?:en|a) casa\b/, ' ');
  }

  // Procedencia: «qué decisiones tomé», «qué recuerdos…», «hipótesis»
  let provenance: string | null = null;
  const PROV_WORDS: [RegExp, string, string][] = [
    [/\b(?:decision|decisiones|decisio|decisions)\b/, 'decision', 'decisiones'],
    [/\b(?:recuerdo|recuerdos|record|records)\b/, 'memory', 'recuerdos'],
    [/\b(?:interpretacion|interpretaciones|interpretacio)\b/, 'interpretation', 'interpretaciones'],
    [/\b(?:hipotesis|hipotesi)\b/, 'hypothesis', 'hipótesis'],
    [/\b(?:expectativa|expectativas)\b/, 'expectation', 'expectativas'],
  ];
  for (const [re, id, label] of PROV_WORDS) {
    const pm = rest.match(re);
    if (!pm) continue;
    provenance = id;
    rest = removeSpan(rest, pm[0]);
    rest = rest.replace(/\b(?:tome|tomado|tomaste|prengui|pres)\b/g, ' ');
    provLabel = label;
    break;
  }

  // Palabras clave
  let tokens = rest.split(' ').map((t) => t.trim()).filter(Boolean);
  const keywords: string[] = [];
  const joined = tokens.join(' ');
  if (/\bdoble(?:s)?\s+(?:sesion|sesiones|sessio|sessions)\b/.test(joined)) {
    keywords.push('doble sesion');
    tokens = tokens.filter((t) => t !== 'doble' && t !== 'dobles' && !t.startsWith('sesion') && !t.startsWith('sessio'));
  }
  for (const t of tokens) {
    if (STOP.has(t) || t.length < 3) continue;
    if (/^\d+$/.test(t)) continue;
    keywords.push(t);
  }

  const understood = {
    time: range?.label ?? null,
    order,
    keywords,
    rooms: roomIds,
    place,
  };

  let pool = entries.filter((e) => e.kind === 'journal' || e.kind === 'map_word');
  if (range) {
    pool = pool.filter((e) => {
      const t = new Date(entryTime(e)).getTime();
      return t >= range.from.getTime() && t < range.to.getTime();
    });
  }
  if (roomIds.length) {
    // Solo áreas confirmadas por la persona. Las propuestas no cuentan como clasificación.
    pool = pool.filter((e) => roomIds.some((r) => e.roomIds.includes(r)));
  }
  if (place) {
    const p = place;
    pool = pool.filter((e) => {
      const placeText = normalize([e.place?.name ?? '', e.place?.area ?? ''].join(' '));
      return (placeText && containsWord(placeText, p)) || containsWord(normalize(e.text), p);
    });
  }
  if (provenance) pool = pool.filter((e) => e.provenance === provenance);
  if (keywords.length) {
    pool = pool.filter((e) => {
      const hay = searchableText(e);
      return keywords.every((k) => matchesKeyword(hay, k));
    });
  }

  pool = [...pool].sort((a, b) => entryTime(a).localeCompare(entryTime(b)));
  if (order === 'last') pool = pool.slice(-1);
  if (order === 'first') pool = pool.slice(0, 1);
  if (!order && !range) pool = pool.slice(-20);
  const shown = order ? pool : [...pool].reverse();

  const topic = [
    keywords.length ? `sobre «${keywords.join(' ')}»` : '',
    place ? `en ${place}` : '',
    provenance ? `del tipo «${provLabel}»` : '',
    roomIds.length ? 'en ' + (parentName ? parentName + ': ' : '') + roomIds.map((id) => rooms.find((r) => r.id === id)?.name ?? id).join(', ') : '',
  ]
    .filter(Boolean)
    .join(' ');
  const when = range ? range.label : '';

  if (!shown.length) {
    const scope = [when, topic].filter(Boolean).join(', ');
    return {
      summary: scope
        ? `No encuentro nada guardado ${scope.charAt(0).toLowerCase() + scope.slice(1)}.`
        : 'No encuentro nada guardado que encaje con esa pregunta.',
      hits: [],
      suggestion:
        'Solo encuentro lo que está guardado. Puedes probar con otra palabra o con otra fecha. Si aún no lo has contado, puedes hacerlo en Cuéntame.',
      understood,
    };
  }

  const n = shown.length;
  const cosas = n === 1 ? '1 cosa' : `${n} cosas`;
  let summary: string;
  if (order === 'last') summary = `La última vez${topic ? ' ' + topic : ''}${when ? ', ' + when.toLowerCase() : ''}:`;
  else if (order === 'first') summary = `La primera vez${topic ? ' ' + topic : ''}${when ? ', ' + when.toLowerCase() : ''}:`;
  else if (when) summary = `${when} registraste ${cosas}${topic ? ' ' + topic : ''}:`;
  else if (topic) summary = `Esto es lo que guardaste ${topic}${n > 1 ? ', de lo más reciente a lo más antiguo' : ''}:`;
  else summary = `Encontré ${cosas}, de la más reciente a la más antigua:`;

  return { summary, hits: shown.map((e) => hitOf(e, rooms)), understood };
}
