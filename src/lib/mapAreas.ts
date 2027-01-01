// El Mapa ROM es la vista de lejos (6 áreas); ROMA, la vista de cerca (12 ramas).
// Solo presentación: los ids internos y los datos guardados no cambian.

export type MapArea = {
  id: 'fisica' | 'mental' | 'social' | 'intelectual' | 'espiritual' | 'financiera';
  name: string;
  branches: readonly [string, string];
};

export const SHORT_LABELS: Record<string, string> = {
  fisica: 'Cuerpo',
  deportiva: 'Movimiento',
  mental: 'Interior',
  personal: 'Personal',
  familiar: 'Familia',
  social: 'Personas',
  intelectual: 'Aprender',
  creativa: 'Escritura',
  espiritual: 'Sentido',
  voluntariado: 'Servicio',
  economica: 'Recursos',
  oficios: 'Trabajo',
};

export const MAP_AREAS: readonly MapArea[] = [
  { id: 'fisica', name: 'Física', branches: ['fisica', 'deportiva'] },
  { id: 'mental', name: 'Mental', branches: ['mental', 'personal'] },
  { id: 'social', name: 'Social', branches: ['familiar', 'social'] },
  { id: 'intelectual', name: 'Intelectual', branches: ['intelectual', 'creativa'] },
  { id: 'espiritual', name: 'Espiritual', branches: ['espiritual', 'voluntariado'] },
  { id: 'financiera', name: 'Financiera', branches: ['economica', 'oficios'] },
];

/** Mapeo explícito: cada rama de ROMA → el área del Mapa a la que pertenece. */
export const BRANCH_TO_MAP: Readonly<Record<string, MapArea['id']>> = {
  fisica: 'fisica',
  deportiva: 'fisica',
  mental: 'mental',
  personal: 'mental',
  familiar: 'social',
  social: 'social',
  intelectual: 'intelectual',
  creativa: 'intelectual',
  espiritual: 'espiritual',
  voluntariado: 'espiritual',
  economica: 'financiera',
  oficios: 'financiera',
};

export const MAP_VIEW_LINE = 'El Mapa te muestra tu vida de lejos, en 6 áreas. ROMA, de cerca, en 12.';

export function mapAreaOf(branchId: string): MapArea | undefined {
  const id = BRANCH_TO_MAP[branchId];
  return MAP_AREAS.find((a) => a.id === id);
}

const ORIGINAL_NAMES: Record<string, string> = {
  familiar: 'Familiar',
  social: 'Social, amistades y comunidad',
  voluntariado: 'Voluntariado y servicio',
  personal: 'Personal',
  mental: 'Mental / casa interior',
  fisica: 'Física y salud',
  intelectual: 'Intelectual',
  creativa: 'Creativa',
  espiritual: 'Espiritual',
  deportiva: 'Deportiva / movimiento / juego',
  economica: 'Económica / recursos',
  oficios: 'Oficios y profesiones',
};

export const GROUPED_BRANCH_IDS: string[] = MAP_AREAS.flatMap((a) => [...a.branches]);

/** Devuelve las áreas con su nombre visible y juntas por parejas, sin modificar la base de datos. */
export function presentRooms<T extends { id: string; name: string }>(rooms: readonly T[]): T[] {
  const rank = (id: string) => {
    const i = GROUPED_BRANCH_IDS.indexOf(id);
    return i < 0 ? GROUPED_BRANCH_IDS.length : i;
  };
  return rooms
    .map((r) => ({
      ...r,
      name: SHORT_LABELS[r.id] && (r.name === ORIGINAL_NAMES[r.id]) ? SHORT_LABELS[r.id] : r.name,
    }))
    .sort((a, b) => rank(a.id) - rank(b.id));
}
