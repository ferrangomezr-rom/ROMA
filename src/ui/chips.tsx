import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PROVENANCE_LABELS, PROVENANCES, Provenance, Room } from '@/lib/db';
import { colors } from '@/lib/theme';

/** Áreas propuestas por ROMA: un toque para aceptar (✓) o quitar (×). */
export function ProposalChips({
  rooms,
  proposed,
  onConfirm,
  onDismiss,
}: {
  rooms: Room[];
  proposed: string[];
  onConfirm: (id: string) => void;
  onDismiss: (id: string) => void;
}) {
  if (!proposed.length) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>ROMA propone estas áreas. Toca ✓ para aceptar o × para quitar.</Text>
      <View style={styles.row}>
        {proposed.map((id) => {
          const name = rooms.find((r) => r.id === id)?.name ?? id;
          return (
            <View key={id} style={styles.chip}>
              <Pressable onPress={() => onConfirm(id)} accessibilityRole="button" accessibilityLabel={'Aceptar ' + name} style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}>
                <Text style={styles.chipText}>{name}</Text>
                <Text style={styles.ok}>✓</Text>
              </Pressable>
              <Pressable onPress={() => onDismiss(id)} accessibilityRole="button" accessibilityLabel={'Quitar ' + name} style={({ pressed }) => [styles.x, pressed && { opacity: 0.6 }]}>
                <Text style={styles.xText}>×</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Selector opcional y discreto del tipo de registro. */
export function ProvenancePicker({ value, onChange }: { value: Provenance; onChange: (p: Provenance) => void }) {
  return (
    <View style={styles.row}>
      {PROVENANCES.map((p) => {
        const on = p === value;
        return (
          <Pressable
            key={p}
            onPress={() => onChange(p)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [styles.small, on && styles.smallOn, pressed && { opacity: 0.75, transform: [{ scale: 0.97 }] }]}>
            <Text style={[styles.smallText, on && styles.smallTextOn]}>{PROVENANCE_LABELS[p]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  label: { fontSize: 13, lineHeight: 19, color: colors.muted },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.olive,
    borderRadius: 999,
    backgroundColor: colors.card,
  },
  main: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingLeft: 12, paddingRight: 6 },
  chipText: { fontSize: 14, color: colors.inkSoft },
  ok: { fontSize: 15, color: colors.olive },
  x: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  xText: { fontSize: 17, color: colors.muted },
  small: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: colors.card },
  smallOn: { borderColor: colors.olive, backgroundColor: colors.oliveSoft },
  smallText: { fontSize: 13, color: colors.muted },
  smallTextOn: { color: colors.ink },
});
