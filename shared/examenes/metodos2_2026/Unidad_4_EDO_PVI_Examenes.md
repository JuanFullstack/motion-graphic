# Unidad 4 — Solución de EDOs con Valores Iniciales (PVI): Patrones de Examen y Resolución Paso a Paso

> **Propósito de este documento:** Material completo y autocontenido para guionizar y producir un video explicativo en `MOTION GRAPHY` sobre **todos los ejercicios de examen de la Unidad 4 (Programa 2026 — Métodos Numéricos II, FACET - UNT)**.
> **Estructura pensada para video:** Primero un **vistazo general de patrones y reglas de decisión** (para que el espectador reconozca cualquier esquema numérico, reducción de orden o problema de estabilidad en segundos) y luego la **resolución paso a paso sin saltarse nada** de cada ejercicio real (Parcial 2026, Integrales 2025, Final 2020 y Final 2018).

---

## PARTE 1 — Vistazo General: Mapa de Problemas y Patrones de Examen

En la Unidad 4, **todos los ejercicios de parciales y finales** responden a **5 patrones muy definidos**. Dominar estos 5 bloques te permite resolver tanto los cálculos numéricos largos (tablas y sistemas) como las preguntas teóricas de clasificación y estabilidad.

### 1.1. Los 5 Patrones que Toma la Cátedra

| Patrón | Qué te da el enunciado | Qué tenés que hacer | Trampa clásica de examen |
| :--- | :--- | :--- | :--- |
| **Patrón A — Completar tabla de PVI (Un paso: Punto Medio vs. RK4)** | Una EDO $y' = f(t, y)$, paso $h$ y una tabla resuelta hasta $t_{n-1}$ pidiendo la última fila y los errores. | Partir de la penúltima fila $y_4$ de **cada columna** (no de $y_{\text{exacto}}$), calcular $k_1, k_2$ (PM) y $k_1 \dots k_4$ (RK4), y comparar $E_{\text{abs}}, E_{\text{rel}}, E_{\%}$. | Alimentar la fórmula con $y_{\text{exacto}}(t_4)$ en lugar del $y_4$ aproximado de esa columna (eso calcularía error local aislado, no el valor de la tabla). |
| **Patrón B — EDO de orden superior + Multipaso (AB2)** | EDO de 2.º orden ($y'' + ay' + by = 0$), condiciones $y(0), y'(0)$, un punto objetivo $t_f$ y dos pasos candidatos (ej. $h=0.5$ vs. $h=0.25$). | Reducir a sistema de 1.º orden ($u_1 = y, u_2 = y'$), verificar que existan al menos 2 subintervalos ($N \ge 2$), arrancar $U_1$ con método de un paso (Euler/RK) y aplicar AB2 para $U_2$. | Intentar aplicar AB2 con $h = 0.5$ sobre $[0, 0.5]$: **no se puede**, porque AB2 no se autoinicia y necesita 2 nodos previos ($t_0, t_1$) para recién calcular $t_2$. |
| **Patrón C — Radiografía de fórmula numérica (RK3, BDF2, BDF3, AB3, variante)** | Te dan una fórmula concreta de $y_{n+1}$ y preguntan 4 cosas: ¿RK?, ¿orden?, ¿un paso o multipaso?, ¿explícito o implícito? | Mirar 3 pistas visuales: (1) ¿usa $k_i$ en $[x_n, x_{n+1}]$? $\to$ RK; (2) ¿aparece $y_{n-1}$ o $f_{n-1}$? $\to$ multipaso; (3) ¿aparece $y'_{n+1}$ a la derecha? $\to$ implícito. Verificar orden por **Serie de Taylor**. | Confundir $y_{n+1} = y_{n-1} + h y'_n$ (falta el factor $2h$ $\implies$ **inconsistente**) con el Punto Medio multipaso ($2h$). |
| **Patrón D — Sistemas Rígidos (`stiff`) y Estrategias** | Piden definir EDO `stiff`, explicar por qué fallan Euler/RK4 explícitos y qué métodos recomendar. | Definir por autovalores del Jacobiano ($\operatorname{Re}(\lambda_i) < 0$ y cociente $\max|\operatorname{Re}(\lambda)| / \min|\operatorname{Re}(\lambda)| \gg 1$), mostrar el límite de paso $h \le 2/|\lambda_{\max}|$ y recomendar implícitos $A$-estables (BDF, Euler Implícito, Trapecio). | Creer que un sistema `stiff` es inestable físicamente. **Falso:** la solución real es estable y decae; el problema es numérico por la disparidad extrema de escalas temporales. |
| **Patrón E — Convergencia, Consistencia, Estabilidad (Dahlquist) y Teorema de Lax** | Definiciones formales, ecuación de prueba $y' = \lambda y$ y cuadro comparativo de 6 métodos. | Vincular: **Consistencia** ($ETL \to 0$) + **Estabilidad** ($|R(h\lambda)| \le 1$) $\iff$ **Convergencia** ($ETG \to 0$), aclarando el límite práctico del **error de redondeo** ($h$ óptimo). | Creer que consistencia sola garantiza convergencia, o olvidar que achicar demasiado $h$ hace crecer el error de redondeo. |

### 1.2. Regla Rápida de Clasificación de Cualquier Fórmula (Test de 10 Segundos)

1. **¿Un paso o multipaso?** Si en el lado derecho solo aparece el índice $n$ (y posiblemente $n+1$), es de **un solo paso** (autoiniciante). Si aparece $n-1, n-2, \dots$, es **multipaso** (requiere arranque).
2. **¿Explícito o implícito?** Si $y_{n+1}$ aparece dentro de $f(x_{n+1}, y_{n+1})$ o como $y'_{n+1}$ en el lado derecho, es **implícito**. Si no, es **explícito**.
3. **¿Es Runge-Kutta?** Solo si es de **un solo paso** y promedia pendientes $k_1, k_2, \dots$ evaluadas dentro de $[x_n, x_{n+1}]$.

---

## PARTE 2 — Resolución Explicada Paso a Paso (Todos los Ejercicios)

### Ejercicio 1 — Parcial 2026 Práctica P1: Completar Tabla de PVI (Punto Medio vs. RK4) y Análisis de Errores

**Patrón que activa:** Patrón A (avance de un paso desde tabla previa + comparación $\mathcal{O}(h^2)$ vs. $\mathcal{O}(h^4)$).

![Tabla original del Parcial 2026 Práctica P1](images/u4_2026_p1_tabla_original.png)

**Enunciado:** Para el PVI $y' = y - t^2 + 1$, $0 \le t \le 1$, $y(0) = 0.5$, con $h = 0.2$, la fila en $t_4 = 0.8$ tiene $y_{\text{exacto}} = 2.1272295$, $y_{\text{PM}} = 2.1212842$, $y_{\text{RK4}} = 2.1272027$, y en $t_5 = 1.0$ el valor exacto es $y(1.0) = 2.6408591$.
a) Complete la fila $t = 1.0$ para Punto Medio y RK4.
b) ¿Cuál converge con menor error? Explique cada tipo de error calculado.

