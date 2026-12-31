import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputInstance } from 'react-native';

import { Button, RoomPicker, Screen, text } from '@/ui/ui';
import { ProposalChips, ProvenancePicker } from '@/ui/chips';
import { PlaceField } from '@/ui/place';
import { proposeAreas } from '@/lib/areas';
import {
  confirmProposedRoom,
  createJournal,
  dismissProposedRoom,
  Entry,
  listJournal,
  listRooms,
  PlaceInput,
  Provenance,
  PROVENANCE_LABELS,
  Room,
} from '@/lib/db';
import { formatDay, formatTime } from '@/lib/dates';
import { colors, serif } from '@/lib/theme';

export default function Diario() {
  const { escribir } = useLocalSearchParams<{ escribir?: string }>();
  const inputRef = useRef<TextInputInstance>(null);
  const [draft, setDraft] = useState('');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [placing, setPlacing] = useState(false);
  const [provenance, setProvenance] = useState<Provenance>('fact');
  const [typeOpen, setTypeOpen] = useState(false);
  const [place, setPlace] = useState<PlaceInput | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [r, e] = await Promise.all([listRooms(), listJournal()]);
      setRooms(r);
      setEntries(e);
      setError('');
    } catch {
      setError('No se han podido abrir tus datos en este móvil.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      // Desde «Cuéntame»: teclado listo para dictar o escribir.
      if (escribir === '1') {
        const t = setTimeout(() => inputRef.current?.focus(), 350);
        return () => clearTimeout(t);
      }
    }, [load, escribir]),
  );

  async function save() {
    if (!draft.trim() || saving) return;
    setSaving(true);
    try {
      const proposed = proposeAreas(draft, selected);
      const id = await createJournal(draft, selected, {
        provenance,
        proposedRoomIds: proposed,
        place: place && place.name.trim() ? place : null,
      });
      setDraft('');
      setSelected([]);
      setPlacing(false);
      setProvenance('fact');
      setTypeOpen(false);
      setPlace(null);
      setJustSaved(proposed.length ? id : null);
      await load();
    } catch {
      setError('No se ha podido guardar. Tu texto sigue aquí.');
    } finally {
      setSaving(false);
    }
  }

  async function confirm(entryId: string, roomId: string) {
    await confirmProposedRoom(entryId, roomId);
    await load();
  }
  async function dismiss(entryId: string, roomId: string) {
    await dismissProposedRoom(entryId, roomId);
    await load();
  }

  const roomName = (id: string) => rooms.find((r) => r.id === id)?.name ?? '';
  const groups: { day: string; items: Entry[] }[] = [];
  for (const e of entries) {
    const last = groups[groups.length - 1];
    if (last && last.day === e.localDate) last.items.push(e);
    else groups.push({ day: e.localDate, items: [e] });
  }

  return (
    <Screen>
      <Text style={text.brand}>ROMA</Text>
      <Text style={text.h1}>Hoy</Text>

      <View style={styles.card}>
        <TextInput
          ref={inputRef}
          value={draft}
          onChangeText={setDraft}
          multiline
          placeholder="Escribe lo que ha pasado, como lo contarías."
          placeholderTextColor={colors.muted}
          style={styles.input}
          textAlignVertical="top"
          accessibilityLabel="Nuevo registro"
        />
        <Text style={text.small}>Para dictar, toca el micrófono del teclado.</Text>

        <View style={styles.options}>
          <Pressable onPress={() => setPlacing((v) => !v)} style={styles.placeToggle} accessibilityRole="button">
            <Text style={styles.placeText}>
              {placing ? 'Ocultar áreas' : selected.length ? `En el mapa: ${selected.length}` : 'Situar en el mapa (opcional)'}
            </Text>
          </Pressable>
          <Pressable onPress={() => setTypeOpen((v) => !v)} style={styles.placeToggle} accessibilityRole="button">
            <Text style={styles.placeText}>
              {typeOpen ? 'Ocultar tipo' : provenance === 'fact' ? 'Tipo: hecho' : `Tipo: ${PROVENANCE_LABELS[provenance].toLowerCase()}`}
            </Text>
          </Pressable>
        </View>
        {placing ? <RoomPicker rooms={rooms} selected={selected} onChange={setSelected} /> : null}
        {typeOpen ? <ProvenancePicker value={provenance} onChange={setProvenance} /> : null}
        <PlaceField value={place} onChange={setPlace} />

        <View style={styles.actions}>
          <Button label="Guardar" onPress={save} disabled={!draft.trim() || saving} />
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {groups.length === 0 && !error ? (
        <Text style={[text.small, { marginTop: 28 }]}>Todavía no hay registros. Escribe cuando quieras.</Text>
      ) : null}

      {groups.map((g) => (
        <View key={g.day} style={styles.group}>
          <Text style={styles.day}>{formatDay(g.day)}</Text>
          {g.items.map((e) => (
            <View key={e.id} style={styles.entry}>
              <Link href={{ pathname: '/entrada/[id]', params: { id: e.id } }} asChild>
                <Pressable accessibilityRole="button" style={{ gap: 4 }}>
                  <Text style={text.small}>
                    {formatTime(e.occurredAt)}
                    {e.provenance !== 'fact' ? '  ·  ' + PROVENANCE_LABELS[e.provenance] : ''}
                    {e.place ? '  ·  ' + e.place.name : ''}
                    {e.roomIds.length ? '  ·  ' + e.roomIds.map(roomName).filter(Boolean).join(', ') : ''}
                  </Text>
                  <Text style={styles.entryText} numberOfLines={6}>
                    {e.text}
                  </Text>
                </Pressable>
              </Link>
              {e.proposedRoomIds.length ? (
                <View style={{ marginTop: 8 }}>
                  <ProposalChips
                    rooms={rooms}
                    proposed={e.proposedRoomIds}
                    onConfirm={(rid) => confirm(e.id, rid)}
                    onDismiss={(rid) => dismiss(e.id, rid)}
                  />
                </View>
              ) : null}
              {justSaved === e.id && e.proposedRoomIds.length ? (
                <Text style={[text.small, { marginTop: 6 }]}>Guardado. Si no tocas nada, queda sin clasificar.</Text>
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  input: {
    minHeight: 150,
    fontFamily: serif,
    fontSize: 18,
    lineHeight: 27,
    color: colors.ink,
    padding: 0,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  placeToggle: { alignSelf: 'flex-start', paddingVertical: 4 },
  placeText: { fontSize: 14, color: colors.olive },
  actions: { alignItems: 'flex-end' },
  error: { marginTop: 16, color: colors.terracottaInk, fontSize: 14 },
  group: { marginTop: 28 },
  day: { fontFamily: serif, fontSize: 19, color: colors.ink, marginBottom: 6 },
  entry: {
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  entryText: { fontSize: 16, lineHeight: 24, color: colors.inkSoft },
});
