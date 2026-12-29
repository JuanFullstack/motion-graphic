# Unidad 2 — Aproximación por Mínimos Cuadrados: Patrones de Examen y Resolución Paso a Paso

> **Propósito de este documento:** Material completo y autocontenido para guionizar y producir un video explicativo en `MOTION GRAPHY` sobre **todos los ejercicios de examen de la Unidad 2 (Programa 2026 — Métodos Numéricos II, FACET - UNT)**.
> **Estructura pensada para video:** Primero un **vistazo general de patrones y reglas de decisión** (para que el espectador entienda todo el mapa antes de hacer una sola cuenta) y luego la **resolución paso a paso sin saltarse nada** de cada ejercicio real (Parcial 2026, Integrales 2025, TP2/TP3 2025 y Evaluativos Virtuales).

---

## PARTE 1 — Vistazo General: Mapa de Problemas y Patrones de Examen

Antes de resolver ejercicios aislados, conviene ver el panorama completo. En la Unidad 2, **todas las consignas de examen** (teóricas, prácticas, gráficas o multiple choice) giran alrededor de **5 patrones repetitivos**. Si aprendés a reconocer cuál de los 5 patrones tenés enfrente, ya sabés exactamente qué fórmula usar y qué trampa evitar.

### 1.1. Los 5 Patrones que Toma la Cátedra

| Patrón | Qué te da el enunciado | Qué tenés que hacer | Trampa clásica de examen |
| :--- | :--- | :--- | :--- |
| **Patrón A — Ajuste lineal completo + predicción** | Tabla de 4 a 6 pares $(x_i, y_i)$ y puntos nuevos $x_{\text{eval}}$ para estimar. | Calcular $S_x, S_y, S_{xx}, S_{xy}$, resolver sistema normal $2 \times 2$, evaluar $S_R, S_T, MSE, RMSE, s_{y/x}, R^2, r$, auditar residuos y clasificar cada predicción. | Calcular $y(x_{\text{eval}})$ sin aclarar si es **interpolación** (dentro de $[x_{\min}, x_{\max}]$) o **extrapolación** (fuera del rango, mayor incertidumbre y riesgo de valores físicamente imposibles). |
| **Patrón B — Auditoría visual y subajuste** | Gráfico de puntos + recta ajustada (o nube en abanico / curva exponencial / parábola). | Evaluar si los residuos tienen **curvatura sistemática** (patrón en U) o **varianza creciente** (heterocedasticidad), y proponer el modelo correcto (exponencial linealizado, cuadrático o WLS). | Dejarse engañar por un $r$ moderado o alto (ej. $r \approx 0.78$) cuando el gráfico muestra una curva evidente. El gráfico y los residuos mandan sobre $r$. |
| **Patrón C — Fundamentos y solubilidad** | Preguntas teóricas: diferencia entre ajuste lineal genérico vs. mínimos cuadrados, condición de mínimo, y si siempre existe solución. | Escribir $E(a_0, a_1) = \sum (y_i - a_0 - a_1 x_i)^2$, anular el gradiente ($\partial E/\partial a_0 = 0$, $\partial E/\partial a_1 = 0$) y demostrar que $\Delta = N \sum (x_i - \bar{x})^2 = 0$ si todos los $x_i$ son iguales. | Responder "sí, siempre se puede porque es un sistema $2 \times 2$". Si todos los puntos comparten la misma $x$ (recta vertical), $\Delta = 0$ y **no existe solución única**. |
| **Patrón D — Polinomial vs. Regresión Múltiple** | Comparación conceptual o evaluación de un plano $y = a_0 + a_1 x_1 + a_2 x_2$ (o $u, v$). | Distinguir **grado del polinomio** (una variable $x$ elevada a potencias $x, x^2$) de **dimensión** (varias variables independientes $x_1, x_2$ lineales). Ambos tienen 3 incógnitas y 3 ecuaciones normales. | Confundir "regresión lineal múltiple" con "cuadrática". La múltiple es **lineal** en parámetros y en variables (ajusta un plano); la cuadrática ajusta una parábola en 1 variable. |
| **Patrón E — Métricas ($MSE$ vs. $r$) y Covarianza** | Comparar $MSE$ vs. $r$, interpretar una recta con bondad $0.9$, o hallar la recta a partir de $N, \sum x, \sum y, \sum xy, s_x^2$. | Recordar que $MSE$ es dimensional y sirve para **cualquier modelo**; $r$ es adimensional y solo es riguroso en **modelos lineales**. Usar $a_1 = \operatorname{Cov}(x, y) / s_x^2$ y $a_0 = \bar{y} - a_1 \bar{x}$. | Creer que $MSE$ solo sirve para rectas, o creer que una bondad de $0.9$ implica que **todos** los individuos caen exactamente sobre la recta. |

