# Sistema de diseño · Albolsillo (v14)

Fuente de verdad para implementar. Los valores están aplicados en `prototipo/Albolsillo.dc.html`. Conviene pasarlos a variables CSS o a `tailwind.config` y no usar valores sueltos.

## Color
Los temas y paletas ya están como variables en el `<style>` del prototipo (`[data-theme]`, `[data-palette]`). Usar siempre la variable, nunca el hex.

| Variable | Uso |
|---|---|
| `--bg` | Fondo de la app |
| `--panel` | Tarjetas |
| `--elev` | Superficies internas: inputs, filas destacadas, recuadros dentro de una tarjeta |
| `--hover` / `--sel` | Hover y seleccionado |
| `--line2` | Borde de tarjetas, inputs y botones secundarios |
| `--line` | Divisores entre filas |
| `--fg` | Texto principal |
| `--mut` | Texto secundario y leyendas (contraste ≥ 4.5:1) |
| `--dim` | Solo para texto ≥ 14px, placeholders e íconos decorativos. **Nunca en texto de 12px.** |
| `--acc` / `--onacc` | Acción principal y su texto |
| `--pos` | Positivo, al día, ahorro |
| `--amb` | Atención: cerca del límite, posible duplicado |
| `--red` | Error, faltante, vencido |

Fondos tintados: `color-mix(in oklch, var(--x) 10–16%, var(--panel))`. Bordes tintados: `color-mix(in oklch, var(--x) 40%, transparent)`.

## Tipografía
Inter. Montos con `font-variant-numeric: tabular-nums` cuando van en columna.

| Token | Tamaño | Peso | Uso |
|---|---|---|---|
| `micro` | 11px | 600 | Badges, contadores, rótulos en mayúscula (`letter-spacing:.06em`) |
| `caption` | 12px | 400–500 | Leyendas, fechas, ejes. Color `--mut` |
| `body` | 14px | 400–500 | Texto general, filas, botones |
| `title-sm` | 16px | 600 | Título de tarjeta, nombre en filas destacadas |
| `title` | 20px | 600–700 | Título de sección |
| `num-md` | 24px | 700 | Montos en tarjetas de KPI |
| `num-lg` | 28px | 700 | Montos destacados (`letter-spacing:-0.02em`) |
| `num-xl` | 40 / 48px | 700 | Montos de encabezado de pantalla |
| `hero` | `clamp(44px, 7vw, 76px)` | 700 | Saldo principal de Inicio (`letter-spacing:-0.035em`) |

Pesos permitidos: 400, 500, 600, 700.

## Íconos
Material Symbols Rounded, peso 400. Tamaños: 16 (en chips), 18 (en filas), 20 (en botones), 24 (en encabezados). Los íconos sí pueden usar 18, 22 y otros tamaños intermedios para alinearse ópticamente.

## Espaciado
Escala: **2 · 4 · 6 · 8 · 12 · 16 · 24 · 32**.
- Entre ícono y texto: 6–8.
- Entre elementos de una fila o un grupo: 8–12.
- Entre bloques dentro de una tarjeta: 16.
- Entre tarjetas: 16. Entre secciones grandes: 24.
- Relleno de tarjeta: **20px** (16px en mobile). Filas de lista: `12px 16px`.

## Radios
| Token | Valor | Uso |
|---|---|---|
| `r-xs` | 4px | Barras de progreso, marcas de gráfico |
| `r-sm` | 8px | Chips cuadrados, íconos en caja chica, tooltips |
| `r-md` | 12px | Inputs, filas, botones cuadrados, recuadros internos |
| `r-lg` | 16px | Tarjetas internas, avisos, banners |
| `r-xl` | 24px | Tarjetas principales, modales, paneles, tarjeta de crédito |
| `r-full` | 999px / 50% | Botones, pastillas, avatares |

## Controles
Alturas: **32** (chico: chips, acciones en filas), **36** (botón de ícono), **40** (estándar), **44** (inputs y botones en mobile, mínimo táctil), **48** (acción principal de un formulario). El FAB mide 56.

Botones:
- **Primario**: fondo `--acc`, texto `--onacc`, peso 600, sin borde.
- **Secundario**: fondo `--panel` o transparente, borde `1px --line2`, texto `--fg`. Hover: borde `--acc`.
- **Fantasma**: sin fondo ni borde, texto `--mut`. Hover: fondo `--hover`, texto `--fg`.
- **Peligro**: como el primario, con `--red`.

Foco: `outline: 2px solid var(--acc); outline-offset: 2px` con `:focus-visible`.

## Superficies y sombras
- **Tarjeta**: `--panel`, borde `1px --line2`, radio 24, `box-shadow: var(--cardsh)`, `backdrop-filter: blur(20px)`.
- **Recuadro interno**: `--elev`, sin borde, radio 12–16.
- **Modal / panel lateral**: radio 24 (26 arriba en hoja mobile), `box-shadow: var(--shadow)`.
- **Brillo de acento** (FAB, botón principal destacado): `0 12px 30px -10px var(--acc)`. Es el único.

## Movimiento
- Entrada de bloques: `fadeUp .6s cubic-bezier(.2,.8,.2,1)`, escalonado cada 80ms.
- Modales: `popIn .28s` con la misma curva.
- Hover y estados: `transition .15–.2s`.
- Respetar `prefers-reduced-motion`.
