import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, RoomPicker, Screen, text } from '@/ui/ui';
import { ProposalChips, ProvenancePicker } from '@/ui/chips';
import { PlaceField } from '@/ui/place';
import {
  confirmProposedRoom,
  deleteEntry,
  dismissProposedRoom,
  Entry,
  getEntry,
  listRevisions,
  listRooms,
  PlaceInput,
  Provenance,
  Revision,
  Room,
  updateEntry,
} from '@/lib/db';
import { formatDateTime } from '@/lib/dates';
import { colors, serif } from '@/lib/theme';

export default function Entrada() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [draft, setDraft] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [missing, setMissing] = useState(false);
  const [proposed, setProposed] = useState<string[]>([]);
  const [provenance, setProvenance] = useState<Provenance>('fact');
  const [place, setPlace] = useState<PlaceInput | null>(null);
  const [placeTouched, setPlaceTouched] = useState(false);

  useEffect(() => {
    (async () => {
      if (!id) return;
      const [e, r, h] = await Promise.all([getEntry(id), listRooms(), listRevisions(id)]);
      if (!e) {
        setMissing(true);
        return;
      }
      setEntry(e);
      setDraft(e.text);
      setSelected(e.roomIds);
      setRooms(r);
      setRevisions(h);
      setProposed(e.proposedRoomIds);
      setProvenance(e.provenance);
      setPlace(e.place ? { name: e.place.name, area: e.place.area } : null);
    })();
  }, [id]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/diario'));

  async function save() {
    if (!entry || !draft.trim()) return;
    const placeOption =
      placeTouched || (place?.name ?? '') !== (entry.place?.name ?? '')
        ? place && place.name.trim()
          ? place
          : null
        : undefined;
    await updateEntry(entry.id, draft, selected, {
      provenance,
      proposedRoomIds: proposed.filter((r) => !selected.includes(r)),
      place: placeOption,
    });
    back();
  }

  async function remove() {
    if (!entry) return;
    await deleteEntry(entry.id);
    back();
  }

  const roomName = (rid: string) => rooms.find((r) => r.id === rid)?.name ?? '';

  return (
    <Screen>
      <Pressable onPress={back} accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
        <Text style={styles.back}>‹ Volver</Text>
      </Pressable>
      {missing ? <Text style={[text.body, { marginTop: 20 }]}>Este registro ya no existe.</Text> : null}
      {entry ? (
        <>
          <Text style={[text.brand, { marginTop: 8 }]}>{formatDateTime(entry.occurredAt)}</Text>
          <Text style={text.h1}>Registro</Text>
          <View style={styles.card}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              multiline
              style={styles.input}
              textAlignVertical="top"
              accessibilityLabel="Texto del registro"
            />
            <Text style={text.small}>Para dictar, toca el micrófono del teclado.</Text>
          </View>

          <Text style={[text.label, { marginTop: 22 }]}>En el mapa (opcional)</Text>
          <RoomPicker rooms={rooms} selected={selected} onChange={setSelected} />
          {proposed.filter((r) => !selected.includes(r)).length ? (
            <View style={{ marginTop: 12 }}>
              <ProposalChips
                rooms={rooms}
                proposed={proposed.filter((r) => !selected.includes(r))}
                onConfirm={async (rid) => {
                  await confirmProposedRoom(entry.id, rid);
                  setProposed((p) => p.filter((x) => x !== rid));
                  setSelected((sel) => [...sel, rid]);
                }}
                onDismiss={async (rid) => {
                  await dismissProposedRoom(entry.id, rid);
                  setProposed((p) => p.filter((x) => x !== rid));
                }}
              />
            </View>
          ) : null}

          <Text style={[text.label, { marginTop: 22 }]}>Tipo de registro</Text>
          <ProvenancePicker value={provenance} onChange={setProvenance} />

          <Text style={[text.label, { marginTop: 22 }]}>Lugar (opcional)</Text>
          <PlaceField
            value={place}
            onChange={(p) => {
              setPlace(p);
              setPlaceTouched(true);
            }}
          />

          <View style={styles.row}>
            <Button label="Guardar cambios" onPress={save} disabled={!draft.trim()} />
          </View>

          {revisions.length ? (
            <View style={{ marginTop: 26 }}>
              <Pressable onPress={() => setShowHistory((v) => !v)} accessibilityRole="button">
                <Text style={styles.link}>
                  {showHistory ? 'Ocultar versiones anteriores' : `Versiones anteriores (${revisions.length})`}
                </Text>
              </Pressable>
              {showHistory
                ? revisions.map((r) => (
                    <View key={r.id} style={styles.revision}>
                      <Text style={text.small}>Hasta {formatDateTime(r.changedAt)}</Text>
                      <Text style={styles.revisionText}>{r.text}</Text>
                      {r.roomIds.length ? (
                        <Text style={text.small}>Mapa: {r.roomIds.map(roomName).filter(Boolean).join(', ')}</Text>
                      ) : null}
                    </View>
                  ))
                : null}
            </View>
          ) : null}

          <View style={{ marginTop: 30 }}>
            {confirmDelete ? (
              <View style={styles.confirm}>
                <Text style={text.body}>¿Borrar este registro y sus versiones anteriores? No se puede deshacer.</Text>
                <View style={styles.confirmRow}>
                  <Button label="Cancelar" kind="quiet" onPress={() => setConfirmDelete(false)} />
                  <Button label="Sí, borrar" kind="danger" onPress={remove} />
                </View>
              </View>
            ) : (
              <Button label="Borrar registro" kind="quiet" onPress={() => setConfirmDelete(true)} />
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontSize: 16, color: colors.olive },
  card: {
    marginTop: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  input: { minHeight: 160, fontFamily: serif, fontSize: 18, lineHeight: 27, color: colors.ink, padding: 0 },
  row: { marginTop: 22, alignItems: 'flex-end' },
  link: { fontSize: 15, color: colors.olive },
  revision: { marginTop: 12, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.line, gap: 3 },
  revisionText: { fontSize: 15, lineHeight: 22, color: colors.inkSoft },
  confirm: { gap: 12, padding: 14, borderRadius: 12, backgroundColor: colors.paperDeep },
  confirmRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
