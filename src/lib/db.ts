import * as SQLite from 'expo-sqlite';

import { decryptText, destroyKey, encryptText, newId } from './crypto';
import { localDateOf, timezone, weekStartOf } from './dates';
import { presentRooms } from './mapAreas';

// Registro común de ROM Compañero. Versión del esquema: 3.
export const SCHEMA_VERSION = 3;

export type EntryKind = 'journal' | 'map_word' | 'workout' | 'anchor';
export type EntrySource = 'text' | 'voice' | 'device' | 'import';

/** Procedencia: qué tipo de cosa es el registro. */
export type Provenance = 'fact' | 'memory' | 'interpretation' | 'hypothesis' | 'expectation' | 'decision';
export const PROVENANCE_LABELS: Record<Provenance, string> = {
  fact: 'Hecho',
  memory: 'Recuerdo',
  interpretation: 'Interpretación',
  hypothesis: 'Hipótesis',
  expectation: 'Expectativa',
  decision: 'Decisión',
};
export const PROVENANCES = Object.keys(PROVENANCE_LABELS) as Provenance[];

export type PlaceInfo = { id: string; name: string; area: string | null };
export type PlaceInput = {
  name: string;
  area?: string | null;
  /** Zona aproximada (coordenadas redondeadas, ~1 km). Nunca se guarda la posición exacta. */
  approx?: { latitude: number; longitude: number } | null;
};

export type Room = {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
  archived: boolean;
};

export type Entry = {
  id: string;
  kind: EntryKind;
  text: string;
  source: EntrySource;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
  localDate: string;
  timezone: string;
  language: string | null;
  context: Record<string, unknown> | null;
  roles: string[];
  extensions: Record<string, unknown>;
  externalProvider: string | null;
  externalId: string | null;
  roomIds: string[];
  /** Áreas propuestas por ROMA y todavía no confirmadas. No cuentan en el Mapa. */
  proposedRoomIds: string[];
  provenance: Provenance;
  placeId: string | null;
  place: PlaceInfo | null;
};

export type Revision = { id: string; text: string; roomIds: string[]; changedAt: string };

/** Las doce áreas del mapa vital, tal como las nombra el documento de producto (sección 1, «Decisión abierta»). */
export const INITIAL_ROOMS: { id: string; name: string }[] = [
  { id: 'familiar', name: 'Familiar' },
  { id: 'social', name: 'Social, amistades y comunidad' },
  { id: 'voluntariado', name: 'Voluntariado y servicio' },
  { id: 'personal', name: 'Personal' },
  { id: 'mental', name: 'Mental / casa interior' },
  { id: 'fisica', name: 'Física y salud' },
  { id: 'intelectual', name: 'Intelectual' },
  { id: 'creativa', name: 'Creativa' },
  { id: 'espiritual', name: 'Espiritual' },
  { id: 'deportiva', name: 'Deportiva / movimiento / juego' },
  { id: 'economica', name: 'Económica / recursos' },
  { id: 'oficios', name: 'Oficios y profesiones' },
];

// Datos reservados para el Compañero (v2). Se guardan como JSON cifrado en data_enc.
export type MemoryType = 'episodic' | 'semantic' | 'procedural';
export type MemoryData = {
  subtype?: string; // día, sesión, lugar, encuentro, referencia, lectura, idea, rutina, práctica...
  title: string;
  content?: string;
  startedAt?: string;
  endedAt?: string;
};
export type PlaceData =
  | { precision: 'name'; name: string }
  | { precision: 'approximate'; name: string; area?: string }
  | { precision: 'exact'; name?: string; latitude: number; longitude: number };
export type DetectedActivityData = {
  type: string;
  structure?: Record<string, unknown> | string;
  context?: Record<string, unknown> | string;
  source: string;
  confidence: number | null; // de 0 a 1
  status: 'pending' | 'confirmed' | 'corrected' | 'rejected';
  confirmedAt?: string | null;
};
export type MemoryLinkData = { relation: string };

