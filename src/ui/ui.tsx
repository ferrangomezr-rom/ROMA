import { Link, usePathname } from 'expo-router';
import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Room } from '@/lib/db';
import { colors } from '@/lib/theme';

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
      <TabBar />
    </SafeAreaView>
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
              ? path === '/'
              : tab.href === '/diario'
                ? path.startsWith('/diario') || path.startsWith('/entrada')
              : tab.href === '/mapa'
                ? path.startsWith('/mapa') || path.startsWith('/area')
                : path.startsWith(tab.href);
          return (
            <Link key={tab.href} href={tab.href as never} asChild>
              <Pressable style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: active }}>
                <Text style={[styles.tabText, active && styles.tabActive]}>{tab.label}</Text>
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
            onPress={() => onChange(on ? selected.filter((id) => id !== room.id) : [...selected, room.id])}
            style={[styles.chip, on && styles.chipOn]}
            accessibilityRole="checkbox"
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
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' && styles.buttonPrimary,
        kind === 'quiet' && styles.buttonQuiet,
        kind === 'danger' && styles.buttonDanger,
        (pressed || disabled) && { opacity: 0.6 },
      ]}>
      <Text
        style={[
          styles.buttonText,
          kind === 'primary' && { color: colors.paper },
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
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  tabSafe: { backgroundColor: colors.paper, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  tabs: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 6 },
  tab: { paddingVertical: 10, paddingHorizontal: 18 },
  tabText: { fontSize: 15, color: colors.muted },
  tabActive: { color: colors.ink, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  chipOn: { backgroundColor: colors.oliveSoft, borderColor: colors.olive },
  chipText: { fontSize: 14, color: colors.inkSoft },
  chipTextOn: { color: colors.ink },
  button: {
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: { backgroundColor: colors.ink },
  buttonQuiet: { backgroundColor: 'transparent' },
  buttonDanger: { borderWidth: 1, borderColor: colors.terracotta },
  buttonText: { fontSize: 16, fontWeight: '500' },
});

export const text = StyleSheet.create({
  brand: { fontSize: 13, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.muted },
  h1: { fontFamily: 'Georgia', fontSize: 30, color: colors.ink, marginTop: 4 },
  h2: { fontFamily: 'Georgia', fontSize: 21, color: colors.ink },
  body: { fontSize: 16, lineHeight: 24, color: colors.inkSoft },
  small: { fontSize: 13, lineHeight: 19, color: colors.muted },
  label: { fontSize: 14, color: colors.muted, marginBottom: 8 },
});
