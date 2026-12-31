import { Platform } from 'react-native';

export const colors = {
  paper: '#f7f4ee',
  paperDeep: '#efeae1',
  card: '#fffdf8',
  ink: '#171a18',
  inkSoft: '#3a403c',
  muted: '#5c635d',
  line: '#ddd8ce',
  terracotta: '#a35a3c',
  terracottaInk: '#8c4330',
  olive: '#5c6848',
  oliveSoft: '#e5e7da',
};

export const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });
