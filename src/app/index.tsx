import { Link, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { LivingTree, TREE_BG } from '@/ui/LivingTree';
import { createJournal, deleteAll, getDb, INITIAL_ROOMS, listJournal } from '@/lib/db';
import { localDateOf } from '@/lib/dates';
import { computeTree, rootsGrowth, signalsFromEntries, BranchState } from '@/lib/tree';
import { serif } from '@/lib/theme';

const LINKS = [
  { href: '/diario', label: 'Diario' },
  { href: '/preguntar', label: 'Preguntar' },
  { href: '/mapa', label: 'Mapa' },
  { href: '/ajustes', label: 'Ajustes' },
] as const;

// TEMP-DEMO
const H = 3600 * 1000;
const D = 24 * H;

type Demo = { ago: number; text: string; rooms?: string[]; proposed?: string[] };

const SETS: Record<string, Demo[]> = {
  activas: [
    { ago: 3 * H, text: 'Entrené fuerza en casa por la mañana y me sentí con energía.', rooms: ['deportiva'] },
    { ago: 8 * H, text: 'Escribí un rato el texto de la newsletter.', rooms: ['creativa'] },
    { ago: 10 * D, text: 'Escribí un rato y ordené el texto de la newsletter.', rooms: ['creativa'] },
    { ago: 1 * D + 2 * H, text: 'Cena con mi hermano, hablamos mucho.', rooms: ['familiar'] },
    { ago: 2 * D, text: 'Salí a correr 6 km por el parque.', proposed: ['deportiva'] },
    { ago: 6 * D, text: 'Quedé con Marta a tomar algo.', rooms: ['social'] },
    { ago: 9 * D, text: 'Leí un capítulo del libro de dietética.', rooms: ['intelectual'] },
    { ago: 20 * D, text: 'Reunión de trabajo con un cliente.', rooms: ['oficios'] },
    { ago: 4 * D, text: 'Dormí bien y descansé.', rooms: [] },
  ],
  brote: [
    { ago: 3 * D, text: 'Escribí un rato el texto de la newsletter.', rooms: ['creativa'] },
    { ago: 12 * D, text: 'Dibujé un poco antes de dormir.', rooms: ['creativa'] },
    { ago: 5 * H, text: 'Hoy probé acuarela por primera vez y me encantó.', rooms: ['creativa'] },
    { ago: 1 * D, text: 'Entrené fuerza en casa.', rooms: ['deportiva'] },
    { ago: 2 * D, text: 'Paseo tranquilo con mi padre.', rooms: ['familiar'] },
    { ago: 7 * D, text: 'Quedé con Marta a tomar algo.', rooms: ['social'] },
  ],
};

export async function seedDemo(name: string) {
  await deleteAll();
  const list = SETS[name] ?? [];
  const db = await getDb();
  for (const d of list) {
    const id = await createJournal(d.text, d.rooms ?? [], { proposedRoomIds: d.proposed ?? [] });
    const when = new Date(Date.now() - d.ago);
    await db.runAsync(
      'UPDATE entry SET occurred_at = ?, created_at = ?, updated_at = ?, local_date = ? WHERE id = ?',
      when.toISOString(),
      when.toISOString(),
      when.toISOString(),
      localDateOf(when),
      id,
    );
  }
}

export default function Arbol() {
  const router = useRouter();
  // TEMP-DEMO
  const { demo } = useLocalSearchParams<{ demo?: string }>();
  const [branches, setBranches] = useState<BranchState[]>([]);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [box, setBox] = useState({ w: 0, h: 0 });

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          console.log('DEMOKEY', Platform.OS, globalThis.location?.href);
          const demoKey = Platform.OS === 'web' ? new URLSearchParams(globalThis.location?.search ?? '').get('demo') : null;
          if (demoKey) {
            await seedDemo(demoKey);
            await seedDemo(demoKey);
          }
          const entries = await listJournal();
          const ids = INITIAL_ROOMS.map((r) => r.id);
          setBranches(computeTree(ids, entries, signalsFromEntries(entries)));
          setTotal(entries.length);
          setError('');
        } catch (e) { console.log('TREEERR', e);
          setError('No se han podido abrir tus datos en este móvil.');
        } finally {
          setLoaded(true);
        }
      })();
    }, [demo]),
  );

  const empty = loaded && total === 0 && !error;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.brand} accessibilityRole="header">
          ROMA
        </Text>
        <View style={styles.todayRow}>
          <View style={styles.rule} />
          <Text style={styles.today}>Hoy</Text>
          <View style={styles.rule} />
        </View>
      </View>

      <View style={styles.stage} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 && loaded ? (
          <LivingTree
            branches={branches}
            growth={rootsGrowth(total)}
            width={Math.min(box.w, 520)}
            height={box.h}
            onPressBranch={(id) => router.push({ pathname: '/area/[id]', params: { id, desde: 'arbol' } })}
          />
        ) : null}
        {empty ? (
          <View pointerEvents="none" style={styles.invite}>
            <Text style={styles.inviteText}>Cuando quieras, cuéntame cómo ha ido tu día.</Text>
          </View>
        ) : null}
        {error ? (
          <View pointerEvents="none" style={styles.invite}>
            <Text style={styles.inviteText}>{error}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.bottom}>
        <Pressable
          onPress={() => router.push({ pathname: '/diario', params: { escribir: '1' } })}
          accessibilityRole="button"
          accessibilityLabel="Cuéntame"
          style={({ pressed }) => [styles.micWrap, pressed && { opacity: 0.7 }]}>
          <View style={styles.micGlow} />
          <View style={styles.mic}>
            <Svg width={26} height={26} viewBox="0 0 24 24">
              <Rect x={9} y={3} width={6} height={11} rx={3} stroke="#e8c98a" strokeWidth={1.3} fill="none" />
              <Path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" stroke="#e8c98a" strokeWidth={1.3} fill="none" strokeLinecap="round" />
              <Path d="M12 18v3" stroke="#e8c98a" strokeWidth={1.3} strokeLinecap="round" />
            </Svg>
          </View>
        </Pressable>
        <Text style={styles.cuentame}>Cuéntame</Text>
        <View style={styles.links}>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href as never} asChild>
              <Pressable accessibilityRole="link" hitSlop={8} style={styles.link}>
                <Text style={styles.linkText}>{l.label}</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: TREE_BG },
  header: { alignItems: 'center', paddingTop: 10 },
  brand: { fontFamily: serif, fontSize: 24, letterSpacing: 9, color: '#e9dcc2', paddingLeft: 9 },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  rule: { width: 34, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(214,190,150,0.45)' },
  today: { fontFamily: serif, fontSize: 12, letterSpacing: 2, color: 'rgba(214,196,164,0.75)' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  invite: { position: 'absolute', bottom: 4, left: 24, right: 24, alignItems: 'center' },
  inviteText: { fontFamily: serif, fontSize: 15, color: 'rgba(214,204,186,0.7)', textAlign: 'center' },
  bottom: { alignItems: 'center', paddingBottom: 6 },
  micWrap: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  micGlow: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(214,170,104,0.08)',
  },
  mic: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: 'rgba(232,201,138,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(232,201,138,0.04)',
  },
  cuentame: { fontFamily: serif, fontSize: 14, letterSpacing: 3, color: '#dcc9a4', marginTop: 2, paddingLeft: 3 },
  links: { flexDirection: 'row', gap: 18, marginTop: 12, marginBottom: 4 },
  link: { paddingVertical: 4 },
  linkText: { fontSize: 12, letterSpacing: 0.4, color: 'rgba(190,190,196,0.55)' },
});
