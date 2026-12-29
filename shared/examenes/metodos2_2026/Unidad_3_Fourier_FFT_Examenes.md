# Unidad 3 — Aproximación Polinómica Trigonométrica (Fourier, FFT y Filtrado 2D): Patrones de Examen y Resolución Paso a Paso

> **Propósito de este documento:** Material completo y autocontenido para guionizar y producir un video explicativo en `MOTION GRAPHY` sobre **todos los ejercicios de examen de la Unidad 3 (Programa 2026 — Métodos Numéricos II, FACET - UNT)**.
> **Estructura pensada para video:** Primero un **vistazo general de patrones y reglas de decisión** para reconocer de inmediato cualquier consigna de Fourier/FFT/Filtrado, y luego la **resolución explicada paso a paso sin saltarse nada** de todos los ejercicios reales (Parcial 2026, Integrales 2025, TP2/TP3 2025, Evaluativos Virtuales y Final 2018).

---

## PARTE 1 — Vistazo General: Mapa de Problemas y Patrones de Examen

En la Unidad 3, casi el 100% de las preguntas de examen (teóricas, gráficas 1D/2D y numéricas) pertenecen a **5 patrones fijos**. Entender estos 5 bloques antes de ver cada enunciado permite responder cualquier variante sin memorizar de memoria.

### 1.1. Los 5 Patrones que Toma la Cátedra

| Patrón | Qué te da el enunciado | Qué tenés que hacer | Trampa clásica de examen |
| :--- | :--- | :--- | :--- |
| **Patrón A — Elección de herramienta de Fourier y Cooley-Tukey** | Te piden diferenciar Serie de Fourier (SF), TCF, TDF y FFT, o elegir cuál aplicar a una señal (ej. audio continuo y periódico), o explicar el costo de FFT. | Clasificar según 2 ejes: **¿continua o discreta?** y **¿periódica o no periódica?**. Aclarar que FFT = algoritmo rápido ($\mathcal{O}(N \log_2 N)$) para calcular la misma TDF ($\mathcal{O}(N^2)$). | Decir que la FFT "aproxima" la TDF (falso: es algebraicamente idéntica) o que `scipy.fft` da error si $N$ no es potencia de 2 (falso: usa *mixed-radix* o Bluestein, solo es más lenta). |
| **Patrón B — Condiciones de Dirichlet, incógnitas y Fenómeno de Gibbs** | Preguntan si cualquier función admite Serie de Fourier, cuántas incógnitas tiene y qué pasa en saltos bruscos. | Listar las 4 condiciones de Dirichlet, distinguir infinitos $(a_0, a_n, b_n)$ en continua vs. $N$ complejos $X[k]$ en discreta, y explicar Gibbs (~9% de sobrepico). | Decir que al aumentar los armónicos ($N \to \infty$) desaparece el sobrepico de Gibbs. **Falso:** el sobrepico (~8.95%) nunca desaparece, solo se comprime hacia el salto. |
| **Patrón C — Espectros (Amplitud/Fase), Normalización y Zero-Padding** | Piden interpretar $|X[k]|$ vs. $\arg(X[k])$, escalar la salida de `np.fft.fft`, o evaluar si el `zero-padding` elimina el aliasing. | Explicar amplitud = energía/magnitud, fase = alineación temporal; normalizar con $2|X[k]|/N$ ($k>0$) y $|X[0]|/N$ (DC); y refutar que `zero-padding` cure el aliasing. | Olvidar el factor $2/N$ para el espectro unilateral, o confundir interpolación visual en frecuencia (`zero-padding`) con prevención física del aliasing. |
| **Patrón D — Teorema de Shannon–Nyquist, Aliasing y Resolución $\Delta f$** | Dan frecuencias $f_1, f_2, f_3$ y $f_s$ (o piden $f_s$ mínima, o dan dos espectros con un pico reflejado en $f_s - f_1$). | Verificar la **desigualdad estricta** $f_s > 2 f_{\max}$ ($f < f_s/2$), chequear simetría $f_1 + f_{\text{espurio}} = f_s$, y calcular duración mínima $T_{\text{obs}} > 1/\Delta f$. | Aceptar el caso frontera $f = f_s/2$ como garantizado en un desarrollo escrito: con 2 muestras por período, un seno muestreado en cruces por cero desaparece. |
| **Patrón E — Filtrado 1D y 2D (`fft2 → fftshift → máscara → ifftshift → ifft2`)** | Muestran 5 imágenes (Detective Pikachu), un tablero de ajedrez filtrado o una señal temporal ruidosa/filtrada. | Leer el espectro centrado: **círculo negro en el centro = pasa-alto** (sobreviven bordes/oscilaciones rápidas); **centro conservado y periferia negra = pasa-bajo** (suavizado/desenfoque). | Olvidar `ifftshift` antes de `ifft2`, o confundir los 4 cuartos negros en las esquinas (efecto de `ifftshift`) con un segundo filtro. |