#### Paso 1: Fila $t_5 = 1.0$ con Método del Punto Medio (RK2)
Fórmulas:
$$k_1 = f(t_4, y_4), \qquad k_2 = f\!\left(t_4 + \frac{h}{2},\; y_4 + \frac{h}{2}\,k_1\right), \qquad y_5 = y_4 + h\,k_2$$
Datos de la columna Punto Medio: $t_4 = 0.8$, $y_4 = 2.1212842$, $h = 0.2$, $h/2 = 0.1$, $t_4 + h/2 = 0.9$.
1. $k_1 = 2.1212842 - (0.8)^2 + 1 = 2.1212842 - 0.64 + 1 = 2.4812842$.
2. Estado intermedio: $y_4 + 0.1\,k_1 = 2.1212842 + 0.24812842 = 2.36941262$.
3. $k_2 = 2.36941262 - (0.9)^2 + 1 = 2.36941262 - 0.81 + 1 = 2.55941262$.
4. Nuevo valor: $y_{\text{PM}}(1.0) = 2.1212842 + 0.2(2.55941262) = 2.1212842 + 0.511882524 = \mathbf{2.6331667}$ *(con precisión completa arrastrada desde $t=0$ sin truncar $y_4$: $2.6331668$)*.

#### Paso 2: Fila $t_5 = 1.0$ con Runge-Kutta de Orden 4 (RK4)
Fórmula: $y_5 = y_4 + \frac{h}{6}(k_1 + 2k_2 + 2k_3 + k_4)$.
Datos de la columna RK4: $t_4 = 0.8$, $y_4 = 2.1272027$, $h = 0.2$.
1. $k_1 = 2.1272027 - (0.8)^2 + 1 = 2.1272027 - 0.64 + 1 = 2.4872027$.
2. $y_4 + 0.1\,k_1 = 2.1272027 + 0.24872027 = 2.37592297 \implies k_2 = 2.37592297 - 0.81 + 1 = 2.56592297$.
3. $y_4 + 0.1\,k_2 = 2.1272027 + 0.25659230 = 2.38379500 \implies k_3 = 2.38379500 - 0.81 + 1 = 2.57379500$.
4. $y_4 + 0.2\,k_3 = 2.1272027 + 0.51475900 = 2.64196170 \implies k_4 = 2.64196170 - (1.0)^2 + 1 = 2.64196170$.
5. Suma ponderada:
   $$k_1 + 2k_2 + 2k_3 + k_4 = 2.4872027 + 5.13184594 + 5.14759000 + 2.64196170 = 15.40860034$$