### 1.2. Formulario Maestro de la Unidad 2

1. **Modelo lineal simple:** $F(x) = a_0 + a_1 x$, minimizando $E(a_0, a_1) = \sum_{i=1}^{N} (y_i - a_0 - a_1 x_i)^2$.
2. **Ecuaciones normales ($2 \times 2$):**
   $$\begin{cases} N a_0 + S_x a_1 = S_y \\ S_x a_0 + S_{xx} a_1 = S_{xy} \end{cases}, \qquad \Delta = N S_{xx} - S_x^2 = N \sum_{i=1}^{N} (x_i - \bar{x})^2$$
3. **Coeficientes despejados:**
   $$a_1 = \frac{N S_{xy} - S_x S_y}{\Delta}, \qquad a_0 = \frac{S_{xx} S_y - S_{xy} S_x}{\Delta} = \bar{y} - a_1 \bar{x}$$
4. **Métricas de calidad:**
   $$R_i = y_i - F(x_i), \qquad S_R = \sum_{i=1}^{N} R_i^2, \qquad S_T = \sum_{i=1}^{N} (y_i - \bar{y})^2$$
   $$MSE = \frac{S_R}{N}, \qquad RMSE = \sqrt{\frac{S_R}{N}}, \qquad s_{y/x} = \sqrt{\frac{S_R}{N - 2}}$$
   $$R^2 = 1 - \frac{S_R}{S_T}, \qquad r = \operatorname{signo}(a_1) \cdot \sqrt{R^2}$$
5. **Linealización exponencial:** si $y = a e^{bx}$ (con $y > 0$), aplicamos $\ln(y) = \ln(a) + bx$, definiendo $Y = \ln(y)$, $a_0 = \ln(a)$ y $a_1 = b$.

---

## PARTE 2 — Resolución Explicada Paso a Paso (Todos los Ejercicios)

### Ejercicio 1 — Parcial 2026 Práctica P4: Ajuste Lineal, Métricas, Interpolación y Extrapolación

**Patrón que activa:** Patrón A (ajuste lineal completo + auditoría de residuos + interpolación vs. extrapolación).

**Enunciado:** Se cuenta con las siguientes mediciones experimentales:
$$x = [1, 3, 5, 7, 9], \qquad y = [1.3,\; 4.2,\; 7.0,\; 10.1,\; 13.0]$$
a) Encuentre la aproximación lineal por mínimos cuadrados.
b) Evalúe con las métricas correspondientes la calidad de la aproximación obtenida.
c) Usando la aproximación obtenida, ¿se podría estimar el valor aproximado de $y(10)$?
d) De ser posible, calcúlelo. ¿Qué puede decir del resultado?
e) Repita el apartado anterior para $y(0)$ e $y(5.5)$, de ser posible, y explique.

#### Paso 1: Cálculo de las sumatorias base ($N = 5$)
Calculamos cada término $x_n^2$ y $x_n y_n$ fila por fila sin omitir ninguno:

