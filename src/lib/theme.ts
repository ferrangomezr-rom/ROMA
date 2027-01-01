import { Platform } from 'react-native';

/**
 * Paleta de ROMA, la misma del árbol vivo: casi negro, dorado cálido y texto marfil.
 * Los nombres antiguos (paper, ink, olive…) se mantienen para no tocar cada pantalla,
 * pero ahora apuntan a los tonos oscuros.
 */
export const colors = {
  paper: '#0b0b0d',
  paperDeep: '#1a1814',
  card: '#131316',
  ink: '#efe4cf',
  inkSoft: '#d3c9b8',
  muted: '#a39a8b',
  line: '#2a2723',
  terracotta: '#c98a70',
  terracottaInk: '#e2a48c',
  olive: '#dcbd84',
  oliveSoft: '#2a2418',
  gold: '#e8c98a',
  goldSoft: 'rgba(232, 201, 138, 0.12)',
  goldLine: 'rgba(232, 201, 138, 0.38)',
  onGold: '#14110b',
};

export const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });
