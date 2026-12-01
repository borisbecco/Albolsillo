# Cambios desde el handoff anterior (v15 → v16)

El prototipo es `prototipo/Albolsillo.dc.html` (v16). Esta versión es una revisión: saca datos que se repetían o se contradecían, y arregla cortes de texto en celular.

## 1. Inicio: un solo número de fin de mes
- El número grande ahora es **"Te queda a fin de mes"** ("Te va a faltar a fin de mes" si es negativo). Fórmula, igual que en Proyección:
  `ingresos del mes − gastado hasta hoy − pagos fijos pendientes (gastos fijos + cuotas de préstamos) − reserva del día a día`.
  La reserva es, por cada categoría variable con límite, `max(0, límite − gastado)`.
- Debajo: **Entró · Gastaste · Falta pagar · Reserva del día a día**.
- Meses anteriores: sigue siendo ingresos − gastos ("Te quedaron en …").
- El final de la línea proyectada del gráfico usa la misma cuenta: `gastado + pendientes + reserva`.
- Se sacó la frase "Si seguís así, terminás el mes gastando…" (extrapolaba el ritmo de gasto y daba otra cifra). Tampoco aparece en Bolsi notó.
- Las tarjetas de abajo quedan en dos: "Tenés en cuentas" y "Debés en tarjetas y préstamos". Se sacó "Te queda a fin de mes" porque repetía el número grande.

## 2. Plan de pagos
- Se sacaron las tres tarjetas de estrategia: mostraban el interés del mes y la tabla el interés total hasta saldar. La estrategia se elige desde la tabla comparativa y la explicación queda debajo.

## 3. Presupuesto
- Alertas por categoría en una línea.
- Las tarjetas se ordenan por cercanía al límite (la más cerca primero).

## 4. Cuentas
- Texto del saldo negativo más corto.
- "Conciliar saldo" es un enlace chico. La fecha de conciliación solo aparece si la cuenta ya fue conciliada.

## 5. Compartidos
- "Cómo funciona" aparece abierto solo cuando hay pocos gastos. Si no, cerrado con "Ver".

## 6. Proyección › ¿Me lo puedo permitir?
- Sin importe cargado se ven solo el formulario y el mensaje de Bolsi. Cuota mensual, libre del mes, peor mes, barra de % y total aparecen recién cuando hay importe.

## 7. Celular (< 760 px)
- **Movimientos**: sin botones de editar y borrar en la fila (cortaban el nombre). Se toca la fila para abrir el detalle, que tiene editar y eliminar. En escritorio no cambia.
- **Perfil**: las 4 pestañas se acomodan en dos filas (antes "Carga automática" quedaba fuera de pantalla). En Invitaciones, la etiqueta Pendiente/Se unió va al lado del nombre.
- **Registro inicial › Gastos fijos**: cada fila pasa a dos líneas: nombre arriba, monto + día + quitar abajo a la derecha.

## 8. Ayuda
- "¿Qué estrategia me conviene?" usa los nombres de la app: Evitar intereses, Avalancha, Bola de nieve.

---

## v14 → v15

Objetivo: que alguien que entra por primera vez la entienda sin explicación.

## 1. Menú: de 12 secciones a 5
| Sección | Contiene (pestañas) |
|---|---|
| **Inicio** | — |
| **Movimientos** | — |
| **Pagos** | Qué pagar (ex Plan de pagos) · Tarjetas y deudas · Vencimientos |
| **Planificar** | Presupuesto · Proyección · Metas de ahorro |
| **Más** | Cuentas · Inversiones · Gastos compartidos · Análisis (ex Reportes) |

- Todo lo relacionado con pagar queda en **Pagos**: el plan, "¿Qué pago primero si no me alcanza?", las tarjetas, los préstamos y el calendario.
- **Mobile**: barra con Inicio · Movimientos · + · Pagos · Más. "Más" abre una hoja con Planificar y Más agrupados.