| $n$ | $x_n$ | $y_n$ | $x_n^2$ | $x_n y_n$ |
| :---: | :---: | :---: | :---: | :---: |
| 1 | $1$ | $1.3$ | $1^2 = 1$ | $1 \times 1.3 = 1.3$ |
| 2 | $3$ | $4.2$ | $3^2 = 9$ | $3 \times 4.2 = 12.6$ |
| 3 | $5$ | $7.0$ | $5^2 = 25$ | $5 \times 7.0 = 35.0$ |
| 4 | $7$ | $10.1$ | $7^2 = 49$ | $7 \times 10.1 = 70.7$ |
| 5 | $9$ | $13.0$ | $9^2 = 81$ | $9 \times 13.0 = 117.0$ |
| **$\sum$** | **$S_x = 25$** | **$S_y = 35.6$** | **$S_{xx} = 165$** | **$S_{xy} = 236.6$** |

Verificamos cada suma:
* $S_x = 1 + 3 + 5 + 7 + 9 = 25$
* $S_y = 1.3 + 4.2 + 7.0 + 10.1 + 13.0 = 35.6$
* $S_{xx} = 1 + 9 + 25 + 49 + 81 = 165$
* $S_{xy} = 1.3 + 12.6 + 35.0 + 70.7 + 117.0 = 236.6$

#### Paso 2: Planteo y resolución de las ecuaciones normales (Inciso a)
Reemplazamos en el sistema $2 \times 2$:
$$\begin{cases} 5 a_0 + 25 a_1 = 35.6 \\ 25 a_0 + 165 a_1 = 236.6 \end{cases}$$

Primero calculamos el determinante del sistema:
$$\Delta = N S_{xx} - S_x^2 = 5(165) - 25^2 = 825 - 625 = 200 \neq 0$$
Como $\Delta = 200 \neq 0$, la solución existe y es única. Despejamos $a_1$ y $a_0$:
$$a_1 = \frac{5(236.6) - 25(35.6)}{200} = \frac{1183 - 890}{200} = \frac{293}{200} = 1.465$$
$$a_0 = \frac{165(35.6) - 236.6(25)}{200} = \frac{5874 - 5915}{200} = \frac{-41}{200} = -0.205$$

**Resultado (Inciso a):** $F(x) = -0.205 + 1.465\,x$.

#### Paso 3: Tabla de residuos y métricas de calidad (Inciso b)
Calculamos la media de $y$:
$$\bar{y} = \frac{S_y}{N} = \frac{35.6}{5} = 7.12$$

Evaluamos la recta $F(x_i) = -0.205 + 1.465 x_i$, el residuo $R_i = y_i - F(x_i)$, su cuadrado $R_i^2$ y la desviación total $(y_i - \bar{y})^2$ punto por punto:
* $x_1 = 1$: $F(1) = -0.205 + 1.465(1) = 1.26$; $R_1 = 1.3 - 1.26 = +0.04$; $R_1^2 = 0.0016$; $(1.3 - 7.12)^2 = (-5.82)^2 = 33.8724$.
* $x_2 = 3$: $F(3) = -0.205 + 1.465(3) = 4.19$; $R_2 = 4.2 - 4.19 = +0.01$; $R_2^2 = 0.0001$; $(4.2 - 7.12)^2 = (-2.92)^2 = 8.5264$.
* $x_3 = 5$: $F(5) = -0.205 + 1.465(5) = 7.12$; $R_3 = 7.0 - 7.12 = -0.12$; $R_3^2 = 0.0144$; $(7.0 - 7.12)^2 = (-0.12)^2 = 0.0144$.
* $x_4 = 7$: $F(7) = -0.205 + 1.465(7) = 10.05$; $R_4 = 10.1 - 10.05 = +0.05$; $R_4^2 = 0.0025$; $(10.1 - 7.12)^2 = (2.98)^2 = 8.8804$.
* $x_5 = 9$: $F(9) = -0.205 + 1.465(9) = 12.98$; $R_5 = 13.0 - 12.98 = +0.02$; $R_5^2 = 0.0004$; $(13.0 - 7.12)^2 = (5.88)^2 = 34.5744$.

