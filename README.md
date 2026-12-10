# 🇨🇴🎉🇧🇷 Juegos en tiempo real · Spanish Languages Club

**Fiesta de Despedida 2026 · Jala University**
Anfitriones: **Nataly Gaviria** y **José Carranza** (Colombia 🇨🇴), con nuestros amigos de Brasil 🇧🇷 que están aprendiendo español.

Cada persona juega en **su propio celular o computador** (su propia pantalla): crea su usuario, entra a la misma sala y todos juegan en tiempo real mientras charlan en español.

## Juegos
| | Juego | Cómo se juega |
|---|---|---|
| 🎱 | **Bingo** | El anfitrión "canta" una palabra en español (con voz). Cada jugador marca el dibujo en su cartón. Línea completa = ¡BINGO! |
| 🛒 | **La Tienda** | Cada jugador recibe una lista ("dos arepas, un queso…") y un presupuesto. Los precios están escritos en palabras (pesos colombianos). Compra exactamente la lista y escribe el total. |
| ✋ | **Stop** | Sale una letra. Escribe una palabra por categoría (nombre, país, animal…). Quien termina primero grita ¡STOP! El anfitrión revisa y se calculan los puntos (100 única, 50 repetida). |
| 🎭 | **Escena de telenovela** | Cada uno recibe un papel dramático y dos frases secretas. ¡Actúen la escena (en voz alta o en el chat) y voten por la mejor actuación! |
| 💬 | **Charla** | Chat en vivo, frases rápidas, reacciones, temas de conversación y "falsos amigos" portugués ↔ español. |

El anfitrión (quien crea la sala) elige los juegos, puede dar ⭐ +50 puntos a quien hable bien y pasar el rol de anfitrión a otra persona 🎙️.

## ¿Cómo funciona? (sin login, sin servidor)
- **Página:** GitHub Pages sirve la carpeta [`docs/`](docs).
- **Tiempo real:** Supabase Realtime (canales de mensajes + presencia). No usa tablas ni base de datos.
- **Sin cuentas:** cada persona solo escribe su nombre y el código de la sala.
- **El "motor" del juego** corre en el navegador de quien crea la sala. Si esa persona recarga la página, la partida sigue. Si se desconecta, otro jugador toma el control automáticamente con la última copia del estado.
- 💡 Quien crea la sala, ojalá desde un computador y con la pestaña abierta durante el juego.

## Jugar
👉 **https://jdswe.github.io/spanish-club-juegos/**

## Probar en tu computador
```bash
python3 -m http.server 3000 --directory docs
```
Abre http://localhost:3000

## Personalizar
Todas las palabras, productos, precios, categorías, papeles de telenovela y temas de charla están en [`docs/data.js`](docs/data.js).

## ¿Cuántas personas aguanta?

Se probó con 120 jugadores a la vez (Bingo, Tienda, Stop, Telenovela y cambio de anfitrión) en el plan **gratis** de Supabase: entran en 1–2 s y el estado llega en paquetes cada ~2 s.

- **Plan gratis**: hasta ~150 personas (Supabase permite 200 conexiones y 100 mensajes por segundo).
- **Más de 180 personas**: hace falta el plan **Pro** de Supabase (10.000 conexiones). La app lo detecta y manda paquetes más seguido.
- Para ajustar el ritmo, cambia `BUDGET_FREE` / `BUDGET_PRO` en `docs/net.js`.
