---
name: motion-qa-checklist
description: Control de calidad visual previo al render y verificación de loops sin saltos (loop_check.py), 13 señales amateur a eliminar (reelforge strip-qc), regla de llenado de lienzo 75-89% y receta de exportación con canal alfa ProRes 4444 / WebM.
---

# Motion QA Checklist & Loop / Alpha Check

Lista corta y accionable para auditar escenas antes de entregar el render final (sin frameworks pesados). Combina criterios de `gongnyang/reelforge` (`strip-qc`), `tugrawork-creator/saas-motion-kit` (`loop_check.py`) y `nutllwhy/hyperframes-motion-library`.

---

## 1. Las 13 señales amateur a evitar (`Strip QC` antes del render)

1. **Congelamiento tras entrar:** un elemento entra y queda muerto hasta el fin de escena. Toda escena necesita un mínimo desarrollo (*Develop*) o micro-cambio intencional.
2. **Easing uniforme:** todo entrando y saliendo con el mismo `power2.out` o `linear`. Entradas = `out`, salidas = `in`, cámara = `inOut`.
3. **Todo al mismo tiempo:** elementos entrando en el mismo frame sin *stagger* (pierde jerarquía).
4. **Entrada con `ease-in`:** los elementos que entran deben desacelerar al aterrizar, nunca llegar frenando tarde.
5. **Rebote excesivo:** prohibido `elastic` o `back.out > 1.7` en texto, tablas o gráficos (reservar *overshoot* leve solo a badges/íconos pequeños).
6. **Exceso de cortes:** evitar cortar cada compás; mantener ritmo contrastado (holds legibles + ráfagas cortas).
7. **Violación de velocidad de lectura:** nunca dejar texto menos de `0.85 s` ni superar ~20 caracteres/segundo de lectura; el tiempo de entrada no cuenta como lectura estable.
8. **Animar `box-shadow` o `filter: blur` pesados por cuadro sin necesidad:** en halos o glows, preferí una capa estática pre-dibujada animando solo su `opacity` / `scale`.
9. **Múltiples colores acento compitiendo:** máximo 1 color acento dominante por escena (sin arcoíris en títulos).
10. **Abuso de *crossfade* largo (`> 0.5 s`):** entre escenas informativas, preferí corte limpio o transición con causa.
11. **`drop-shadow` sucio sobre fondo oscuro:** en fondos oscuros usá escalera de luminancia + bordes *hairline* (`1px solid rgba(255,255,255,0.12)`).
12. **Más de 2 movimientos simultáneos compitiendo:** 1 foco principal en movimiento + máximo 1 secundario sutil.
13. **Inicio sin gancho (*hook*):** los primeros `1.8 s` deben arrancar con movimiento o promesa visual clara, no con una pantalla vacía haciendo *fade-in*.

---

## 2. Llenado real del lienzo (Anti-"tarjetita flotante")

- En placas explicativas o tarjetas de datos en `1280×720` (o `720×1280`), el contenido principal útil debe ocupar **~75–88% del ancho seguro** y **~65–82% del alto seguro**, evitando recuadros pequeños rodeados de espacio vacío sin propósito.

---

## 3. Verificar seams en videos en loop (`loop_check.py`)

Si generaste un loop de producto o fondo continuo, medí la diferencia exacta entre el primer y último cuadro del MP4 renderizado (`< 3.0` = imperceptible):

```powershell
& "d:\1\MOTION GRAPHY\.venv\Scripts\python.exe" .agents\skills\motion-qa-checklist\scripts\loop_check.py renders\<slug>.mp4
```

---

## 4. Exportar overlays con fondo transparente (ProRes 4444 / WebM Alpha)

Si necesitás exportar un gráfico de HyperFrames con fondo transparente para usarlo sobre otro editor (Premiere / CapCut / DaVinci):
1. Dejá `#root` sin `background` opaco.
2. Renderizá en WebM con alfa (`npx.cmd hyperframes render projects/<slug> -o renders/<slug>.webm --transparent`) o convertí a **ProRes 4444 `.mov`** con FFmpeg:
   ```powershell
   ffmpeg -y -i renders/<slug>.webm -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le renders/<slug>_alpha.mov
   ```