Sumamos las columnas:
* $\sum R_i = 0.04 + 0.01 - 0.12 + 0.05 + 0.02 = 0.00$ (verificación exacta de mínimos cuadrados).
* $S_R = 0.0016 + 0.0001 + 0.0144 + 0.0025 + 0.0004 = 0.0190$.
* $S_T = 33.8724 + 8.5264 + 0.0144 + 8.8804 + 34.5744 = 85.8680$.

Calculamos cada métrica:
* $MSE = \frac{S_R}{N} = \frac{0.0190}{5} = 0.0038$
* $RMSE = \sqrt{0.0038} \approx 0.061644$
* $s_{y/x} = \sqrt{\frac{S_R}{N - 2}} = \sqrt{\frac{0.0190}{3}} \approx 0.079582$ (se divide por $N - 2 = 3$ porque se estimaron 2 parámetros: $a_0$ y $a_1$).
* $R^2 = 1 - \frac{S_R}{S_T} = 1 - \frac{0.0190}{85.8680} \approx 0.999779$ (el modelo explica el $99.98\%$ de la varianza total).
* $r = +\sqrt{0.999779} \approx 0.999889$ (signo positivo porque $a_1 = 1.465 > 0$).

**Diagnóstico de calidad:** Los residuos son diminutos (entre $-0.12$ y $+0.05$), suman cero, no tienen curvatura en U ni varianza creciente. El ajuste lineal es excelente.

#### Paso 4: Estimaciones en $x = 10$, $x = 0$ y $x = 5.5$ (Incisos c, d y e)
El dominio muestreado es $[1, 9]$.
* **En $x = 10$ (Incisos c y d):** Sí se puede calcular algebraicamente:
  $$F(10) = -0.205 + 1.465(10) = -0.205 + 14.65 = 14.445$$
  Como $10 \notin [1, 9]$, es una **extrapolación**. Aunque $x = 10$ está cerca del borde y el ajuste en $[1, 9]$ es casi exacto, extrapolar siempre supone sin evidencia experimental que la ley lineal continúa más allá de $x = 9$.
* **En $x = 0$ (Inciso e):**
  $$F(0) = -0.205 + 1.465(0) = -0.205$$
  Como $0 \notin [1, 9]$, también es **extrapolación**. Además, expone el riesgo clásico: si la magnitud física $y$ no puede ser negativa, un valor $-0.205$ carece de sentido físico.
* **En $x = 5.5$ (Inciso e):**
  $$F(5.5) = -0.205 + 1.465(5.5) = -0.205 + 8.0575 = 7.8525$$
  Como $5.5 \in [1, 9]$, es una **interpolación**. Respaldada por $R^2 \approx 0.9998$ y residuos mínimos, esta estimación es altamente confiable.

---

### Ejercicio 2 — Parcial 2026 Teoría P1a: Naturaleza del Modelo de Regresión Lineal Múltiple

**Patrón que activa:** Patrón D (regresión lineal múltiple vs. cuadrática).

**Enunciado:** El modelo de regresión lineal múltiple: (i) es un modelo de regresión en el cual se incluyen dos o más variables independientes; (ii) es un modelo de regresión cuadrático; (iii) es un modelo de regresión lineal. Explicar su/s elección/es.

**Resolución paso a paso:**
* **(i) Correcta:** La regresión lineal múltiple modela una variable dependiente $y$ a partir de **dos o más variables independientes** distintas ($x_1, x_2, \dots, x_k$):
  $$F(x_1, x_2, \dots, x_k) = a_0 + a_1 x_1 + a_2 x_2 + \dots + a_k x_k$$
* **(iii) Correcta:** Es un modelo de **regresión lineal** porque sus incógnitas ($a_0, a_1, \dots, a_k$) aparecen de forma lineal (lo que produce un sistema lineal de ecuaciones normales) y las variables independientes tienen exponente $1$ (ajusta un plano o hiperplano).
* **(ii) Incorrecta:** Un modelo cuadrático es una regresión polinomial simple de grado 2 en una única variable ($F(x) = a_0 + a_1 x + a_2 x^2$, que ajusta una parábola).

---

### Ejercicio 3 — Parcial 2026 Teoría P1c–P1d / Integral 2025 Tema 1 P1: Fundamentos y Solubilidad

