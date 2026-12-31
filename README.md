# ROMA

ROMA es un compañero con memoria. No es una red social, ni un diario que te empuja a escribir cada día, ni un entrenador que te pone notas. Es un «cerebro» que guarda lo que tú le cuentas y, cuando se lo pides, te ayuda a recordarlo.

Esta aplicación móvil es la **primera puerta** de ROMA. Por ahora vive en el teléfono, funciona sin cuenta y sin servidor, y está pensada para abrirse con **Expo Go**.

El primer uso real se llama **RECORDAR**: poder preguntar, con tus palabras, qué hiciste, cuándo fue la última vez, o cómo estabas un día concreto, y recibir solo lo que tú registraste.

---

## Qué es ROMA, en pocas ideas

ROMA acompaña. No dirige. Estas son las reglas que dan forma al código:

- **Aparece solo cuando la llamas.** No hay avisos que te reclamen atención, ni un feed, ni un «vuelve mañana».
- **Cada registro guarda su procedencia.** Un texto no es solo texto. Puede ser un **hecho**, un **recuerdo**, una **interpretación**, una **hipótesis**, una **expectativa** o una **decisión**. Así, más adelante, ROMA no mezclará lo que ocurrió con lo que pensaste o esperabas.
- **Las habitaciones (áreas) se conectan solo con permiso.** ROMA puede *proponer* un área a partir de tus palabras. Esa propuesta no cuenta en el Mapa hasta que tú la aceptas. Si no tocas nada, el registro queda sin clasificar.
- **Sin rachas, sin puntuaciones, sin diagnósticos.** El árbol vivo brilla o se apaga según lo que hayas contado; no te evalúa. ROMA no te dice si estás bien o mal.
- **Nunca pide más atención de la que devuelve.** Preguntar, situar un área o añadir un lugar son opciones. Nada es obligatorio para guardar.
- **Todo es gratuito y local.** Los textos se guardan en el teléfono, cifrados con **AES-256-GCM**. La llave de ese cifrado vive en el llavero del sistema, a través de `expo-secure-store`. La app no envía tus registros a ningún servidor.

Hay doce áreas de vida, que en el código se llaman *rooms* o habitaciones:

1. Familiar  
2. Social, amistades y comunidad  
3. Voluntariado y servicio  
4. Personal  
5. Mental / casa interior  
6. Física y salud  
7. Intelectual  
8. Creativa  
9. Espiritual  
10. Deportiva / movimiento / juego  
11. Económica / recursos  
12. Oficios y profesiones  

---

## Cómo abrirla con Expo Go

Hace falta un ordenador con Node.js, y un teléfono con la app **Expo Go** instalada (App Store o Google Play). El teléfono y el ordenador deben poder verse en la misma red, o usar el túnel que ofrece Expo.

En la carpeta del proyecto:

```bash
npm install
npx expo start
```

Se abrirá una página o una terminal con un código QR. Ábrelo con la cámara (iPhone) o con Expo Go (Android). La app se carga en el teléfono.

No hace falta crear una cuenta de Expo para probar este prototipo en Expo Go. Tampoco hace falta Xcode ni Android Studio.

Si algo no arranca, el mensaje de la terminal suele decir qué falta. Lo más habitual es no haber ejecutado `npm install` después de clonar el repositorio.

---

## Mapa de carpetas y archivos

Piensa en el proyecto como una casa pequeña. En la puerta están los papeles de configuración. Dentro, las pantallas. Detrás, la memoria y las reglas.

### En la raíz (la puerta)

| Archivo | Qué hace, en palabras llanas |
| --- | --- |
| `package.json` | La lista de piezas que necesita la app (Expo, el cifrado, la base de datos local) y los comandos para arrancarla. |
| `package-lock.json` | La misma lista, pero con las versiones exactas. Sirve para que otra persona instale lo mismo. |
| `app.json` | El carné de la app: nombre, icono, orientación vertical, y los permisos que Expo necesita (base de datos local, llavero, compartir archivos). |
| `tsconfig.json` | Cómo TypeScript lee el código. El atajo `@/` apunta a la carpeta `src/`. |
| `metro.config.js` | Un ajuste pequeño para poder revisar la app también en el navegador. |
| `.gitignore` | Lo que Git no debe guardar: dependencias, carpetas temporales de Expo, archivos de entorno. |
| `LICENSE` | La licencia MIT de la plantilla de Expo. |
| `assets/` | Iconos e imágenes de la app. |
| `scripts/reset-project.js` | Un script de la plantilla de Expo. Este prototipo no lo necesita para funcionar. |
| `.vscode/` | Recomendaciones del editor, no de la app. |

### `src/app` — las pantallas

En Expo Router, **cada archivo de esta carpeta es una pantalla**. El nombre del archivo es la ruta.

| Archivo | Pantalla |
| --- | --- |
| `src/app/_layout.tsx` | El marco común: fondo de papel y navegación sin cabecera. |
| `src/app/index.tsx` | La casa: el árbol vivo, el botón «Cuéntame» y los enlaces a Diario, Preguntar, Mapa y Ajustes. |
| `src/app/diario.tsx` | Escribir o dictar lo que ha pasado, elegir procedencia, situar áreas y guardar. |
| `src/app/preguntar.tsx` | RECORDAR: escribes una pregunta y ves lo que ROMA encuentra en tu Diario. |
| `src/app/mapa.tsx` | Las doce áreas, con la palabra de la semana y cuántos registros hay en cada una. |
| `src/app/area/[id].tsx` | Una sola área: su palabra de la semana y los registros que le pertenecen. |
| `src/app/entrada/[id].tsx` | Un registro concreto: editarlo, confirmar áreas propuestas, ver versiones anteriores o borrarlo. |
| `src/app/ajustes.tsx` | Privacidad, exportar una copia y borrar todos los datos de este móvil. |

### `src/lib` — la memoria y las reglas

Aquí no hay pantallas. Hay el trabajo silencioso.

| Archivo | Qué hace |
| --- | --- |
| `src/lib/db.ts` | El **modelo de datos**. Abre una base SQLite en el teléfono, crea las tablas, guarda registros cifrados, áreas, lugares, historial de cambios, exportación y borrado. Aquí están las doce áreas y las seis procedencias. |
| `src/lib/crypto.ts` | El **cifrado**. Genera una llave de 32 bytes, la guarda en `expo-secure-store` y cifra o descifra textos con AES-256-GCM. Si se borra la llave, lo que quedara cifrado deja de poder leerse. |
| `src/lib/recall.ts` | El **intérprete local de Preguntar**. No usa inteligencia artificial en la nube ni red. Entiende franjas de tiempo («ayer», «esta mañana», «la semana pasada»), «la última vez», palabras clave, áreas, lugares y tipos de procedencia, en español y, de forma básica, en catalán. Solo busca en lo que tú registraste. |
| `src/lib/areas.ts` | Un diccionario local de palabras, en español y catalán, para **proponer** hasta tres áreas. Solo propone. Nunca clasifica sola. |
| `src/lib/tree.ts` | El **estado del árbol vivo**: cuánto brilla cada rama, si hay un brote (una palabra nueva en esa área) y cuánto han crecido las raíces. Sin puntuaciones visibles. |
| `src/lib/treeShape.ts` | La **forma** del árbol: tronco, raíces y doce ramas, siempre iguales, dibujadas por código. |
| `src/lib/dates.ts` | Fechas en lenguaje cercano: «Hoy», «Ayer», la semana que empieza el lunes. |
| `src/lib/theme.ts` | Colores de papel, tinta y oliva, y la letra serif. |

### `src/ui` — piezas que se reutilizan

| Archivo | Qué hace |
| --- | --- |
| `src/ui/LivingTree.tsx` | Dibuja el árbol en la pantalla de inicio: ramas plateadas o doradas según el brillo, un halo que respira, y toques para entrar en cada área. |
| `src/ui/ui.tsx` | El marco de las pantallas claras, la barra de abajo, el selector de áreas y los botones. |
| `src/ui/chips.tsx` | Las propuestas de área (aceptar o quitar) y el selector de procedencia. |
| `src/ui/place.tsx` | El lugar opcional. La ubicación solo se consulta si tocas «Usar mi ubicación», y se guarda una zona aproximada, no el punto exacto. |

---

## Cómo encaja una historia, de punta a punta

1. Abres ROMA. Ves el árbol. Nadie te pide nada.
2. Tocas **Cuéntame** o entras en **Diario**. Escribes o dictas.
3. Si quieres, marcas áreas, el tipo de registro y un lugar. Si no, se guarda igual.
4. Al guardar, el texto se cifra y queda en el teléfono. ROMA puede proponer áreas; tú decides.
5. El árbol se actualiza: la rama de esa área brilla un tiempo y luego se apaga con suavidad. No hay racha que mantener.
6. Más tarde, en **Preguntar**, escribes por ejemplo «¿Qué hice ayer?». El intérprete local busca en tu Diario y te muestra extractos, con fecha, lugar y procedencia.
7. En **Ajustes** puedes exportar una copia (ese archivo ya no va cifrado: hay que guardarlo con cuidado) o borrar todo, incluida la llave.

---

## Por dónde empezar a leer

Si nunca has abierto un proyecto así, este orden evita perderse:

1. **Este README**, para tener el mapa.
2. **`src/app/index.tsx`**, la pantalla que ves al abrir: el árbol y «Cuéntame».
3. **`src/app/diario.tsx`**, donde nace un registro.
4. **`src/lib/db.ts`**, para ver qué se guarda y cómo se llaman las cosas (registro, área, procedencia).
5. **`src/lib/crypto.ts`**, para entender que el texto no se guarda en claro.
6. **`src/app/preguntar.tsx`** y después **`src/lib/recall.ts`**, el corazón de RECORDAR.
7. **`src/lib/areas.ts`**, las propuestas de área, que solo cuentan si las aceptas.
8. **`src/app/mapa.tsx`** y **`src/app/area/[id].tsx`**, las doce habitaciones.
9. **`src/lib/tree.ts`**, **`src/lib/treeShape.ts`** y **`src/ui/LivingTree.tsx`**, el árbol vivo.
10. **`src/app/ajustes.tsx`**, privacidad, copia y borrado.

Lee un archivo, cierra el ordenador, y vuelve al siguiente. El código está escrito para poder seguirlo así, poco a poco.

---

## Qué no es este prototipo

Este repositorio es el primer prototipo de la puerta móvil. RECORDAR busca en lo que ya está en el Diario. No hay cuenta, no hay nube de ROMA y no hay un modelo de lenguaje detrás de las preguntas. El árbol no es un juego de puntos. El Mapa no es un ranking entre áreas.

Cuando este código se enseñe, la idea es poder explicar cada pieza con calma: qué guarda, qué propone, qué espera tu permiso, y qué se queda en el teléfono.
