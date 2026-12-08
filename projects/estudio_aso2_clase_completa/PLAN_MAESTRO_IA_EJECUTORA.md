# PLAN MAESTRO DE EJECUCIÓN — CLASE COMPLETA ASOII (13 ESCENAS)
**Proyecto destino:** `d:\1\MOTION GRAPHY\projects\estudio_aso2_clase_completa\`
**Render final:** `d:\1\MOTION GRAPHY\renders\estudio_aso2_clase_completa.mp4`
**Tema:** Políticas de Cuenta de Usuarios y Personalización de Escritorios usando GPO y Unidades Organizativas (Windows Server 2012 R2 + Active Directory + Windows 8 + PowerShell) — Trabajo Final ASOII (FACET, UNT — Juan Francisco Cano & Adrián Flores).

> **INSTRUCCIÓN PARA LA IA EJECUTORA:** Seguí este plan **estrictamente en orden**, sin saltear pasos ni adivinar tiempos. Todo el entorno local ya está instalado y verificado.

---

## 0. REGLAS CRÍTICAS DEL ENTORNO (WINDOWS)
1. **PowerShell 5.1:** nunca uses `&&` ni `||`. Usá `;` para encadenar comandos.
2. **npm / npx:** usá siempre `npm.cmd` y `npx.cmd` (por política de scripts en Windows).
3. **FFmpeg en PATH (obligatorio antes de `hyperframes check/snapshot/render` y `earshot`):**
   ```powershell
   $ffBin = "C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin"
   $env:PATH = "$ffBin;$env:PATH"
   ```
4. **Python / Earshot:** `.venv\Scripts\python.exe` y `.venv\Scripts\earshot.exe`.
5. **Plantilla visual validada de referencia:** leé `projects/estudio_aso2_demo_piloto/compositions/scene_01_demo.html` y `projects/estudio_aso2_demo_piloto/index.html` antes de escribir escenas. Replicá exactamente esa estética, tipografías (`Archivo Black`, `Inter`, `Space Mono`), paleta (`#0b1220` fondo, `#0f172a` paneles, `#38bdf8` cyan, `#10b981` esmeralda, `#f59e0b` ámbar, `#f87171`/`#b91c1c` alerta) y el **fallback de `Canvas Vivo`** para `localhost:3100`.

---

## 1. CONTRATO OBLIGATORIO DE HYPERFRAMES (CERO ERRORES)
- Cada escena va en `compositions/<id_escena>.html` con todo dentro de `<template>...</template>`.
- El `id` del host en `index.html`, el `data-composition-id` del `<div id="root">` interno y la clave `window.__timelines["<id_escena>"]` **DEBEN ser idénticos**.
- Usá siempre `tl.fromTo(...)` (nunca `tl.from(...)`).
- Prohibido `Math.random()`, `Date.now()`, `setTimeout`, `requestAnimationFrame` o `repeat: -1`.
- Prohibido llamar `getTotalLength()` / `getBoundingClientRect()` dentro de `onUpdate`.
- **SINCRONIZACIÓN OBLIGATORIA:** **NUNCA** estimes tiempos a ojo. Después de sintetizar los audios, ejecutá `scripts/measure_voice_segments.py` y usá los segundos exactos de `voice_timestamps.json` para cada cambio visual y cada `<audio>` de SFX.
- Los audios de voz van en `assets/voice/voice_01.wav`..`voice_13.wav` (`data-volume="1"`, `data-track-index="2"`).
- Los SFX de Earshot (copiar de `projects/estudio_aso2_demo_piloto/assets/sfx/*.wav` a `projects/estudio_aso2_clase_completa/assets/sfx/`) van en `data-track-index="3"` con `data-volume` entre `0.32` y `0.50` para no tapar a `Charon`.

---

## 2. FASE 1 — CREAR GUION `.tts`, SINTETIZAR VOZ Y MEDIR TIMESTAMPS

