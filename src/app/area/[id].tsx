import { Link, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Screen, text } from '@/ui/ui';
import { Entry, getWeekWord, listJournalInRoom, listRooms, listTreeEntries, setWeekWord } from '@/lib/db';
import { entryTime, sortByTime } from '@/lib/tree';
import { formatDay, formatTime, formatWeek, localDateOf, weekStartOf } from '@/lib/dates';
import { savedHaptic } from '@/lib/motion';
import { colors, serif } from '@/lib/theme';
import { mapAreaOf } from '@/lib/mapAreas';

export default function Area() {
  const { id, desde } = useLocalSearchParams<{ id: string; desde?: string }>();
  const fromTree = desde === 'arbol';
  const router = useRouter();
  const [name, setName] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [word, setWord] = useState('');
  const [savedWord, setSavedWord] = useState('');
  const [error, setError] = useState('');
  const week = weekStartOf(localDateOf(new Date()));

  useFocusEffect(
    useCallback(() => {
      (async () => {
        if (!id) return;
        try {
        const [rooms, list, w] = await Promise.all([
          listRooms(),
          desde === 'arbol'
            ? listTreeEntries().then((all) =>
                sortByTime(all.filter((e) => e.roomIds.includes(id) || e.proposedRoomIds.includes(id))),
              )
            : listJournalInRoom(id),
          getWeekWord(id, week),
        ]);
        setName(rooms.find((r) => r.id === id)?.name ?? '');
        setEntries(list);
        setWord(w?.text ?? '');
        setSavedWord(w?.text ?? '');
        setError('');
        } catch {
          setError('No se ha podido abrir esta área. Vuelve atrás e inténtalo otra vez.');
        }
      })();
    }, [id, week, desde]),
  );

  async function saveWord() {
    if (!id) return;
    await setWeekWord(id, week, word);
    savedHaptic();
    setSavedWord(word.trim());
    setWord(word.trim());
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace(fromTree ? '/' : '/mapa'));

  return (
    <Screen>
      <Pressable onPress={back} accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
        <Text style={styles.back}>{fromTree ? '‹ Árbol' : '‹ Mapa'}</Text>
      </Pressable>
      {id && mapAreaOf(id) ? (
        <Text style={[text.small, { marginTop: 8 }]}>
          Mapa · {mapAreaOf(id)!.name}
        </Text>
      ) : null}
      <Text style={[text.h1, { marginTop: 2 }]}>{name}</Text>
      {fromTree ? <Text style={[text.small, { marginTop: 4 }]}>Lo que has contado de esta rama, con tus palabras.</Text> : null}

      <View style={styles.card}>
        <Text style={text.label}>Una palabra para esta área · {formatWeek(week).toLowerCase()}</Text>
        <View style={styles.wordRow}>
          <TextInput
            value={word}
            onChangeText={setWord}
            placeholder="Sin puntuar. Una palabra basta."
            placeholderTextColor={colors.muted}
            style={styles.wordInput}
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={saveWord}
            accessibilityLabel="Palabra de la semana"
          />
          {word.trim() !== savedWord ? <Button label="Guardar" onPress={saveWord} /> : null}
        </View>
      </View>

      {error ? <Text style={[text.body, { marginTop: 16, color: colors.terracottaInk }]}>{error}</Text> : null}
      <Text style={[text.h2, { marginTop: 28, marginBottom: 4 }]}>Registros</Text>
      {entries.length === 0 ? (
        <Text style={[text.small, { marginTop: 8 }]}>{fromTree ? 'Todavía no has contado nada de esta rama.' : 'Todavía no hay registros situados aquí.'}</Text>
      ) : null}
      {entries.map((e) => (
        <Link key={e.id} href={{ pathname: '/entrada/[id]', params: { id: e.id } }} asChild>
          <Pressable style={styles.entry} accessibilityRole="button">
            <Text style={text.small}>
              {e.kind === 'map_word'
                ? `${formatDay(localDateOf(new Date(entryTime(e))))} · ${formatTime(entryTime(e))}  ·  del Mapa`
                : `${formatDay(e.localDate)} · ${formatTime(e.occurredAt)}`}
              {fromTree && id && e.proposedRoomIds.includes(id) ? '  ·  área propuesta, sin confirmar' : ''}
            </Text>
            <Text style={styles.entryText} numberOfLines={6}>
              {e.text}
            </Text>
          </Pressable>
        </Link>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontSize: 16, color: colors.olive },
  card: {
    marginTop: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'rgba(232, 201, 138, 0.22)',
    borderRadius: 18,
    padding: 16,
  },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordInput: { flex: 1, fontFamily: serif, fontSize: 20, color: colors.ink, paddingVertical: 6 },
  entry: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, gap: 4 },
  entryText: { fontSize: 16, lineHeight: 24, color: colors.inkSoft },
});
