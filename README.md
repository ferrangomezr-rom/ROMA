# ROMA

ROMA es un compañero con memoria. Sirve para contar, con tus palabras, lo que ha pasado, y para volver a encontrarlo cuando lo necesites.

Esta versión es la **v9** de la app móvil. Está hecha con **Expo SDK 58** y **Expo Router**. Vive en el teléfono, funciona sin cuenta y sin servidor, y se puede probar con **Expo Go**.

---

## Qué es ROMA

ROMA acompaña. Aparece cuando tú la abres.

- **Cuéntame** es la puerta más corta: escribes o dictas, guardas, y vuelves al árbol.
- **El Diario** guarda tus registros y permite seguir un relato más tarde, con una continuación fechada.
- **Preguntar** busca en tu memoria, solo en este móvil. Entiende preguntas como «¿Qué hice ayer?», «¿Qué te conté sobre el río?» o «Lo último de Movimiento».
- **El Mapa** muestra tu vida de lejos, en 6 áreas. Cada área agrupa dos ramas de ROMA.
- **Ajustes** explica la privacidad, permite exportar e importar una copia y borrar todos los datos de este móvil.

El Mapa te muestra tu vida de lejos, en 6 áreas. ROMA, de cerca, en 12 ramas, en parejas:

| Área del Mapa | Ramas de ROMA |
| --- | --- |
| Física | Cuerpo y Movimiento |
| Mental | Interior y Personal |
| Social | Familia y Personas |
| Intelectual | Aprender y Escritura |
| Espiritual | Sentido y Servicio |
| Financiera | Recursos y Trabajo |

ROMA puede *proponer* una rama a partir de tus palabras. Esa propuesta cuenta cuando tú la aceptas.

Cada registro puede llevar una procedencia: hecho, recuerdo, interpretación, hipótesis, expectativa o decisión. Así se distingue lo que ocurrió de lo que pensaste o esperabas.

---

## El árbol vivo

Al abrir ROMA ves un árbol sobre fondo oscuro. Es la pantalla de inicio.

- El **núcleo** y el botón **Cuéntame** abren la hoja para escribir o dictar.
- Hay **12 ramas**, agrupadas en **parejas**. Cada pareja pertenece a un área del Mapa. Si has contado algo de esa rama hace poco, brilla en dorado. Con los días, el brillo baja con suavidad hasta un plateado tenue. El árbol refleja lo que has contado; no pone notas ni rachas.
- Un **brote** en la punta indica un registro reciente en esa rama.
- Las **raíces** guardan la memoria: al tocarlas entras en la lista de todo lo que has guardado.

Cuando guardas en Cuéntame, la app vuelve **directamente al árbol**. Allí aparece un aviso breve, por ejemplo «Guardado en Cuerpo», y las ramas de ese registro se encienden. Desde el aviso puedes tocar **Cambiar** (ramas o tipo de registro) o **Seguir** (abrir el Diario para añadir una continuación). Si no tocas nada, el aviso se retira solo.

En el Diario, cada registro puede tener **continuaciones**: notas añadidas después, cada una con su fecha. El texto original se queda como estaba.

---

## Preguntar, con búsqueda local

En **Preguntar** escribes con tus palabras. ROMA busca **solo en este móvil**, sin enviar la pregunta a ningún servidor.

La búsqueda mira:

- lo que escribiste en el Diario
- las continuaciones que añadiste después
- las palabras del Mapa

Puedes preguntar por un día, por una rama o por una palabra que recuerdes. ROMA te muestra extractos de lo que tú registraste. Desde un resultado puedes abrir el registro o tocar **Seguir** para añadir una continuación.

---

## Cómo probarla con Expo Go

Hace falta:

- Un ordenador con [Node.js](https://nodejs.org/) instalado.
- Un teléfono con la app **Expo Go** (App Store o Google Play).
- Que el teléfono y el ordenador puedan verse, en la misma red o con el túnel de Expo.

1. Clona o descarga este repositorio y entra en su carpeta.
2. Instala las piezas que necesita la app:

```bash
npm install
```

3. Arranca el proyecto:

```bash
npx expo start
```

4. En la terminal o en la página que se abre verás un código QR. Ábrelo con la cámara (iPhone) o con Expo Go (Android). La app se carga en el teléfono.

Para esta prueba en Expo Go no hace falta crear una cuenta de Expo, ni Xcode, ni Android Studio.

Si algo no arranca, el mensaje de la terminal suele decir qué falta. Lo más habitual es no haber ejecutado `npm install` después de clonar el repositorio.

En el teléfono puedes:

1. Abrir ROMA y mirar el árbol, con las 12 ramas en parejas.
2. Tocar **Cuéntame**, escribir una frase y pulsar **Guardar**.
3. Ver el aviso en el árbol y, si quieres, tocar **Seguir** para añadir una continuación en el Diario.
4. Entrar en **Preguntar** y escribir «¿Qué hice hoy?».
5. En **Ajustes**, guardar una copia o importar una copia anterior.

---

## Dónde se guardan los datos

Los datos se guardan **cifrados solo en el móvil**.

- Los textos van a una base local en el teléfono, cifrados con **AES-256-GCM**.
- La llave de ese cifrado vive en el llavero del sistema, a través de `expo-secure-store`.
- La app no envía tus registros a ningún servidor de ROMA.
- Si dictas, lo haces con el micrófono del teclado del teléfono.
- El lugar es opcional. La ubicación solo se consulta si tocas «Usar mi ubicación», y se guarda una zona aproximada.

---

## Exportar e importar una copia

En **Ajustes** hay tres acciones distintas:

- **Exportar mis datos** guarda un archivo de texto que se puede leer (Markdown), con registros, continuaciones, ramas, procedencia, fechas y palabras del Mapa.
- **Guardar copia** guarda un archivo JSON. Esa copia sirve para volver a incorporarla más adelante.
- **Importar copia** lee un archivo JSON de ROMA y **añade** los registros que aún no estén en este móvil. No borra ni sustituye lo que ya tenías.

Los archivos exportados **no van cifrados**: guárdalos en un lugar seguro. También puedes borrar todos los datos de este móvil, incluida la llave.

---

## Estructura de carpetas principal

Piensa en el proyecto como una casa pequeña. En la puerta están los papeles de configuración. Dentro, las pantallas. Detrás, la memoria y las reglas.

```
ROMA/
├── app.json              Carné de la app (nombre, icono, Expo)
├── package.json          Piezas que necesita y comandos para arrancarla
├── package-lock.json     Versiones exactas de esas piezas
├── tsconfig.json         Cómo TypeScript lee el código
├── metro.config.js       Ajuste para revisar también en el navegador
├── .gitignore            Lo que Git no debe guardar
├── assets/               Iconos e imágenes
├── scripts/              Script de la plantilla de Expo
└── src/
    ├── app/              Pantallas (cada archivo es una ruta)
    ├── lib/              Memoria, cifrado, árbol y búsqueda
    └── ui/               Piezas visuales que se reutilizan
```

### En la raíz

| Archivo o carpeta | Qué hace, en palabras llanas |
| --- | --- |
| `package.json` | Lista Expo, el cifrado, la base de datos local y los comandos `npm install` / `npx expo start`. |
| `app.json` | Nombre **ROMA**, orientación vertical, tema oscuro y permisos de base de datos, llavero y compartir archivos. |
| `tsconfig.json` | El atajo `@/` apunta a la carpeta `src/`. |
| `assets/` | Icono, pantalla de arranque e imágenes de la app. |
| `AGENTS.md` | Notas para herramientas de programación. La app funciona sin este archivo. |

### `src/app` — las pantallas

En Expo Router, **cada archivo de esta carpeta es una pantalla**.

| Archivo | Pantalla |
| --- | --- |
| `src/app/_layout.tsx` | El marco común: fondo oscuro y navegación sin cabecera. |
| `src/app/index.tsx` | El árbol vivo, Cuéntame, y los enlaces a Diario, Preguntar, Mapa y Ajustes. |
| `src/app/cuentame.tsx` | Escribir o dictar y guardar. Al guardar se vuelve al árbol. |
| `src/app/diario.tsx` | El Diario: nuevo registro, lista por días y continuaciones. |
| `src/app/entrada/[id].tsx` | Un registro: editarlo, seguir contando, ver versiones o borrarlo. |
| `src/app/preguntar.tsx` | Preguntar con tus palabras. La búsqueda es local. |
| `src/app/mapa.tsx` | Las 6 áreas del Mapa, cada una con su pareja de ramas. |
| `src/app/area/[id].tsx` | Una sola rama: su palabra de la semana y los registros que le pertenecen. |
| `src/app/memoria.tsx` | Las raíces: todo lo guardado, con un buscador. |
| `src/app/ajustes.tsx` | Privacidad, exportar, importar copia y borrar los datos de este móvil. |

### `src/lib` — la memoria y las reglas

| Archivo | Qué hace |
| --- | --- |
| `src/lib/db.ts` | Abre la base SQLite, guarda registros cifrados, ramas, lugares, continuaciones, exportación, importación y borrado. |
| `src/lib/crypto.ts` | Crea la llave, la guarda en el llavero y cifra o descifra textos. |
| `src/lib/recall.ts` | El intérprete local de Preguntar. Busca en el Diario, las continuaciones y las palabras del Mapa. |
| `src/lib/areas.ts` | Diccionario local para *proponer* ramas. Tú decides si las aceptas. |
| `src/lib/mapAreas.ts` | Las 6 áreas del Mapa y las 12 ramas, en parejas. |
| `src/lib/tree.ts` | El brillo de cada rama, los brotes y el crecimiento de las raíces. |
| `src/lib/treeShape.ts` | La forma del árbol: núcleo, raíces y las parejas de ramas. |
| `src/lib/savedNotice.ts` | El aviso breve que el árbol muestra al volver de Cuéntame. |
| `src/lib/exportText.ts` | Convierte la copia en un texto legible para «Exportar mis datos». |
| `src/lib/dates.ts` | Fechas en lenguaje cercano: «Hoy», «Ayer», la semana. |
| `src/lib/theme.ts` | Colores oscuros, dorado cálido y letra serif. |
| `src/lib/motion.ts` | Vibración suave y respeto a «Reducir movimiento». |

### `src/ui` — piezas que se reutilizan

| Archivo | Qué hace |
| --- | --- |
| `src/ui/LivingTree.tsx` | Dibuja el árbol: parejas de ramas, raíces, núcleo y toques. |
| `src/ui/SavedNotice.tsx` | El aviso «Guardado en…», con Cambiar y Seguir. |
| `src/ui/ui.tsx` | El marco de las pantallas, la barra de abajo y los botones. |
| `src/ui/chips.tsx` | Propuestas de rama y selector de procedencia. |
| `src/ui/place.tsx` | El lugar opcional. |

---

## Cómo encaja una historia, de punta a punta

1. Abres ROMA. Ves el árbol, con 12 ramas en parejas de las 6 áreas del Mapa.
2. Tocas **Cuéntame**. Escribes o dictas y pulsas **Guardar**.
3. Vuelves al árbol. Un aviso dice dónde quedó guardado. Las ramas se encienden.
4. Si quieres seguir el relato, tocas **Seguir** y añades una continuación en el Diario. El original se queda igual.
5. Más tarde, en **Preguntar**, escribes por ejemplo «¿Qué hice ayer?». ROMA busca en este móvil y te muestra extractos.
6. En **Ajustes** puedes exportar tus datos, guardar o importar una copia, o borrar todo de este móvil.

---

## Por dónde empezar a leer el código

Si nunca has abierto un proyecto así, este orden evita perderse:

1. Este README, para tener el mapa.
2. `src/app/index.tsx`, el árbol y Cuéntame.
3. `src/app/cuentame.tsx`, la hoja de escritura y la vuelta al árbol.
4. `src/lib/mapAreas.ts`, las 6 áreas y las 12 ramas en parejas.
5. `src/app/diario.tsx` y `src/app/entrada/[id].tsx`, el Diario y las continuaciones.
6. `src/lib/db.ts`, qué se guarda y cómo se llama cada cosa.
7. `src/lib/crypto.ts`, el cifrado en el móvil.
8. `src/lib/tree.ts`, `src/lib/treeShape.ts` y `src/ui/LivingTree.tsx`, el árbol vivo.
9. `src/app/preguntar.tsx` y `src/lib/recall.ts`, la búsqueda local.
10. `src/app/ajustes.tsx`, privacidad, exportar, importar y borrar.

Lee un archivo, cierra, y vuelve al siguiente.

---

## Qué incluye esta versión

Esta v9 es la puerta móvil de ROMA: árbol vivo con 12 ramas en parejas de las 6 áreas del Mapa, Cuéntame con vuelta directa al árbol, continuaciones en el Diario, Preguntar con búsqueda local, y exportar e importar copia. Los datos se quedan cifrados en el móvil.