### Paso 1.1: Escribir `scripts_tts/estudio_aso2_clase_completa.tts` (y copiarlo a `projects/estudio_aso2_clase_completa/script.tts`)

Usá exactamente este guion didáctico de **13 escenas** (cubre el 100% del informe técnico, ya cumple `narracion_tts`, con ejemplos prácticos concretos y fonética española):

```text
<!-- SCENE:scene_01_problema_ad -->
### El problema de administrar equipos aislados y qué es Active Directory
Imaginá entrar a trabajar en una empresa con cincuenta computadoras que no están conectadas a ningún servidor central.
Si necesitás cambiar una regla de seguridad o instalar un fondo institucional, tendrías que sentarte en las cincuenta máquinas una por una.
Peor aún: cada empleado podría usar una clave débil como uno dos tres cuatro y guardar planillas importantes en su disco local sin respaldo.
Active Directory Domain Services resuelve ese caos creando una base de datos jerárquica centralizada en un Controlador de Dominio.
En tu trabajo práctico de cátedra ese servidor corre Windows Server dos mil doce erre dos, se llama versionGui, tiene la dirección i pe ciento noventa y dos punto ciento sesenta y ocho punto uno punto diez, y administra el dominio aasoCANOJUAN punto com.

<!-- SCENE:scene_02_ou_vs_grupos -->
### Unidades Organizativas frente a Grupos de Seguridad en Active Directory
Dentro de la consola dsa punto msc de Windows Server, el primer paso es ordenar la empresa mediante Unidades Organizativas.
En tu proyecto creamos una Unidad Organizativa raíz llamada EmpresaNOA, con tres subcarpetas: Administración, Ventas y Tecnología.
Acá aparece una pregunta clásica de examen: cuál es la diferencia entre una Unidad Organizativa y un Grupo de Seguridad.
La Unidad Organizativa es un contenedor lógico que cumple dos funciones: delegar administración por sector y enlazar Directivas de Grupo.
En cambio, un Grupo de Seguridad como ge ge Ventas o ge ge i te Users sirve para asignar permisos sobre carpetas compartidas o filtrar directivas.
Por ejemplo, el usuario ce gomez vive dentro de la Unidad Organizativa Ventas, y además es miembro del grupo global ge ge Ventas.

<!-- SCENE:scene_03_gpc_gpt -->
### Cómo se guarda una Directiva de Grupo por dentro: GPC y GPT
Cuando creás una Directiva de Grupo, Windows no guarda todo en un solo archivo, sino en dos mitades que deben mantenerse sincronizadas.
La primera mitad es el Contenedor de Directiva de Grupo, o ge pe ce, guardado en la base de datos ntds punto dit bajo el contenedor Policies y System del dominio.
El ge pe ce almacena los metadatos, el identificador único global, la lista de control de acceso de a ce ele y el número de versión de la directiva.
La segunda mitad es la Plantilla de Directiva de Grupo, o ge pe te, que vive en la carpeta compartida SYSVOL del servidor.
Allí se guardan las plantillas administrativas punto a de eme equis, los scripts, y los archivos de seguridad como GptTmpl punto i ene efe.
Ejemplo práctico: cuando un cliente inicia sesión, compara la versión del ge pe ce contra el archivo ge pe te punto ini en SYSVOL.
Si ambos números coinciden, la directiva está sana y se aplica; si no coinciden por un fallo de replicación, el cliente detecta inconsistencia.

<!-- SCENE:scene_04_regla_lsdou -->
### Orden de procesamiento LSDOU y cómo se resuelven conflictos
En una empresa real suelen coexistir varias directivas al mismo tiempo, por eso Windows sigue una regla determinista llamada ele ese de o u.
Primero se procesa la directiva Local del equipo, segundo la del Sitio, tercero la del Dominio y cuarto la de las Unidades Organizativas de arriba hacia abajo.
La regla de oro para el examen es simple: ante un conflicto directo entre dos directivas, siempre gana la última que se aplicó.
Mirá un ejemplo práctico: si la directiva del Dominio pone un fondo azul, pero la Unidad Organizativa Ventas define un fondo naranja, el vendedor verá el fondo naranja porque la Unidad Organizativa se procesa al final.
Además, recordá el momento exacto de ejecución: las políticas de Computadora se aplican al encender el equipo, mientras que las de Usuario se aplican al iniciar sesión.

<!-- SCENE:scene_05_politica_contrasenas -->
### Políticas de contraseñas a nivel dominio y el rol PDC Emulator
Ahora pasemos al endurecimiento de cuentas, empezando por las políticas de contraseñas en Default Domain Policy.
Un error muy común es intentar configurar la longitud mínima de clave dentro de una Unidad Organizativa específica, pero eso no funciona con directivas estándar.
Las políticas de cuenta van obligatoriamente en la raíz del dominio porque el protocolo Kerberos y el rol Emulador de Controlador de Dominio Principal exigen un criterio unificado.
En tu laboratorio definimos tres reglas claras: longitud mínima de diez caracteres, complejidad habilitada y vigencia máxima de cuarenta y dos días.
Ejemplo práctico: si un usuario intenta poner la clave ventas dos mil veintiséis, Windows la rechaza porque falta una mayúscula y un símbolo especial; en cambio, una clave robusta con diez caracteres mixtos sí es aceptada.

<!-- SCENE:scene_06_bloqueo_cuentas -->
### Bloqueo automático de cuentas frente a ataques de fuerza bruta
Junto a las contraseñas robustas, configuramos la Directiva de Bloqueo de Cuentas dentro de Default Domain Policy en gpmc punto msc.
El objetivo es frenar ataques automatizados de diccionario o fuerza bruta donde alguien prueba cientos de claves por minuto.
En tu proyecto establecimos un umbral de bloqueo de tres intentos fallidos consecutivos y una duración de bloqueo de treinta minutos.
Mirá el ejemplo práctico en pantalla: un atacante intenta entrar como ce gomez y falla el primer intento, falla el segundo y falla el tercero.
Al intentar una cuarta vez, incluso con la clave correcta, Windows muestra el mensaje literal: la cuenta a la que se hace referencia está bloqueada y no se puede usar para iniciar sesión durante treinta minutos.

<!-- SCENE:scene_07_fondo_unc -->
### Personalización del escritorio en Ventas y por qué usar rutas UNC
Una vez aseguradas las cuentas del dominio, creamos una directiva exclusiva para el equipo comercial llamada GPO Ventas Desktop, enlazada a la Unidad Organizativa Ventas.
Su primer pilar es imponer un fondo de pantalla institucional inalterable desde Plantillas Administrativas, Escritorio y Tapiz del escritorio.
Fijate en la ruta configurada: doble barra invertida versionGui barra Recursos barra fondo institucional punto jota pe ge, con estilo expandido.
Por qué es clave usar una ruta de red u ene ce en lugar de una ruta local como disco ce.
Porque si usaras una carpeta local tendrías que copiar la imagen en cada computadora cliente; en cambio, con la ruta u ene ce todas las máquinas descargan el mismo fondo desde el servidor central.

<!-- SCENE:scene_08_bloqueo_panel -->
### Restricción del Panel de Control y Configuración del sistema
El segundo pilar de GPO Ventas Desktop busca evitar que usuarios estándar alteren la red, desinstalen programas o rompan la configuración del equipo.
Dentro del editor de directivas de usuario, en la sección Panel de Control, habilitamos la regla que prohíbe el acceso al Panel de Control y a la Configuración de pe ce.
En la práctica, esto bloquea tanto el comando clásico control punto exe como la aplicación moderna de configuración en Windows ocho.
Ejemplo práctico: si un vendedor intenta cambiar la dirección i pe o desactivar el firewall por error, el sistema corta el acceso de inmediato, reduciendo drásticamente los reclamos de soporte técnico.

<!-- SCENE:scene_09_redireccion_carpetas -->
### Redirección de carpetas hacia almacenamiento centralizado
El tercer pilar de tu proyecto es la Redirección de Carpetas, configurada sobre la carpeta Documentos del usuario.
En vez de guardar los archivos en el disco duro local de la estación cliente, la directiva redirige Documentos hacia una carpeta personal protegida en el servidor versionGui.
Fijate en la ruta con variable dinámica: doble barra versionGui barra OficinaXCarpetasPersonales barra porcentaje username porcentaje barra Documents.
Mirá qué práctico es esto en la vida real: el usuario ce gomez guarda un presupuesto en Documentos desde la máquina uno; si al día siguiente esa computadora se rompe y ce gomez inicia sesión en la máquina dos, sus archivos aparecen intactos automáticamente y además entran en la copia de seguridad diaria del servidor.

<!-- SCENE:scene_10_excepcion_deny -->
### Excepción para soporte técnico mediante Filtrado de Seguridad y Deny
Al bloquear el Panel de Control surge un escenario real muy importante: qué pasa cuando un técnico de soporte, como tuser, necesita iniciar sesión en una máquina de Ventas para diagnosticar un problema.
Si la directiva se le aplicara también al técnico, quedaría con las manos atadas sin poder abrir las herramientas del sistema.
La solución profesional es usar Filtrado de Seguridad desde la pestaña Delegación y botón Avanzadas de GPO Ventas Desktop.
Allí agregamos al grupo de soporte ge ge i te Users y marcamos explícitamente la casilla Denegar en el permiso Aplicar Directiva de Grupo.
Regla clave de seguridad en Windows: un permiso de Denegar siempre prevalece sobre cualquier permiso de Permitir, así que los técnicos omiten la restricción mientras los vendedores siguen protegidos.

<!-- SCENE:scene_11_powershell -->
### Automatización del despliegue con scripts de Windows PowerShell
Crear decenas de carpetas, grupos y cuentas con clics en ventanas gráficas es lento y propenso a errores humanos.
Por eso tu trabajo automatiza toda la provisión en cuatro etapas usando Windows PowerShell en el servidor versionGui.
Primero, New guion ADOrganizationalUnit crea EmpresaNOA y sus tres áreas, usando ProtectedFromAccidentalDeletion en falso para poder reorganizar el laboratorio si hace falta.
Segundo, New guion ADGroup crea los grupos globales de seguridad ge ge Ventas y ge ge i te Users dentro de cada Unidad Organizativa.
Tercero, definimos la clave segura a punto cero uno dos tres cuatro cinco seis siete, de diez caracteres con complejidad, y con New guion ADUser creamos a Carlos Gomez como ce gomez, junto a auser y tuser.
Cuarto, Add guion ADGroupMember asocia cada cuenta a su grupo en segundos, logrando una infraestructura reproducible sin errores manuales.

<!-- SCENE:scene_12_validacion_cliente -->
### Validación experimental en la estación cliente Windows ocho
Por último, toda configuración de servidor debe probarse en una estación cliente real, en tu caso la máquina virtual windows ocho con i pe uno punto treinta.
Iniciando sesión como ce gomez, abrimos la consola de comandos y ejecutamos ge pe update barra force para obligar al equipo a descargar las directivas al instante.
A continuación ejecutamos ge pe result barra erre, y también podemos abrir la consola gráfica erre sop punto msc, confirmando que GPO Ventas Desktop quedó aplicada.
Después verificamos tres pruebas en vivo: vemos el fondo institucional cargado, al ejecutar control punto exe sale el mensaje de operación cancelada por restricciones, y al iniciar sesión con tuser comprobamos que el técnico sí conserva acceso libre al Panel de Control.

<!-- SCENE:scene_13_recomendaciones_resumen -->
### Matriz de resultados, recomendaciones de producción y cierre
En pantalla tenés la matriz experimental completa del informe con las cinco pruebas verificadas: seguridad de cuentas, fondo, bloqueo del panel, excepción para soporte y redirección de Documentos.
Para una defensa excelente, sumá estas dos recomendaciones clave de producción cuando trabajes con empresas reales.
Primero, si existen varios Controladores de Dominio, creá un Almacén Central dentro de SYSVOL en Policies barra PolicyDefinitions para unificar las plantillas a de eme equis y a de eme ele sin conflictos de versión.
Segundo, evitá fragmentar demasiadas directivas pequeñas en un mismo contenedor; consolidarlas reduce consultas de red y acelera el inicio de sesión.
Para cerrar, retené estos seis pilares del trabajo de cátedra basado en los módulos tres y seis: OUs para delegar y enlazar, almacenamiento dual ge pe ce y ge pe te, prevalencia ele ese de o u, políticas de cuenta en Default Domain Policy por Kerberos, Denegar sobre Permitir para soporte, y auditoría con ge pe update, ge pe result y erre sop punto msc.
```

