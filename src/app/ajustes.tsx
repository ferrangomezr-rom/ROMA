import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Button, Screen, text } from '@/ui/ui';
import { deleteAll, exportAll } from '@/lib/db';
import { localDateOf } from '@/lib/dates';
import { colors } from '@/lib/theme';

export default function Ajustes() {
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState('');

  async function share() {
    setMessage('');
    try {
      const json = await exportAll();
      const name = `rom-companero-${localDateOf(new Date())}.json`;
      if (Platform.OS === 'web') {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const file = new File(Paths.cache, name);
        if (file.exists) file.delete();
        file.create();
        file.write(json);
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Exportar ROM Compañero' });
        }
        if (file.exists) file.delete();
      }
      setMessage('Exportación preparada. El archivo no va cifrado: guárdalo en un lugar seguro.');
    } catch {
      setMessage('No se ha podido exportar.');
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
      <Text style={text.brand}>ROM Compañero</Text>
      <Text style={text.h1}>Ajustes</Text>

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
          Guarda una copia de todos tus registros, áreas, palabras e historial en un archivo JSON.
        </Text>
        <View style={{ marginTop: 12, alignItems: 'flex-start' }}>
          <Button label="Exportar todo" onPress={share} />
        </View>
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
