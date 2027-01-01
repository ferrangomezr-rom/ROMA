import * as Location from 'expo-location';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PlaceInput } from '@/lib/db';
import { colors } from '@/lib/theme';

/**
 * Lugar opcional. La ubicación solo se consulta al tocar «Usar mi ubicación».
 * El nombre siempre se puede escribir o corregir a mano.
 */
export function PlaceField({ value, onChange }: { value: PlaceInput | null; onChange: (p: PlaceInput | null) => void }) {
  const [open, setOpen] = useState(Boolean(value));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  async function locate() {
    if (busy) return;
    setBusy(true);
    setNote('');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setNote('Sin permiso de ubicación. Puedes escribir el lugar a mano.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const approx = {
        latitude: Math.round(pos.coords.latitude * 100) / 100,
        longitude: Math.round(pos.coords.longitude * 100) / 100,
      };
      let name = value?.name ?? '';
      let area: string | null = value?.area ?? null;
      try {
        const [geo] = await Location.reverseGeocodeAsync({ latitude: approx.latitude, longitude: approx.longitude });
        if (geo) {
          area = geo.district || geo.city || geo.subregion || geo.region || null;
          if (!name) name = geo.name && geo.name !== geo.street ? geo.name : area || '';
        }
      } catch {
        // Sin nombre automático: se escribe a mano.
      }
      onChange({ name, area, approx });
      setNote(name ? '' : 'Zona guardada. Escribe un nombre para este lugar.');
    } catch {
      setNote('No se ha podido obtener la ubicación. Puedes escribir el lugar a mano.');
    } finally {
      setBusy(false);
    }
  }

  if (!open && !value) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" style={styles.toggle}>
        <Text style={styles.toggleText}>Añadir lugar (opcional)</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.box}>
      <View style={styles.line}>
        <TextInput
          value={value?.name ?? ''}
          onChangeText={(name) => onChange({ name, area: value?.area ?? null, approx: value?.approx ?? null })}
          placeholder="Nombre del lugar, por ejemplo «casa»"
          placeholderTextColor={colors.muted}
          style={styles.input}
          accessibilityLabel="Nombre del lugar"
        />
        <Pressable
          onPress={() => {
            onChange(null);
            setOpen(false);
            setNote('');
          }}
          accessibilityRole="button">
          <Text style={styles.remove}>Quitar</Text>
        </Pressable>
      </View>
      {value?.area ? <Text style={styles.note}>Zona aproximada: {value.area}</Text> : null}
      {Platform.OS !== 'web' ? (
        <Pressable onPress={locate} accessibilityRole="button" style={styles.toggle}>
          <Text style={styles.toggleText}>{busy ? 'Buscando…' : 'Usar mi ubicación'}</Text>
        </Pressable>
      ) : null}
      <Text style={styles.note}>
        Solo si lo tocas. Se guarda una zona aproximada, no la posición exacta. Para poner nombre a la zona, el iPhone consulta los servidores de Apple; también puedes escribirlo a mano.
      </Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  toggleText: { fontSize: 14, color: colors.olive },
  box: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    fontSize: 16,
    color: colors.ink,
    paddingVertical: 6,
  },
  remove: { fontSize: 14, color: colors.muted },
  note: { fontSize: 12, lineHeight: 17, color: colors.muted },
});
