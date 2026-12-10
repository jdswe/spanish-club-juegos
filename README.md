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

## Probar en tu computador
```bash
npm install
npm start
```
Abre http://localhost:3000

## Publicarlo gratis para jugar con todos (Render)
1. Sube este proyecto a GitHub.
2. Entra a https://render.com → **New → Blueprint** (o **Web Service**) y elige este repositorio.
3. Render usa `render.yaml`: `npm install` y `npm start`. En 2–3 minutos te da un enlace tipo `https://spanish-club-juegos.onrender.com`.
4. Comparte el enlace. El anfitrión crea la sala y usa el botón **🔗 Invitar**.

> El plan gratuito de Render "se duerme" si nadie lo usa: ábrelo unos minutos antes del evento para despertarlo.

## Personalizar
Todas las palabras, productos, precios, categorías, papeles de telenovela y temas de charla están en [`data.js`](data.js).
