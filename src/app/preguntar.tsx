import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, PageHeader, Screen, text } from '@/ui/ui';
import { Entry, listRooms, listTreeEntries, Room } from '@/lib/db';
import { answerQuestion, RecallAnswer } from '@/lib/recall';
import { colors, serif } from '@/lib/theme';

const EXAMPLES = ['¿Qué te conté sobre el río?', '¿Cuándo hablé de mi padre?', 'Lo último de Movimiento', '¿Qué hice ayer?'];

export default function Preguntar() {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<RecallAnswer | null>(null);
  const [asked, setAsked] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [e, r] = await Promise.all([listTreeEntries(), listRooms()]);
          setEntries(e);
          setRooms(r);
          setError('');
        } catch {
          setError('No se han podido abrir tus datos en este móvil. Cierra ROMA y vuelve a abrirla.');
        }
      })();
    }, []),
  );

  function ask(q = question) {
    const clean = q.trim();
    if (!clean) return;
    setQuestion(clean);
    setAsked(clean);
    setAnswer(answerQuestion(clean, entries, rooms));
  }

  return (
    <Screen>
      <PageHeader
        title="Preguntar"
        subtitle="Pregunta con tus palabras. ROMA busca en tu Diario, en lo que seguiste después y en las palabras del Mapa, solo en este móvil."
      />

      {error ? <Text style={[text.body, { marginTop: 16, color: colors.terracottaInk }]}>{error}</Text> : null}
      <View style={[styles.card, focused && styles.cardFocused]}>
        <TextInput
          value={question}
          onChangeText={setQuestion}
          multiline
          placeholder="Por ejemplo: ¿qué hice ayer?"
          placeholderTextColor="rgba(163, 154, 139, 0.62)"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
          textAlignVertical="top"
          accessibilityLabel="Tu pregunta"
        />
        <Text style={text.small}>Para dictar, toca el micrófono del teclado.</Text>
        <View style={styles.actions}>
          <Button label="Preguntar" onPress={() => ask()} disabled={!question.trim()} />
        </View>
      </View>

      {!answer ? (
        <View style={styles.examples}>
          {EXAMPLES.map((ex) => (
            <Pressable key={ex} onPress={() => ask(ex)} accessibilityRole="button" style={styles.example}>
              <Text style={styles.exampleText}>{ex}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {answer ? (
        <View style={styles.answer}>
          <Text style={text.small}>Preguntaste: {asked}</Text>
          <Text style={styles.summary}>{answer.summary}</Text>
          {answer.hits.map((h) => (
            <View key={h.id} style={styles.hit}>
              <Link href={{ pathname: '/entrada/[id]', params: { id: h.id } }} asChild>
                <Pressable accessibilityRole="button" accessibilityLabel={'Abrir registro: ' + h.excerpt}>
                  <Text style={text.small}>
                    {h.when}
                    {h.branches.length ? '  ·  ' + h.branches.join(', ') : ''}
                    {'  ·  ' + h.provenanceLabel}
                    {h.place ? '  ·  ' + h.place : ''}
                  </Text>
                  <Text style={styles.hitText}>{h.excerpt}</Text>
                  {h.continuations.map((c, i) => (
                    <Text key={i} style={styles.cont}>Seguiste: {c.text}</Text>
                  ))}
                  {h.proposed.length ? <Text style={text.small}>Áreas propuestas sin confirmar: {h.proposed.join(', ')}</Text> : null}
                </Pressable>
              </Link>
              {h.kind === 'journal' ? (
                <Link href={{ pathname: '/entrada/[id]', params: { id: h.id, seguir: '1' } }} asChild>
                  <Pressable accessibilityRole="button" style={styles.seguir}>
                    <Text style={styles.seguirText}>Seguir</Text>
                  </Pressable>
                </Link>
              ) : null}
            </View>
          ))}
          {answer.suggestion ? <Text style={[text.small, { marginTop: 12 }]}>{answer.suggestion}</Text> : null}
          {answer.hits.length ? <Text style={[text.small, { marginTop: 12 }]}>Toca un registro para abrirlo.</Text> : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'rgba(232, 201, 138, 0.22)',
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  cardFocused: { borderColor: 'rgba(232, 201, 138, 0.44)' },
  input: { minHeight: 80, fontFamily: serif, fontSize: 18, lineHeight: 27, color: colors.ink, padding: 0 },
  actions: { alignItems: 'flex-end' },
  examples: { marginTop: 18, gap: 8, alignItems: 'flex-start' },
  example: { paddingVertical: 6 },
  exampleText: { fontSize: 15, color: colors.olive },
  answer: { marginTop: 26 },
  summary: { fontFamily: serif, fontSize: 21, lineHeight: 29, color: colors.ink, marginTop: 6, marginBottom: 6 },
  hit: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, gap: 4 },
  hitText: { fontSize: 16, lineHeight: 24, color: colors.inkSoft },
  cont: { fontSize: 15, lineHeight: 22, color: colors.inkSoft, fontStyle: 'italic' },
  seguir: { alignSelf: 'flex-start', paddingVertical: 4 },
  seguirText: { fontSize: 15, color: colors.olive },
});