### 1.2. Mapa Rápido de Herramientas y Fórmulas Clave

| Tipo de señal | Herramienta exacta | Operación | Espectro resultante |
| :--- | :--- | :--- | :--- |
| Continua y periódica (período $T$) | **Serie de Fourier (SF)** | Integrales en $[0, T]$ | Discreto (infinitos $a_0, a_n, b_n$) |
| Continua y no periódica ($T \to \infty$) | **TCF** | Integral en $(-\infty, \infty)$ | Continuo en $\omega$ |
| Discreta y finita ($N$ muestras) | **TDF** (calculada con **FFT**) | Sumatoria de $N$ términos | Discreto ($N$ complejos $X[k]$) |

* **Nyquist estricto:** $f_s > 2 f_{\max} \iff f_{\max} < f_{\text{Nyq}} = \frac{f_s}{2}$.
* **Resolución frecuencial:** $\Delta f = \frac{f_s}{N} = \frac{1}{T_{\text{obs}}} \implies T_{\text{obs}} > \frac{1}{|f_b - f_a|}$.
* **Distancia al centro en 2D:** $D(u, v) = \sqrt{(u - M/2)^2 + (v - N/2)^2}$.

---

## PARTE 2 — Resolución Explicada Paso a Paso (Todos los Ejercicios)

### Ejercicio 1 — Parcial 2026 Teoría P2 + Integral 2025 / Final 2018: TCF, TDF, FFT, Serie de Fourier y Cooley-Tukey

**Patrón que activa:** Patrón A (diferencias entre transformadas, señal continua periódica y fundamento de Cooley-Tukey).

**Enunciado (Parcial 2026 P2):**
a) ¿Cuál es la diferencia entre la Transformada Continua de Fourier (TCF), la Transformada Discreta de Fourier (TDF) y la Transformada Rápida de Fourier (FFT)?
b) Dada una señal de audio **continua y periódica**, ¿recomendaría aplicar la FFT o la Serie de Fourier? Explicar por qué.
c) *(Integral 2025 / Final 2018)* ¿En qué se basa la FFT (Cooley-Tukey) para bajar el costo computacional y qué ventajas tiene pasar al dominio de la frecuencia?

#### Resolución paso a paso
1. **Diferencia entre TCF, TDF y FFT (Inciso a):**
   * **TCF:** Opera sobre señales continuas y no periódicas ($t \in (-\infty, \infty)$) mediante la integral $F(\omega) = \int_{-\infty}^{\infty} f(t) e^{-j\omega t} dt$. Produce un espectro continuo; es puramente analítica.
   * **TDF:** Opera sobre secuencias discretas y finitas de $N$ muestras $x[n]$ mediante la sumatoria $X[k] = \sum_{n=0}^{N-1} x[n] e^{-j \frac{2\pi}{N} kn}$. Produce $N$ coeficientes complejos discretos con costo directo $\mathcal{O}(N^2)$.
   * **FFT:** **No es una transformada distinta**, sino un **algoritmo eficiente** que calcula exactamente los mismos $N$ coeficientes de la TDF reduciendo el costo de $\mathcal{O}(N^2)$ a $\mathcal{O}(N \log_2 N)$.
