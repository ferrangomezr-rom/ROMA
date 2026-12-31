import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';

import { BranchState } from '@/lib/tree';
import { buildTree, SHORT_LABELS, VB_H, VB_W } from '@/lib/treeShape';
import { serif } from '@/lib/theme';

export const TREE_BG = '#0b0b0d';
const GOLD = [232, 190, 116];
const GOLD_SOFT = [214, 170, 104];
const SILVER = [150, 156, 166];

function mix(a: number[], b: number[], t: number) {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function rgba(c: number[], a: number) {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

/** Cuántas etiquetas como máximo, para que no se sature la pantalla. */
const MAX_LABELS = 6;
const LABEL_MIN_GLOW = 0.3;

export function LivingTree({
  branches,
  growth,
  width,
  height,
  onPressBranch,
}: {
  branches: BranchState[];
  growth: number;
  width: number;
  height: number;
  onPressBranch: (areaId: string) => void;
}) {
  const geom = useMemo(() => buildTree(growth), [growth]);
  const state = useMemo(() => Object.fromEntries(branches.map((b) => [b.areaId, b])), [branches]);
  const scale = Math.min(width / VB_W, height / VB_H);
  const w = VB_W * scale;
  const h = VB_H * scale;

  // Respiración del tronco: ciclo de ~5,6 s. Solo escala y opacidad.
  const breath = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (reduceMotion) return;
    breath.value = withRepeat(withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [breath, reduceMotion]);
  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + breath.value * 0.45,
    transform: [{ scale: 0.9 + breath.value * 0.16 }],
  }));

  // Etiquetas: las ramas vivas o con brote, como mucho MAX_LABELS. El resto, sin etiqueta.
  const labelled = new Set(
    branches
      .filter((b) => b.glow >= LABEL_MIN_GLOW || b.sprout)
      .sort((a, b) => Number(!!b.sprout) - Number(!!a.sprout) || b.glow - a.glow)
      .slice(0, MAX_LABELS)
      .map((b) => b.areaId),
  );

  const rootTone = 0.35 + 0.4 * growth;

  return (
    <View style={{ width: w, height: h }}>
      <Svg width={w} height={h} viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {/* Raíces: historia y memoria */}
        <G>
          {geom.roots.map((r, i) => (
            <Path
              key={'r' + i}
              d={r.d}
              stroke={rgba(GOLD_SOFT, Math.max(0.08, rootTone - r.depth * 0.1))}
              strokeWidth={r.w}
              strokeLinecap="round"
              fill="none"
            />
          ))}
          {geom.rootDust.map((p, i) => (
            <Circle key={'d' + i} cx={p.x} cy={p.y} r={p.r} fill={rgba(GOLD_SOFT, 0.12 + rootTone * 0.35)} />
          ))}
        </G>

        {/* Tronco: la persona */}
        <G>
          {geom.trunk.map((d, i) => (
            <Path key={'t' + i} d={d} stroke={rgba([226, 206, 170], i === 2 ? 0.35 : 0.7)} strokeWidth={i === 2 ? 0.6 : 1.1} fill="none" strokeLinecap="round" />
          ))}
        </G>

        {/* Ramas: una por área */}
        {geom.branches.map((b) => {
          const s = state[b.areaId];
          const glow = s?.glow ?? 0;
          const color = mix(SILVER, GOLD, glow);
          const opacity = 0.34 + 0.62 * glow;
          return (
            <G key={b.areaId}>
              {glow > 0.05 ? (
                <G opacity={glow * 0.16}>
                  {b.strokes.map((st, i) => (
                    <Path key={i} d={st.d} stroke={color} strokeWidth={st.w * 5} strokeLinecap="round" fill="none" />
                  ))}
                </G>
              ) : null}
              <G opacity={opacity}>
                {b.strokes.map((st, i) => (
                  <Path key={i} d={st.d} stroke={color} strokeWidth={st.w} strokeLinecap="round" fill="none" />
                ))}
                {b.leaves.map((l, i) => (
                  <Ellipse
                    key={'l' + i}
                    cx={l.x}
                    cy={l.y}
                    rx={l.r * 1.7}
                    ry={l.r * 0.8}
                    fill={color}
                    opacity={0.35 + 0.65 * glow}
                    transform={`rotate(${l.a} ${l.x} ${l.y})`}
                  />
                ))}
              </G>
              {s?.sprout ? (
                <G>
                  <Circle cx={b.tip.x} cy={b.tip.y} r={9} fill={rgba(GOLD, 0.14)} />
                  <Circle cx={b.tip.x} cy={b.tip.y} r={5} fill={rgba(GOLD, 0.22)} />
                  <Ellipse cx={b.tip.x} cy={b.tip.y - 3} rx={2.2} ry={4.2} fill="#f6dfa6" transform={`rotate(${b.side * 25} ${b.tip.x} ${b.tip.y - 3})`} />
                  <Circle cx={b.tip.x} cy={b.tip.y} r={1.6} fill="#fff4d6" />
                </G>
              ) : null}
              {labelled.has(b.areaId) ? (
                <Line
                  x1={b.tip.x + b.side * 4}
                  y1={b.tip.y - 2}
                  x2={b.label.x + (b.side < 0 ? -2 : 2)}
                  y2={b.label.y + 4}
                  stroke={rgba(GOLD, 0.25 + 0.35 * glow)}
                  strokeWidth={0.6}
                />
              ) : null}
            </G>
          );
        })}
      </Svg>

      {/* Halo que respira alrededor del tronco */}
      <Animated.View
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
          haloStyle,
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
              borderColor: rgba(GOLD_SOFT, 0.16 + i * 0.08),
            }}
          />
        ))}
        <View
          style={{
            width: 36 * scale,
            height: 36 * scale,
            borderRadius: 18 * scale,
            backgroundColor: rgba(GOLD, 0.07),
          }}
        />
      </Animated.View>

      {/* Zonas táctiles y etiquetas */}
      {geom.branches.map((b) => {
        const s = state[b.areaId];
        const glow = s?.glow ?? 0;
        const size = 46 * scale;
        const cx = (b.tip.x * 0.55 + (CX_OF(b.side)) * 0.45) * scale;
        const cy = b.tip.y * scale;
        const show = labelled.has(b.areaId);
        const labelW = 92 * scale;
        return (
          <View key={'h' + b.areaId} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
            <Pressable
              onPress={() => onPressBranch(b.areaId)}
              accessibilityRole="button"
              accessibilityLabel={`Rama ${SHORT_LABELS[b.areaId] ?? b.areaId}`}
              hitSlop={6}
              style={{ position: 'absolute', left: b.tip.x * scale - size / 2, top: cy - size / 2, width: size, height: size }}
            />
            {show ? (
              <Pressable
                onPress={() => onPressBranch(b.areaId)}
                accessibilityRole="button"
                accessibilityLabel={`Rama ${SHORT_LABELS[b.areaId] ?? b.areaId}`}
                style={{
                  position: 'absolute',
                  top: b.label.y * scale - 9,
                  width: labelW,
                  ...(b.side < 0 ? { right: w - b.label.x * scale } : { left: b.label.x * scale }),
                }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: serif,
                    fontSize: Math.max(11, 12.5 * scale),
                    letterSpacing: 0.6,
                    color: mix(SILVER, [236, 206, 150], Math.max(glow, s?.sprout ? 0.8 : 0)),
                    textAlign: b.side < 0 ? 'right' : 'left',
                  }}>
                  {SHORT_LABELS[b.areaId] ?? b.areaId}
                </Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function CX_OF(side: -1 | 1) {
  return 180 + side * 10;
}

export { Pressable };
