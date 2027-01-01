import { useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';

import { BranchState, MemoryMark } from '@/lib/tree';
import { buildRootMarks, buildTree, hitTestTree, SHORT_LABELS, GROUP_LABELS, mapAreaOf, TreeHitTarget, VB_H, VB_W } from '@/lib/treeShape';
import { serif } from '@/lib/theme';

export const TREE_BG = '#0b0b0d';
const GOLD = [232, 190, 116];
const GOLD_BRIGHT = [250, 224, 168];
const GOLD_SOFT = [214, 170, 104];
const SILVER = [158, 164, 174];

function mix(a: number[], b: number[], t: number) {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}

function rgba(c: number[], a: number) {
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
}

/**
 * Una rama dibujada:
 * - Plateado tenue debajo (estado en reposo)
 * - Dorado cálido encima, animado suavemente según el brillo (0..1)
 * - Resplandor de encendido cuando el brillo aumenta (al volver de «Cuéntame»)
 * - Respuesta táctil inmediata (iluminación + ligero escalado) al tocarla
 * - Brote vivo en la punta si hay registro de las últimas 48 h
 */
function Branch({
  geom,
  index,
  glow,
  sprout,
  animate,
  activeCount,
  isPressed,
  pulseKey,
  pulsed,
}: {
  geom: ReturnType<typeof buildTree>['branches'][number];
  index: number;
  glow: number;
  sprout: boolean;
  animate: boolean;
  activeCount: number;
  isPressed: boolean;
  /** Cambia cada vez que se pide un encendido explícito (registro recién guardado). */
  pulseKey: number;
  /** Esta rama forma parte del registro recién guardado. */
  pulsed: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const prevGlow = useRef(animate && !reduceMotion ? 0 : glow);
  const g = useSharedValue(animate && !reduceMotion ? 0 : glow);
  const sp = useSharedValue(sprout ? 1 : 0);
  const bloom = useSharedValue(0);
  const sproutPulse = useSharedValue(0);
  const tap = useSharedValue(0);

  useEffect(() => {
    const increased = glow > prevGlow.current + 0.05;
    prevGlow.current = glow;
    if (reduceMotion) {
      g.value = glow;
      bloom.value = 0;
      return;
    }
    g.value = withTiming(glow, { duration: 1250, easing: Easing.inOut(Easing.cubic) });
    if (increased) {
      bloom.value = withSequence(
        withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) }),
        withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.cubic) }),
      );
    }
  }, [glow, g, bloom, reduceMotion]);

  useEffect(() => {
    sp.value = reduceMotion
      ? sprout
        ? 1
        : 0
      : withTiming(sprout ? 1 : 0, { duration: 1100, easing: Easing.out(Easing.cubic) });
  }, [sprout, sp, reduceMotion]);

  // Encendido explícito al volver de «Cuéntame»: aunque la rama ya estuviera dorada,
  // se ve un resplandor suave y el brote late un poco más, para que se note dónde ha quedado.
  const seenPulse = useRef(pulseKey);
  useEffect(() => {
    if (pulseKey === seenPulse.current) return;
    seenPulse.current = pulseKey;
    if (!pulsed || reduceMotion) return;
    bloom.value = withDelay(
      260,
      withSequence(
        withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) }),
        withTiming(0.35, { duration: 900, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.8, { duration: 700, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.cubic) }),
      ),
    );
  }, [pulseKey, pulsed, bloom, reduceMotion]);

  // Pulso orgánico del brote (desfasado por rama para que respire con naturalidad)
  useEffect(() => {
    if (!sprout || reduceMotion) {
      sproutPulse.value = 0;
      return;
    }
    sproutPulse.value = withDelay(
      (index % 6) * 260,
      withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
  }, [sprout, reduceMotion, sproutPulse, index]);

  // Respuesta táctil inmediata al tocar la rama
  useEffect(() => {
    tap.value = reduceMotion
      ? isPressed
        ? 1
        : 0
      : withTiming(isPressed ? 1 : 0, { duration: isPressed ? 110 : 220, easing: Easing.out(Easing.cubic) });
  }, [isPressed, tap, reduceMotion]);

  // Cuando hay muchas ramas activas (p. ej. 12), suavizamos el halo para mantener equilibrio editorial
  const haloOpacity = activeCount >= 9 ? 0.13 : activeCount >= 5 ? 0.17 : 0.21;

  const branchScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + tap.value * 0.022 }],
  }));
  const goldStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, g.value + tap.value * 0.55),
  }));
  const bloomStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, bloom.value * 0.85 + tap.value * 0.65),
  }));
  const sproutStyle = useAnimatedStyle(() => ({
    opacity: sp.value,
    transform: [{ scale: 0.65 + 0.35 * sp.value + sproutPulse.value * 0.05 }],
  }));
  const sproutAuraStyle = useAnimatedStyle(() => ({
    opacity: sp.value * (0.45 + sproutPulse.value * 0.55),
  }));

  const silverOpacity = activeCount === 0 ? 0.42 : 0.34;

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, branchScaleStyle]}>
      {/* Plateado tenue: la rama en reposo */}
      <Svg width="100%" height="100%" viewBox={'0 0 ' + VB_W + ' ' + VB_H} style={[StyleSheet.absoluteFill, { opacity: silverOpacity }]}>
        {geom.strokes.map((st, i) => (
          <Path key={i} d={st.d} stroke={mix(SILVER, SILVER, 0)} strokeWidth={st.w} strokeLinecap="round" fill="none" />
        ))}
        {geom.leaves.map((l, i) => (
          <Ellipse
            key={'l' + i}
            cx={l.x}
            cy={l.y}
            rx={l.r * 1.7}
            ry={l.r * 0.8}
            fill={mix(SILVER, SILVER, 0)}
            opacity={0.45}
            transform={'rotate(' + l.a + ' ' + l.x + ' ' + l.y + ')'}
          />
        ))}
      </Svg>

      {/* Dorado cálido encima, según el brillo */}
      <Animated.View style={[StyleSheet.absoluteFill, goldStyle]}>
        <Svg width="100%" height="100%" viewBox={'0 0 ' + VB_W + ' ' + VB_H} style={StyleSheet.absoluteFill}>
          <G opacity={haloOpacity}>
            {geom.strokes.map((st, i) => (
              <Path key={'g' + i} d={st.d} stroke={mix(GOLD, GOLD, 0)} strokeWidth={st.w * 4.6} strokeLinecap="round" fill="none" />
            ))}
          </G>
          {geom.strokes.map((st, i) => (
            <Path key={i} d={st.d} stroke={mix(GOLD, GOLD, 0)} strokeWidth={st.w + 0.25} strokeLinecap="round" fill="none" />
          ))}
          {geom.leaves.map((l, i) => (
            <Ellipse
              key={'l' + i}
              cx={l.x}
              cy={l.y}
              rx={l.r * 1.75}
              ry={l.r * 0.82}
              fill={mix(GOLD, GOLD, 0)}
              transform={'rotate(' + l.a + ' ' + l.x + ' ' + l.y + ')'}
            />
          ))}
        </Svg>
      </Animated.View>

      {/* Resplandor breve al encenderse o al tocar */}
      <Animated.View style={[StyleSheet.absoluteFill, bloomStyle]}>
        <Svg width="100%" height="100%" viewBox={'0 0 ' + VB_W + ' ' + VB_H} style={StyleSheet.absoluteFill}>
          <G opacity={0.28}>
            {geom.strokes.map((st, i) => (
              <Path key={'b' + i} d={st.d} stroke={mix(GOLD_BRIGHT, GOLD_BRIGHT, 0)} strokeWidth={st.w * 5.2} strokeLinecap="round" fill="none" />
            ))}
          </G>
          {geom.strokes.map((st, i) => (
            <Path key={'bs' + i} d={st.d} stroke="#fff3d2" strokeWidth={st.w + 0.35} strokeLinecap="round" fill="none" />
          ))}
        </Svg>
      </Animated.View>

      {/* Brote vivo en la punta: registro de las últimas 48 h */}
      <Animated.View style={[StyleSheet.absoluteFill, sproutAuraStyle]}>
        <Svg width="100%" height="100%" viewBox={'0 0 ' + VB_W + ' ' + VB_H} style={StyleSheet.absoluteFill}>
          <Circle cx={geom.tip.x} cy={geom.tip.y - 5} r={16} fill={rgba(GOLD_BRIGHT, 0.11)} />
          <Circle cx={geom.tip.x} cy={geom.tip.y - 5} r={9} fill={rgba(GOLD_BRIGHT, 0.22)} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, sproutStyle]}>
        <Svg width="100%" height="100%" viewBox={'0 0 ' + VB_W + ' ' + VB_H} style={StyleSheet.absoluteFill}>
          <Path
            d={'M' + geom.tip.x + ' ' + (geom.tip.y + 2) + ' Q' + (geom.tip.x - 1) + ' ' + (geom.tip.y - 6) + ' ' + (geom.tip.x + geom.side * 1.6) + ' ' + (geom.tip.y - 12)}
            stroke="#f8e3b0"
            strokeWidth={1.0}
            strokeLinecap="round"
            fill="none"
          />
          <Ellipse
            cx={geom.tip.x - 3.8}
            cy={geom.tip.y - 8.2}
            rx={4.3}
            ry={2.0}
            fill="#f4d898"
            transform={'rotate(-36 ' + (geom.tip.x - 3.8) + ' ' + (geom.tip.y - 8.2) + ')'}
          />
          <Ellipse
            cx={geom.tip.x + 4.2}
            cy={geom.tip.y - 10.4}
            rx={4.5}
            ry={2.1}
            fill="#fdecc2"
            transform={'rotate(30 ' + (geom.tip.x + 4.2) + ' ' + (geom.tip.y - 10.4) + ')'}
          />
          <Circle cx={geom.tip.x + geom.side * 1.6} cy={geom.tip.y - 12.2} r={1.8} fill="#fff9e8" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