## 2. Inicio: tres preguntas
1. **¿Cuánto me queda?** Un solo número protagonista (en v16 pasó a "Te queda a fin de mes", ver arriba), con lo que entró y lo que gastaste debajo, más la proyección y el gráfico. Se sacó "vs. mes anterior".
2. **¿Qué tengo que pagar?** "Qué tenés que pagar": total pendiente del mes y los próximos 5 pagos (tarjetas con el monto sugerido del plan, préstamos y gastos fijos), con logo y cuándo vence. Lleva a Pagos.
3. **¿En qué gasté?** "En qué gastaste" (dona por categoría) y "Últimos movimientos".

Siguen arriba, solo cuando aplican: aviso de gastos detectados, Bolsi notó y el banner de "no alcanza".

**Siguen en Inicio**, debajo de "¿Cuánto me queda?": el carrusel **Mis tarjetas** con el estado del resumen y **Dólar hoy** al lado (en mobile, apilados). Orden: Cuánto me queda → Mis tarjetas | Dólar hoy → Qué tenés que pagar | En qué gastaste → Últimos movimientos.

**Se sacaron de Inicio**: Mis números (repetía datos) y la pestaña Próximos (la reemplaza "Qué tenés que pagar").

---

## v13 → v14

El prototipo es `prototipo/Albolsillo.dc.html` (v14). Esta versión no agrega funciones: estandariza el diseño. Los valores están en **`SISTEMA_DE_DISENO.md`**, que es la referencia para implementar.

- **Tipografía**: de 22 tamaños a 7 (11 · 12 · 14 · 16 · 20 · 24 · 28, más 40/48 y el saldo principal). Pesos 400 a 700; se sacó el 800.
- **Radios**: de 20 valores a 5 (4 · 8 · 12 · 16 · 24, más el redondo).
- **Espaciado**: escala 2 · 4 · 6 · 8 · 12 · 16 · 24. Las tarjetas llevan 20px de relleno.
- **Controles**: alturas 32 · 36 · 40 · 44 · 48.
- **Texto tenue**: los textos de 12–13px pasan de `--dim` a `--mut` para que se lean. `--dim` queda para texto grande e íconos.
- **Bordes y sombras**: las tarjetas usan `--line2`. Un solo brillo de acento.
- **Plan de pagos**: "Para tarjetas este mes" en $ 0 ya no se muestra en rojo. Es gris si es 0 y ámbar si no cubre los mínimos.
- Se corrigió un scroll horizontal en anchos intermedios.

---

## v11 → v13

El prototipo es `prototipo/Albolsillo.dc.html` (v13). Con `?demo=1&still=1` se ve sin la animación del saldo, como en las capturas. El asistente con IA (v12) quedó en pausa y no está incluido.

## 0. Modo claro por defecto
La app abre en modo claro. El oscuro sigue disponible en el menú y en Perfil, y la elección se guarda.

## 0b. ¿Qué pago primero si no me alcanza? (Plan de pagos)
Sección nueva arriba de las estrategias de tarjetas. Demo: `?demo=1&screen=tight`.
- **Cuándo aparece**: se abre sola si la plata del mes no cubre lo importante. Si alcanza, queda cerrada con el botón "Probar con menos plata".
- **Monto**: "¿Cuánto tenés para pagar?" arranca con lo que calcula la app (`disponible + fijos pendientes − pagos de tarjeta ya hechos`) y se puede editar. "Usar lo que calcula la app" vuelve al valor calculado.
- **Lo importante del mes**: todo lo pendiente menos las suscripciones y lo que exceda el mínimo de las tarjetas.
- **Orden de prioridad** (dentro de cada nivel, por fecha de vencimiento):
  1. Vivienda: alquiler y expensas (`cat: alquiler`).
  2. Servicios básicos: luz, gas y agua (`cat: servicios` y el nombre coincide con luz/gas/agua o las empresas).
  3. Deuda: cuotas de préstamos y mínimos de tarjetas.
  4. Monotributo y autónomos.
  5. Otros servicios (internet, telefonía) e impuestos con recargo bajo (ABL, patente).
  6. Suscripciones.
  7. Lo que excede el mínimo de las tarjetas, de mayor a menor TNA. Es el único ítem que se paga en forma parcial.