**Patrón que activa:** Patrón C (condición de mínimo y determinante nulo).

**Enunciado:**
1. ¿Cuál es la diferencia entre hacer un ajuste lineal y un ajuste lineal por mínimos cuadrados?
2. Escriba la ecuación matemática que representa la condición de mínimos cuadrados en un ajuste lineal.
3. ¿Siempre es posible encontrar un ajuste lineal usando mínimos cuadrados? Justifique rigurosamente.

**Resolución paso a paso:**
1. **Diferencia conceptual:** Un **ajuste lineal genérico** es cualquier recta $y = mx + b$ propuesta (trazada a ojo, uniendo dos puntos extremos o minimizando valores absolutos $\sum |r_i|$). El **ajuste lineal por mínimos cuadrados** es la **única recta óptima** que minimiza estrictamente la suma de los cuadrados de las distancias verticales de todos los $N$ datos:
   $$E(a_0, a_1) = \sum_{i=1}^{N} (y_i - a_0 - a_1 x_i)^2 \to \text{mínimo global}$$
2. **Ecuación de la condición de mínimo:** Exigimos que las derivadas parciales respecto de $a_0$ y $a_1$ se anulen simultáneamente:
   $$\frac{\partial E}{\partial a_0} = -2 \sum_{i=1}^{N} (y_i - a_0 - a_1 x_i) = 0, \qquad \frac{\partial E}{\partial a_1} = -2 \sum_{i=1}^{N} (y_i - a_0 - a_1 x_i)\,x_i = 0$$
3. **¿Siempre existe solución? NO.** Al reordenar las dos ecuaciones normales se obtiene la matriz de coeficientes $\begin{pmatrix} N & \sum x_i \\ \sum x_i & \sum x_i^2 \end{pmatrix}$, cuyo determinante es:
   $$\Delta = N \sum_{i=1}^{N} x_i^2 - \left(\sum_{i=1}^{N} x_i\right)^2 = N \sum_{i=1}^{N} (x_i - \bar{x})^2$$
   Como es suma de cuadrados no negativos, $\Delta = 0$ si y solo si $x_1 = x_2 = \dots = x_N = c$ (todos los puntos tienen la misma abscisa, formando una **recta vertical** donde la pendiente tiende a $\infty$). Siempre que existan al menos dos puntos con $x$ distintas ($N \ge 2, x_1 \neq x_2$), $\Delta > 0$ y la solución existe y es única.

---

### Ejercicio 4 — Integral 2025 Tema 2 P1: Ajuste Polinomial de 2.º Orden vs. Regresión Múltiple

**Patrón que activa:** Patrón D (grado vs. dimensión).

**Enunciado:**
1. ¿Cuál es la diferencia conceptual entre un ajuste polinomial de segundo orden y una regresión lineal múltiple (2 variables)?
2. ¿Cuántas ecuaciones normales e incógnitas hay en cada caso?
3. ¿En ambos se aplica mínimos cuadrados? Escribir la función de error $E$ en cada caso.

**Resolución paso a paso:**
1. **Diferencia conceptual:** El **ajuste polinomial de segundo orden** usa **una sola variable independiente** $x$ elevada a potencias ($F(x) = a_0 + a_1 x + a_2 x^2$, parábola en 2D). La **regresión lineal múltiple** usa **dos variables independientes distintas** $x_1$ y $x_2$ ($F(x_1, x_2) = a_0 + a_1 x_1 + a_2 x_2$, plano en 3D).
2. **Ecuaciones e incógnitas:** En **ambos** casos hay exactamente **3 incógnitas** ($a_0, a_1, a_2$) y **3 ecuaciones normales** (sistema $3 \times 3$).
3. **Función de error $E$ y sistemas normales:** Sí, en ambos se minimiza el error cuadrático acumulado:
   * **Polinomial de 2.º orden:** $E(a_0, a_1, a_2) = \sum_{i=1}^{N} (y_i - a_0 - a_1 x_i - a_2 x_i^2)^2$. Su matriz normal contiene potencias de la misma variable ($\sum x_i, \sum x_i^2, \sum x_i^3, \sum x_i^4$).
   * **Lineal múltiple:** $E(a_0, a_1, a_2) = \sum_{i=1}^{N} (y_i - a_0 - a_1 x_{1i} - a_2 x_{2i})^2$. Su matriz normal contiene productos cruzados entre variables ($\sum x_{1i} x_{2i}$).

