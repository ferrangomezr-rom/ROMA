import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PageHeader, Screen, text } from '@/ui/ui';
import { listJournal, listRooms, listWeekWords, Room } from '@/lib/db';
import { formatWeek, localDateOf, weekStartOf } from '@/lib/dates';
import { colors, serif } from '@/lib/theme';
import { MAP_AREAS, MAP_VIEW_LINE, mapAreaOf } from '@/lib/mapAreas';

export default function Mapa() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [words, setWords] = useState<Record<string, string>>({});
  const [unplaced, setUnplaced] = useState(0);
  const [error, setError] = useState('');
  const week = weekStartOf(localDateOf(new Date()));

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
        const [r, entries, w] = await Promise.all([listRooms(), listJournal(), listWeekWords(week)]);
        const c: Record<string, number> = {};
        let free = 0;
        for (const e of entries) {
          if (!e.roomIds.length) free++;
          for (const id of e.roomIds) c[id] = (c[id] ?? 0) + 1;
        }
        setRooms(r);
        setCounts(c);
        setUnplaced(free);
        setWords(w);
        setError('');
        } catch {
          setError('No se han podido abrir tus datos en este móvil. Cierra ROMA y vuelve a abrirla.');
        }
      })();
    }, [week]),
  );

  return (
    <Screen>
      <PageHeader
        title="Mapa"
        subtitle="Una foto de tu momento, con las palabras que has puesto a cada área esta semana. ¿Qué área quieres mirar hoy?"
      />
      <Text style={[text.body, { marginTop: 14 }]}>{MAP_VIEW_LINE}</Text>
      <Text style={[text.small, { marginTop: 6 }]}>{formatWeek(week)}</Text>

      {error ? <Text style={[text.body, { marginTop: 20, color: colors.terracottaInk }]}>{error}</Text> : null}
      <View style={styles.list}>
        {[...MAP_AREAS.map((a) => ({ id: a.id, name: a.name, rooms: a.branches.flatMap((id) => rooms.filter((r) => r.id === id)) })),
          { id: 'otras', name: '', rooms: rooms.filter((r) => !mapAreaOf(r.id)) }]
          .filter((group) => group.rooms.length > 0)
          .map((group) => (
          <View key={group.id} style={styles.group}>
            {group.name ? <Text style={styles.groupName} accessibilityRole="header">{group.name}</Text> : null}
            {group.rooms.map((room) => {
          const n = counts[room.id] ?? 0;
          return (
            <Link key={room.id} href={{ pathname: '/area/[id]', params: { id: room.id } }} asChild>
              <Pressable style={styles.row} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{room.name}</Text>
                  <Text style={text.small}>
                    {words[room.id] ? `Esta semana: ${words[room.id]}` : 'Sin palabra esta semana'}
                    {n ? `  ·  ${n} ${n === 1 ? 'registro' : 'registros'}` : ''}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </Link>
          );
            })}
          </View>
          ))}
      </View>

      {unplaced ? (
        <Text style={[text.small, { marginTop: 18 }]}>
          {unplaced === 1 ? 'Hay 1 registro sin situar' : `Hay ${unplaced} registros sin situar`} en el Diario. No hace falta situarlos.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 8 },
  group: { marginTop: 24 },
  groupName: { fontFamily: serif, fontSize: 23, color: colors.gold, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.goldLine },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    gap: 10,
  },
  name: { fontFamily: serif, fontSize: 19, color: colors.ink, marginBottom: 2 },
  chevron: { fontSize: 24, color: colors.muted },
});