### Paso 1.2: Sintetizar los 13 audios con `Charon` y medir los timestamps exactos
```powershell
node scripts/pregenerate_natural_audios.js --tts scripts_tts/estudio_aso2_clase_completa.tts --voice Charon --style "Lee en español neutro latinoamericano con energía amable, ritmo fluido y cercanía, explicando de forma clara y atrapante como en una clase particular" --tail 0.45
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/measure_voice_segments.py projects/estudio_aso2_clase_completa/timeline.json
```
Después de correr esto:
1. Copiá los 13 archivos `.wav` listados en `projects/estudio_aso2_clase_completa/timeline.json` hacia `projects/estudio_aso2_clase_completa/assets/voice/voice_01.wav` .. `voice_13.wav`.
2. Copiá `projects/estudio_aso2_demo_piloto/assets/sfx/*.wav` hacia `projects/estudio_aso2_clase_completa/assets/sfx/`.
3. Copiá `hyperframes.json` de la raíz a `projects/estudio_aso2_clase_completa/hyperframes.json`.
4. Leé `projects/estudio_aso2_clase_completa/voice_timestamps.json` — **esos segundos exactos son tu única fuente de verdad para animar cada escena.**

---

## 3. FASE 2 — BLUEPRINT VISUAL DE LAS 13 ESCENAS (UNA POR ARCHIVO)