---

### Ejercicio 5 — Parcial 2026 Teoría P1b / Integral 2025 Tema 3 P1: $MSE$ vs. Coeficiente de Correlación $r$

**Patrón que activa:** Patrón E (alcance y límites de las métricas).

**Enunciado:**
1. ¿Cuál es la diferencia conceptual entre $MSE$ y coeficiente de correlación $r$?
2. ¿Solo pueden usarse en ajustes lineales? Explique.
3. Escriba la ecuación de $r$.
4. Ante heterocedasticidad (varianza creciente), ¿qué ocurre con $r$ y cómo se corrige?

**Resolución paso a paso:**
1. **Diferencia conceptual:** $MSE = \frac{1}{N} \sum (y_i - F(x_i))^2$ es una métrica **dimensional absoluta** (mide error promedio en unidades de $y^2$, sin cota superior fija). El coeficiente $r \in [-1, 1]$ es una métrica **adimensional normalizada** que mide qué proporción de la variabilidad total queda explicada por la relación lineal.
2. **¿Solo en ajustes lineales? NO (aplicabilidad asimétrica):**
   * El **$MSE$** (y $S_R$) sirve para **cualquier modelo** (lineal, polinomial, exponencial, trigonométrico o no lineal).
   * El coeficiente **$r$** (y $R^2$) solo es rigurosamente válido en **modelos lineales** (o linealizados, donde evalúa la calidad en la escala transformada, ej. $\ln y$, no en la escala original).
3. **Ecuación de $r$:**
   $$r = \frac{N \sum x_i y_i - \sum x_i \sum y_i}{\sqrt{\left[N \sum x_i^2 - (\sum x_i)^2\right]\left[N \sum y_i^2 - (\sum y_i)^2\right]}} = \operatorname{signo}(a_1) \sqrt{1 - \frac{S_R}{S_T}}$$
4. **Heterocedasticidad:** Cuando los residuos se abren en abanico hacia el final, $S_R$ crece bruscamente, $S_R / S_T$ se acerca a $1$ y $r$ cae hacia cero. Se corrige aplicando una transformación estabilizadora de varianza ($\ln y$, Box-Cox) o **Mínimos Cuadrados Ponderados (WLS)** con pesos $w_i = 1/\sigma_i^2$.

---

### Ejercicio 6 — Evaluación TP2/TP3 2025 Tema 1 P2: Subajuste Estructural y Cálculo Exacto de $R^2$ y $r$

**Patrón que activa:** Patrón B (subajuste con apalancamiento + verificación numérica exacta).

![Gráfico original de subajuste lineal — Evaluación TP2 y TP3 2025](images/u2_2025_tp2_subajuste_recta.png)

**Enunciado:** Para los datos $(3, 47)$, $(6, 493)$, $(7, 1215)$, $(8, 3132)$, $(9, 8292)$, Python arroja la recta $y = 1146.5958 x - 4931.2943$ (solución exacta: $a_1 = 121533/106 \approx 1146.5377$, $a_0 = -522723/106 \approx -4931.3491$).
1. Interprete la recta obtenida.
2. ¿Garantiza que sea el modelo adecuado?
3. Calcule el valor exacto de $R^2$ y $r$.
4. Justifique qué modelo alternativo proponer.