- **Reparto**: se cubre cada ítem completo en ese orden. Si un ítem de nivel 1 a 3 no entra, no se pagan los de niveles más bajos y el sobrante se muestra como "Guardalos: con $ X más cubrís…".
- **Pagá, en este orden**: número, nombre, nivel y vencimiento.
- **Posponé o negociá**: cada ítem explica qué pasa si no se paga (punitorios, segundo vencimiento, central de deudores del BCRA, obra social). Las suscripciones tienen "Pausar este mes", que las marca como pagadas con `paused: true`.
- **Para achicar la diferencia**: hasta 4 sugerencias con montos (recortar del presupuesto variable que queda, usar ahorros, pedir refinanciación al banco, pausar suscripciones).
- **En Inicio**: si no alcanza, el banner rojo reemplaza al anterior ("no alcanza para los mínimos"). Usa el mismo monto que esta sección ("Te faltan $ X para cubrir lo importante. Mirá qué pagar primero.") y lleva a Plan de pagos. En Plan de pagos el banner viejo se oculta.
- Para el backend: la clasificación por nivel conviene guardarla en cada gasto fijo (`priority`), con el valor por defecto que sale de la categoría, para que el usuario lo pueda cambiar.

## 1. Bolsi notó (Inicio)
Una franja debajo del saldo, solo en el mes actual, con hasta 3 avisos calculados con reglas. No usa IA ni tiene costo. Cada aviso lleva a su pantalla; la X los oculta hasta que se recarga la app.
- **Te vas a pasar de tus ingresos**: la proyección de gasto a fin de mes supera los ingresos. Lleva a Presupuesto.
- **Presupuesto al 80% o más**: la categoría variable más comprometida. Si no hay ninguna, muestra la categoría variable que más subió contra el mes anterior, comparada a la misma altura del mes, y lleva a Movimientos filtrado por esa categoría.
- **Posibles duplicados**: cuántos hay en el mes. Lleva a Movimientos.
- **Vencimiento cercano**: lo próximo sin pagar en los siguientes 5 días. Lleva a Vencimientos.

## 2. Duplicados con tolerancia
- Regla: mismo **tipo, descripción (sin distinguir mayúsculas), monto y moneda**, con **0 o 1 día** de diferencia. Se marca el más nuevo y no se tienen en cuenta las cuotas.
- La pastilla "¿Duplicado? Eliminar" ahora aparece también en **Movimientos**, además de Recientes. Borra con Deshacer.
- Conviene que el backend use la misma regla y la exponga como `possibleDuplicateOf` en la transacción.

## 3. Alertas de presupuesto
- **Al guardar un gasto** que hace cruzar el 80% del límite de una categoría variable: toast "Llevás el 86% del presupuesto de Ropa. Quedan $ X". Al pasar el 100% sigue el aviso de siempre.
- **En Presupuesto**: un banner por cada categoría variable al 80% o más (ámbar) o pasada (rojo), arriba de la grilla.
- Las categorías **fijas** (alquiler, servicios) no avisan, porque llegan al 100% siempre.
- Para push o mail: disparar una sola vez por categoría y mes, cuando se cruza el 80% y cuando se cruza el 100%.

## 4. Mail: resumen del mes
`prototipo/emails/resumen-mensual.html`, también visible en `Albolsillo Mails.dc.html`.
- Se envía el día 1 a las 9.
- Contenido: libre del mes como título; ingresos, gastos y libre; las 4 categorías principales más "otras" con la variación contra el mes anterior; presupuestos al 80% o más; lo que vence en el mes que empieza.
- Misma plantilla y modo oscuro que el resumen diario. Se desactiva en Configurar avisos.

## 5. Accesibilidad
- **Contraste**: `--dim` sube en todos los temas para llegar a 4.5:1 sobre el fondo. Antes estaba en ~3.5:1.
- **Foco visible**: borde de 2px en el color de acento con `:focus-visible` en botones, links y filas.
- **Filas de movimientos** (Inicio y Movimientos): `role="button"`, con foco y apertura con Enter o Espacio.
- **Gráfico de Inicio**: `role="img"` con un texto que resume gastado, proyección e ingresos.
- **Carrusel de tarjetas**: región con nombre ("Mis tarjetas") y puntos con `aria-label`.
- **Barra del resumen**: `role="progressbar"` con el texto "$ X de $ Y".