6. Nuevo valor:
   $$y_{\text{RK4}}(1.0) = 2.1272027 + \frac{0.2}{6}(15.40860034) = 2.1272027 + 0.51362001 = \mathbf{2.6408227}$$

#### Paso 3: Cálculo y explicación de los 3 errores en $t = 1.0$ (Inciso b)
Frente a $y_{\text{exacto}}(1.0) = 2.6408591$:
* **Punto Medio:**
  * $E_{\text{abs}} = |2.6408591 - 2.6331667| = 0.0076924$ ($7.69 \times 10^{-3}$)
  * $E_{\text{rel}} = \frac{0.0076924}{2.6408591} = 0.0029128$
  * $E_{\%} = 0.29128\%$
* **RK4:**
  * $E_{\text{abs}} = |2.6408591 - 2.6408227| = 0.0000364$ ($3.64 \times 10^{-5}$)
  * $E_{\text{rel}} = \frac{0.0000364}{2.6408591} = 0.0000138$
  * $E_{\%} = 0.00138\%$

**Explicación:** El error absoluto (que coincide con el error global en $t=1.0$) mide el desvío directo en las unidades de $y$; el relativo lo adimensionaliza respecto de $|y(1.0)|$; el porcentual lo expresa en %. **RK4** tiene un error **~211 veces menor** porque su error global es $\mathcal{O}(h^4)$ ($0.2^4 = 0.0016$), frente a $\mathcal{O}(h^2)$ ($0.2^2 = 0.04$) del Punto Medio, a cambio de 4 evaluaciones de $f$ por paso en vez de 2.

---

### Ejercicio 2 — Parcial 2026 Práctica P2: EDO de 2.º Orden y Adams-Bashforth 2 (AB2)

**Patrón que activa:** Patrón B (reducción a sistema de primer orden + arranque de método multipaso).

**Enunciado:** Dado el PVI $y'' + y' - 6y = 0$, $y(0) = 1$, $y'(0) = 0$, reescribirlo y aplicar **AB2** para estimar $y(0.5)$.
a) ¿Se puede usar $h = 0.5$?
b) ¿Se puede usar $h = 0.25$?
c) Calcule paso a paso $y(0.5)$ con $h = 0.25$ y compare con la solución analítica exacta.

#### Paso 1: Reducción a sistema de primer orden
Definimos las variables de estado $u_1(t) = y(t)$ y $u_2(t) = y'(t)$. Despejando $y'' = 6y - y'$:
$$\begin{cases} u_1' = u_2 \\ u_2' = 6u_1 - u_2 \end{cases}, \qquad \mathbf{U}_0 = \begin{pmatrix} u_1(0) \\ u_2(0) \end{pmatrix} = \begin{pmatrix} 1 \\ 0 \end{pmatrix}, \qquad \mathbf{F}(t, \mathbf{U}) = \begin{pmatrix} u_2 \\ 6u_1 - u_2 \end{pmatrix}$$

