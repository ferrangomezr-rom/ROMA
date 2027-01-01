import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown } from 'react-native-reanimated';

import { ProposalChips, ProvenancePicker } from '@/ui/chips';
import { RoomPicker } from '@/ui/ui';
import {
  confirmProposedRoom,
  dismissProposedRoom,
  getEntry,
  listRooms,
  PROVENANCE_LABELS,
  Provenance,
  Room,
  updateEntry,
} from '@/lib/db';
import { selectHaptic } from '@/lib/motion';
import { noticeAreaIds, SavedNotice as Notice, savedNoticeLabel } from '@/lib/savedNotice';
import { colors, serif } from '@/lib/theme';
import { SHORT_LABELS } from '@/lib/treeShape';

/** Tiempo que el aviso permanece visible si nadie lo toca. */
export const NOTICE_MS = 7000;

/**
 * Aviso breve y discreto sobre el árbol tras guardar en «Cuéntame».
 * «Cambiar» permite corregir áreas o procedencia, siempre de forma opcional.
 */
export function SavedNotice({
  notice,
  reduceMotion,
  onChanged,
  onClose,
  onContinue,
}: {
  notice: Notice;
  reduceMotion: boolean;
  /** Se llama tras cada corrección, con las áreas que deben encenderse ahora. */
  onChanged: (next: Notice, areaIds: string[]) => void;
  onClose: () => void;
  /** Abre este registro en el Diario para añadirle una continuación. */
  onContinue: (id: string) => void;
}) {
  const [current, setCurrent] = useState<Notice>(notice);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [open, setOpen] = useState(false);
  const [allAreas, setAllAreas] = useState(false);

  useEffect(() => {
    setCurrent(notice);
    setOpen(false);
    setAllAreas(false);
  }, [notice]);

  useEffect(() => {
    listRooms()
      .then(setRooms)
      .catch(() => {});
  }, []);

  // Se retira solo, salvo mientras la persona está corrigiendo algo.
  useEffect(() => {
    if (open) return;
    const t = setTimeout(onClose, NOTICE_MS);
    return () => clearTimeout(t);
  }, [open, current, onClose]);

  async function refresh(patch?: Partial<Notice>) {
    const fresh = await getEntry(current.id);
    const next: Notice = fresh
      ? { ...current, ...patch, confirmed: fresh.roomIds, proposed: fresh.proposedRoomIds, provenance: fresh.provenance }
      : { ...current, ...patch };
    setCurrent(next);
    onChanged(next, noticeAreaIds(next));
  }

  async function confirmProposal(roomId: string) {
    selectHaptic();
    await confirmProposedRoom(current.id, roomId);
    await refresh();
  }

  async function dismissProposal(roomId: string) {
    selectHaptic();
    await dismissProposedRoom(current.id, roomId);
    await refresh();
  }

  async function changeRooms(nextConfirmed: string[]) {
    const nextProposed = current.proposed.filter((id) => !nextConfirmed.includes(id));
    await updateEntry(current.id, current.text, nextConfirmed, {
      provenance: current.provenance,
      proposedRoomIds: nextProposed,
      place: current.place,
    });
    await refresh();
  }

  async function changeProvenance(next: Provenance) {
    selectHaptic();
    await updateEntry(current.id, current.text, current.confirmed, {
      provenance: next,
      proposedRoomIds: current.proposed,
      place: current.place,
    });
    await refresh({ provenance: next });
  }

  const label = savedNoticeLabel(current, SHORT_LABELS);
  const roomName = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(420)}
      exiting={reduceMotion ? undefined : FadeOutDown.duration(320)}
      style={styles.wrap}
      accessibilityLiveRegion="polite">
      <View style={styles.card}>
        <View style={styles.noticeContent}>
          <View style={styles.row}>
            <View style={styles.dot} />
            <Text style={styles.label} numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit minimumFontScale={0.8} accessibilityLabel={label}>
              {label}
            </Text>
          </View>
          <View style={styles.actions}>
          {!open ? (
            <Pressable
              onPress={() => {
                selectHaptic();
                onContinue(current.id);
              }}
              accessibilityRole="button"
              accessibilityLabel="Seguir con este registro en el Diario"
              hitSlop={8}
              style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
              <Text style={styles.actionText}>Seguir</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              selectHaptic();
              if (open) onClose();
              else setOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={open ? 'Listo' : 'Cambiar áreas o procedencia'}
            hitSlop={8}
            style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
            <Text style={styles.actionText}>{open ? 'Listo' : 'Cambiar'}</Text>
          </Pressable>
          </View>
        </View>

        {open ? (
          <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(260)} exiting={reduceMotion ? undefined : FadeOut.duration(160)}>
            <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent} keyboardShouldPersistTaps="handled">
              <Text style={styles.excerpt} numberOfLines={2}>
                {current.text}
              </Text>

              {current.confirmed.length > 0 ? (
                <View style={styles.confirmedRow}>
                  {current.confirmed.map((id) => (
                    <View key={id} style={styles.confirmedPill}>
                      <Text style={styles.confirmedText}>{roomName(id)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {current.proposed.length > 0 ? (
                <ProposalChips rooms={rooms} proposed={current.proposed} onConfirm={confirmProposal} onDismiss={dismissProposal} />
              ) : current.confirmed.length === 0 ? (
                <Text style={styles.small}>Sin área por ahora. Se guarda igual aunque no elijas ninguna.</Text>
              ) : null}

              <Pressable
                onPress={() => {
                  selectHaptic();
                  setAllAreas((v) => !v);
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.65 }]}>
                <Text style={styles.toggleText}>{allAreas ? 'Ocultar todas las áreas' : 'Elegir otras áreas'}</Text>
              </Pressable>
              {allAreas ? <RoomPicker rooms={rooms} selected={current.confirmed} onChange={changeRooms} /> : null}

              <Text style={styles.sectionLabel}>PROCEDENCIA · {PROVENANCE_LABELS[current.provenance].toUpperCase()}</Text>
              <ProvenancePicker value={current.provenance} onChange={changeProvenance} />
            </ScrollView>
          </Animated.View>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, bottom: 6, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(232, 201, 138, 0.34)',
    backgroundColor: 'rgba(19, 19, 22, 0.96)',
    paddingHorizontal: 16,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  noticeContent: { paddingTop: 10, paddingBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 14 },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.gold },
  label: { flex: 1, minWidth: 0, fontFamily: serif, fontSize: 16, color: colors.ink },
  action: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 4 },
  actionText: { fontSize: 14, color: colors.olive, letterSpacing: 0.3 },

  panel: { maxHeight: 330 },
  panelContent: { gap: 10, paddingBottom: 14, paddingTop: 4 },
  excerpt: { fontFamily: serif, fontSize: 14.5, lineHeight: 21, color: colors.inkSoft, fontStyle: 'italic' },
  confirmedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  confirmedPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.goldLine,
    backgroundColor: colors.oliveSoft,
  },
  confirmedText: { fontSize: 13.5, color: colors.gold },
  small: { fontSize: 13, lineHeight: 19, color: colors.muted },
  toggle: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
  toggleText: { fontSize: 14, color: colors.olive },
  sectionLabel: { fontSize: 11, letterSpacing: 2.4, color: colors.muted, marginTop: 4 },
});