## Pendiente de revisar
- La vista en **modo claro** y en **mobile (375px)** de lo nuevo de v11 a v13 no tiene capturas. Se puede revisar en el prototipo.

## Archivos
- `prototipo/Albolsillo.dc.html` (v13), `prototipo/Albolsillo Mails.dc.html`, `prototipo/emails/resumen-mensual.html`
- `capturas/01-inicio.png`, `02-movimientos.png` y `06-presupuesto.png` actualizadas.

## v9 → v11

El prototipo actualizado es `prototipo/Albolsillo.dc.html` (v11). Ver una pantalla puntual: `prototipo/Albolsillo.dc.html?demo=1&view=<vista>&screen=<id>`. Agregando `&theme=light` se ve en modo claro y con `&empty=1`, sin datos.

## 1. Proyección y simulador (vista nueva, `view=proj`)
En Planificar › Proyección.
- **¿Me lo puedo permitir?**: monto, descripción opcional, cuotas (1 a 18) y recargo total en %. Muestra la cuota mensual, lo que queda libre este mes y el peor mes. Una barra indica cuánto del libre del mes se come la cuota.
- El veredicto usa a Bolsi en tres estados: entra, ajustado o no entra. También puede sugerir algo.
- **La hice: cargar la compra** abre Nuevo movimiento ya completo, con la tarjeta y las cuotas.
- **Lo que te queda libre cada mes**: 12 barras con y sin la compra. Las barras rojas hacia abajo son meses en negativo y el punto verde marca el mes en que termina una cuota. Al tocar un mes se abre su detalle.
- **Detalle del mes proyectado**: ingresos, fijos, cuotas y la compra simulada, el libre que queda y las cuotas que terminan ese mes.

## 2. Inicio: gráfico del mes con proyección
- El gráfico principal pasa de mostrar el gasto diario al **gasto acumulado** del mes, con el mes anterior más tenue como referencia.
- **Línea de ingresos**: horizontal y punteada, con la etiqueta "Ingresos $ X" a la izquierda.
- **Proyección** (solo en el mes actual, si hay gastos): una línea punteada va desde hoy hasta el último día. El monto final aparece en el extremo derecho.
- **Frase arriba del gráfico**: "Si seguís así, terminás el mes gastando $ X", seguida de "te quedarían $ Y" en verde o "$ Z más que tus ingresos" en rojo. Si no hay ingresos cargados dice "cargá tus ingresos para compararlo".
- Eje: primer día, "Hoy · N" y último día. La leyenda muestra Gastado, Proyección, mes anterior e Ingresos.
- **Fórmula**:
  ```
  proyección = gastado_hasta_hoy
             + fijos_pendientes_del_mes
             + (gasto_variable_hasta_hoy / día_de_hoy) × días_restantes
  ```
  Las categorías variables son las `kind: var`. Se calcula en el cliente con datos que ya trae `/me/bootstrap`.

## 3. Inicio: Mis tarjetas
- **Estado del resumen**, debajo de la tarjeta activa del carrusel. Reemplaza las 4 pastillas anteriores, que se contradecían:
  - cierre y vencimiento, y la etiqueta del plan (Mínimo cubierto, Total, etc.);
  - "Pagaste $ X de $ Y" con una barra de progreso. Una marca vertical indica el **mínimo**;
  - el mínimo, y "Falta $ Z" o "Resumen pagado".
- **Con una sola tarjeta** (en desktop): el estado se muestra al lado de la tarjeta, con el botón **Registrar pago**. No hay flechas ni puntos.
- **Flechas** del carrusel: solo en desktop y con 2 tarjetas o más. En mobile se desliza.
- **Sin tarjetas**: un recuadro punteado "Agregar tarjeta" del tamaño de una tarjeta, que abre el alta.

