import { Link, useFocusEffect, usePathname } from 'expo-router';
import { ReactNode, useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { forgetDeletedEntry, hasDeletedEntry, restoreDeletedEntry, Room } from '@/lib/db';
import { mapAreaOf } from '@/lib/mapAreas';
import { selectHaptic, useReduceMotion } from '@/lib/motion';
import { colors, serif } from '@/lib/theme';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive">
        <View style={styles.column}>{children}</View>
      </ScrollView>
      <UndoBar />
      <TabBar />
    </SafeAreaView>
  );
}

/** Cabecera común: «ROMA» pequeño en dorado y el título en serif. */
export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.header}>
      <Text style={text.brand}>ROMA</Text>
      <Text style={text.h1} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={[text.body, { marginTop: 10 }]}>{subtitle}</Text> : null}
    </View>
  );
}

/** Aviso de «Deshacer» tras borrar un registro. Solo dura mientras la app sigue abierta. */
function UndoBar() {
  const path = usePathname();
  const reduceMotion = useReduceMotion();
  const [visible, setVisible] = useState(false);
  const [done, setDone] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setVisible(hasDeletedEntry());
      setDone(false);
    }, [path]),
  );

  if (!visible) return null;
  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(260)}
      exiting={reduceMotion ? undefined : FadeOutDown.duration(200)}
      style={styles.undoWrap}
      accessibilityLiveRegion="polite">
      <View style={styles.undo}>
        <Text style={styles.undoText}>{done ? 'Registro recuperado.' : 'Registro borrado.'}</Text>
        {!done ? (
          <Pressable
            onPress={async () => {
              await restoreDeletedEntry();
              setDone(true);
              setTimeout(() => setVisible(false), 1600);
            }}
            accessibilityRole="button"
            accessibilityLabel="Deshacer el borrado"
            hitSlop={8}
            style={styles.undoButton}>
            <Text style={styles.undoButtonText}>Deshacer</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => {
            forgetDeletedEntry();
            setVisible(false);
          }}
          accessibilityRole="button"
          accessibilityLabel="Cerrar aviso"
          hitSlop={8}
          style={styles.undoClose}>
          <Text style={styles.undoCloseText}>×</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const TABS = [
  { href: '/', label: 'Árbol' },
  { href: '/diario', label: 'Diario' },
  { href: '/preguntar', label: 'Preguntar' },
  { href: '/mapa', label: 'Mapa' },
  { href: '/ajustes', label: 'Ajustes' },
] as const;

function TabBar() {
  const path = usePathname();
  return (
    <SafeAreaView edges={['bottom']} style={styles.tabSafe}>
      <View style={styles.tabs}>
        {TABS.map((tab) => {
          const active =
            tab.href === '/'
              ? path === '/' || path.startsWith('/memoria')
              : tab.href === '/diario'
                ? path.startsWith('/diario') || path.startsWith('/entrada')
                : tab.href === '/mapa'
                  ? path.startsWith('/mapa') || path.startsWith('/area')
                  : path.startsWith(tab.href);
          return (
            <Link key={tab.href} href={tab.href as never} asChild>
              <Pressable
                onPress={() => selectHaptic()}
                style={({ pressed }) => [styles.tab, pressed && { opacity: 0.65 }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}>
                <Text style={[styles.tabText, active && styles.tabActive]}>{tab.label}</Text>
                <View style={[styles.tabDot, active && styles.tabDotOn]} />
              </Pressable>
            </Link>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export function RoomPicker({
  rooms,
  selected,
  onChange,
}: {
  rooms: Room[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <View style={styles.chips}>
      {rooms.map((room) => {
        const on = selected.includes(room.id);
        return (
          <Pressable
            key={room.id}
            onPress={() => {
              selectHaptic();
              onChange(on ? selected.filter((id) => id !== room.id) : [...selected, room.id]);
            }}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { opacity: 0.75, transform: [{ scale: 0.97 }] }]}
            accessibilityRole="checkbox"
            accessibilityLabel={(mapAreaOf(room.id) ? mapAreaOf(room.id)!.name + ': ' : '') + room.name}
            accessibilityState={{ checked: on }}>
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{room.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'quiet' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' && styles.buttonPrimary,
        kind === 'quiet' && styles.buttonQuiet,
        kind === 'danger' && styles.buttonDanger,
        pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] },
        disabled && { opacity: 0.35 },
      ]}>
      <Text
        style={[
          styles.buttonText,
          kind === 'primary' && { color: colors.onGold },
          kind === 'quiet' && { color: colors.inkSoft },
          kind === 'danger' && { color: colors.terracottaInk },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 48 },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { marginBottom: 6, paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(232, 201, 138, 0.12)' },
  tabSafe: { backgroundColor: '#0e0e10', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(232, 201, 138, 0.16)' },
  tabs: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 4, paddingBottom: 2 },
  tab: { minHeight: 48, minWidth: 60, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, gap: 5 },
  tabText: { fontFamily: serif, fontSize: 14, letterSpacing: 0.6, color: 'rgba(190, 184, 172, 0.62)' },
  tabActive: { color: colors.gold },
  tabDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
  tabDotOn: { backgroundColor: colors.gold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipOn: { backgroundColor: colors.oliveSoft, borderColor: colors.goldLine },
  chipText: { fontSize: 14, color: colors.inkSoft },
  chipTextOn: { color: colors.gold },
  button: {
    minHeight: 46,
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: { backgroundColor: colors.gold },
  buttonQuiet: { backgroundColor: 'transparent' },
  buttonDanger: { borderWidth: 1, borderColor: 'rgba(201, 138, 112, 0.6)' },
  buttonText: { fontSize: 16, fontWeight: '500', letterSpacing: 0.2 },
  undoWrap: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: colors.paper },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 640,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.goldLine,
    backgroundColor: '#17150f',
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 4,
  },
  undoText: { flex: 1, fontSize: 15, color: colors.ink },
  undoButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  undoButtonText: { fontFamily: serif, fontSize: 16, color: colors.gold },
  undoClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  undoCloseText: { fontSize: 22, color: colors.muted },
});

export const text = StyleSheet.create({
  brand: { fontFamily: serif, fontSize: 11.5, letterSpacing: 4.5, textTransform: 'uppercase', color: 'rgba(232, 201, 138, 0.72)' },
  h1: { fontFamily: serif, fontSize: 33, color: colors.ink, marginTop: 6, letterSpacing: 0.2 },
  h2: { fontFamily: serif, fontSize: 21, color: colors.ink },
  body: { fontSize: 16, lineHeight: 25, color: colors.inkSoft },
  small: { fontSize: 13, lineHeight: 19, color: colors.muted },
  label: { fontSize: 14, color: colors.muted, marginBottom: 8 },
});