Cada escena debe tener **barra superior fija** (`ASOII · FACET UNT · TEMA XX/13` + indicador de progreso) y **animar cada elemento exacto en el segundo del segmento correspondiente de `voice_timestamps.json`**.

| Escena | Archivo | Diseño visual y elementos obligatorios |
| :--- | :--- | :--- |
| **01** | `compositions/scene_01_problema_ad.html` | 4 tarjetas de riesgo (50 PCs a mano, clave `1234`, disco local, sin respaldo) → transición a diagrama central `versionGui (Win Server 2012 R2 · 192.168.1.10 · aasoCANOJUAN.com)` conectando clientes. |
| **02** | `compositions/scene_02_ou_vs_grupos.html` | Ventana fiel de **Windows Server 2012 R2 (`dsa.msc`)** con árbol `aasoCANOJUAN.com → EmpresaNOA → Administración / Ventas / Tecnología` + tabla comparativa visual a la derecha: **OU (delegar + enlazar GPO)** vs **Grupo (`GG_Ventas`, `GG_IT_Users` = permisos/filtrado)** + ejemplo `cgomez`. |
| **03** | `compositions/scene_03_gpc_gpt.html` | Diagrama dividido en 2 bloques conectados por un sello de versión (`v14 === v14`): Izquierda **GPC** (`ntds.dit`, `CN=Policies,CN=System`, GUID, DACL, versión) ↔ Derecha **GPT** (`\\dominio\SYSVOL\...\Policies\{GUID}`, `GPT.INI`, `.admx`, `GptTmpl.inf`). Mostrar ejemplo visual de `✅ Versión coincide → Aplica` vs `⚠ Desincronizada → Error`. |
| **04** | `compositions/scene_04_regla_lsdou.html` | Escalera ascendente de 4 bloques animados **L (Local) → S (Sitio) → D (Dominio) → OU (Unidad Organizativa)** + ejemplo práctico animado: *Dominio = Fondo Azul* sobrescrito por *OU=Ventas = Fondo Naranja (GANA LA ÚLTIMA)* + 2 badges abajo: **Computadora = Startup** / **Usuario = Logon**. |
| **05** | `compositions/scene_05_politica_contrasenas.html` | Ventana fiel de **`gpmc.msc` → `Default Domain Policy → Password Policy`** con badge `Kerberos + PDC Emulator (solo raíz de Dominio)`. Mostrar 3 reglas (`10 chars`, `Complejidad: Enabled`, `42 días`) + validador interactivo animado: `ventas2026 ❌ Rechazada` vs `V3nt@s#2026 ✅ Aceptada`. |
| **06** | `compositions/scene_06_bloqueo_cuentas.html` | Ventana fiel de **`Default Domain Policy → Account Lockout Policy`** (`Umbral: 3 intentos`, `Duración: 30 min`) + simulación animada de login de `cgomez`: `Intento 1 ❌`, `Intento 2 ❌`, `Intento 3 ❌` → 4.º intento con pantalla Windows: `"La cuenta a la que se hace referencia está bloqueada y no se puede usar para iniciar sesión"`. |
| **07** | `compositions/scene_07_fondo_unc.html` | Ventana de editor **`GPO_Ventas_Desktop → Desktop Wallpaper (Enabled)`** destacando la ruta UNC `\\versionGui\Recursos\fondo_institucional.jpg` (`Style: Fill`) + comparativa visual: `C:\local ❌ (copiar 50 veces)` vs `\\versionGui\Recursos ✅ (1 archivo central)`. |
| **08** | `compositions/scene_08_bloqueo_panel.html` | Ventana de editor **`GPO_Ventas_Desktop → Control Panel → Prohibit access to Control Panel and PC settings (Enabled)`** + mockup de ventana bloqueando `control.exe` y Configuración de PC (IP/Firewall protegidos). |
| **09** | `compositions/scene_09_redireccion_carpetas.html` | Diagrama animado de **Redirección de Carpetas**: `PC-1 (cgomez)` guarda `presupuesto.xlsx` → viaja por línea animada a `\\versionGui\OficinaXCarpetasPersonales\%username%\Documents` → `PC-1` muestra ícono de falla → `cgomez` inicia en `PC-2` y recupera `presupuesto.xlsx ✅` + sello `Backup Diario`. |
| **10** | `compositions/scene_10_excepcion_deny.html` | Ventana fiel de **`GPO_Ventas_Desktop → Delegation → Advanced (DACL)`** mostrando `GG_IT_Users` con cursor real marcando la casilla **`Deny` en `Apply Group Policy`** + regla de oro destacada: **`DENY > ALLOW` (`tuser` libre · `cgomez` protegido)**. |
| **11** | `compositions/scene_11_powershell.html` | Consola azul clásica de **Windows PowerShell (`Administrator: Windows PowerShell`)** en `versionGui` revelando línea por línea los 4 pasos reales: `1. New-ADOrganizationalUnit (-ProtectedFromAccidentalDeletion $false)`, `2. New-ADGroup (GG_Ventas, GG_IT_Users)`, `3. New-ADUser ($Password = "a.01234567", Carlos Gomez / cgomez, auser, tuser)`, `4. Add-ADGroupMember`. |
| **12** | `compositions/scene_12_validacion_cliente.html` | Escritorio de **`windows8` (`192.168.1.30`, `cgomez`)** con ventana `CMD` ejecutando `gpupdate /force` y `gpresult /r` (`GPO_Ventas_Desktop` aplicada) + icono `rsop.msc` + fondo corporativo cargado + popup real al correr `control.exe` (`"Esta operación ha sido cancelada debido a las restricciones..."`) + badge `tuser: Acceso libre ✅`. |
| **13** | `compositions/scene_13_recomendaciones_resumen.html` | Arriba/Izquierda: **Tabla 1 (Matriz Experimental de 5 pruebas verificadas)**. Derecha: **2 Recomendaciones de Producción** (`Central Store` en `SYSVOL\Policies\PolicyDefinitions` para `.admx`/`.adml` + consolidar GPOs para evitar fragmentación). Pie: **Checklist de 6 pilares** + créditos cátedra ASOII (Ortega & Jaimovich · Módulos 3 y 6 · Cano & Flores). |