type EntryRow = {
  id: string;
  kind: EntryKind;
  text_enc: string;
  source: EntrySource;
  occurred_at: string;
  created_at: string;
  updated_at: string;
  local_date: string;
  timezone: string;
  language: string | null;
  context_enc: string | null;
  roles_enc: string | null;
  extensions_enc: string | null;
  external_provider: string | null;
  external_id: string | null;
  provenance?: string | null;
  place_id?: string | null;
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version > SCHEMA_VERSION) {
    throw new Error('Estos datos se crearon con una versión más nueva de la app.');
  }
  if (version < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS room (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          parent_id TEXT REFERENCES room(id),
          sort_order INTEGER NOT NULL,
          archived INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS entry (
          id TEXT PRIMARY KEY NOT NULL,
          kind TEXT NOT NULL DEFAULT 'journal',
          text_enc TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'text',
          occurred_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          local_date TEXT NOT NULL,
          timezone TEXT NOT NULL DEFAULT '',
          language TEXT,
          context_enc TEXT,
          roles_enc TEXT,
          extensions_enc TEXT,
          external_provider TEXT,
          external_id TEXT,
          schema_version INTEGER NOT NULL DEFAULT 1
        );
        CREATE UNIQUE INDEX IF NOT EXISTS entry_external
          ON entry(external_provider, external_id)
          WHERE external_provider IS NOT NULL AND external_id IS NOT NULL;
        CREATE INDEX IF NOT EXISTS entry_day ON entry(local_date, occurred_at);
        CREATE TABLE IF NOT EXISTS entry_room (
          entry_id TEXT NOT NULL REFERENCES entry(id) ON DELETE CASCADE,
          room_id TEXT NOT NULL REFERENCES room(id),
          PRIMARY KEY (entry_id, room_id)
        );
        CREATE INDEX IF NOT EXISTS entry_room_room ON entry_room(room_id);
        CREATE TABLE IF NOT EXISTS entry_revision (
          id TEXT PRIMARY KEY NOT NULL,
          entry_id TEXT NOT NULL REFERENCES entry(id) ON DELETE CASCADE,
          text_enc TEXT NOT NULL,
          room_ids_enc TEXT,
          changed_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS revision_entry ON entry_revision(entry_id, changed_at);
        -- Reservada para el motor de patrones (fase 2). No se usa todavía.
        CREATE TABLE IF NOT EXISTS annotation (
          id TEXT PRIMARY KEY NOT NULL,
          kind TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'proposed',
          text_enc TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          schema_version INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS annotation_entry (
          annotation_id TEXT NOT NULL REFERENCES annotation(id) ON DELETE CASCADE,
          entry_id TEXT NOT NULL REFERENCES entry(id) ON DELETE CASCADE,
          PRIMARY KEY (annotation_id, entry_id)
        );
      `);
      const now = new Date().toISOString();
      for (let i = 0; i < INITIAL_ROOMS.length; i++) {
        await db.runAsync(
          'INSERT OR IGNORE INTO room (id, name, parent_id, sort_order, archived, created_at) VALUES (?, ?, NULL, ?, 0, ?)',
          INITIAL_ROOMS[i].id,
          INITIAL_ROOMS[i].name,
          i,
          now,
        );
      }
      await db.execAsync('PRAGMA user_version = 1;');
    });
    version = 1;
  }
  if (version < 2) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        -- Reservado: sin lectura automática ni permisos nuevos.
        CREATE TABLE IF NOT EXISTS place (
          id TEXT PRIMARY KEY NOT NULL,
          data_enc TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          schema_version INTEGER NOT NULL DEFAULT 2
        );
        ALTER TABLE entry ADD COLUMN place_id TEXT REFERENCES place(id) ON DELETE SET NULL;
        CREATE TABLE IF NOT EXISTS memory (
          id TEXT PRIMARY KEY NOT NULL,
          memory_type TEXT NOT NULL CHECK (memory_type IN ('episodic', 'semantic', 'procedural')),
          data_enc TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          schema_version INTEGER NOT NULL DEFAULT 2
        );
        CREATE TABLE IF NOT EXISTS memory_link (
          id TEXT PRIMARY KEY NOT NULL,
          memory_id TEXT NOT NULL REFERENCES memory(id) ON DELETE CASCADE,
          target_memory_id TEXT REFERENCES memory(id) ON DELETE CASCADE,
          entry_id TEXT REFERENCES entry(id) ON DELETE CASCADE,
          place_id TEXT REFERENCES place(id) ON DELETE CASCADE,
          room_id TEXT REFERENCES room(id) ON DELETE CASCADE,
          data_enc TEXT NOT NULL,
          created_at TEXT NOT NULL,
          CHECK (
            (target_memory_id IS NOT NULL) + (entry_id IS NOT NULL) +
            (place_id IS NOT NULL) + (room_id IS NOT NULL) = 1
          )
        );
        CREATE INDEX IF NOT EXISTS memory_link_memory ON memory_link(memory_id);
        CREATE INDEX IF NOT EXISTS memory_link_target ON memory_link(target_memory_id);
        CREATE INDEX IF NOT EXISTS memory_link_entry ON memory_link(entry_id);
        CREATE INDEX IF NOT EXISTS entry_place ON entry(place_id);
        CREATE TABLE IF NOT EXISTS detected_activity (
          id TEXT PRIMARY KEY NOT NULL,
          entry_id TEXT REFERENCES entry(id) ON DELETE CASCADE,
          place_id TEXT REFERENCES place(id) ON DELETE SET NULL,
          data_enc TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          schema_version INTEGER NOT NULL DEFAULT 2
        );
        CREATE INDEX IF NOT EXISTS detected_activity_entry ON detected_activity(entry_id);
        PRAGMA user_version = 2;
      `);
    });
    version = 2;
  }
  if (version < 3) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        ALTER TABLE entry ADD COLUMN provenance TEXT NOT NULL DEFAULT 'fact';
        ALTER TABLE entry_room ADD COLUMN status TEXT NOT NULL DEFAULT 'confirmed';
        PRAGMA user_version = 3;
      `);
    });
    version = 3;
  }
  // Futuras migraciones: if (version < 4) { ... }
}

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('rom-companero.db');
      await migrate(db);
      return db;
    })().catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

async function roomsOf(db: SQLite.SQLiteDatabase, entryId: string) {
  const rows = await db.getAllAsync<{ room_id: string; status: string | null }>(
    'SELECT room_id, status FROM entry_room WHERE entry_id = ?',
    entryId,
  );
  return {
    confirmed: rows.filter((r) => r.status !== 'proposed').map((r) => r.room_id),
    proposed: rows.filter((r) => r.status === 'proposed').map((r) => r.room_id),
  };
}

async function placeOf(db: SQLite.SQLiteDatabase, placeId: string | null | undefined): Promise<PlaceInfo | null> {
  if (!placeId) return null;
  const row = await db.getFirstAsync<{ id: string; data_enc: string }>('SELECT id, data_enc FROM place WHERE id = ?', placeId);
  if (!row) return null;
  try {
    const data = JSON.parse(await decryptText(row.data_enc)) as { name?: string; area?: string | null };
    return { id: row.id, name: data.name ?? '', area: data.area ?? null };
  } catch {
    return null;
  }
}

function isProvenance(v: unknown): v is Provenance {
  return typeof v === 'string' && (PROVENANCES as string[]).includes(v);
}

async function toEntry(db: SQLite.SQLiteDatabase, row: EntryRow): Promise<Entry> {
  const parse = (s: string | null, fallback: unknown) => {
    if (!s) return fallback;
    try {
      return JSON.parse(s);
    } catch {
      return fallback;
    }
  };
  const entry: Entry = {
    id: row.id,
    kind: row.kind,
    text: await decryptText(row.text_enc),
    source: row.source,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    localDate: row.local_date,
    timezone: row.timezone,
    language: row.language,
    context: row.context_enc ? parse(await decryptText(row.context_enc), null) : null,
    roles: row.roles_enc ? parse(await decryptText(row.roles_enc), []) : [],
    extensions: row.extensions_enc ? parse(await decryptText(row.extensions_enc), {}) : {},
    externalProvider: row.external_provider,
    externalId: row.external_id,
    proposedRoomIds: [],
    provenance: isProvenance(row.provenance) ? row.provenance : 'fact',
    placeId: row.place_id ?? null,
    place: await placeOf(db, row.place_id),
    roomIds: [],
  };
  const rooms = await roomsOf(db, row.id);
  entry.roomIds = rooms.confirmed;
  entry.proposedRoomIds = rooms.proposed;
  return entry;
}

async function setRooms(
  db: SQLite.SQLiteDatabase,
  entryId: string,
  roomIds: string[],
  proposedRoomIds: string[] = [],
) {
  await db.runAsync('DELETE FROM entry_room WHERE entry_id = ?', entryId);
  const confirmed = [...new Set(roomIds)];
  for (const roomId of confirmed) {
    await db.runAsync(
      "INSERT OR IGNORE INTO entry_room (entry_id, room_id, status) VALUES (?, ?, 'confirmed')",
      entryId,
      roomId,
    );
  }
  for (const roomId of [...new Set(proposedRoomIds)]) {
    if (confirmed.includes(roomId)) continue;
    await db.runAsync(
      "INSERT OR IGNORE INTO entry_room (entry_id, room_id, status) VALUES (?, ?, 'proposed')",
      entryId,
      roomId,
    );
  }
}

async function insertPlace(db: SQLite.SQLiteDatabase, input: PlaceInput): Promise<string> {
  const id = newId();
  const now = new Date().toISOString();
  const data = input.approx
    ? {
        precision: 'approximate',
        name: input.name.trim(),
        area: input.area ?? undefined,
        latitude: input.approx.latitude,
        longitude: input.approx.longitude,
      }
    : { precision: 'name', name: input.name.trim(), area: input.area ?? undefined };
  const enc = await encryptText(JSON.stringify(data));
  await db.runAsync(
    'INSERT INTO place (id, data_enc, created_at, updated_at, schema_version) VALUES (?, ?, ?, ?, ?)',
    id,
    enc,
    now,
    now,
    SCHEMA_VERSION,
  );
  return id;
}

async function dropPlaceIfUnused(db: SQLite.SQLiteDatabase, placeId: string | null) {
  if (!placeId) return;
  const used = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM entry WHERE place_id = ?', placeId);
  if (!used?.n) {
    await db.runAsync('DELETE FROM memory_link WHERE place_id = ?', placeId);
    await db.runAsync('UPDATE detected_activity SET place_id = NULL WHERE place_id = ?', placeId);
    await db.runAsync('DELETE FROM place WHERE id = ?', placeId);
  }
}

export async function listRooms(): Promise<Room[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    parent_id: string | null;
    sort_order: number;
    archived: number;
  }>('SELECT id, name, parent_id, sort_order, archived FROM room WHERE archived = 0 ORDER BY sort_order, name');
  return presentRooms(rows.map((r) => ({
    id: r.id,
    name: r.name,
    parentId: r.parent_id,
    sortOrder: r.sort_order,
    archived: r.archived === 1,
  })));
}

export async function listJournal(): Promise<Entry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<EntryRow>(
    "SELECT * FROM entry WHERE kind = 'journal' ORDER BY occurred_at DESC",
  );
  const out: Entry[] = [];
  for (const row of rows) out.push(await toEntry(db, row));
  return out;
}

export async function listJournalInRoom(roomId: string): Promise<Entry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<EntryRow>(
    "SELECT e.* FROM entry e JOIN entry_room er ON er.entry_id = e.id WHERE e.kind = 'journal' AND er.room_id = ? AND er.status <> 'proposed' ORDER BY e.occurred_at DESC",
    roomId,
  );
  const out: Entry[] = [];
  for (const row of rows) out.push(await toEntry(db, row));
  return out;
}

/** Registros de un área, incluidos los que la tienen solo como propuesta (para la rama del árbol). */
export async function listJournalInRoomWithProposed(roomId: string): Promise<Entry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<EntryRow>(
    "SELECT e.* FROM entry e JOIN entry_room er ON er.entry_id = e.id WHERE e.kind = 'journal' AND er.room_id = ? ORDER BY e.occurred_at DESC",
    roomId,
  );
  const out: Entry[] = [];
  for (const row of rows) out.push(await toEntry(db, row));
  return out;
}

/** Todo lo guardado en el Diario y en el Mapa. Solo lectura, mismo esquema y cifrado. */
export async function listTreeEntries(): Promise<Entry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<EntryRow>(
    "SELECT * FROM entry WHERE kind IN ('journal', 'map_word') ORDER BY occurred_at DESC",
  );
  const out: Entry[] = [];
  for (const row of rows) out.push(await toEntry(db, row));
  return out;
}

export type StoredMemory = { id: string; title: string; content: string; at: string };

/** Memorias guardadas en la tabla reservada, si las hay. Solo lectura. */
export async function listStoredMemories(): Promise<StoredMemory[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; data_enc: string; created_at: string; updated_at: string }>(
    'SELECT id, data_enc, created_at, updated_at FROM memory ORDER BY created_at DESC',
  );
  const out: StoredMemory[] = [];
  for (const row of rows) {
    try {
      const data = JSON.parse(await decryptText(row.data_enc)) as MemoryData;
      out.push({ id: row.id, title: data.title ?? '', content: data.content ?? '', at: row.updated_at || row.created_at });
    } catch {
      // Una memoria ilegible no impide mostrar el resto.
    }
  }
  return out;
}

export async function getEntry(id: string): Promise<Entry | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<EntryRow>('SELECT * FROM entry WHERE id = ?', id);
  return row ? toEntry(db, row) : null;
}

export async function createJournal(
  text: string,
  roomIds: string[],
  options: { provenance?: Provenance; proposedRoomIds?: string[]; place?: PlaceInput | null } = {},
): Promise<string> {
  const db = await getDb();
  const now = new Date();
  const iso = now.toISOString();
  const id = newId();
  const textEnc = await encryptText(text.trim());
  await db.withTransactionAsync(async () => {
    const placeId = options.place && options.place.name.trim() ? await insertPlace(db, options.place) : null;
    await db.runAsync(
      `INSERT INTO entry (id, kind, text_enc, source, occurred_at, created_at, updated_at, local_date, timezone, language, schema_version, provenance, place_id)
       VALUES (?, 'journal', ?, 'text', ?, ?, ?, ?, ?, 'es', ?, ?, ?)`,
      id,
      textEnc,
      iso,
      iso,
      iso,
      localDateOf(now),
      timezone(),
      SCHEMA_VERSION,
      options.provenance ?? 'fact',
      placeId,
    );
    await setRooms(db, id, roomIds, options.proposedRoomIds ?? []);
  });
  return id;
}

function sameRooms(a: string[], b: string[]) {
  const x = [...new Set(a)].sort().join('|');
  const y = [...new Set(b)].sort().join('|');
  return x === y;
}

export async function updateEntry(
  id: string,
  text: string,
  roomIds: string[],
  options: { provenance?: Provenance; proposedRoomIds?: string[]; place?: PlaceInput | null } = {},
): Promise<void> {
  const db = await getDb();
  const current = await getEntry(id);
  if (!current) return;
  const nextText = text.trim();
  const provenance = options.provenance ?? current.provenance;
  const proposed = options.proposedRoomIds ?? current.proposedRoomIds.filter((r) => !roomIds.includes(r));
  const placeChanged =
    options.place !== undefined &&
    ((options.place === null) !== (current.place === null) ||
      (options.place !== null &&
        current.place !== null &&
        (options.place.name.trim() !== current.place.name || (options.place.area ?? null) !== current.place.area)));
  if (
    nextText === current.text &&
    sameRooms(roomIds, current.roomIds) &&
    sameRooms(proposed, current.proposedRoomIds) &&
    provenance === current.provenance &&
    !placeChanged
  )
    return;
  const now = new Date().toISOString();
  const previousText = await encryptText(current.text);
  const previousRooms = await encryptText(JSON.stringify(current.roomIds));
  const nextEnc = await encryptText(nextText);
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO entry_revision (id, entry_id, text_enc, room_ids_enc, changed_at) VALUES (?, ?, ?, ?, ?)',
      newId(),
      id,
      previousText,
      previousRooms,
      now,
    );
    await db.runAsync(
      'UPDATE entry SET text_enc = ?, updated_at = ?, provenance = ? WHERE id = ?',
      nextEnc,
      now,
      provenance,
      id,
    );
    await setRooms(db, id, roomIds, proposed);
    if (placeChanged) {
      const newPlaceId = options.place && options.place.name.trim() ? await insertPlace(db, options.place) : null;
      await db.runAsync('UPDATE entry SET place_id = ? WHERE id = ?', newPlaceId, id);
      await dropPlaceIfUnused(db, current.placeId);
    }
  });
}

/** Confirma un área propuesta con un toque. */
export async function confirmProposedRoom(entryId: string, roomId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "UPDATE entry_room SET status = 'confirmed' WHERE entry_id = ? AND room_id = ?",
    entryId,
    roomId,
  );
}

/** Quita un área propuesta con un toque. */
export async function dismissProposedRoom(entryId: string, roomId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    "DELETE FROM entry_room WHERE entry_id = ? AND room_id = ? AND status = 'proposed'",
    entryId,
    roomId,
  );
}

/** Continuación de un registro: una nota añadida después, con su fecha. El original no cambia. */
export type Continuation = { id: string; text: string; at: string };

/** Lee las continuaciones guardadas en extensions.continuations (cifrado junto al registro). */
export function continuationsOf(e: Pick<Entry, 'extensions'> | null | undefined): Continuation[] {
  const raw = e?.extensions?.continuations;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is Continuation => !!c && typeof c === 'object' && typeof (c as Continuation).text === 'string' && typeof (c as Continuation).at === 'string')
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

/** Añade una continuación con la fecha de ahora. Conserva el texto original, sus áreas y su procedencia. */
export async function addContinuation(entryId: string, text: string): Promise<Continuation | null> {
  const clean = text.trim();
  if (!clean) return null;
  const db = await getDb();
  const current = await getEntry(entryId);
  if (!current) return null;
  const item: Continuation = { id: newId(), text: clean, at: new Date().toISOString() };
  const next = { ...(current.extensions ?? {}), continuations: [...continuationsOf(current), item] };
  const enc = await encryptText(JSON.stringify(next));
  await db.runAsync('UPDATE entry SET extensions_enc = ? WHERE id = ?', enc, entryId);
  return item;
}

export async function listRevisions(entryId: string): Promise<Revision[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; text_enc: string; room_ids_enc: string | null; changed_at: string }>(
    'SELECT id, text_enc, room_ids_enc, changed_at FROM entry_revision WHERE entry_id = ? ORDER BY changed_at DESC',
    entryId,
  );
  const out: Revision[] = [];
  for (const r of rows) {
    let roomIds: string[] = [];
    if (r.room_ids_enc) {
      try {
        roomIds = JSON.parse(await decryptText(r.room_ids_enc));
      } catch {
        roomIds = [];
      }
    }
    out.push({ id: r.id, text: await decryptText(r.text_enc), roomIds, changedAt: r.changed_at });
  }
  return out;
}

export async function deleteEntry(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM entry_revision WHERE entry_id = ?', id);
    await db.runAsync('DELETE FROM entry_room WHERE entry_id = ?', id);
    await db.runAsync('DELETE FROM annotation_entry WHERE entry_id = ?', id);
    await db.runAsync('DELETE FROM memory_link WHERE entry_id = ?', id);
    await db.runAsync('DELETE FROM detected_activity WHERE entry_id = ?', id);
    const row = await db.getFirstAsync<{ place_id: string | null }>('SELECT place_id FROM entry WHERE id = ?', id);
    await db.runAsync('DELETE FROM entry WHERE id = ?', id);
    await dropPlaceIfUnused(db, row?.place_id ?? null);
  });
}

type RawRow = Record<string, string | number | null>;

/**
 * Copia en memoria de un registro recién borrado, para poder deshacer.
 * No cambia el esquema: guarda las filas tal cual (siguen cifradas) y desaparece al cerrar la app.
 */
export type DeletedEntrySnapshot = {
  entry: RawRow;
  revisions: RawRow[];
  rooms: RawRow[];
  annotationLinks: RawRow[];
  memoryLinks: RawRow[];
  activities: RawRow[];
  place: RawRow | null;
  placeMemoryLinks: RawRow[];
  placeActivities: RawRow[];
};

let lastDeleted: DeletedEntrySnapshot | null = null;

export function hasDeletedEntry(): boolean {
  return lastDeleted !== null;
}

export function forgetDeletedEntry() {
  lastDeleted = null;
}

/** Borra un registro guardando antes una copia para «Deshacer». */
export async function deleteEntryWithUndo(id: string): Promise<boolean> {
  const db = await getDb();
  const entry = await db.getFirstAsync<RawRow>('SELECT * FROM entry WHERE id = ?', id);
  if (!entry) return false;
  const placeId = (entry.place_id as string | null) ?? null;
  const snap: DeletedEntrySnapshot = {
    entry,
    revisions: await db.getAllAsync<RawRow>('SELECT * FROM entry_revision WHERE entry_id = ?', id),
    rooms: await db.getAllAsync<RawRow>('SELECT * FROM entry_room WHERE entry_id = ?', id),
    annotationLinks: await db.getAllAsync<RawRow>('SELECT * FROM annotation_entry WHERE entry_id = ?', id),
    memoryLinks: await db.getAllAsync<RawRow>('SELECT * FROM memory_link WHERE entry_id = ?', id),
    activities: await db.getAllAsync<RawRow>('SELECT * FROM detected_activity WHERE entry_id = ?', id),
    place: placeId ? await db.getFirstAsync<RawRow>('SELECT * FROM place WHERE id = ?', placeId) : null,
    placeMemoryLinks: placeId ? await db.getAllAsync<RawRow>('SELECT * FROM memory_link WHERE place_id = ?', placeId) : [],
    placeActivities: placeId ? await db.getAllAsync<RawRow>('SELECT id, place_id FROM detected_activity WHERE place_id = ?', placeId) : [],
  };
  await deleteEntry(id);
  lastDeleted = snap;
  return true;
}

async function insertRaw(db: SQLite.SQLiteDatabase, table: string, row: RawRow) {
  const cols = Object.keys(row);
  await db.runAsync(
    `INSERT OR IGNORE INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    cols.map((c) => row[c]),
  );
}

