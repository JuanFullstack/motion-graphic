# PLAN MAESTRO V2 DEFINITIVO — CLASE COMPLETA ASOII (15 ESCENAS · CERO CONOCIMIENTO PREVIO + GOOGLE FLOW + FASTER-WHISPER)

**Proyecto destino:** `d:\1\MOTION GRAPHY\projects\estudio_aso2_v2_definitivo\`
**Render final:** `d:\1\MOTION GRAPHY\renders\estudio_aso2_v2_definitivo.mp4`
**Carpeta de imágenes Google Flow:** `d:\1\MOTION GRAPHY\Recursos provisorios\Imagenes solicitadas\aso2_v2\` (o la carpeta que indique el usuario)
**Prompts limpios ya generados:** `d:\1\MOTION GRAPHY\Recursos provisorios\Promt imagenes\prompts_aso2_v2_google_flow.txt`

> **INSTRUCCIÓN OBLIGATORIA PARA LA IA EJECUTORA:**
> 1. Leé primero `.agents/skills/motion-graphics-studio/SKILL.md` y `.agents/skills/narracion_tts/SKILL.md`.
> 2. **PROHIBIDO adivinar tiempos o usar solo silencios RMS.** Usá obligatoriamente `scripts/transcribe_word_timestamps.py` (`faster-whisper`) para clavar cada entrada visual y cada SFX de `Earshot` al segundo exacto de cada palabra.
> 3. **Cero conocimiento previo asumido:** el guion abajo ya integra toda la guía pedagógica (Mapa Previo de 3 capas, conectores lógicos entre escenas, GPC/GPT/GUID/DACL/ACE/ADMX/ADML/GptTmpl.inf/GPT.ini, Kerberos/KDC/TGT/SSO, Raíz del Dominio, LSDOU detallado, Computadora vs. Usuario, Estándar vs. Preferencias, GPOs por defecto vs. específicas, Ruta UNC, estrategia IGDLP y precedencia `Deny > Allow`).

---

## 0. REGLAS CRÍTICAS DEL ENTORNO (WINDOWS POWERSHELL 5.1)
- Usar `;` (nunca `&&` ni `||`), y `npm.cmd` / `npx.cmd`.
- Prepend obligatorio de FFmpeg en `$env:PATH` antes de `hyperframes` o `earshot`:
  ```powershell
  $ffBin = "C:\Users\Juan\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin"
  $env:PATH = "$ffBin;$env:PATH"
  ```
- **Contrato HyperFrames:** `gsap.set(...)` fuera de la timeline para estados ocultos iniciales; siempre `tl.fromTo(...)` (nunca `tl.from`); cero `Math.random`/`Date.now`/`repeat: -1`; incluir fallback de **Canvas Vivo** en `index.html` (copiado de `projects/estudio_aso2_demo_piloto/index.html`) + `project.json` para `localhost:3100`.

---

## 1. MAPEO DE LAS 6 IMÁGENES REALISTAS DE GOOGLE FLOW (`16:9`)
Copiar las 6 imágenes descargadas desde la carpeta que indique el usuario hacia `projects/estudio_aso2_v2_definitivo/assets/bg/`:

| Archivo destino en `assets/bg/` | Prompt # en `prompts_aso2_v2_google_flow.txt` | Dónde se usa |
| :--- | :---: | :--- |
| `01_gpmc_server2012.jpg` | Prompt 1 | Escena 03 (Herramientas: `gpmc.msc` + GPOE) y Escena 08 (Default Domain Policy) |
| `02_dsa_adac_tools.jpg` | Prompt 2 | Escena 03 (Herramientas: `dsa.msc`, Server Manager, Event Viewer) y Escena 12 (IGDLP) |
| `03_ruta_unc_red.jpg` | Prompt 3 | Escena 09 (Ruta UNC y Fondo institucional) y Escena 11 (Redirección de carpetas) |
| `04_panel_bloqueado_win8.jpg` | Prompt 4 | Escena 10 (Bloqueo del Panel de Control en `cgomez`) y Escena 15 (Validación) |
| `05_panel_libre_tecnico.jpg` | Prompt 5 | Escena 13 (`Deny > Allow`: `tuser` abre el Panel de Control sin bloqueos) |
| `06_powershell_creando_ad.jpg` | Prompt 6 | Escena 14 (PowerShell creando OUs, grupos y usuarios reflejados en `dsa.msc`) |

> **Cómo integrar cada imagen de Flow:** fondo a pantalla completa o dentro de un marco editorial limpio con paneo suave (`scale: 1.0 → 1.05`), velo oscuro sutil donde vaya texto para garantizar contraste WCAG AA, y **overlays vectoriales nítidos de HyperFrames** (etiquetas, flechas, comandos exactos, tablas) encima.

---

## 2. FASE 1 — ESCRIBIR GUION `.tts` DE 15 ESCENAS, SINTETIZAR CON `Charon` Y CORRER `faster-whisper`

Guardar exactamente este guion en `scripts_tts/estudio_aso2_v2_definitivo.tts` y en `projects/estudio_aso2_v2_definitivo/script.tts`:

```text
<!-- SCENE:scene_01_mapa_previo -->
### Mapa previo: qué políticas trabajamos y por qué estas
Antes de entrar en detalles técnicos, tracemos el mapa completo de cómo se organizan las reglas en este proyecto de Active Directory.
En una empresa real no todas las políticas van en el mismo lugar ni cumplen la misma función, por eso dividimos el trabajo en tres capas estratégicas.
Primera capa, a nivel de Dominio: configuramos contraseñas y bloqueo de cuentas, porque Windows exige una seguridad unificada para todos los usuarios.
Segunda capa, a nivel de Unidad Organizativa: personalizamos el escritorio, bloqueamos el Panel de Control y redirigimos carpetas solo para Ventas, protegiendo ese sector sin molestar al resto.
Tercera capa, de Excepción: filtramos permisos para que el equipo de soporte técnico no quede bloqueado, evitando duplicar políticas.
Con este mapa claro, el primer paso lógico es entender qué es exactamente una Directiva de Grupo por dentro.