---

## 4. FASE 3 — ENSAMBLAR `index.html` Y `project.json`

1. Crear `projects/estudio_aso2_clase_completa/index.html` montando los 13 hosts `<div id="scene_XX_..." class="clip" data-composition-id="..." data-composition-src="compositions/scene_XX_....html" data-start="..." data-duration="..." data-track-index="1" data-track-kind="graphics">`, usando los `startSec` y `sceneDurationSec` exactos de `timeline.json`.
2. Agregar los 13 `<audio id="voice-XX" src="assets/voice/voice_XX.wav" ... data-volume="1" data-track-index="2">` y los SFX de Earshot (`scene_cut.wav` en cada cambio de escena, `ui_click.wav` en clics, `card_pop.wav` y `check_ok.wav` en remates) en `data-track-index="3"`.
3. Incluir **exactamente el mismo bloque fallback de `Canvas Vivo`** que está en `projects/estudio_aso2_demo_piloto/index.html` para que funcione también en `localhost:3100`.
4. Crear `projects/estudio_aso2_clase_completa/project.json` con `"slug": "estudio_aso2_clase_completa"`, `"order": -3`, `"title": "ASOII Clase Completa (13 Escenas) · GPO, OU y Windows Server 2012 R2"`, `"category": "Facultad · Sistemas Operativos"`, `"renderPath": "renders/estudio_aso2_clase_completa.mp4"`.