export function LivingTree({
  branches,
  growth,
  width,
  height,
  onPressBranch,
  rootMarks,
  toldToday,
  onPressRoots,
  onPressCore,
  pulse,
}: {
  branches: BranchState[];
  growth: number;
  width: number;
  height: number;
  onPressBranch: (areaId: string) => void;
  rootMarks: MemoryMark[];
  toldToday: boolean;
  onPressRoots: () => void;
  onPressCore: () => void;
  /** Ramas que deben encenderse de forma visible (registro recién guardado). */
  pulse?: { key: number; areaIds: string[] } | null;
}) {
  const geom = useMemo(() => buildTree(growth), [growth]);
  const marks = useMemo(() => buildRootMarks(rootMarks, geom.roots), [rootMarks, geom]);
  const state = useMemo(() => Object.fromEntries(branches.map((b) => [b.areaId, b])), [branches]);
  const activeCount = useMemo(() => branches.filter((b) => b.glow > 0.05 || b.sprout).length, [branches]);
  const scale = Math.min(width / VB_W, height / VB_H);
  const w = VB_W * scale;
  const h = VB_H * scale;

  const firstPaint = useRef(true);
  useEffect(() => {
    firstPaint.current = false;
  }, []);

  // Respiración del núcleo: solo escala y opacidad. Algo más viva si hoy ha contado algo.
  const breath = useSharedValue(0);
  const warmth = useSharedValue(toldToday ? 1 : 0);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (reduceMotion) return;
    breath.value = withRepeat(
      withTiming(1, { duration: toldToday ? 2800 : 3600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [breath, reduceMotion, toldToday]);
  useEffect(() => {
    const target = toldToday ? 1 : 0;
    warmth.value = reduceMotion ? target : withTiming(target, { duration: 1400, easing: Easing.inOut(Easing.cubic) });
  }, [toldToday, warmth, reduceMotion]);
  const haloStyle = useAnimatedStyle(() => ({
    opacity: (1 - warmth.value) * (0.45 + breath.value * 0.25),
    transform: [{ scale: 0.96 + breath.value * 0.05 }],
  }));
  const warmHaloStyle = useAnimatedStyle(() => ({
    opacity: warmth.value * (0.65 + breath.value * 0.35),
    transform: [{ scale: 0.88 + breath.value * 0.2 }],
  }));

  const [pressed, setPressed] = useState<TreeHitTarget>(null);
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rootRef = useRef<any>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    return () => {
      if (navTimer.current) clearTimeout(navTimer.current);
    };
  }, []);

  const measure = () => {
    const node = rootRef.current as unknown as { measureInWindow?: (cb: (x: number, y: number) => void) => void } | null;
    node?.measureInWindow?.((x, y) => {
      origin.current = { x, y };
    });
  };

  function localPoint(e: GestureResponderEvent): { x: number; y: number } | null {
    const ne = e.nativeEvent as unknown as { locationX?: number; locationY?: number; pageX?: number; pageY?: number };
    if (typeof ne.locationX === 'number' && typeof ne.locationY === 'number' && !(ne.locationX === 0 && ne.locationY === 0)) {
      return { x: ne.locationX, y: ne.locationY };
    }
    if (origin.current && typeof ne.pageX === 'number' && typeof ne.pageY === 'number') {
      return { x: ne.pageX - origin.current.x, y: ne.pageY - origin.current.y };
    }
    return null;
  }

  function targetAt(lx: number, ly: number): TreeHitTarget {
    return hitTestTree(lx / scale, ly / scale, geom);
  }

  function triggerNavigation(id: TreeHitTarget) {
    if (!id) return;
    const go = () => {
      setPressed(null);
      if (id === '__roots__') onPressRoots();
      else if (id === '__core__') onPressCore();
      else onPressBranch(id);
    };
    if (reduceMotion) {
      go();
      return;
    }
    // Pequeña pausa visual (145 ms) para que la persona vea iluminarse la rama antes de entrar.
    setPressed(id);
    if (navTimer.current) clearTimeout(navTimer.current);
    navTimer.current = setTimeout(go, 145);
  }

  function onRelease(e: GestureResponderEvent) {
    const p = localPoint(e);
    if (!p) {
      setPressed(null);
      return;
    }
    const id = targetAt(p.x, p.y);
    if (!id) {
      setPressed(null);
      return;
    }
    triggerNavigation(id);
  }

  const rootsPressed = pressed === '__roots__';
  const corePressed = pressed === '__core__';

  return (
    <View ref={rootRef} onLayout={measure} style={{ width: w, height: h }}>
      <Svg width={w} height={h} viewBox={'0 0 ' + VB_W + ' ' + VB_H} pointerEvents="none">
        {/* Raíces: historia y memoria. Una raicilla y un punto de luz por registro o memoria. */}
        <G opacity={rootsPressed ? 1 : 0.96}>
          {geom.roots.map((r, i) => (
            <Path
              key={'r' + i}
              d={r.d}
              stroke={
                rootsPressed
                  ? rgba(GOLD_BRIGHT, Math.max(0.2, 0.52 - r.depth * 0.08))
                  : marks.length
                    ? rgba(GOLD_SOFT, Math.max(0.1, 0.26 + 0.18 * growth - r.depth * 0.06))
                    : rgba(SILVER, Math.max(0.12, 0.34 - r.depth * 0.05))
              }
              strokeWidth={rootsPressed ? r.w + 0.3 : r.w}
              strokeLinecap="round"
              fill="none"
            />
          ))}
          {marks.map((m) => {
            const color = mix(SILVER, [242, 190, 104], rootsPressed ? Math.max(0.8, m.warmth) : m.warmth);
            return (
              <G key={m.id} opacity={0.42 + 0.58 * m.warmth}>
                <Path d={m.d} stroke={color} strokeWidth={0.7 + 0.5 * m.warmth} strokeLinecap="round" fill="none" />
                {m.warmth > 0.5 || rootsPressed ? <Circle cx={m.x} cy={m.y} r={5.5} fill={color} opacity={0.18} /> : null}
                {m.kind === 'map' ? (
                  <Circle cx={m.x} cy={m.y} r={2.3} fill="none" stroke={color} strokeWidth={1} />
                ) : (
                  <Circle cx={m.x} cy={m.y} r={1.6 + 0.9 * m.warmth} fill={color} />
                )}
              </G>
            );
          })}
        </G>

        {/* Núcleo: la persona */}
        <G>
          {geom.core.map((d, i) => (
            <Path
              key={'t' + i}
              d={d}
              stroke={
                corePressed
                  ? rgba(GOLD_BRIGHT, 0.98)
                  : toldToday
                    ? rgba([242, 196, 116], i === 2 ? 0.65 : 0.95)
                    : rgba([196, 196, 200], i === 2 ? 0.35 : 0.6)
              }
              strokeWidth={corePressed ? (i === 2 ? 0.9 : 1.5) : i === 2 ? 0.6 : 1.2}
              fill="none"
              strokeLinecap="round"
            />
          ))}
        </G>

        {/* Líneas finas hacia las etiquetas */}
        {geom.branches.map((b) => {
          const s = state[b.areaId];
          const glow = s?.glow ?? 0;
          const isP = pressed === b.areaId;
          return (
            <Line
              key={'ln' + b.areaId}
              x1={b.tip.x + b.side * 4}
              y1={b.tip.y - 2}
              x2={b.label.x + (b.side < 0 ? -2 : 2)}
              y2={b.label.y + 3}
              stroke={isP ? rgba(GOLD_BRIGHT, 0.85) : glow > 0.05 || s?.sprout ? rgba(GOLD, 0.28 + 0.38 * glow) : 'rgba(182,188,198,0.28)'}
              strokeWidth={isP ? 0.9 : 0.6}
            />
          );
        })}
      </Svg>

      {/* Ramas: una por área */}
      {geom.branches.map((b, i) => {
        const s = state[b.areaId];
        return (
          <Branch
            key={b.areaId}
            geom={b}
            index={i}
            glow={s?.glow ?? 0}
            sprout={!!s?.sprout}
            animate={firstPaint.current}
            activeCount={activeCount}
            isPressed={pressed === b.areaId}
            pulseKey={pulse?.key ?? 0}
            pulsed={!!pulse && pulse.areaIds.includes(b.areaId)}
          />
        );
      })}

      {/* Halos que respiran alrededor del núcleo: tranquilo, o cálido si hoy ha contado algo */}
      {[
        { key: 'calm', style: haloStyle, color: SILVER, alpha: 0.16 },
        { key: 'warm', style: warmHaloStyle, color: GOLD, alpha: 0.3 },
      ].map((halo) => (
        <Animated.View
          key={halo.key}
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: (geom.heart.x - 62) * scale,
              top: (geom.heart.y - 62) * scale,
              width: 124 * scale,
              height: 124 * scale,
              alignItems: 'center',
              justifyContent: 'center',
            },
            halo.style,
          ]}>
          {[124, 92, 62].map((d, i) => (
            <View
              key={d}
              style={{
                position: 'absolute',
                width: d * scale,
                height: d * scale,
                borderRadius: (d * scale) / 2,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: rgba(corePressed ? GOLD_BRIGHT : halo.color, (corePressed ? 0.48 : halo.alpha) + i * 0.1),
              }}
            />
          ))}
          <View
            style={{
              width: 36 * scale,
              height: 36 * scale,
              borderRadius: 18 * scale,
              backgroundColor: rgba(corePressed ? GOLD_BRIGHT : halo.color, corePressed ? 0.34 : halo.key === 'warm' ? 0.22 : 0.07),
            }}
          />
        </Animated.View>
      ))}

      {/* Etiquetas: todas las áreas, legibles tanto encendidas como en reposo */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {geom.branches.map((b) => {
          const s = state[b.areaId];
          const glow = s?.glow ?? 0;
          const isP = pressed === b.areaId;
          const lit = Math.max(glow, s?.sprout ? 0.82 : 0);
          const labelW = Math.max(66, 78 * scale);
          const rawLeft = b.side < 0 ? b.label.x * scale - labelW : b.label.x * scale;
          const clampedLeft = Math.max(2, Math.min(w - labelW - 2, rawLeft));
          return (
            <Text
              key={'lb' + b.areaId}
              numberOfLines={1}
              style={{
                position: 'absolute',
                top: b.label.y * scale - 9,
                left: clampedLeft,
                width: labelW,
                fontFamily: serif,
                fontSize: Math.max(10.5, 11.8 * scale),
                letterSpacing: 0.4,
                color: isP
                  ? '#fff6df'
                  : lit > 0.05
                    ? mix(SILVER, [242, 214, 158], lit)
                    : activeCount === 0
                      ? 'rgba(196, 200, 208, 0.66)'
                      : 'rgba(186, 190, 198, 0.58)',
                textAlign: b.side < 0 ? 'right' : 'left',
              }}>
              {SHORT_LABELS[b.areaId] ?? b.areaId}
            </Text>
          );
        })}
      </View>

      {/* Vista de lejos: el área del Mapa a la que pertenece cada pareja */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {GROUP_LABELS.map((g) => {
          const labelW = Math.max(76, 88 * scale);
          const rawLeft = g.side < 0 ? g.x * scale - labelW : g.x * scale;
          return (
            <Text
              key={'group-' + g.mapId}
              numberOfLines={1}
              style={{
                position: 'absolute',
                top: g.y * scale - 7,
                left: Math.max(2, Math.min(w - labelW - 2, rawLeft)),
                width: labelW,
                fontSize: Math.max(8.5, 8.8 * scale),
                letterSpacing: 1,
                textTransform: 'uppercase',
                color: 'rgba(214, 200, 174, 0.62)',
                textAlign: g.side < 0 ? 'right' : 'left',
              }}>
              {g.name}
            </Text>
          );
        })}
      </View>

      {/* Capa táctil sobre todo el árbol */}
      <Pressable
        accessibilityRole="none"
        onPressIn={(e) => {
          measure();
          const p = localPoint(e);
          setPressed(p ? targetAt(p.x, p.y) : null);
        }}
        onPressOut={() => {
          // Si no se disparó onPress (p. ej. arrastró el dedo fuera), limpiamos el resaltado.
          if (!navTimer.current) setPressed(null);
        }}
        onPress={onRelease}
        style={StyleSheet.absoluteFill}
      />

      {/* Accesibilidad: un botón por rama, raíces y núcleo para lectores de pantalla */}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {geom.branches.map((b) => (
          <Pressable
            key={'a' + b.areaId}
            onPress={() => onPressBranch(b.areaId)}
            accessible
            pointerEvents="none"
            accessibilityRole="button"
            accessibilityLabel={'Rama ' + (SHORT_LABELS[b.areaId] ?? b.areaId) + (mapAreaOf(b.areaId) ? '. Área ' + mapAreaOf(b.areaId)!.name : '')}
            style={{
              position: 'absolute',
              left: b.tip.x * scale - 22,
              top: b.tip.y * scale - 22,
              width: 44,
              height: 44,
              opacity: 0,
            }}
          />
        ))}
        <Pressable
          onPress={onPressRoots}
          accessible
          pointerEvents="none"
          accessibilityRole="button"
          accessibilityLabel="Raíces: toda tu memoria"
          style={{
            position: 'absolute',
            left: geom.base.x * scale - 22,
            top: (geom.base.y + 40) * scale - 22,
            width: 44,
            height: 44,
            opacity: 0,
          }}
        />
        <Pressable
          onPress={onPressCore}
          accessible
          pointerEvents="none"
          accessibilityRole="button"
          accessibilityLabel="Núcleo: Cuéntame"
          style={{
            position: 'absolute',
            left: geom.heart.x * scale - 22,
            top: geom.heart.y * scale - 22,
            width: 44,
            height: 44,
            opacity: 0,
          }}
        />
      </View>
    </View>
  );
}