#### Paso 2: Viabilidad del tamaño de paso (Incisos a y b)
La fórmula de AB2 es $\mathbf{U}_{n+1} = \mathbf{U}_n + \frac{h}{2}[3\mathbf{F}_n - \mathbf{F}_{n-1}]$.
* **Con $h = 0.5$: NO se puede.** El intervalo $[0, 0.5]$ queda con 1 solo salto ($t_0 = 0, t_1 = 0.5$). Como AB2 es de 2 pasos y no se autoinicia, necesita $\mathbf{U}_0$ y $\mathbf{U}_1$ para recién calcular $\mathbf{U}_2$; nunca llegaría a usarse.
* **Con $h = 0.25$: SÍ se puede.** Quedan 2 subintervalos ($t_0 = 0$, $t_1 = 0.25$, $t_2 = 0.5$): se calcula $\mathbf{U}_1$ con un método de un paso y luego AB2 calcula $\mathbf{U}_2 \approx \mathbf{U}(0.5)$.

#### Paso 3: Arranque en $t_1 = 0.25$ (Euler Explícito) y paso de AB2 hacia $t_2 = 0.5$ (Inciso c)
1. **Pendiente inicial $\mathbf{F}_0$ en $t_0 = 0$:**
   $$\mathbf{F}_0 = \begin{pmatrix} 0 \\ 6(1) - 0 \end{pmatrix} = \begin{pmatrix} 0 \\ 6 \end{pmatrix}$$
2. **Arranque con Euler Explícito ($\mathbf{U}_1 = \mathbf{U}_0 + h\,\mathbf{F}_0$):**
   $$\mathbf{U}_1 = \begin{pmatrix} 1 \\ 0 \end{pmatrix} + 0.25 \begin{pmatrix} 0 \\ 6 \end{pmatrix} = \begin{pmatrix} 1.0 \\ 1.5 \end{pmatrix}$$
3. **Pendiente $\mathbf{F}_1$ en $t_1 = 0.25$:**
   $$\mathbf{F}_1 = \begin{pmatrix} 1.5 \\ 6(1.0) - 1.5 \end{pmatrix} = \begin{pmatrix} 1.5 \\ 4.5 \end{pmatrix}$$
4. **Paso de AB2 para $\mathbf{U}_2$ en $t_2 = 0.5$:**
   $$3\mathbf{F}_1 - \mathbf{F}_0 = 3\begin{pmatrix} 1.5 \\ 4.5 \end{pmatrix} - \begin{pmatrix} 0 \\ 6 \end{pmatrix} = \begin{pmatrix} 4.5 \\ 13.5 \end{pmatrix} - \begin{pmatrix} 0 \\ 6 \end{pmatrix} = \begin{pmatrix} 4.5 \\ 7.5 \end{pmatrix}$$
   $$\mathbf{U}_2 = \begin{pmatrix} 1.0 \\ 1.5 \end{pmatrix} + \frac{0.25}{2}\begin{pmatrix} 4.5 \\ 7.5 \end{pmatrix} = \begin{pmatrix} 1.0 \\ 1.5 \end{pmatrix} + \begin{pmatrix} 0.5625 \\ 0.9375 \end{pmatrix} = \begin{pmatrix} \mathbf{1.5625} \\ \mathbf{2.4375} \end{pmatrix}$$

#### Paso 4: Solución analítica exacta y comparación de error
Ecuación característica: $r^2 + r - 6 = (r - 2)(r + 3) = 0 \implies r_1 = 2, r_2 = -3$.
Solución general: $y(t) = c_1 e^{2t} + c_2 e^{-3t}$. Imponiendo $c_1 + c_2 = 1$ y $2c_1 - 3c_2 = 0$ resulta $c_1 = 0.6$, $c_2 = 0.4$:
$$y(t) = 0.6\,e^{2t} + 0.4\,e^{-3t} \implies y(0.5) = 0.6\,e^{1} + 0.4\,e^{-1.5} = 1.7202212$$
$$y'(t) = 1.2\,e^{2t} - 1.2\,e^{-3t} \implies y'(0.5) = 2.9941820$$

