import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { listRooms, listStoredMemories, listTreeEntries } from '@/lib/db';
import { entryTime } from '@/lib/tree';
import { formatDateTime } from '@/lib/dates';
import { colors } from '@/lib/theme';
import { Screen, text } from '@/ui/ui';

type Item = { id: string; at: string; content: string; meta: string; entryId?: string };

/** Memoria completa: todo lo guardado en el Diario, el Mapa y las memorias. */
export default function Memoria() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [entries, memories, rooms] = await Promise.all([listTreeEntries(), listStoredMemories(), listRooms()]);
          const all: Item[] = [
            ...entries.map((e) => {
              const at = entryTime(e);
              const parts = [
                formatDateTime(at),
                e.kind === 'map_word' ? 'del Mapa' : 'del Diario',
                ...e.roomIds.map((id) => rooms.find((r) => r.id === id)?.name).filter(Boolean),
              ];
              return { id: 'entry-' + e.id, at, content: e.text, meta: parts.join('  ·  '), entryId: e.id };
            }),
            ...memories.map((m) => ({
              id: 'memory-' + m.id,
              at: m.at,
              content: [m.title, m.content].filter(Boolean).join('\n'),
              meta: formatDateTime(m.at) + '  ·  memoria',
            })),
          ];
          all.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
          setItems(all);
          setError('');
        } catch {
          setError('No se han podido abrir tus datos en este móvil.');
        } finally {
          setLoaded(true);
        }
      })();
    }, []),
  );

  const q = normalize(query);
  const shown = q ? items.filter((it) => normalize(it.content + ' ' + it.meta).includes(q)) : items;

  return (
    <Screen>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        accessibilityRole="button"
        style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
        <Text style={styles.back}>‹ Árbol</Text>
      </Pressable>
      <Text style={[text.h1, { marginTop: 6 }]}>Raíces</Text>
      <Text style={[text.small, { marginTop: 4, marginBottom: 12 }]}>Todo lo que has guardado, con tus palabras.</Text>
      {error ? <Text style={text.small}>{error}</Text> : null}
      {loaded && !error && items.length === 0 ? (
        <Text style={[text.small, { marginTop: 8 }]}>Aquí irá quedando lo que cuentes, cuando quieras.</Text>
      ) : null}
      {items.length ? (
        <View style={styles.search}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar en tu memoria"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel="Buscar en tu memoria"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" style={styles.clear}>
              <Text style={styles.clearText}>×</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {q && loaded && !error && shown.length === 0 ? (
        <Text style={[text.small, { marginTop: 16 }]}>No hay nada guardado con esas palabras. Prueba con otra.</Text>
      ) : null}
      {shown.map((it) =>
        it.entryId ? (
          <Link key={it.id} href={{ pathname: '/entrada/[id]', params: { id: it.entryId } }} asChild>
            <Pressable style={styles.entry} accessibilityRole="button">
              <Text style={text.small}>{it.meta}</Text>
              <Text style={styles.content} numberOfLines={8}>
                {it.content}
              </Text>
            </Pressable>
          </Link>
        ) : (
          <View key={it.id} style={styles.entry}>
            <Text style={text.small}>{it.meta}</Text>
            <Text style={styles.content}>{it.content}</Text>
          </View>
        ),
      )}
    </Screen>
  );
}

/** Minúsculas y sin tildes, para que «arbol» encuentre «árbol». */
function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const styles = StyleSheet.create({
  back: { fontSize: 16, color: colors.olive },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(232, 201, 138, 0.22)',
    borderRadius: 14,
    backgroundColor: colors.card,
    paddingLeft: 14,
  },
  searchInput: { flex: 1, minHeight: 46, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontSize: 22, color: colors.muted },
  entry: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, gap: 4 },
  content: { fontSize: 16, lineHeight: 24, color: colors.inkSoft },
});