/** Recupera el último registro borrado con «Deshacer», con sus áreas, versiones y lugar. */
export async function restoreDeletedEntry(): Promise<boolean> {
  const snap = lastDeleted;
  if (!snap) return false;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    if (snap.place) await insertRaw(db, 'place', snap.place);
    await insertRaw(db, 'entry', snap.entry);
    for (const r of snap.revisions) await insertRaw(db, 'entry_revision', r);
    for (const r of snap.rooms) await insertRaw(db, 'entry_room', r);
    for (const r of snap.annotationLinks) await insertRaw(db, 'annotation_entry', r);
    for (const r of snap.activities) await insertRaw(db, 'detected_activity', r);
    for (const r of snap.memoryLinks) await insertRaw(db, 'memory_link', r);
    if (snap.place) {
      for (const r of snap.placeMemoryLinks) await insertRaw(db, 'memory_link', r);
      for (const r of snap.placeActivities) {
        await db.runAsync('UPDATE detected_activity SET place_id = ? WHERE id = ?', snap.place.id as string, r.id as string);
      }
    }
  });
  lastDeleted = null;
  return true;
}

/** Palabra de la semana por área: un registro map_word con local_date = lunes de esa semana. */
export async function getWeekWord(roomId: string, weekStart: string): Promise<Entry | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<EntryRow>(
    "SELECT e.* FROM entry e JOIN entry_room er ON er.entry_id = e.id WHERE e.kind = 'map_word' AND er.room_id = ? AND e.local_date = ? ORDER BY e.updated_at DESC LIMIT 1",
    roomId,
    weekStart,
  );
  return row ? toEntry(db, row) : null;
}