<!-- SCENE:scene_02_gpo_gpc_gpt -->
### Qué es una GPO por dentro y qué archivos la componen
Una Directiva de Grupo, o GPO, es un conjunto de reglas que controlan cómo se comporta una computadora o la sesión de un usuario en la red.
Lejos de ser un solo archivo, una GPO de dominio se divide en dos mitades que trabajan siempre sincronizadas.
La primera mitad se llama Contenedor de Directiva de Grupo, o ge pe ce, y se guarda en la base de datos de Active Directory llamada ntds punto dit.
Allí viven los metadatos, es decir, la ficha técnica de la política: su nombre, si está activa, su identificador único global o ge u i de, su lista de control de acceso de a ce ele compuesta por entradas individuales a ce e que dicen quién puede leerla o aplicarla, y su número de versión.
La segunda mitad se llama Plantilla de Directiva de Grupo, o ge pe te, y se guarda en una carpeta compartida del servidor llamada SYSVOL, usando ese mismo código ge u i de como nombre de carpeta.
Adentro contiene las plantillas administrativas punto a de eme equis y punto a de eme ele que modifican el Registro de Windows, el archivo GptTmpl punto i ene efe con las reglas de seguridad, y el archivo ge pe te punto ini con el número de versión.
Si la versión en ge pe te punto ini coincide con la del ge pe ce, el cliente aplica la directiva sin errores.
Ahora que sabés cómo se guarda una GPO, veamos con qué herramientas reales de Windows Server la vamos a crear y diagnosticar.

<!-- SCENE:scene_03_herramientas_server -->
### Herramientas reales de administración y diagnóstico
Para construir y comprobar todo este sistema en Windows Server dos mil doce erre dos, trabajamos con seis herramientas clave.
Primero, la consola gpmc punto msc, que es el centro principal para crear GPOs, vincularlas a contenedores y configurar filtros de seguridad.
Cuando hacés clic en Editar sobre una directiva, se abre el Editor de Directivas de Grupo, donde navegás las reglas de Computadora y de Usuario.
Tercero, la consola dsa punto msc, para organizar Unidades Organizativas, usuarios y grupos, junto a su versión moderna llamada Centro de Administración de Active Directory.
Cuarto, en la máquina cliente usamos erre sop punto msc para ver de forma gráfica qué directivas terminaron ganando.
Quinto, el Visor de Sucesos del servidor audita inicios de sesión exitosos con código cuatro mil seiscientos veinticuatro y fallidos con código cuatro mil setecientos setenta y uno.
Y sexto, Windows PowerShell y la consola de comandos nos permiten automatizar todo y diagnosticar con ge pe update barra force y ge pe result.
Con las herramientas listas, definamos primero el lugar más alto donde se aplican las reglas: la raíz del dominio y el protocolo Kerberos.

