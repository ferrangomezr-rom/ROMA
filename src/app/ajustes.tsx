import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Button, PageHeader, Screen, text } from '@/ui/ui';
import { deleteAll, exportAll, importExportedCopy } from '@/lib/db';
import { exportToMarkdown } from '@/lib/exportText';
import { localDateOf } from '@/lib/dates';
import { colors } from '@/lib/theme';
import { MAP_AREAS, MAP_VIEW_LINE, SHORT_LABELS } from '@/lib/mapAreas';

export default function Ajustes() {
  const [step, setStep] = useState(0);
  const [importStep, setImportStep] = useState(0);
  const [pendingImport, setPendingImport] = useState('');
  const [message, setMessage] = useState('');

  async function deliver(contents: string, name: string, mime: string, uti: string) {
    if (Platform.OS === 'web') {
      const blob = new Blob([contents], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const file = new File(Paths.cache, name);
    if (file.exists) file.delete();
    file.create();
    file.write(contents);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, { mimeType: mime, UTI: uti, dialogTitle: 'Exportar ROMA' });
    }
    if (file.exists) file.delete();
  }

  async function shareReadable() {
    setMessage('');
    try {
      const json = await exportAll();
      const md = exportToMarkdown(json);
      await deliver(md, 'roma-' + localDateOf(new Date()) + '.md', 'text/markdown', 'net.daringfireball.markdown');
      setMessage('Exportación preparada. El archivo no va cifrado: guárdalo en un lugar seguro.');
    } catch {
      setMessage('No se ha podido exportar.');
    }
  }

  async function shareCopy() {
    setMessage('');
    try {
      const json = await exportAll();
      await deliver(json, 'roma-copia-' + localDateOf(new Date()) + '.json', 'application/json', 'public.json');
      setMessage('Copia preparada. El archivo no va cifrado: guárdalo en un lugar seguro.');
    } catch {
      setMessage('No se ha podido preparar la copia.');
    }
  }

  async function pickCopy() {
    setMessage('');
    try {
      let raw = '';
      if (Platform.OS === 'web') {
        raw = await new Promise<string>((resolve, reject) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = 'application/json,.json';
          input.onchange = () => {
            const file = input.files?.[0];
            if (!file) return resolve('');
            file.text().then(resolve, reject);
          };
          input.click();
        });
      } else {
        const picked = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
        if (picked.canceled || !picked.assets?.[0]) return;
        raw = await new File(picked.assets[0].uri).text();
      }
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.format !== 'rom-companero-export' || !Array.isArray(parsed.entries)) {
        setMessage('Ese archivo no es una copia de ROMA.');
        return;
      }
      setPendingImport(raw);
      setImportStep(1);
    } catch {
      setMessage('No se ha podido leer ese archivo.');
    }
  }

  async function confirmImport() {
    try {
      const result = await importExportedCopy(pendingImport);
      setPendingImport('');
      setImportStep(0);
      setMessage(
        result.added
          ? 'Se añadieron ' + result.added + (result.added === 1 ? ' registro' : ' registros') + '. No se borró nada de lo que ya tenías.'
          : 'No había registros nuevos. No se borró nada de lo que ya tenías.',
      );
    } catch {
      setImportStep(0);
      setPendingImport('');
      setMessage('No se ha podido importar la copia.');
    }
  }

  async function wipe() {
    try {
      await deleteAll();
      setStep(0);
      setMessage('Se han borrado todos tus datos de este móvil.');
    } catch {
      setMessage('No se ha podido borrar todo.');
    }
  }

  return (
    <Screen>
      <PageHeader title="Ajustes" />

      <View style={styles.block}>
        <Text style={text.h2}>Mapa y ramas</Text>
        <Text style={[text.body, { marginTop: 8 }]}>{MAP_VIEW_LINE}</Text>
        <View style={{ marginTop: 12, gap: 6 }}>
          {MAP_AREAS.map((area) => (
            <Text key={area.id} style={text.small}>
              <Text style={{ color: colors.inkSoft }}>{area.name}</Text>
              {'  ·  '}
              {area.branches.map((id) => SHORT_LABELS[id]).join(' y ')}
            </Text>
          ))}
        </View>
      </View>

      <View style={styles.block}>
        <Text style={text.h2}>Privacidad</Text>
        <Text style={[text.body, { marginTop: 8 }]}>Tus datos se quedan en este móvil.</Text>
        <Text style={[text.small, { marginTop: 6 }]}>
          Se guardan cifrados y la app no los envía a ningún servidor. Si dictas con el micrófono del teclado, el dictado lo gestiona iOS.
        </Text>
      </View>

      <View style={styles.block}>
        <Text style={text.h2}>Exportar</Text>
        <Text style={[text.body, { marginTop: 8 }]}>
          Guarda tus registros, continuaciones, ramas, procedencia, fechas y palabras del Mapa en un archivo que se puede leer.
        </Text>
        <View style={{ marginTop: 12, alignItems: 'flex-start', gap: 8 }}>
          <Button label="Exportar mis datos" onPress={shareReadable} />
          <Button label="Guardar copia" kind="quiet" onPress={shareCopy} />
        </View>
        <Text style={[text.small, { marginTop: 8 }]}>La copia sirve para volver a incorporarla más adelante. No borra nada.</Text>
        <View style={{ marginTop: 12, alignItems: 'flex-start' }}>
          {importStep === 0 ? <Button label="Importar copia" kind="quiet" onPress={pickCopy} /> : null}
        </View>
        {importStep === 1 ? (
          <View style={styles.confirm}>
            <Text style={text.body}>Se añadirán los registros de la copia que aún no estén aquí. No se borra ni se sustituye nada.</Text>
            <View style={styles.row}>
              <Button label="Cancelar" kind="quiet" onPress={() => { setImportStep(0); setPendingImport(''); }} />
              <Button label="Importar" onPress={confirmImport} />
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.block}>
        <Text style={text.h2}>Borrar</Text>
        {step === 0 ? (
          <View style={{ marginTop: 12, alignItems: 'flex-start' }}>
            <Button label="Borrar todos mis datos" kind="danger" onPress={() => { setMessage(''); setStep(1); }} />
          </View>
        ) : null}
        {step === 1 ? (
          <View style={styles.confirm}>
            <Text style={text.body}>Se borrarán todos los registros, palabras e historial de este móvil. Antes puedes exportarlos.</Text>
            <View style={styles.row}>
              <Button label="Cancelar" kind="quiet" onPress={() => setStep(0)} />
              <Button label="Continuar" kind="danger" onPress={() => setStep(2)} />
            </View>
          </View>
        ) : null}
        {step === 2 ? (
          <View style={styles.confirm}>
            <Text style={text.body}>Última confirmación: esta acción no se puede deshacer.</Text>
            <View style={styles.row}>
              <Button label="Cancelar" kind="quiet" onPress={() => setStep(0)} />
              <Button label="Sí, borrar todo" kind="danger" onPress={wipe} />
            </View>
          </View>
        ) : null}
      </View>

      {message ? <Text style={[text.body, { marginTop: 20 }]}>{message}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 28, paddingTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  confirm: { marginTop: 12, gap: 12, padding: 14, borderRadius: 12, backgroundColor: colors.paperDeep },
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
