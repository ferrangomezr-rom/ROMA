const pad = (n: number) => String(n).padStart(2, '0');

export function localDateOf(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function timezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

/** Lunes de la semana de una fecha local YYYY-MM-DD. */
export function weekStartOf(localDate: string): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return localDateOf(date);
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatDay(localDate: string): string {
  const today = localDateOf(new Date());
  if (localDate === today) return 'Hoy';
  const [y, m, d] = localDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (localDate === localDateOf(yesterday)) return 'Ayer';
  return cap(
    new Intl.DateTimeFormat('es', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
    }).format(date),
  );
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${formatDay(localDateOf(d))} · ${formatTime(iso)}`;
}

export function formatWeek(weekStart: string): string {
  const [y, m, d] = weekStart.split('-').map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const f = (x: Date) => new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(x);
  return `Semana del ${f(start)} al ${f(end)}`;
}