---

## 5. FASE 4 — VERIFICACIÓN VISUAL Y RENDER FINAL

Ejecutar con `FFmpeg` en `$env:PATH` dentro de `d:\1\MOTION GRAPHY\projects\estudio_aso2_clase_completa`:
```powershell
$ffBin = "C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin"
$env:PATH = "$ffBin;$env:PATH"
Set-Location "d:\1\MOTION GRAPHY\projects\estudio_aso2_clase_completa"
npx.cmd hyperframes check
npx.cmd hyperframes snapshot --at 25,75,125,175,225,275,325,375,425,475,525,575,625 --out snapshots
```
1. Inspeccionar `snapshots/contact-sheet.jpg` y corregir cualquier solapamiento o error de `check`.
2. Renderizar el MP4 final:
```powershell
npx.cmd hyperframes render -o "d:\1\MOTION GRAPHY\renders\estudio_aso2_clase_completa.mp4"
```

---

## PROMPT DE ARRANQUE PARA COPIAR Y PEGAR A LA IA EJECUTORA
> "Leé completo `d:\1\MOTION GRAPHY\projects\estudio_aso2_clase_completa\PLAN_MAESTRO_IA_EJECUTORA.md` y ejecutalo paso a paso en orden sin saltear ninguna fase. Usá `projects/estudio_aso2_demo_piloto/compositions/scene_01_demo.html` como referencia visual y de código. Medí los timestamps reales con `scripts/measure_voice_segments.py` antes de escribir las 13 escenas para que todas las animaciones y SFX queden sincronizados al segundo exacto con la voz de Charon. Al terminar, verificá `snapshots/contact-sheet.jpg`, corregí cualquier detalle y renderizá `renders/estudio_aso2_clase_completa.mp4`."