2. **Audio continuo y periódico: ¿FFT o Serie de Fourier? (Inciso b):**
   * **Respuesta teórica exacta:** **Serie de Fourier**, porque está definida para funciones continuas y periódicas de período $T$, descomponiéndolas en armónicas discretas (senos y cosenos múltiplos de $f_0 = 1/T$). La FFT solo acepta vectores discretos finitos.
   * **Matiz práctico en computadora:** En una PC no se puede almacenar una función continua infinita; en la práctica primero se **muestrea** el audio cumpliendo $f_s > 2 f_{\max}$ y recién después se aplica la **FFT**.
3. **Cómo baja el costo Cooley-Tukey y ventajas del dominio frecuencia (Inciso c):**
   * **Cooley-Tukey:** Aplica **divide y vencerás** separando recursivamente índices pares e impares (óptimo si $N = 2^m$) y reutiliza términos explotando dos propiedades de $\omega_N^{nk} = e^{-j \frac{2\pi}{N} nk}$: **periodicidad** ($\omega_N^{k(n+N)} = \omega_N^{kn}$) y **simetría conjugada** ($\omega_N^{k(N-n)} = (\omega_N^{kn})^*$).
   * **Ventajas del dominio frecuencia:** Permite identificar exactamente qué frecuencias están presentes y con qué energía, detectar ruido o periodicidades ocultas, y filtrar señales/imágenes multiplicando punto a punto por una máscara en lugar de calcular convoluciones costosas.

---

### Ejercicio 2 — Parcial 2026 Práctica P3 + TP2/TP3 2025: Filtrado Pasa-Alto 2D (Secuencia de 5 Imágenes y Tablero)

**Patrón que activa:** Patrón E (lectura visual completa de la cadena `fft2 → fftshift → máscara → ifftshift → ifft2`).

#### Parte 2A — Secuencia de 5 imágenes (Parcial 2026 Práctica P3 — Detective Pikachu)

![Secuencia original de 5 imágenes de filtrado pasa-alto 2D — Parcial 2026 Práctica P3](images/u3_2026_p3_pikachu_5pasos.png)

**Enunciado:** Explique la secuencia de imágenes de izquierda a derecha. ¿Qué representa cada paso y por qué?

**Resolución paso a paso (imagen por imagen):**
1. **Imagen 1 (Original — dominio espacial):** Matriz bidimensional $f(x, y)$ en escala de grises donde cada píxel guarda una intensidad luminosa.
2. **Transición 1 $\to$ 2 (`fft2` + `fftshift` + escala logarítmica):** Se aplica `np.fft.fft2` para pasar al dominio de la frecuencia y `np.fft.fftshift` para mover las bajas frecuencias (componente continua DC) desde las 4 esquinas hacia el **centro** de la matriz. Se grafica $\log(1 + |F(u,v)|)$ para hacer visibles las frecuencias débiles. El brillo central demuestra que las zonas homogéneas (bajas frecuencias) concentran la mayor energía.
3. **Transición 2 $\to$ 3 (Máscara circular Pasa-Alto):** Se multiplica el espectro centrado por $H_{\text{PA}}(u, v)$ que vale $0$ dentro de un radio $D_0$ alrededor del centro (**círculo negro central**) y $1$ afuera. Al anular el centro, se eliminan las bajas frecuencias y sobreviven solo las frecuencias medias y altas.
4. **Transición 3 $\to$ 4 (`ifftshift`):** Se aplica `np.fft.ifftshift` para revertir el centrado antes de invertir la transformada. El círculo negro central se divide y vuelve a las **4 esquinas** (cuatro cuartos de círculo negro).
5. **Transición 4 $\to$ 5 (`ifft2` + magnitud):** Se aplica `np.fft.ifft2` para volver al dominio espacial y `np.abs(...)` para obtener intensidades reales. Como las zonas uniformes desaparecieron y sobrevivieron solo las transiciones abruptas, se visualizan únicamente **bordes, contornos y detalles finos** sobre fondo oscuro.