## 4. Inicio: nuevo orden
- Fila 1: Mis tarjetas | Dólar hoy + Qué pagar este mes.
- Fila 2: Recientes / Próximos | Distribución del gasto + Mis números.
- En mobile se apila en ese mismo orden.
- El aviso "El dinero libre no alcanza para cubrir los mínimos" sube y queda antes de las tarjetas.
- Distribución del gasto usa el mismo estilo de tarjeta que el resto.

## 5. Mis números: Próximo vencimiento
Reemplaza "A pagar en tarjetas", que repetía "Qué pagar este mes". Muestra el monto del próximo vencimiento sin pagar y debajo "Nombre · cuándo vence". Lleva a Vencimientos. Si no queda ninguno, dice "Todo al día".

## 6. Posibles duplicados en Recientes
- Si dos movimientos tienen la **misma fecha, descripción (sin distinguir mayúsculas), monto y moneda**, el segundo muestra la pastilla ámbar "¿Duplicado? Eliminar".
- Al tocarla se borra ese movimiento, con Deshacer (`POST /transactions/bulk-delete`).
- No se borra nada solo, porque puede haber dos compras iguales hechas a propósito.
- Conviene usar la misma regla que en Gastos detectados. Si el backend tiene una tolerancia propia, por ejemplo ±1 día, se aplica en los dos lados.

## 7. Tarjetas y deudas: Agregar tarjeta
El botón "Agregar tarjeta" sale del encabezado y pasa a ser un **recuadro punteado al final de la grilla** de tarjetas. En el encabezado queda solo "Importar resumen".

## Archivos modificados
- `prototipo/Albolsillo.dc.html` (v11)
- `CAMBIOS.md` y `README.md` (Inicio, Proyección)
- `capturas/`: `01-inicio.png` se quitó porque mostraba el Inicio anterior. Para ver el nuevo, abrir el prototipo con `?demo=1`.

## v7 → v9

Este archivo resume lo nuevo. El detalle está en README, API y MODELO_DE_DATOS; el prototipo actualizado es `prototipo/Albolsillo.dc.html`, y en `prototipo/Albolsillo Mapa.dc.html` están todas las pantallas.

Ver una pantalla puntual: `prototipo/Albolsillo.dc.html?demo=1&screen=<id>` (los ids figuran abajo).

### 1. Carga automática de gastos
- **Fuentes** (`screen=sources`): reenvío de mails, compartir comprobante, importar resumen y "Notificaciones: Próximamente en Android".
- **Reenvío de mails** (`screen=forward`): casilla única de Gmail que se lee por IMAP con contraseña de aplicación. Cada usuario tiene su dirección `+código`. Sin OAuth y sin auditoría.
- **Gastos detectados** (`screen=detected`): bandeja para confirmar. Nada se suma sin confirmar. Marca posibles duplicados. Aviso en Inicio y en la campana.
- **Categorías aprendidas**: al cambiar una categoría en la bandeja se guarda una regla por comercio.
- **Push** cuando llegan gastos detectados.
- README › Carga automática / Categorías aprendidas / Avisos. API › Carga automática / Categorías aprendidas / Notificaciones push. Modelo › expense_sources, detected_expenses, merchant_rules, push_subscriptions.

### 2. Bancos y billeteras
- **Logos** en Cuentas, en "Pagado con" y en los gastos detectados.
- **Selector con buscador** al crear una cuenta: 38 bancos y 21 billeteras (lista `AR_ENTITIES` en el prototipo).
- Logos guardados en `prototipo/assets/logos/` (83). Algunos chicos se ven borrosos: ver README › Logos.

### 3. Pagos de tarjeta
- **Registrar pago** (`view=plan&screen=cardpay`): se elige Recomendado, Mínimo o Total, y la cuenta de origen.
- Crea una transacción `card_payment` que **no** cuenta como gasto. Resta de la cuenta y suma a `cycle_paid`.
- El plan se recalcula con lo ya pagado.
- Cada tarjeta muestra las compras nuevas del ciclo.
- **Cargar resumen nuevo** (`view=debts&screen=stmt`) cierra el ciclo: lo pagado vuelve a cero y las cuotas avanzan.
- README › Pagos de tarjeta. API › Pagos de tarjeta. Modelo › Cambios por pagos de tarjeta.