* **Error con arranque Euler:** $E_{\text{abs}}(y) = |1.7202212 - 1.5625| = 0.1577212$ ($9.17\%$); norma infinito del vector $\|\mathbf{U}(0.5) - \mathbf{U}_2\|_\infty = \max(0.1577212,\; 0.5566820) = 0.5566820$.
* **Referencia con arranques de orden superior:** si $\mathbf{U}_1$ se calcula con RK2 se obtiene $y_{\text{AB2}}(0.5) = 1.6796875$ ($E_{\%} = 2.36\%$); con RK4 resulta $1.7071533$ ($E_{\%} = 0.76\%$).

---

### Ejercicio 3 — Parcial 2026 Teoría P3 (= Integral 2025 T2 F2 P4) y Final 2018 P1: BDF3 y AB3

**Patrón que activa:** Patrón C (clasificación de fórmulas + demostración de orden por Taylor).

#### 3A — BDF3 (Parcial 2026 Teoría P3): $y_{n+1} = \frac{18}{11} y_n - \frac{9}{11} y_{n-1} + \frac{2}{11} y_{n-2} + \frac{6}{11} h y'_{n+1}$
* **a) ¿Un paso o multipaso?** **Multipaso de 3 pasos** (usa $y_n, y_{n-1}, y_{n-2}$; no es autoiniciante).
* **b) ¿Es Runge-Kutta?** **No**, porque los RK son de un solo paso y no usan historia previa.
* **c) ¿Cuál es su orden? (Verificación exacta por Taylor alrededor de $x_n$):**
  Expandimos cada término hasta $h^4$ y comparamos con $y(x_n + h) = y_n + hy'_n + \frac{h^2}{2}y''_n + \frac{h^3}{6}y'''_n + \frac{h^4}{24}y^{(4)}_n$:
  * $h^0\,(y_n)$: $\frac{18}{11} - \frac{9}{11} + \frac{2}{11} = \frac{11}{11} = 1$ (coincide).
  * $h^1\,(hy'_n)$: $\frac{9}{11} - \frac{4}{11} + \frac{6}{11} = \frac{11}{11} = 1$ (coincide).
  * $h^2\,(h^2 y''_n)$: $-\frac{9}{22} + \frac{4}{11} + \frac{6}{11} = \frac{-9 + 8 + 12}{22} = \frac{11}{22} = \frac{1}{2}$ (coincide).
  * $h^3\,(h^3 y'''_n)$: $\frac{9}{66} - \frac{16}{66} + \frac{3}{11} = \frac{9 - 16 + 18}{66} = \frac{11}{66} = \frac{1}{6}$ (coincide).
  * $h^4\,(h^4 y^{(4)}_n)$: $-\frac{9}{264} + \frac{32}{264} + \frac{24}{264} = \frac{47}{264} \neq \frac{1}{24} = \frac{11}{264}$ (residuo $-\frac{36}{264} = -\frac{3}{22} h^4 y^{(4)}_n$).
  Al ser el error local $\mathcal{O}(h^4)$, el método es de **orden global 3** ($\mathcal{O}(h^3)$).
* **d) ¿Implícito o explícito?** **Implícito**, porque $y_{n+1}$ aparece dentro de $y'_{n+1} = f(x_{n+1}, y_{n+1})$ a la derecha.

#### 3B — AB3 (Final 2018 P1): $y_{n+1} = y_n + \frac{1}{12} h [23 F(n) - 16 F(n-1) + 5 F(n-2)]$
* **a) ¿Un solo paso? FALSO** (es multipaso de 3 pasos: usa $n, n-1, n-2$).
* **b) ¿Implícito? FALSO** (es explícito: no aparece $F(n+1)$ a la derecha).
* **c) ¿Pertenece a un esquema Predictor-Corrector? FALSO** (aisladamente es un multipaso explícito puro; un Predictor-Corrector requiere etapa predictora + etapa correctora implícita).

---

### Ejercicio 4 — Integral 2025 Tema 1 P4, Tema 2 P4 y Variante Tema 3 P4: RK3, BDF2 e Inconsistencia

**Patrón que activa:** Patrón C (radiografía de fórmulas y prueba de inconsistencia).

#### 4A — RK3 (Integral 2025 T1 P4): $y_{n+1} = y_n + \frac{h}{6}(k_1 + 4k_2 + k_3)$
* **¿RK?** **Sí**, combina pendientes intermedias en $[x_n, x_{n+1}]$.
* **¿Orden?** **Orden 3** (error local $\mathcal{O}(h^4)$, error global $\mathcal{O}(h^3)$ — fórmula de Kutta de 3.º orden).
* **¿Un paso o multipaso?** **Un solo paso** (solo usa $(x_n, y_n)$, autoiniciante).
* **¿Explícito o implícito?** **Explícito** ($k_1 \to k_2 \to k_3$ secuencial, sin $y_{n+1}$ a la derecha).

#### 4B — BDF2 (Integral 2025 T2 P4): $y_{n+1} = \frac{4}{3} y_n - \frac{1}{3} y_{n-1} + \frac{2}{3} h y'_{n+1}$
* **¿RK?** **No** (es multipaso lineal BDF2).
* **¿Orden?** **Orden 2** (error local $\mathcal{O}(h^3)$, global $\mathcal{O}(h^2)$).
* **¿Un paso o multipaso?** **Multipaso de 2 pasos** (usa $y_n$ e $y_{n-1}$; requiere arranque para $y_1$).
* **¿Explícito o implícito?** **Implícito** (contiene $y'_{n+1}$ a la derecha; es $A$-estable).

#### 4C — Variante (Integral 2025 T3 P4): $y_{n+1} = y_{n-1} + h y'_n$ vs. Punto Medio multipaso ($2h$)
* Expandiendo por Taylor: $y(x_n + h) - y(x_n - h) = 2h y'_n + \frac{h^3}{3} y'''_n + \mathcal{O}(h^5)$.
* Con factor $1 \cdot h$: $T_n = \frac{y(x_n+h) - y(x_n-h) - h y'_n}{h} = y'_n + \frac{h^2}{3} y'''_n \xrightarrow{h \to 0} y'_n \neq 0 \implies$ **INCONSISTENTE** (converge a $y' = \frac{1}{2}f$).
* Corregido con $2h$: alcanza orden $2$, pero sobre $y' = \lambda y$ ($z = h\lambda < 0$) su ecuación característica $\xi^2 - 2z\xi - 1 = 0$ da $\xi_{1,2} = z \pm \sqrt{z^2 + 1}$, donde $|\xi_2| > 1$ para todo $h > 0 \implies$ **débilmente inestable**.

---

### Ejercicio 5 — Parcial 2026 Teoría P5 (= Integral 2025 T1 P5): Sistemas Rígidos (`stiff`)

**Patrón que activa:** Patrón D (rigidez y estrategias de integración).

**Resolución paso a paso:**
1. **Definición formal:** Un sistema $\mathbf{y}' = \mathbf{f}(x, \mathbf{y})$ es **rígido (`stiff`)** cuando todos los autovalores de su Jacobiano cumplen $\operatorname{Re}(\lambda_i) < 0$ (solución físicamente estable) y existe una disparidad extrema de escalas temporales:
   $$\text{Relación de Rigidez} = \frac{\max_i |\operatorname{Re}(\lambda_i)|}{\min_i |\operatorname{Re}(\lambda_i)|} \gg 1$$
2. **Por qué fallan Euler Explícito y RK4:** Aunque el transitorio ultrarrápido ya se extinguió y la curva es casi plana, la estabilidad explícita exige $h \le 2/|\lambda_{\max}|$ (Euler) o $h \le 2.78/|\lambda_{\max}|$ (RK4), forzando micropasos prohibitivos so pena de explosión numérica.
3. **Estrategias recomendadas:**
   * **Métodos implícitos $A$-estables (Euler Implícito, Trapecio, BDF 1–5, Radau IIA):** Región de estabilidad en todo el semiplano $\operatorname{Re}(h\lambda) \le 0$. *Ventaja:* pasos $h$ grandes sin inestabilidad. *Desventaja:* resolver sistema no lineal (Newton + Jacobiano) en cada paso.
   * **Paso adaptativo (RKF45 / Cash-Karp):** Ajusta $h$ según error local. *Ventaja:* automático en zonas suaves. *Desventaja:* si es explícito, igual queda atrapado en micropasos en rigidez severa.

---

### Ejercicio 6 — Parcial 2026 Teoría P4, Integral 2025 T2 P5 y Finales 2018/2020: Convergencia, Consistencia, Estabilidad y Cuadro Comparativo

**Patrón que activa:** Patrón E (teoría de errores, Dahlquist, Lax y cuadro maestro).

1. **Convergencia (Parcial 2026 P4):** $\lim_{h \to 0} \max_{1 \le i \le n} |y_i - y(x_i)| = 0$. Exige que el **error global** tienda a cero al reducir $h$. Se logra si el método es **consistente** (error local $T_n \to 0$) y **estable**. En la práctica, existe un **$h$ óptimo** por debajo del cual el **error de redondeo** crece al multiplicarse la cantidad de pasos.
2. **Consistencia (Integral 2025 T2 F2 P5 / Final 2020 P2):** $\lim_{h \to 0} \max_{1 \le i \le n} |T_i| = 0$. Vincula el **error local** con la EDO; por sí sola no garantiza convergencia sin estabilidad.
3. **Estabilidad y Dahlquist (Integral 2025 T2 P5):** Sobre $y' = \lambda y$ ($\operatorname{Re}(\lambda) < 0$), $y_{n+1} = R(z) y_n$ con $z = h\lambda$. Se exige $|R(z)| \le 1$.
   * **Euler Implícito:** $R(z) = \frac{1}{1 - z} \implies |R(z)| \le 1$ en todo $\operatorname{Re}(z) \le 0$ ($A$-estable).
   * **RK4:** $R(z) = 1 + z + \frac{z^2}{2} + \frac{z^3}{6} + \frac{z^4}{24}$, estable hasta $z \approx -2.78$ en el eje real negativo.
   * **Teorema de Lax-Richtmyer:** $\text{Consistencia} + \text{Estabilidad} \iff \text{Convergencia}$.
4. **Cuadro comparativo completo (Final 2020 P1 + Final 2018 P2):**

| Método | Orden | Tipo | Ecuación | Ventajas / Desventajas | Aptitud `stiff` |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **Euler Explícito** | $1$ | 1 paso, explícito | $y_{n+1} = y_n + h f_n$ | V: simple, 1 eval./paso. D: $\mathcal{O}(h)$, $h$ muy chico. | No apto |
| **Trapecio** | $2$ | 1 paso, implícito | $y_{n+1} = y_n + \frac{h}{2}(f_n + f_{n+1})$ | V: $A$-estable. D: despejar $y_{n+1}$ o iterar. | Muy apto |
| **AB2** | $2$ | Multipaso (2), explícito | $y_{n+1} = y_n + \frac{h}{2}(3f_n - f_{n-1})$ | V: 1 eval. nueva/paso. D: requiere arranque; poco estable. | No apto |
| **Heun** | $2$ | 1 paso, Predictor-Corrector | P: Euler; C: Trapecio iterativo | V: evita despeje algebraico. D: costo de iteraciones. | Limitada |
| **RK4** | $4$ | 1 paso, explícito | $y_{n+1} = y_n + \frac{h}{6}(k_1+2k_2+2k_3+k_4)$ | V: muy preciso. D: 4 eval./paso, paso fijo. | Moderada a baja |
| **RKF45** | $4/5$ | 1 paso, explícito, paso variable | 6 etapas ($25/216, 1408/2565, 2197/4104, -1/5$ vs. orden 5) | V: ajusta $h$ automáticamente. D: 6 eval./paso. | Mejor que fijos, inferior a implícitos |

---

## PARTE 3 — Checklist Anti-Trampas para Cierre del Video

1. Al continuar una tabla (PM o RK4), usá siempre el $y_4$ **de esa columna**, nunca el valor exacto.
2. En AB2 sobre $[0, 0.5]$, $h = 0.5$ es imposible: un método de $k$ pasos necesita al menos $k$ subintervalos y arranque de un paso.
3. En clasificación de fórmulas, si aparece $y'_{n+1}$ a la derecha es **implícito**, y si aparece $y_{n-1}$ es **multipaso** (nunca Runge-Kutta).
4. Verificá siempre el factor $2h$ en Punto Medio multipaso: sin el $2$ es **inconsistente**.
5. Recordá la trilogía de Lax: **Consistencia + Estabilidad $\iff$ Convergencia**, limitada en la práctica por el **error de redondeo**.