<!-- SCENE:scene_04_raiz_y_kerberos -->
### Qué es la raíz del dominio y cómo funciona Kerberos
En Active Directory, un Dominio es la unidad administrativa principal donde viven todas las cuentas y equipos de la empresa.
Llamamos raíz del dominio al nodo superior que representa al dominio completo en la consola, en tu caso aasoCANOJUAN punto com.
Todo lo que vinculás en esa raíz se hereda hacia abajo a cada Unidad Organizativa.
Y para entender por qué las políticas de contraseñas van obligatoriamente en esa raíz, tenés que conocer el protocolo Kerberos.
Kerberos es el sistema de autenticación de red del Controlador de Dominio que hace posible el Inicio de Sesión Único mediante tickets.
Cuando iniciás sesión una vez, el servidor valida tu clave a través del Centro de Distribución de Claves y te entrega un boleto maestro llamado te ge te.
Con ese boleto podés acceder a otros servidores o carpetas compartidas sin volver a escribir tu contraseña.
Como Kerberos gobierna la identidad de todo el dominio, sus reglas y las de contraseñas solo pueden definirse en la raíz del dominio.
Ahora bien, si existen varias políticas al mismo tiempo, en qué orden las lee Windows. Eso nos lleva a la regla ele ese de o u.

<!-- SCENE:scene_05_lsdou_detallado -->
### Orden de procesamiento LSDOU paso a paso con ejemplo
Windows procesa las directivas siguiendo una jerarquía estricta llamada ele ese de o u, que corresponde a cuatro niveles concretos.
Primero, ele de Local: es la directiva guardada en el propio disco de cada computadora, con reglas de equipo y capas básicas de usuario.
Segundo, ese de Sitio: representa la estructura física de la red, agrupando subredes i pe como una sucursal específica.
Tercero, de de Dominio: es el contenedor lógico global de la empresa, como aasoCANOJUAN punto com.
Y cuarto, o u de Unidad Organizativa: son subcarpetas lógicas departamentales, procesadas desde la carpeta padre EmpresaNOA hasta la subcarpeta hija Ventas.
La regla de oro es clara: si dos directivas entran en conflicto, la última en procesarse siempre gana y sobrescribe a la anterior.
Mirá el ejemplo práctico: si el Dominio deja el Panel de Control sin configurar, pero la Unidad Organizativa Ventas lo prohíbe explícitamente, al iniciar sesión el vendedor ce gomez gana Ventas por ser la última capa.
Pero dentro de cada GPO no todo se ejecuta al mismo tiempo; veamos la diferencia entre políticas de Computadora y de Usuario.

<!-- SCENE:scene_06_computadora_vs_usuario -->
### Política de Computadora frente a Política de Usuario
Al abrir cualquier directiva en el editor verás dos ramas separadas según sobre qué objeto actúan y en qué instante se ejecutan.
La Configuración de Computadora afecta a la máquina física, sin importar quién se siente a usarla, y se aplica durante el arranque de Windows antes de que nadie inicie sesión.
Ejemplos concretos son la auditoría de eventos de inicio de sesión, las políticas de bloqueo de cuentas y las reglas de Firewall.
En cambio, la Configuración de Usuario sigue a la persona a cualquier computadora del dominio donde se conecte, y se aplica exactamente al iniciar sesión.
Ejemplos concretos son el fondo de escritorio corporativo, la prohibición del Panel de Control, ocultar pestañas del navegador o redirigir la carpeta Documentos.
Antes de pasar a configurar nuestra primera capa, aclaremos dos confusiones clásicas de examen sobre los tipos de directivas.