### 3. bis Tarjetas e ingresos
- **Agregar / editar / eliminar tarjetas** desde Tarjetas y deudas (`view=debts&screen=card`).
- **Configuración inicial**: sueldo y otros ingresos con selector $ / US$ (`screen=ob0`).

### 3a. Compras con tarjeta
- Las tarjetas aparecen en su propio grupo en "Pagado con" (`screen=cardbuy`), con selector de cuotas.
- Cuenta como gasto (la cuota del mes si es en cuotas). No toca cuentas ni el saldo del resumen vigente.
- Cada resumen nuevo suma sola la cuota siguiente como gasto.
- README › Compras con tarjeta. API › Compras con tarjeta. Modelo › card_installments.

- **Dólares**: saldo en US$ por tarjeta, compras en US$ en un pago, pago en Pesos o Dólares, resumen con saldo en dólares.
- **Borrar compra en cuotas**: borrar la cuota 1 cancela las que faltan.

### 3b. Préstamos (módulo nuevo)
- Agregar, editar y eliminar (`view=debts&screen=loan`).
- Pagar cuota (`view=debts&screen=loanpay`): gasto en Préstamos, resta de la cuenta, avanza la cuota y baja el saldo.
- Estados por préstamo. La cuota vuelve a quedar pendiente con el mes nuevo.
- README › Préstamos. API › Préstamos. Modelo › loans.

### 4. Eliminar movimientos
- Tachito en cada fila.
- Modo **Seleccionar** (`view=mov&screen=select`).
- **Deshacer** durante 6 s. Borrado lógico con `deleted_at`.
- API › Borrado con deshacer.

### 5. Ayuda y recorrido guiado
- **Ayuda** (`screen=help`), desde el botón ? del encabezado: 6 temas con buscador. Los textos están en `HELP`.
- **Recorrido guiado** (`screen=tour&step=0..6`): 7 pasos que resaltan elementos marcados con `data-tour`.
  - Arranca solo al terminar la configuración inicial.
  - Se guarda `users.tour_done_at`.

### 6. Acceso por invitación
- El registro pide un código `XXXX-XXXX` (`screen=invite`). El link `/registro?invite=CÓDIGO` lo completa solo.
- **Perfil › Invitaciones**: 5 por usuario. Vencen a los 14 días.
- API › Invitaciones. Modelo › invites.

### 7. Términos y privacidad
- Hoja con dos pestañas (`screen=terms`, `screen=privacy`). Se abre desde el registro y desde Perfil.
- README › Términos y privacidad lista lo que el backend tiene que cumplir para que el texto sea cierto.

### 8. App instalable (PWA)
- Archivos nuevos en `prototipo/`:
  - `manifest.webmanifest`, con `share_target` para recibir comprobantes compartidos;
  - `sw.js`, de referencia (app shell, recepción de lo compartido, push);
  - íconos `assets/brand/icon-180.png`, `icon-192.png`, `icon-512.png` e `icon-maskable-512.png`.
- Requiere HTTPS y que el manifest y `sw.js` estén en la raíz.

### 9. Ajustes de UI
- Las hojas (modales) mantienen el encabezado con el botón de cerrar fijo al hacer scroll, y su contenido ya no se aplasta.
- Botón **Ayuda** en el encabezado, junto a Alertas.

### 10. Capturas
- `capturas/`: 28 pantallas en PNG (escritorio, datos de ejemplo) con un índice en `capturas/LEEME.md`.

### Archivos modificados o nuevos
- `prototipo/Albolsillo.dc.html` (v9), `prototipo/Albolsillo Mapa.dc.html`
- `prototipo/manifest.webmanifest`, `prototipo/sw.js`, `prototipo/assets/brand/icon-*.png`, `prototipo/assets/logos/*.png`
- `README.md`, `API.md`, `MODELO_DE_DATOS.md`
- `CAMBIOS.md` (este archivo)