**Resolución paso a paso:**
1. **Interpretación:** Es la única recta que minimiza $S_R$ dentro de la familia de rectas, pero su ordenada al origen es $-4931.35$ (sin sentido físico si $y \ge 0$).
2. **Por qué NO es adecuada (análisis de residuos):**
   * $x=3$: $F(3) = -1491.74 \implies R_1 = 47 - (-1491.74) = +1538.74$
   * $x=6$: $F(6) = 1947.88 \implies R_2 = 493 - 1947.88 = -1454.88$
   * $x=7$: $F(7) = 3094.42 \implies R_3 = 1215 - 3094.42 = -1879.42$
   * $x=8$: $F(8) = 4240.95 \implies R_4 = 3132 - 4240.95 = -1108.95$
   * $x=9$: $F(9) = 5387.49 \implies R_5 = 8292 - 5387.49 = +2904.51$
   Los signos siguen un patrón sistemático en U: $(+, -, -, -, +)$. Hay **subajuste estructural** (*underfitting*).
3. **Cálculo exacto de $R^2$ y $r$:**
   * Media: $\bar{y} = (47 + 493 + 1215 + 3132 + 8292)/5 = 13179/5 = 2635.8$.
   * $S_T = \sum (y_i - 2635.8)^2 = 45\,550\,962.80$.
   * $S_R = \sum R_i^2 = 17\,682\,528.67$.
   * $R^2 = 1 - \frac{17\,682\,528.67}{45\,550\,962.80} = 0.611808 \approx 61.18\%$.
   * $r = \sqrt{0.611808} = 0.782181 \approx 0.7822$.
   El modelo lineal deja sin explicar casi el $39\%$ de la varianza.
4. **Modelo alternativo:** Dado el crecimiento geométrico acelerado, proponer **modelo exponencial** $y = a e^{bx}$ linealizado mediante $\ln(y) = \ln(a) + bx$ (o un polinomio de grado 3).

---

### Ejercicio 7 — Integral 2025 Tema 2 F2 P1 y TP2/TP3 2025 Tema 2 P2: Diagnóstico Gráfico y Selección de Modelo

**Patrón que activa:** Patrón B (lectura de nube de puntos y selección de familia funcional).

#### Caso 7A — Nube con curvatura inicial y abanico creciente (Heterocedasticidad)
![Nube de puntos con curvatura y heterocedasticidad — Integral 2025 Tema 2](images/u2_2025_t2_heterocedasticidad.png)
* **Problemas detectados:** Curvatura sistemática (no linealidad) en $x$ pequeños + **heterocedasticidad severa** (dispersión en abanico hacia $x$ grandes).
* **¿$r$ cercano a $1$?** **No**, porque la enorme dispersión vertical final dispara $S_R$ y desploma $r$.
* **Modelo sugerido:** Transformación estabilizadora ($\ln y$) o WLS ($w_i = 1/\sigma_i^2$), combinado con ajuste polinomial cuadrático $F(x) = a_0 + a_1 x + a_2 x^2$ (3 incógnitas: $a_0, a_1, a_2$).

#### Caso 7B — Selección de modelo en dos gráficos (TP2/TP3 2025 Tema 2 P2)
![Dos gráficos de selección de modelo — Evaluación TP2 y TP3 2025 Tema 2](images/u2_2025_tp2_dos_graficos.png)
* **Gráfico izquierdo ($x \in [-2, 5]$, $y: 0 \to 10\,000$):** **Modelo exponencial linealizado** ($y = a e^{bx} \implies \ln(y) = \ln(a) + bx$). Se descarta lineal (sin curvatura), cuadrático (no se mantiene casi plano en $[-2, 0]$ para luego trepar a $10\,000$) y trigonométrico (no hay oscilación).
* **Gráfico derecho ($(0, 0) \to (5, -175)$, cóncava hacia abajo):** **Modelo cuadrático** ($F(x) = a_0 + a_1 x + a_2 x^2$ con $a_2 < 0$). Se descarta lineal (sin curvatura), exponencial/$\ln(y)$ (**inaplicable porque $y \le 0$** y $\ln$ no existe en negativos ni en cero) y trigonométrico (no es periódico).

---

### Ejercicio 8 — Evaluativos Virtuales P1, P4 y P7: Regresión Múltiple, Interpretación y Covarianza

