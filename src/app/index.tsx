import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { LivingTree, TREE_BG } from '@/ui/LivingTree';
import { SavedNotice } from '@/ui/SavedNotice';
import { INITIAL_ROOMS, listStoredMemories, listTreeEntries } from '@/lib/db';
import {
  BranchState,
  computeCore,
  computeRootMarks,
  computeTree,
  MemoryMark,
  rootsGrowth,
  signalsFromEntries,
} from '@/lib/tree';
import { tapHaptic, useReduceMotion } from '@/lib/motion';
import { noticeAreaIds, SavedNotice as Notice, takeSavedNotice } from '@/lib/savedNotice';
import { colors, serif } from '@/lib/theme';

const LINKS = [
  { href: '/diario', label: 'Diario' },
  { href: '/preguntar', label: 'Preguntar' },
  { href: '/mapa', label: 'Mapa' },
  { href: '/ajustes', label: 'Ajustes' },
] as const;

export default function Arbol() {
  const router = useRouter();
  const { height: winH } = useWindowDimensions();
  const compact = winH < 700;

  const [branches, setBranches] = useState<BranchState[]>([]);
  const [rootMarks, setRootMarks] = useState<MemoryMark[]>([]);
  const [toldToday, setToldToday] = useState(false);
  const total = rootMarks.length;
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const reduceMotion = useReduceMotion();

  // Aviso breve tras guardar en «Cuéntame», y encendido visible de sus ramas.
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pulse, setPulse] = useState<{ key: number; areaIds: string[] } | null>(null);
  const pulseSeq = useRef(0);

  const reload = useCallback(async () => {
    try {
      const [entries, memories] = await Promise.all([listTreeEntries(), listStoredMemories()]);
      const now = new Date();
      const ids = INITIAL_ROOMS.map((r) => r.id);
      setBranches(computeTree(ids, entries, signalsFromEntries(entries), now));
      setRootMarks(computeRootMarks(entries, memories, now));
      setToldToday(computeCore(entries, memories, now).toldToday);
      setError('');
    } catch {
      setError('No se han podido abrir tus datos en este móvil. Cierra ROMA y vuelve a abrirla.');
    } finally {
      setLoaded(true);
    }
  }, []);

  const closeNotice = useCallback(() => setNotice(null), []);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        await reload();
        const saved = takeSavedNotice();
        if (saved) {
          setNotice(saved);
          pulseSeq.current += 1;
          setPulse({ key: pulseSeq.current, areaIds: noticeAreaIds(saved) });
        }
      })();
    }, [reload]),
  );

  const empty = loaded && total === 0 && !error;

  function openCuentame() {
    tapHaptic();
    router.push('/cuentame' as never);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.header, compact && styles.headerCompact]}>
        <Text style={[styles.brand, compact && styles.brandCompact]} accessibilityRole="header">
          ROMA
        </Text>
        <View style={styles.todayRow}>
          <View style={styles.rule} />
          <Text style={styles.today}>Hoy</Text>
          <View style={styles.rule} />
        </View>
      </View>

      <View
        style={styles.stage}
        onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {box.w > 0 && loaded ? (
          <LivingTree
            branches={branches}
            growth={rootsGrowth(total)}
            width={Math.min(box.w, 520)}
            height={box.h}
            onPressBranch={(id) => {
              tapHaptic();
              router.push({ pathname: '/area/[id]', params: { id, desde: 'arbol' } });
            }}
            rootMarks={rootMarks}
            toldToday={toldToday}
            onPressRoots={() => {
              tapHaptic();
              router.push('/memoria' as never);
            }}
            onPressCore={openCuentame}
            pulse={pulse}
          />
        ) : !loaded ? (
          <View style={styles.loadingDot} />
        ) : null}
        {empty ? (
          <View pointerEvents="none" style={styles.invite}>
            <Text style={styles.inviteText}>Cuando quieras, cuéntame cómo ha ido tu día.</Text>
          </View>
        ) : null}
        {notice ? (
          <SavedNotice
            notice={notice}
            reduceMotion={reduceMotion}
            onClose={closeNotice}
            onContinue={(id) => {
              setNotice(null);
              tapHaptic();
              router.push({ pathname: '/entrada/[id]', params: { id, seguir: '1' } });
            }}
            onChanged={(_next, areaIds) => {
              reload();
              pulseSeq.current += 1;
              setPulse({ key: pulseSeq.current, areaIds });
            }}
          />
        ) : null}
        {error ? (
          <View pointerEvents="none" style={styles.invite}>
            <Text style={styles.inviteText}>{error}</Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.bottom, compact && styles.bottomCompact]}>
        <Pressable
          onPress={openCuentame}
          accessibilityRole="button"
          accessibilityLabel="Cuéntame. Escribe o dicta con el micrófono del teclado."
          style={({ pressed }) => [
            styles.micWrap,
            compact && styles.micWrapCompact,
            pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] },
          ]}>
          <View style={[styles.micGlow, compact && styles.micGlowCompact]} />
          <View style={[styles.mic, compact && styles.micCompact]}>
            <Svg width={compact ? 22 : 25} height={compact ? 22 : 25} viewBox="0 0 24 24">
              <Rect x={9} y={3} width={6} height={11} rx={3} stroke={colors.gold} strokeWidth={1.3} fill="none" />
              <Path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" stroke={colors.gold} strokeWidth={1.3} fill="none" strokeLinecap="round" />
              <Path d="M12 18v3" stroke={colors.gold} strokeWidth={1.3} strokeLinecap="round" />
            </Svg>
          </View>
        </Pressable>
        <Text style={styles.cuentame}>Cuéntame</Text>
        <Text style={styles.dictate}>Escribe o dicta con el micrófono del teclado</Text>

        <View style={[styles.links, compact && styles.linksCompact]}>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href as never} asChild>
              <Pressable
                onPress={() => tapHaptic()}
                accessibilityRole="link"
                style={({ pressed }) => [styles.link, pressed && { opacity: 0.65 }]}>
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
  headerCompact: { paddingTop: 4 },
  brand: { fontFamily: serif, fontSize: 24, letterSpacing: 9, color: '#e9dcc2', paddingLeft: 9 },
  brandCompact: { fontSize: 20, letterSpacing: 7, paddingLeft: 7 },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5 },
  rule: { width: 34, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(214,190,150,0.42)' },
  today: { fontFamily: serif, fontSize: 12, letterSpacing: 2, color: 'rgba(214,196,164,0.75)' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(232, 201, 138, 0.4)' },
  invite: { position: 'absolute', bottom: 4, left: 24, right: 24, alignItems: 'center' },
  inviteText: { fontFamily: serif, fontSize: 15, color: 'rgba(214,204,186,0.72)', textAlign: 'center' },
  bottom: { alignItems: 'center', paddingBottom: 6 },
  bottomCompact: { paddingBottom: 2 },
  micWrap: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center' },
  micWrapCompact: { width: 66, height: 66 },
  micGlow: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(214,170,104,0.08)',
  },
  micGlowCompact: { width: 66, height: 66, borderRadius: 33 },
  mic: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: 'rgba(232,201,138,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(232,201,138,0.05)',
  },
  micCompact: { width: 50, height: 50, borderRadius: 25 },
  cuentame: { fontFamily: serif, fontSize: 14, letterSpacing: 3, color: '#dcc9a4', marginTop: 2, paddingLeft: 3 },
  dictate: { fontSize: 12, color: 'rgba(214, 204, 186, 0.62)', marginTop: 4 },
  links: { flexDirection: 'row', gap: 18, marginTop: 10, marginBottom: 4 },
  linksCompact: { marginTop: 4, marginBottom: 0, gap: 14 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 },
  linkText: { fontFamily: serif, fontSize: 13, letterSpacing: 0.8, color: 'rgba(214, 204, 186, 0.72)' },
});