<!-- SCENE:scene_07_estandar_pref_defecto -->
### Directivas estándar frente a preferencias y GPOs por defecto
En la consola de administración conviven dos conceptos que no debés confundir: Directivas Estándar y Preferencias.
Las Directivas Estándar son obligatorias: el usuario común no puede deshacerlas y, si quitás la GPO, Windows revierte el ajuste.
Las Preferencias sirven para tareas extra como mapear una impresora o crear un acceso directo, pero no son forzadas: el usuario puede cambiarlas, no se borran solas al quitar la GPO y no existen en directivas locales.
Por otro lado, al crear el dominio aparecen dos GPOs por defecto: Default Domain Policy, que maneja contraseñas, bloqueo y Kerberos en la raíz, y Default Domain Controllers Policy, que regula auditoría y derechos solo en los controladores de dominio.
Para no ensuciar esas políticas base, creamos GPOs específicas como GPO Ventas Desktop en su propia Unidad Organizativa.
Con toda la base teórica dominada, arranquemos la implementación real empezando por la Capa uno: Seguridad Global de Cuentas.

<!-- SCENE:scene_08_capa1_contrasenas_bloqueo -->
### Capa uno: endurecimiento de contraseñas y bloqueo en Default Domain Policy
En la raíz del dominio editamos Default Domain Policy desde gpmc punto msc para proteger todas las cuentas contra ataques de fuerza bruta.
En la política de contraseñas exigimos diez caracteres como mínimo, complejidad habilitada con mayúsculas, números y símbolos, y vigencia máxima de cuarenta y dos días.
Por ejemplo, una clave simple como ventas dos mil veintiséis es rechazada de inmediato, mientras que una clave compleja de diez caracteres sí se acepta.
Debajo, en la política de bloqueo de cuentas, fijamos el umbral en tres intentos fallidos consecutivos y una duración de bloqueo de treinta minutos.
Si un atacante falla tres veces con ce gomez, al cuarto intento, aunque acertara la clave correcta, Windows muestra el cartel literal de cuenta bloqueada durante treinta minutos.
Una vez blindado el dominio completo, bajamos a la Capa dos para personalizar el escritorio de Ventas, empezando por entender qué es una ruta u ene ce.

<!-- SCENE:scene_09_capa2_unc_fondo -->
### Capa dos: qué es una ruta UNC y fondo institucional en Ventas
Para que todas las computadoras de Ventas muestren el mismo fondo corporativo sin copiar archivos en cincuenta discos locales, usamos una Ruta u ene ce.
Una ruta u ene ce es el formato estándar de red en Windows: doble barra invertida, nombre del servidor y nombre del recurso compartido, agregando un signo pesos al final si querés ocultarlo en la red.
En nuestra directiva específica GPO Ventas Desktop habilitamos el tapiz de escritorio apuntando a doble barra versionGui barra Recursos barra fondo institucional punto jota pe ge con ajuste expandido.
Así, cada puesto de Ventas descarga la misma imagen directo desde el servidor y ningún empleado puede cambiarla.
Con la identidad visual asegurada, pasemos al segundo pilar de la Capa dos: bloquear el Panel de Control.

<!-- SCENE:scene_10_capa2_panel_control -->
### Restricción del Panel de Control en estaciones de Ventas
El segundo pilar de GPO Ventas Desktop evita que un usuario estándar rompa la red o altere la configuración del equipo por accidente.
Dentro de la rama de Usuario, en Plantillas Administrativas y Panel de Control, habilitamos la directiva que prohíbe el acceso al Panel de Control y a la Configuración de pe ce.
En el entorno real de Windows ocho, esto bloquea tanto el comando clásico control punto exe como el panel moderno de ajustes.
Si el vendedor ce gomez intenta entrar para cambiar una dirección i pe o tocar el Firewall, Windows detiene la acción con el mensaje de operación cancelada por restricciones.
Además de proteger el sistema, debemos proteger los archivos que crea el vendedor; veamos el tercer pilar: Redirección de Carpetas.

<!-- SCENE:scene_11_capa2_redireccion -->
### Redirección de carpetas hacia almacenamiento centralizado
Si los documentos de Ventas se guardan en el disco local de cada PC, una falla de hardware significa perder información crítica de la empresa.
Por eso configuramos la Redirección de Carpetas sobre Documentos usando la ruta u ene ce dinámica doble barra versionGui barra OficinaXCarpetasPersonales barra porcentaje username porcentaje barra Documents.
Mirá el beneficio real: ce gomez guarda un presupuesto en la máquina uno; si al día siguiente esa PC se rompe y entra en la máquina dos, todos sus archivos aparecen intactos y además quedan incluidos en el respaldo diario del servidor.
Ahora surge una pregunta clave: cómo organizamos los permisos de estos usuarios y de los técnicos de soporte. Aquí entra la estrategia de Grupos Globales.