**Patrón que activa:** Patrones D y E (cálculo rápido y criterio conceptual).

#### 8A — Evaluativo Virtual P1: Dureza de hojas de acero
![Tabla experimental de dureza de hojas de acero — Evaluativo Virtual P1](images/u2_ev_p1_tabla_acero.png)
* **Modelo dado:** $y = 161.3365 + 32.9688\,u - 0.0855\,v$, con $u \in [0.02, 0.18]\%$ y $v \in [1000, 1300]\text{ °F}$.
* **Pedido:** $y(0.05,\; 1125)$. Ambos valores están dentro del dominio experimental (interpolación bivariada válida).
* **Cálculo paso a paso:**
  $$32.9688 \times 0.05 = 1.64844, \qquad 0.0855 \times 1125 = 96.1875$$
  $$y(0.05,\; 1125) = 161.3365 + 1.64844 - 96.1875 = 66.79744 \approx 66.80$$

#### 8B — Evaluativo Virtual P4: Glucemia ($Y$) vs. Colesterol ($X$)
* **Enunciado:** $Y = 20 + X/4$ con bondad de ajuste $0.9$.
* **Análisis:** Opción **a** es falsa (aunque $Y(100) = 45$, como la bondad es $0.9 < 1$ hay residuos y no **todos** los individuos caen sobre la recta). Opción **b** falsa. Opción **d** falsa (no da frecuencias). Opción **e** invierte el sentido funcional ($Y$ en función de $X$).
* **Respuesta correcta: c** ("Las observaciones se muestran como una nube de puntos creciente", porque $a_1 = 0.25 > 0$ y bondad $0.9$).

#### 8C — Evaluativo Virtual P7: Recta de regresión desde sumatorias y varianzas
* **Datos:** $N = 8$, $\sum x_i = 24$, $\sum x_i y_i = 64$, $\sum y_i = 40$, $s_y^2 = 12$, $s_x^2 = 6$.
* **Paso 1 — Medias:** $\bar{x} = 24 / 8 = 3$, $\bar{y} = 40 / 8 = 5$.
* **Paso 2 — Suma de productos centrados:**
  $$\sum (x_i - \bar{x})(y_i - \bar{y}) = \sum x_i y_i - N \bar{x} \bar{y} = 64 - 8(3)(5) = 64 - 120 = -56$$
* **Paso 3 — Covarianza, pendiente y ordenada (convención poblacional $1/N$ del evaluativo):**
  $$\operatorname{Cov}(x, y) = \frac{-56}{8} = -7, \qquad a_1 = \frac{\operatorname{Cov}(x, y)}{s_x^2} = \frac{-7}{6} \approx -1.1667$$
  $$a_0 = \bar{y} - a_1 \bar{x} = 5 - \left(-\frac{7}{6}\right)(3) = 5 + 3.5 = 8.5$$
  Recta: $Y = 8.5 - 1.167\,x$ (**opción b correcta**). Verificación en $x = 4$: $Y(4) = 8.5 - \frac{7}{6}(4) = 3.8333 \neq 4.83$ (descarta **c**); $a_1 < 0$ indica nube decreciente (descarta **d**); **e** tiene invertidos $a_0$ y $a_1$.

---

## PARTE 3 — Checklist Anti-Trampas para Cierre del Video

1. Nunca respondas que mínimos cuadrados "siempre tiene solución": falta probar $\Delta = N \sum (x_i - \bar{x})^2 \neq 0$ (excluir recta vertical).
2. Nunca valides un modelo solo por $r$: revisá siempre la forma de los residuos (curvatura en U o heterocedasticidad).
3. En cualquier predicción $F(x_{\text{eval}})$, compará $x_{\text{eval}}$ con $[x_{\min}, x_{\max}]$ para declarar **interpolación** o **extrapolación**.
4. Recordá la asimetría: $MSE$ sirve para cualquier modelo; $r$ solo es válido en modelos lineales.
5. No confundas **grado** (polinomial 2.º orden: $x, x^2$) con **dimensión** (lineal múltiple: $x_1, x_2$).
