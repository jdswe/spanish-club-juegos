# 🇨🇴🎉🇧🇷 Juegos en tiempo real · Spanish Languages Club

**Fiesta de Despedida 2026 · Jala University**
Anfitriones: **Nataly Gaviria** y **José Carranza** (Colombia 🇨🇴), con nuestros amigos de Brasil 🇧🇷 que están aprendiendo español.

Cada persona juega en **su propio celular o computador** (su propia pantalla): crea su usuario, entra a la misma sala y todos juegan en tiempo real mientras charlan en español.

## Juegos
| | Juego | Cómo se juega |
|---|---|---|
| 🎱 | **Bingo** | El anfitrión "canta" una palabra en español (con voz). Cada jugador marca el dibujo en su cartón. Línea completa = ¡BINGO! |
| 🛒 | **La Tienda** | Cada jugador recibe una lista ("dos arepas, un queso…") y un presupuesto. Los precios están escritos en palabras (pesos colombianos). Compra exactamente la lista y escribe el total. |
| ✋ | **Stop** | Sale una letra. Escribe una palabra por categoría: nombre, apellido, ciudad, país, color, fruta y cosa (con su nombre en portugués al lado). La letra sale al azar o la elige el anfitrión. Quien termina primero grita ¡STOP! Se calculan los puntos (100 única, 50 repetida). |
| 🎭 | **Escena de telenovela** | Cada uno recibe un papel dramático y dos frases secretas. ¡Actúen la escena (en voz alta o en el chat) y voten por la mejor actuación! |
| 💬 | **Charla** | Chat en vivo, frases rápidas, reacciones, temas de conversación y "falsos amigos" portugués ↔ español. |

El anfitrión (quien crea la sala) elige los juegos y, antes de empezar, cuántas rondas, el tiempo y cuántos ganadores; también puede dar ⭐ +50 puntos a quien hable bien y pasar el rol de anfitrión a otra persona 🎙️.

## Capturas
| Portada: avatar, nombre y código | Salón: QR y código para entrar |
|---|---|
| ![Portada](capturas/1-portada.jpg) | ![Salón](capturas/2-salon.jpg) |
| **Stop con categorías en portugués** | **Podio al final del juego** |
| ![Stop](capturas/4-stop.jpg) | ![Podio](capturas/5-podio.jpg) |

<p align="center"><img src="capturas/3-bingo-celular.jpg" alt="Bingo en el celular" width="300"><br><em>El cartón del Bingo en el celular</em></p>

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

Funciona con el plan **gratis** de Supabase, en un proyecto propio (`spanish-club-juegos`, São Paulo) separado de cualquier otro. Se probó con **180 jugadores a la vez** (Bingo, Stop, Tienda) y con 120 en todos los juegos, incluyendo que se caiga el anfitrión.

- Máximo: **200 dispositivos conectados** (límite del plan gratis de Supabase). Si hay más estudiantes, que jueguen en parejas desde un celular.
- Con mucha gente, lo que pasa en el juego tarda 1–3 s en verse en cada celular (la app manda todo en paquetes para no pasarse del límite de 100 mensajes por segundo).
- El ritmo se ajusta con `BUDGET` en `docs/net.js`.