#### Parte 2B — Tablero de ajedrez (TP2/TP3 2025 Tema 2 P1 y Tema 3 Ej. 1 y 2)

![Tablero de ajedrez filtrado pasa-bajo — TP3 2025 Ej. 1](images/u3_2025_tp3_tablero_pasabajo.png)

![Tablero de ajedrez filtrado pasa-alto — TP3 2025 Ej. 2](images/u3_2025_tp3_tablero_pasaalto.png)

* **Imagen superior (franjas diagonales borrosas, sin esquinas):** **Filtro Pasa-Bajo** (`fft2 → pasa-bajo → ifft2`). Se eliminaron las altas frecuencias (bordes y cambios bruscos entre blanco y negro), dejando solo las variaciones suaves.
* **Imagen inferior (fondo uniforme con líneas finas de la grilla):** **Filtro Pasa-Alto** (`fft2 → pasa-alto → ifft2`). Se eliminaron las bajas frecuencias (interiores homogéneos de cada casilla) y sobrevivieron solo las fronteras entre casillas.

---

### Ejercicio 3 — Integral 2025 Tema 1 P2 y Tema 3 P2: `scipy.fft`, Potencias de 2 y Ejemplo Numérico de Complejidad

**Patrón que activa:** Patrón A (implementación real de FFT y cuantificación del speedup).

**Enunciado:**
1. En `scipy.fft.fft`, ¿es obligatorio usar un número de puntos potencia de dos? ¿Qué ocurre si no lo es?
2. Compare la complejidad de la TDF frente a la FFT con un ejemplo numérico concreto ($N = 10^9$ puntos, hardware de $10^9$ ops/s).

**Resolución paso a paso:**
1. **¿Es obligatorio $N = 2^m$? NO.** `scipy.fft` y `numpy.fft` usan algoritmos de base mixta (*mixed-radix* para factores primos pequeños $2, 3, 5$) y algoritmos de **Bluestein o Rader** cuando $N$ es un primo grande. Si $N = 2^m$, la ejecución alcanza velocidad máxima; si $N$ no se factoriza bien (ej. $N = 65537$), no falla, pero recurre a relleno con ceros o convolución circular aumentando tiempo de CPU y RAM.
2. **Ejemplo numérico paso a paso ($N = 10^9$ muestras, $10^9$ ops/s):**
   * **TDF directa ($\mathcal{O}(N^2)$):**
     $$\text{Ops} = (10^9)^2 = 10^{18} \implies t = \frac{10^{18}}{10^9\text{ ops/s}} = 10^9\text{ s} \approx \frac{10^9}{31\,536\,000} \approx 31.7\text{ años}$$
   * **FFT ($\mathcal{O}(N \log_2 N)$):** Como $\log_2(10^9) \approx 9 \times 3.3219 \approx 29.9 \approx 30$:
     $$\text{Ops} \approx 10^9 \times 30 = 3 \times 10^{10} \implies t = \frac{3 \times 10^{10}}{10^9\text{ ops/s}} = 30\text{ segundos}$$

---

### Ejercicio 4 — Integral 2025 Tema 2 P2: Condiciones de Dirichlet, Incógnitas y Fenómeno de Gibbs

**Patrón que activa:** Patrón B (validez de la serie y discontinuidades).

**Enunciado:**
1. ¿Cualquier función puede aproximarse con Serie de Fourier y TDF?
2. ¿Cuáles y cuántas son las incógnitas en la Serie de Fourier continua frente a la discreta?
3. ¿Qué ocurre en discontinuidades abruptas (Fenómeno de Gibbs)?