<!-- SCENE:scene_12_grupos_globales_igdlp -->
### Por qué creamos Grupos Globales y la estrategia IGDLP
Recordá una regla esencial de Active Directory: las Unidades Organizativas sirven para aplicar GPOs y delegar administración, mientras que los Grupos de Seguridad sirven para permisos y filtrado.
La cátedra enseña a ordenarlos con la estrategia i ge de ele pe: las Identidades como ce gomez o tuser se agrupan en Grupos Globales según su rol laboral, como ge ge Ventas o ge ge i te Users.
Luego esos Grupos Globales se incluyen en Grupos de Dominio Local asociados a recursos, y recién allí se asignan los Permisos reales.
Usar Grupos Globales mantiene las listas de permisos pequeñas, limpias y fáciles de escalar a otros dominios sin configurar usuario por usuario.
Y justamente gracias al Grupo Global ge ge i te Users vamos a resolver nuestra Capa tres: la excepción para soporte técnico.

<!-- SCENE:scene_13_capa3_deny_vs_allow -->
### Capa tres: Filtrado de Seguridad y por qué Denegar vence a Permitir
Toda GPO nueva incluye por defecto al grupo Authenticated Users con el permiso Permitir en Aplicar Directiva de Grupo.
Como nuestro técnico de soporte tuser inició sesión en el dominio, pertenece a Authenticated Users y quedaría bloqueado si entra en una PC de Ventas.
Para evitarlo sin duplicar la GPO, abrimos la pestaña Delegación y botón Avanzadas de GPO Ventas Desktop, agregamos a ge ge i te Users y tildamos explícitamente Denegar en Aplicar Directiva de Grupo.
Tanto en listas de acceso de GPO como en permisos de carpetas NTFS, un Denegar explícito prevalece siempre sobre cualquier Permitir explícito o heredado.
Así, cuando tuser inicia sesión en la misma PC de Ventas, el Panel de Control se abre con total normalidad mientras los vendedores siguen restringidos.
Ahora veamos cómo crear toda esta estructura de carpetas, grupos y usuarios en segundos usando Windows PowerShell.

<!-- SCENE:scene_14_powershell_entorno_real -->
### Automatización con Windows PowerShell en el entorno real
Hacer decenas de clics en ventanas gráficas es lento y propenso a errores; por eso automatizamos el despliegue en cuatro pasos de PowerShell sobre versionGui.
Primero, New guion ADOrganizationalUnit crea EmpresaNOA y sus tres áreas con ProtectedFromAccidentalDeletion en falso para poder reorganizar el laboratorio.
Segundo, New guion ADGroup crea los grupos globales ge ge Ventas y ge ge i te Users dentro de sus Unidades Organizativas.
Tercero, guardamos la clave segura a punto cero uno dos tres cuatro cinco seis siete y con New guion ADUser damos de alta a Carlos Gomez como ce gomez, junto a auser y tuser.
Cuarto, Add guion ADGroupMember vincula cada usuario a su grupo, y al refrescar dsa punto msc vemos todo el árbol empresarial listo en segundos.
Con el servidor configurado y automatizado, pasemos al último paso: validar todo en el cliente Windows ocho y repasar la matriz final.

