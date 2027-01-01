import { useRouter } from 'expo-router';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { PlaceField } from '@/ui/place';
import { proposeAreas } from '@/lib/areas';
import { createJournal, listRooms, PlaceInput } from '@/lib/db';
import { savedHaptic, selectHaptic, tapHaptic } from '@/lib/motion';
import { setSavedNotice } from '@/lib/savedNotice';
import { colors, serif } from '@/lib/theme';

/**
 * «Cuéntame»: escribir o dictar y guardar. Nada más.
 * Al guardar se vuelve directamente al árbol, que muestra un aviso breve
 * («Guardado en …» con «Cambiar») y enciende las ramas correspondientes.
 */
export default function Cuentame() {
  const router = useRouter();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [draft, setDraft] = useState('');
  const [place, setPlace] = useState<PlaceInput | null>(null);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Precarga las áreas para que el aviso del árbol aparezca sin espera.
    listRooms().catch(() => {});
    // Tras la animación de la hoja: si se enfoca antes, iOS a veces no abre el teclado.
    const t = setTimeout(() => inputRef.current?.focus(), Platform.OS === 'web' ? 60 : 420);
    return () => clearTimeout(t);
  }, []);

  function closeToTree() {
    tapHaptic();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function save() {
    const clean = draft.trim();
    if (!clean || saving) return;
    setSaving(true);
    setError('');
    try {
      const proposed = proposeAreas(clean);
      const id = await createJournal(clean, [], {
        provenance: 'fact',
        proposedRoomIds: proposed,
        place,
      });
      setSavedNotice({ id, text: clean, confirmed: [], proposed, provenance: 'fact', place });
      // El campo queda vacío para la próxima vez, aunque la pantalla siga montada.
      setDraft('');
      setPlace(null);
      setPlaceOpen(false);
      Keyboard.dismiss();
      savedHaptic();
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch {
      setError('No se ha podido guardar en este móvil. Inténtalo de nuevo.');
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 4 : 0}>
        {/* Cabecera mínima */}
        <View style={styles.topBar}>
          <Pressable
            onPress={closeToTree}
            accessibilityRole="button"
            accessibilityLabel="Cerrar y volver al árbol"
            style={({ pressed }) => [styles.topAction, pressed && { opacity: 0.6 }]}>
            <Text style={styles.closeText}>Cerrar</Text>
          </Pressable>
          <Text style={styles.topTitle}>CUÉNTAME</Text>
          <Pressable
            onPress={save}
            disabled={!draft.trim() || saving}
            accessibilityRole="button"
            accessibilityLabel="Guardar registro"
            style={({ pressed }) => [
              styles.savePill,
              (!draft.trim() || saving) && styles.savePillDisabled,
              pressed && draft.trim() && { opacity: 0.82, transform: [{ scale: 0.97 }] },
            ]}>
            <Text style={styles.savePillText}>{saving ? 'Guardando…' : 'Guardar'}</Text>
          </Pressable>
        </View>

        {/* Hoja de escritura / dictado sin fricción */}
        <View style={styles.writeStage}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.writeScroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive">
            <TextInput
              ref={inputRef}
              value={draft}
              onChangeText={setDraft}
              multiline
              editable
              showSoftInputOnFocus
              placeholder="Cuéntame lo que ha pasado, como te salga…"
              placeholderTextColor="rgba(163, 154, 139, 0.56)"
              style={styles.input}
              textAlignVertical="top"
              accessibilityLabel="Tu registro"
              {...(Platform.OS === 'web' ? { spellCheck: false } : {})}
            />
            {placeOpen ? (
              <View style={styles.placeBox}>
                <PlaceField value={place} onChange={setPlace} />
              </View>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </ScrollView>

          {/* Barra discreta encima del teclado: guía del micrófono + lugar opcional */}
          <View style={styles.dock}>
            <Pressable
              onPress={() => inputRef.current?.focus()}
              accessibilityRole="button"
              accessibilityLabel="Abrir el teclado. Para dictar, toca el micrófono del teclado."
              style={({ pressed }) => [styles.micHint, pressed && { opacity: 0.65 }]}>
              <Svg width={15} height={15} viewBox="0 0 24 24">
                <Rect x={9} y={3} width={6} height={11} rx={3} stroke={colors.gold} strokeWidth={1.5} fill="none" />
                <Path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" stroke={colors.gold} strokeWidth={1.5} fill="none" strokeLinecap="round" />
                <Path d="M12 18v3" stroke={colors.gold} strokeWidth={1.5} strokeLinecap="round" />
              </Svg>
              <Text style={styles.micHintText}>Toca el micrófono del teclado para dictar</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                selectHaptic();
                setPlaceOpen((v) => !v);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.dockBtn, pressed && { opacity: 0.65 }]}>
              <Text style={styles.dockBtnText}>{place?.name ? place.name : placeOpen ? 'Ocultar lugar' : 'Lugar'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(232, 201, 138, 0.14)',
  },
  topAction: { minWidth: 64, minHeight: 44, justifyContent: 'center' },
  closeText: { fontSize: 15, color: colors.muted },
  topTitle: { fontFamily: serif, fontSize: 12, letterSpacing: 3.5, color: colors.gold },
  savePill: {
    minHeight: 38,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savePillDisabled: { opacity: 0.28 },
  savePillText: { fontSize: 14, fontWeight: '500', color: colors.onGold },

  writeStage: { flex: 1 },
  writeScroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 26, paddingBottom: 24 },
  input: {
    flex: 1,
    minHeight: 240,
    fontFamily: serif,
    fontSize: 21,
    lineHeight: 32,
    color: colors.ink,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, unknown>) : {}),
  },
  placeBox: { marginTop: 18 },
  error: { marginTop: 14, color: colors.terracottaInk, fontSize: 14 },

  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(232, 201, 138, 0.14)',
    backgroundColor: '#0e0e11',
    gap: 10,
  },
  micHint: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  micHintText: { fontSize: 12.5, color: 'rgba(214, 204, 186, 0.72)', flexShrink: 1 },
  dockBtn: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 10 },
  dockBtnText: { fontSize: 13, color: colors.olive },
});