**Resolución paso a paso:**
1. **Validez:** En **Serie de Fourier continua**, **NO** cualquier función sirve; debe cumplir las **4 Condiciones de Dirichlet**: (1) periodicidad de período $T$ (o intervalo acotado), (2) absolutamente integrable $\int_0^T |f(x)| dx < \infty$, (3) número finito de discontinuidades de salto finito por período, y (4) variación acotada (número finito de máximos y mínimos por período). En **TDF/FFT**, la entrada ya es un vector finito de $N$ números en memoria, por lo que siempre existe.
2. **Incógnitas:**
   * En **Serie continua** $f(x) = a_0 + \sum_{n=1}^{\infty} [a_n \cos(n\omega_0 x) + b_n \sin(n\omega_0 x)]$: hay **infinitas incógnitas** ($a_0$ componente continua + infinitos $a_n$ de cosenos e infinitos $b_n$ de senos).
   * En **TDF/FFT discreta** sobre $N$ muestras: hay exactamente **$N$ incógnitas** (los $N$ coeficientes complejos $X[k]$).
3. **Fenómeno de Gibbs:** Al aproximar una discontinuidad de salto (ej. onda cuadrada) con armónicos finitos, aparecen oscilaciones con un **sobreimpulso máximo de ~8.95% (~9%) de la altura del salto**. Al incrementar $N \to \infty$, el sobrepico se comprime hacia el salto, pero **su altura del ~9% nunca desaparece**. En el salto exacto, la serie converge al punto medio $\frac{f(x^+) + f(x^-)}{2}$.

---

### Ejercicio 5 — Integral 2025 Tema 3 P2 + TP3 Variante 1: Amplitud, Fase, Normalización y Caso de Aliasing con Zoom

**Patrón que activa:** Patrones C y D (espectros complejos, normalización, aliasing por simetría y criterio de Rayleigh).

![Espectros de amplitud Muestra 1 y Muestra 2 con zoom — TP3 2025](images/u3_2025_tp3_espectros_muestras.png)

**Enunciado:**
1. Diferencia física y matemática entre espectro de amplitud $|X[k]|$ y espectro de fase $\theta[k]$.
2. ¿Por qué `np.fft.fft` no devuelve directamente las amplitudes reales y cómo se normaliza?
3. ¿Sirve el `zero-padding` para eliminar el aliasing?
4. **Caso práctico (TP3 Var. 1):** Con $F_s = 20.0\text{ Hz}$, la Muestra 1 presenta picos en $f_1 = 1.25\text{ Hz}$ y $f_{\text{espurio}} = 18.75\text{ Hz}$. En el zoom $[0;\; 2.5]\text{ Hz}$ (Muestra 2) aparecen dos tonos cercanos en $f_a = 0.5\text{ Hz}$ y $f_b = 1.25\text{ Hz}$. Verifique el aliasing y calcule la duración mínima de captura $T_{\text{obs}}$ para resolver ambos tonos.

**Resolución paso a paso:**
1. **Amplitud vs. Fase:** Para $X[k] = \operatorname{Re} + j\operatorname{Im}$:
   * **Amplitud** $|X[k]| = \sqrt{\operatorname{Re}^2 + \operatorname{Im}^2}$: mide la energía/magnitud de cada frecuencia (invariante a corrimientos temporales).
   * **Fase** $\theta[k] = \arctan(\operatorname{Im}/\operatorname{Re})$: indica la alineación temporal de cada onda (en imágenes preserva la ubicación geométrica de los bordes).
2. **Normalización en Python:** La sumatoria acumula $N$ términos, por lo que una constante $A$ da $X[0] = N \cdot A$. Por eso:
   * Componente DC ($k = 0$): $\text{Amp} = \frac{|X[0]|}{N}$.
   * Espectro unilateral ($k > 0$, simetría $\pm f$): $\text{Amp} = \frac{2 |X[k]|}{N}$.