<!-- SCENE:scene_15_validacion_tabla_cierre -->
### Validación en Windows ocho, matriz experimental y recomendaciones
En la estación cliente windows ocho con i pe uno punto treinta iniciamos sesión como ce gomez y corremos ge pe update barra force para descargar las directivas al instante.
Luego ejecutamos ge pe result barra erre o abrimos erre sop punto msc, confirmando que GPO Ventas Desktop quedó aplicada.
Así verificamos las cinco pruebas de la Tabla uno: bloqueo tras tres fallos, fondo institucional, Panel de Control restringido, excepción libre para tuser y Documentos redirigidos al servidor.
Como recomendaciones de producción para defender tu trabajo, destacá dos puntos: usar un Almacén Central en SYSVOL barra Policies barra PolicyDefinitions para unificar plantillas a de eme equis entre varios servidores, y consolidar GPOs para evitar fragmentación y acelerar el inicio de sesión.
Con las tres capas integradas, tenés todo el proyecto de ASO dos dominado de principio a fin.
```

### Comandos obligatorios de Fase 1 (voz + `faster-whisper` por palabra):
```powershell
node scripts/pregenerate_natural_audios.js --tts scripts_tts/estudio_aso2_v2_definitivo.tts --voice Charon --style "Lee en español neutro latinoamericano con energía amable, ritmo fluido y cercanía, explicando de forma clara y atrapante como en una clase particular" --tail 0.45
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" scripts/transcribe_word_timestamps.py projects/estudio_aso2_v2_definitivo/timeline.json --model base
```
Luego:
1. Copiar los 15 `.wav` de `timeline.json` hacia `projects/estudio_aso2_v2_definitivo/assets/voice/voice_01.wav` .. `voice_15.wav`.
2. Copiar SFX de `projects/estudio_aso2_demo_piloto/assets/sfx/*.wav` hacia `assets/sfx/` y `hyperframes.json` desde la raíz.
3. Leer `projects/estudio_aso2_v2_definitivo/word_timestamps_guia.txt` y `word_timestamps.json`. **Cada animación GSAP y cada SFX DEBE usar el segundo exacto `start` de la palabra disparadora en `word_timestamps.json` (sumando `+0.2s` solo en Escena 1).**

---

## 3. FASE 2 — BLUEPRINT DE LAS 15 ESCENAS (SINCRONIZADAS A `word_timestamps.json`)

Cada escena lleva barra superior `ASOII · FACET UNT · TEMA XX / 15` + barra de progreso real y **transición limpia**.

1. **`scene_01_mapa_previo.html`**: Diagrama interactivo de las **3 Capas Estratégicas** (Capa 1 Dominio · Capa 2 OU Ventas · Capa 3 Excepción TI) entrando exacto cuando `Charon` nombra cada capa.
2. **`scene_02_gpo_gpc_gpt.html`**: Diagrama dual **GPC (`ntds.dit`: metadatos, GUID, DACL/ACE, versión)** ↔ **GPT (`SYSVOL\{GUID}`: `.admx`/`.adml` → Registro, `GptTmpl.inf`, `GPT.ini`)** + sello de coincidencia de versión `v14 == v14`.
3. **`scene_03_herramientas_server.html`**: Fondos realistas de Google Flow **`01_gpmc_server2012.jpg`** y **`02_dsa_adac_tools.jpg`** alternando con 6 tarjetas superpuestas (`gpmc.msc`, `GPOE`, `dsa.msc / ADAC`, `rsop.msc`, `Event Viewer 4624/4771`, `PowerShell / gpupdate / gpresult`).
4. **`scene_04_raiz_y_kerberos.html`**: Esquema de **Raíz del Dominio (`aasoCANOJUAN.com`)** + flujo animado de **Kerberos SSO (`Usuario → DC1 / KDC → Ticket TGT → WKS1 / SVR1`)**.
5. **`scene_05_lsdou_detallado.html`**: Escalera **L (Local + 3 capas) → S (Sitio físico/IP) → D (Dominio) → OU (`EmpresaNOA → Ventas`)** + ejemplo real de conflicto (*Dominio: Not Configured* vs. *OU=Ventas: Prohibir Panel = Enabled → GANA VENTAS*).
6. **`scene_06_computadora_vs_usuario.html`**: Comparativa Split-Screen **Computadora (`Startup` al encender: auditoría, bloqueo, Firewall)** vs. **Usuario (`Logon` al iniciar sesión: fondo, Panel de Control, `Disable the General Page`, Folder Redirection)**.
7. **`scene_07_estandar_pref_defecto.html`**: 2 tablas claras: **Directivas Estándar vs. Preferencias** (forzadas/reversibles vs. no forzadas/persistentes/no locales) + **GPOs por Defecto (`Default Domain Policy` y `Default Domain Controllers Policy`) vs. Específicas (`GPO_Ventas_Desktop`)**.
8. **`scene_08_capa1_contrasenas_bloqueo.html`**: Fondo realista **`01_gpmc_server2012.jpg`** + overlay `Default Domain Policy` (`10 chars`, complejidad, `42 días`, `ventas2026 ❌` vs `V3nt@s#2026 ✅`) + simulación de 3 fallos → bloqueo 30 min con mensaje literal al 4.º intento.
9. **`scene_09_capa2_unc_fondo.html`**: Fondo realista **`03_ruta_unc_red.jpg`** + caja explicativa de **Ruta UNC (`\\servidor\recurso`, oculto `$`)** + `\\versionGui\Recursos\fondo_institucional.jpg` (`Style: Fill`).
10. **`scene_10_capa2_panel_control.html`**: Fondo realista **`04_panel_bloqueado_win8.jpg`** con zoom suave + tarjeta de la ruta en GPOE (`Control Panel → Prohibit access to Control Panel and PC settings: Enabled`) destacando bloqueo de `control.exe` y PC Settings.
11. **`scene_11_capa2_redireccion.html`**: Fondo realista **`03_ruta_unc_red.jpg`** + flujo `PC-1 (cgomez)` → `\\versionGui\OficinaXCarpetasPersonales\%username%\Documents` → falla PC-1 → `PC-2` recupera archivos intactos + backup diario.
12. **`scene_12_grupos_globales_igdlp.html`**: Fondo realista **`02_dsa_adac_tools.jpg`** + escalera **IGDLP (`I: cgomez/tuser → G: GG_Ventas/GG_IT_Users → DL: Recurso → P: Permisos`)** explicando ACLs pequeñas y escalabilidad.
13. **`scene_13_capa3_deny_vs_allow.html`**: Mitad 1: tabla DACL mostrando `Authenticated Users (Allow)` vencido por `GG_IT_Users (Deny)` en `Apply Group Policy` + ejemplo paralelo NTFS. Mitad 2: fondo realista **`05_panel_libre_tecnico.jpg`** confirmando acceso total de `tuser`.
14. **`scene_14_powershell_entorno_real.html`**: Fondo realista **`06_powershell_creando_objetos_ad.jpg`** + bloque superpuesto estilo Shiki revelando los 4 cmdlets exactos (`New-ADOrganizationalUnit -ProtectedFromAccidentalDeletion $false`, `New-ADGroup`, `New-ADUser` `"a.01234567"`, `Add-ADGroupMember`).
15. **`scene_15_validacion_tabla_cierre.html`**: `CMD` (`gpupdate /force`, `gpresult /r`, `rsop.msc`) + **Tabla 1 (5 pruebas verificadas)** + **2 Recomendaciones (`Central Store` en `SYSVOL\Policies\PolicyDefinitions` + consolidar GPOs)** + cierre con las 3 capas.

---

## 4. FASE 3 — ENSAMBLAR, VERIFICAR Y RENDERIZAR
1. Crear `projects/estudio_aso2_v2_definitivo/index.html` (15 hosts, 15 audios `voice_01.wav`..`voice_15.wav`, SFX `Earshot` alineados a `t_palabra - peak_s`, y fallback de **Canvas Vivo**) + `project.json` (`"order": -6`, `"renderPath": "renders/estudio_aso2_v2_definitivo.mp4"`).
2. Ejecutar con `FFmpeg` en `$env:PATH`:
   ```powershell
   npx.cmd hyperframes check
   npx.cmd hyperframes snapshot --at 35,105,175,245,315,385,455,525,595,665,735,805,875,945,1015 --out snapshots
   ```
3. Inspeccionar las hojas de contacto en `snapshots/`, corregir cualquier recorte o contraste, y renderizar:
   ```powershell
   npx.cmd hyperframes render -o "d:\1\MOTION GRAPHY\renders\estudio_aso2_v2_definitivo.mp4"
   ```

---

## PROMPT DE ARRANQUE PARA COPIAR Y PEGAR A LA OTRA IA
> "Leé `.agents/skills/motion-graphics-studio/SKILL.md` y `d:\1\MOTION GRAPHY\projects\estudio_aso2_v2_definitivo\PLAN_MAESTRO_V2_ASO2.md`. Las 6 imágenes realistas de Google Flow están en `D:\1\MOTION GRAPHY\Recursos provisorios\Imagenes solicitadas\[CARPETA]`. Ejecutá el Plan Maestro V2 paso a paso en orden: sintetizá las 15 escenas con Charon, medí los timestamps EXACTOS por palabra con `scripts/transcribe_word_timestamps.py` (`faster-whisper`) para cero desfases, integrá las 6 imágenes de Google Flow con overlays nítidos de HyperFrames y SFX de Earshot, verificá los snapshots y renderizá `renders/estudio_aso2_v2_definitivo.mp4`."