export async function listWeekWords(weekStart: string): Promise<Record<string, string>> {
  const db = await getDb();
  const rows = await db.getAllAsync<EntryRow & { room_id: string }>(
    "SELECT e.*, er.room_id FROM entry e JOIN entry_room er ON er.entry_id = e.id WHERE e.kind = 'map_word' AND e.local_date = ?",
    weekStart,
  );
  const out: Record<string, string> = {};
  for (const row of rows) out[row.room_id] = await decryptText(row.text_enc);
  return out;
}

export async function setWeekWord(roomId: string, weekStart: string, word: string): Promise<void> {
  const db = await getDb();
  const existing = await getWeekWord(roomId, weekStart);
  const clean = word.trim();
  if (existing) {
    if (!clean) {
      await deleteEntry(existing.id);
      return;
    }
    await updateEntry(existing.id, clean, [roomId]);
    return;
  }
  if (!clean) return;
  const now = new Date().toISOString();
  const id = newId();
  const enc = await encryptText(clean);
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO entry (id, kind, text_enc, source, occurred_at, created_at, updated_at, local_date, timezone, language, schema_version)
       VALUES (?, 'map_word', ?, 'text', ?, ?, ?, ?, ?, 'es', ?)`,
      id,
      enc,
      now,
      now,
      now,
      weekStart,
      timezone(),
      SCHEMA_VERSION,
    );
    await setRooms(db, id, [roomId]);
  });
}

export async function exportAll(): Promise<string> {
  const db = await getDb();
  const rooms = await db.getAllAsync<Record<string, unknown>>('SELECT * FROM room ORDER BY sort_order');
  const entryRows = await db.getAllAsync<EntryRow & { schema_version: number; place_id: string | null }>('SELECT * FROM entry ORDER BY occurred_at');
  const links = await db.getAllAsync<{ entry_id: string; room_id: string; status: string | null }>(
    'SELECT entry_id, room_id, status FROM entry_room',
  );
  const revisions = await db.getAllAsync<{ id: string; entry_id: string; text_enc: string; room_ids_enc: string | null; changed_at: string }>(
    'SELECT * FROM entry_revision ORDER BY changed_at',
  );
  const entries = [];
  for (const row of entryRows) {
    const e = await toEntry(db, row);
    entries.push({
      id: e.id,
      kind: e.kind,
      text: e.text,
      source: e.source,
      occurredAt: e.occurredAt,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      localDate: e.localDate,
      timezone: e.timezone,
      language: e.language,
      context: e.context,
      roles: e.roles,
      extensions: e.extensions,
      externalProvider: e.externalProvider,
      externalId: e.externalId,
      schemaVersion: row.schema_version,
      placeId: row.place_id ?? null,
      provenance: e.provenance,
      place: e.place,
      roomIds: links.filter((l) => l.entry_id === e.id && l.status !== 'proposed').map((l) => l.room_id),
      proposedRoomIds: links.filter((l) => l.entry_id === e.id && l.status === 'proposed').map((l) => l.room_id),
    });
  }
  const history = [];
  for (const r of revisions) {
    history.push({
      id: r.id,
      entryId: r.entry_id,
      text: await decryptText(r.text_enc),
      roomIds: r.room_ids_enc ? JSON.parse(await decryptText(r.room_ids_enc)) : [],
      changedAt: r.changed_at,
    });
  }
  const exportReserved = async (table: 'place' | 'memory' | 'memory_link' | 'detected_activity') => {
    const rows = await db.getAllAsync<Record<string, unknown> & { data_enc: string }>(
      'SELECT * FROM ' + table + ' ORDER BY created_at',
    );
    const out = [];
    for (const row of rows) {
      const { data_enc, ...rest } = row;
      const item: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(rest)) {
        item[k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())] = v;
      }
      item.data = JSON.parse(await decryptText(data_enc));
      out.push(item);
    }
    return out;
  };

  return JSON.stringify(
    {
      format: 'rom-companero-export',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      rooms: rooms.map((r) => ({
        id: r.id,
        name: r.name,
        parentId: r.parent_id,
        sortOrder: r.sort_order,
        archived: r.archived === 1,
      })),
      entries,
      revisions: history,
      places: await exportReserved('place'),
      memories: await exportReserved('memory'),
      memoryLinks: await exportReserved('memory_link'),
      detectedActivities: await exportReserved('detected_activity'),
    },
    null,
    2,
  );
}

export async function deleteAll(): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM memory_link;
      DELETE FROM memory;
      DELETE FROM detected_activity;
      DELETE FROM annotation_entry;
      DELETE FROM annotation;
      DELETE FROM entry_revision;
      DELETE FROM entry_room;
      DELETE FROM entry;
      DELETE FROM place;
    `);
  });
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE); VACUUM;');
  await destroyKey();
}