3. **Zero-padding vs. Aliasing:** **Falso.** El aliasing ocurre irreversiblemente **durante el muestreo** si $F_s < 2 f_{\max}$. Agregar ceros al final en Python solo reduce el espaciado gráfico $\Delta f = F_s / N_{\text{pad}}$ (interpolación visual), sin aportar información física ni mover los picos plegados.
4. **Cálculos paso a paso del Caso Práctico:**
   * **Paso 4.1 — Frontera de Nyquist:**
     $$f_{\text{Nyq}} = \frac{F_s}{2} = \frac{20.0\text{ Hz}}{2} = 10.0\text{ Hz}$$
   * **Paso 4.2 — Verificación de simetría (aliasing):**
     $$1.25\text{ Hz} + 18.75\text{ Hz} = 20.0\text{ Hz} = F_s$$
     Como $18.75\text{ Hz} > 10.0\text{ Hz}$ y suma exactamente $F_s$ con $1.25\text{ Hz}$, se confirma que es el reflejo espectral (no removible con `zero-padding`).
   * **Paso 4.3 — Duración mínima de observación ($T_{\text{obs}}$):**
     $$\Delta f = f_b - f_a = 1.25\text{ Hz} - 0.5\text{ Hz} = 0.75\text{ Hz}$$
     $$T_{\text{obs}} > \frac{1}{\Delta f} = \frac{1}{0.75\text{ Hz}} = 1.3333\text{ s} \approx 1.33\text{ s}$$

---

### Ejercicio 6 — TP3 2025: Formulación Matemática de Máscaras 2D y Artefacto de Ringing

**Patrón que activa:** Patrón E (ecuaciones de filtros 2D y solución al ringing).

**Enunciado:**
1. ¿Por qué es indispensable `fftshift` antes de multiplicar por la máscara?
2. Escriba $H(u, v)$ para Filtro Pasa-Bajo Ideal y Pasa-Alto Ideal de radio $D_0$.
3. Si en un pasa-bajo ideal reducimos $D_0 \to D_0 / 2$, ¿qué sucede visualmente?
4. ¿Qué es el artefacto de **ringing** y cómo se soluciona?

**Resolución paso a paso:**
1. **Rol de `fftshift`:** En `fft2` la frecuencia cero $(0, 0)$ queda en la esquina superior izquierda. `fftshift` intercambia cuadrantes para llevar la DC al centro $(M/2, N/2)$, permitiendo usar una única distancia circular $D(u, v) = \sqrt{(u - M/2)^2 + (v - N/2)^2}$. (Al volver, es obligatorio hacer `ifftshift` antes de `ifft2`).
2. **Máscaras ideales:**
   $$H_{\text{PB}}(u, v) = \begin{cases} 1 & \text{si } D(u, v) \le D_0 \\ 0 & \text{si } D(u, v) > D_0 \end{cases}, \qquad H_{\text{PA}}(u, v) = 1 - H_{\text{PB}}(u, v) = \begin{cases} 0 & \text{si } D(u, v) \le D_0 \\ 1 & \text{si } D(u, v) > D_0 \end{cases}$$
3. **Reducir $D_0 \to D_0/2$ en pasa-bajo:** Se eliminan todavía más frecuencias medias y altas, produciendo un **desenfoque (blurring) mucho más severo** y mayor pérdida de bordes y detalles.
4. **Ringing y solución:** El corte vertical abrupto (escalón de $1$ a $0$) en frecuencia tiene como transformada inversa una función oscilatoria (Jinc/Bessel 2D) con lóbulos secundarios que crean halos concéntricos alrededor de los bordes (Gibbs 2D). Se soluciona usando transiciones suaves:
   * **Butterworth (orden $n$):** $H_{\text{BW}}(u, v) = \frac{1}{1 + (D(u, v)/D_0)^{2n}}$.
   * **Gaussiano (cero ringing):** $H_{\text{G}}(u, v) = e^{-\frac{D^2(u, v)}{2 D_0^2}}$.

---

### Ejercicio 7 — TP3 2025 Ej. 4, 5, 6 y Evaluativos Virtuales P2, P3, P5, P6, P8: Nyquist, Aliasing y Filtrado 1D

**Patrón que activa:** Patrones D y E (cálculos directos de Nyquist y lectura de gráficos 1D).

