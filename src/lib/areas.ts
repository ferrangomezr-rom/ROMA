// Diccionario local de palabras por área, en español y catalán. Sin red.
// Las claves se comparan normalizadas (minúsculas, sin acentos).

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9ñ' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const AREA_WORDS: Record<string, string[]> = {
  familiar: [
    'familia', 'padre', 'madre', 'papa', 'mama', 'hermano', 'hermana', 'hermanos', 'hijo', 'hija', 'abuelo', 'abuela',
    'primo', 'prima', 'tio', 'tia', 'pare', 'mare', 'germa', 'germana', 'germans', 'fill', 'filla', 'avi', 'avia', 'familia',
  ],
  social: [
    'amigo', 'amiga', 'amigos', 'amigas', 'amistad', 'cena con', 'quedada', 'quedar', 'comunidad', 'vecino', 'vecina',
    'companeros', 'conversacion', 'encuentro', 'fiesta', 'amic', 'amiga', 'amics', 'amistat', 'veí', 'veina', 'trobada', 'sopar amb',
  ],
  voluntariado: ['voluntariado', 'voluntario', 'voluntaria', 'ayudar', 'servicio', 'voluntariat', 'voluntari', 'ajudar', 'servei'],
  personal: ['descanso', 'descansar', 'paseo', 'pasear', 'tiempo para mi', 'solo', 'sola', 'descans', 'passeig', 'passejar', 'temps per a mi'],
  mental: [
    'animo', 'calma', 'tranquilo', 'tranquila', 'nervioso', 'nerviosa', 'cansado', 'cansada', 'cansancio', 'atencion',
    'estres', 'agobiado', 'agobiada', 'emocion', 'triste', 'alegre', 'preocupado', 'preocupada', 'dormi', 'sueno',
    'anim', 'tranquil', 'tranquil·la', 'nervios', 'cansat', 'cansada', 'atencio', 'trist', 'content', 'preocupat',
  ],
  fisica: [
    'salud', 'medico', 'medica', 'fisio', 'dolor', 'molestia', 'lesion', 'comida', 'comer', 'comi', 'desayuno', 'almuerzo',
    'cenar', 'cuerpo', 'energia', 'enfermo', 'enferma', 'peso',
    'salut', 'metge', 'metgessa', 'dolor', 'molestia', 'lesio', 'menjar', 'dinar', 'sopar', 'esmorzar', 'cos', 'energia', 'malalt',
  ],
  intelectual: [
    'leer', 'lei', 'leyendo', 'lectura', 'libro', 'estudiar', 'estudie', 'aprender', 'aprendi', 'curso', 'clase', 'podcast',
    'articulo lei', 'investigar',
    'llegir', 'llegit', 'lectura', 'llibre', 'estudiar', 'aprendre', 'curs', 'classe',
  ],
  creativa: [
    'escribir', 'escribi', 'escrito', 'escribiendo', 'texto', 'articulo', 'dibujar', 'dibuje', 'pintar', 'musica', 'guitarra',
    'foto', 'fotos', 'video', 'idea', 'proyecto creativo', 'disenar',
    'escriure', 'escrit', 'dibuixar', 'pintar', 'musica', 'dissenyar',
  ],
  espiritual: [
    'anclaje', 'anclajes', 'valores', 'sentido', 'meditar', 'meditacion', 'orar', 'rezar', 'contemplar', 'gratitud', 'silencio',
    'ancoratge', 'valors', 'sentit', 'meditar', 'meditacio', 'pregar', 'silenci',
  ],
  deportiva: [
    'correr', 'corri', 'corriendo', 'carrera', 'entrenar', 'entrene', 'entreno', 'entrenamiento', 'sesion', 'doble sesion',
    'gimnasio', 'gym', 'cinta', 'km', 'kilometros', 'bici', 'bicicleta', 'nadar', 'nade', 'series', 'rodaje', 'partido',
    'futbol', 'pesas', 'estiramientos', 'movilidad', 'jugar', 'deporte',
    'correr', 'corregut', 'cursa', 'entrenar', 'entrenament', 'sessio', 'gimnas', 'quilometres', 'natacio', 'esport', 'jugar',
  ],
  economica: [
    'dinero', 'gasto', 'gastos', 'gaste', 'ingreso', 'ingresos', 'cobre', 'pague', 'pagar', 'factura', 'banco', 'ahorro',
    'presupuesto', 'compra', 'precio', 'euros',
    'diners', 'despesa', 'despeses', 'ingressos', 'pagar', 'factura', 'banc', 'estalvi', 'pressupost', 'compra', 'preu',
  ],
  oficios: [
    'trabajo', 'trabaje', 'trabajando', 'oficina', 'reunion', 'cliente', 'clientes', 'proyecto', 'entrevista', 'jefe',
    'empleo', 'curro',
    'feina', 'treball', 'treballar', 'oficina', 'reunio', 'client', 'projecte', 'entrevista',
  ],
};

const normalizedDict: Record<string, string[]> = Object.fromEntries(
  Object.entries(AREA_WORDS).map(([id, words]) => [id, [...new Set(words.map(normalize))]]),
);

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Propone hasta tres áreas a partir del texto. Solo propone: nunca clasifica por sí sola. */
export function proposeAreas(text: string, exclude: string[] = []): string[] {
  const norm = ' ' + normalize(text) + ' ';
  const scored: { id: string; score: number }[] = [];
  for (const [id, words] of Object.entries(normalizedDict)) {
    if (exclude.includes(id)) continue;
    let score = 0;
    for (const w of words) {
      const re = new RegExp('(^|[^a-z0-9])' + escapeRegExp(w) + '(s|es)?([^a-z0-9]|$)');
      if (re.test(norm)) score += w.includes(' ') ? 2 : 1;
    }
    if (score > 0) scored.push({ id, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.id);
}