export type ImportResult = { added: number; skipped: number };

/** Incorpora una copia JSON exportada. No borra ni sustituye nada que ya exista. */
export async function importExportedCopy(json: string): Promise<ImportResult> {
  let data: any;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('El archivo no es una copia de ROMA.');
  }
  if (!data || data.format !== 'rom-companero-export' || !Array.isArray(data.entries)) {
    throw new Error('El archivo no es una copia de ROMA.');
  }
  const db = await getDb();
  let added = 0;
  let skipped = 0;
  await db.withTransactionAsync(async () => {
    for (const room of Array.isArray(data.rooms) ? data.rooms : []) {
      if (!room?.id || typeof room.name !== 'string') continue;
      await db.runAsync(
        'INSERT OR IGNORE INTO room (id, name, parent_id, sort_order, archived, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        String(room.id),
        room.name,
        room.parentId ?? null,
        Number(room.sortOrder ?? 0),
        room.archived ? 1 : 0,
        new Date().toISOString(),
      );
    }
    for (const place of Array.isArray(data.places) ? data.places : []) {
      if (!place?.id) continue;
      const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM place WHERE id = ?', String(place.id));
      if (exists) continue;
      await db.runAsync(
        'INSERT INTO place (id, data_enc, created_at, updated_at, schema_version) VALUES (?, ?, ?, ?, ?)',
        String(place.id),
        await encryptText(JSON.stringify(place.data ?? {})),
        place.createdAt ?? new Date().toISOString(),
        place.updatedAt ?? new Date().toISOString(),
        Number(place.schemaVersion ?? 2),
      );
    }
    for (const e of data.entries) {
      if (!e?.id || typeof e.text !== 'string') continue;
      const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM entry WHERE id = ?', String(e.id));
      if (exists) {
        skipped += 1;
        continue;
      }
      let placeId: string | null = e.placeId ?? null;
      if (placeId) {
        const place = await db.getFirstAsync<{ id: string }>('SELECT id FROM place WHERE id = ?', placeId);
        if (!place) placeId = null;
      }
      const encJson = async (value: unknown) => (value == null ? null : encryptText(JSON.stringify(value)));
      await db.runAsync(
        `INSERT INTO entry (id, kind, text_enc, source, occurred_at, created_at, updated_at, local_date, timezone, language, context_enc, roles_enc, extensions_enc, external_provider, external_id, schema_version, provenance, place_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        String(e.id),
        String(e.kind ?? 'journal'),
        await encryptText(e.text),
        String(e.source ?? 'text'),
        String(e.occurredAt ?? new Date().toISOString()),
        String(e.createdAt ?? e.occurredAt ?? new Date().toISOString()),
        String(e.updatedAt ?? e.occurredAt ?? new Date().toISOString()),
        String(e.localDate ?? ''),
        String(e.timezone ?? ''),
        e.language ?? 'es',
        await encJson(e.context),
        await encJson(e.roles),
        await encJson(e.extensions ?? {}),
        e.externalProvider ?? null,
        e.externalId ?? null,
        Number(e.schemaVersion ?? SCHEMA_VERSION),
        String(e.provenance ?? 'fact'),
        placeId,
      );
      for (const roomId of Array.isArray(e.roomIds) ? e.roomIds : []) {
        await db.runAsync("INSERT OR IGNORE INTO entry_room (entry_id, room_id, status) VALUES (?, ?, 'confirmed')", String(e.id), String(roomId));
      }
      for (const roomId of Array.isArray(e.proposedRoomIds) ? e.proposedRoomIds : []) {
        await db.runAsync("INSERT OR IGNORE INTO entry_room (entry_id, room_id, status) VALUES (?, ?, 'proposed')", String(e.id), String(roomId));
      }
      added += 1;
    }
    for (const rev of Array.isArray(data.revisions) ? data.revisions : []) {
      if (!rev?.id || !rev.entryId) continue;
      const entry = await db.getFirstAsync<{ id: string }>('SELECT id FROM entry WHERE id = ?', String(rev.entryId));
      if (!entry) continue;
      const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM entry_revision WHERE id = ?', String(rev.id));
      if (exists) continue;
      await db.runAsync(
        'INSERT INTO entry_revision (id, entry_id, text_enc, room_ids_enc, changed_at) VALUES (?, ?, ?, ?, ?)',
        String(rev.id),
        String(rev.entryId),
        await encryptText(String(rev.text ?? '')),
        rev.roomIds ? await encryptText(JSON.stringify(rev.roomIds)) : null,
        String(rev.changedAt ?? new Date().toISOString()),
      );
    }
  });
  return { added, skipped };
}

export { weekStartOf };