#### 7A — TP3 Ej. 4 / EV P8: Señal con $f_1 = 10\text{ Hz}$, $f_2 = 20\text{ Hz}$, $f_3 = 100\text{ Hz}$ muestreada a $f_s = 20\text{ Hz}$
* **Límite de Nyquist:** $f_{\text{Nyq}} = f_s / 2 = 20 / 2 = 10\text{ Hz}$.
* **Evaluación tono por tono** (criterio estricto $f < f_s/2$):
  * $f_1 = 10\text{ Hz}$: está en el **caso frontera** ($f_1 = f_s/2$). Teóricamente **no garantiza** reconstrucción (depende de la fase; un seno muestreado en cruces por cero se anula). *(En el multiple choice virtual sin opción "ninguna", se marca **d: solo $f_1 = 10\text{ Hz}$** por descarte de $f_2$ y $f_3$, pero en examen escrito siempre se aclara la desigualdad estricta $f_s > 2 f$.)*
  * $f_2 = 20\text{ Hz}$: $20 > 10\text{ Hz}$ $\implies$ aliasing (se pliega a $0\text{ Hz}$).
  * $f_3 = 100\text{ Hz}$: $100 \gg 10\text{ Hz}$ $\implies$ aliasing severo.

#### 7B — TP3 Ej. 6: Frecuencia de muestreo mínima para $f_1 = 10\text{ Hz}$, $f_2 = 15\text{ Hz}$, $f_3 = 100\text{ Hz}$
* Frecuencia máxima: $f_{\max} = 100\text{ Hz}$.
* Por Nyquist estricto: $f_s > 2 f_{\max} = 2(100\text{ Hz}) = 200\text{ Hz}$.

#### 7C — Gráficos de Filtrado 1D y Aliasing (TP3 Ej. 5 y Evaluativos Virtuales P2, P3, P5, P6)

![Señal temporal ruidosa y señal procesada suavizada — TP3 2025 Ej. 5](images/u3_2025_tp3_senal_pasabajo.png)
* **TP3 Ej. 5 (arriba):** La señal original tiene ruido rápido superpuesto; la procesada conserva solo la curva lenta suave $\implies$ **Filtro Pasa-Bajo** (`fft → pasa-bajo → ifft`).

![Espectros comparativos Muestra 1 y Muestra 2 — Evaluativo Virtual P5](images/u3_ev_p5_aliasing_muestras.png)
* **EV P5 (arriba):** Los dos primeros picos coinciden en ambas muestras, pero el 3.º aparece en $3\text{ Hz}$ (Muestra 1) y desplazado cerca de $23\text{ Hz}$ (Muestra 2). El `zero-padding` nunca desplaza un pico a otra frecuencia $\implies$ **Respuesta b:** el 3.er pico de la Muestra 1 es real y el de la Muestra 2 es resultado del **aliasing**.

![Señal compuesta original y señal filtrada pasa-alto — Evaluativo Virtual P6](images/u3_ev_p6_senal_pasaalto.png)
* **EV P6 (arriba):** La señal original suma una onda lenta envolvente + una oscilación rápida; la salida conserva únicamente la oscilación rápida centrada en cero $\implies$ **Respuesta b: se aplicó un filtro pasa-alto**.
* **EV P2:** Con $f_s = 10\text{ Hz}$, solo representa correctamente frecuencias hasta **$f_s / 2 = 5\text{ Hz}$** (opción c).
* **EV P3:** El aliasing ocurre cuando **la frecuencia de Nyquist es menor que la frecuencia de la señal original** ($f_s/2 < f_{\max}$, opción b).

---

## PARTE 3 — Checklist Anti-Trampas para Cierre del Video

1. La **FFT NO es una aproximación**: entrega exactamente los mismos números que la TDF, solo más rápido ($\mathcal{O}(N \log_2 N)$ vs. $\mathcal{O}(N^2)$).
2. Señal **continua y periódica** $\to$ **Serie de Fourier** (y aclarar el paso de muestreo + FFT si se procesa en PC).
3. El **Fenómeno de Gibbs (~9%) no desaparece** aunque $N \to \infty$.
4. El **`zero-padding` jamás elimina el aliasing**: solo interpola el gráfico en frecuencia.
5. En filtrado 2D, recordar siempre el espejo completo: `fft2 → fftshift → máscara → ifftshift → ifft2`.
