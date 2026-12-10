(function (root) {
// Contenido en español para los juegos. Edita libremente estas listas.

// ---------- BINGO: palabras que se "cantan" (el cartón muestra el emoji) ----------
const BINGO_WORDS = [
  { es: 'la manzana', emoji: '🍎' }, { es: 'el banano', emoji: '🍌' }, { es: 'la piña', emoji: '🍍' },
  { es: 'las uvas', emoji: '🍇' }, { es: 'la fresa', emoji: '🍓' }, { es: 'el aguacate', emoji: '🥑' },
  { es: 'el café', emoji: '☕' }, { es: 'la arepa', emoji: '🫓' }, { es: 'el queso', emoji: '🧀' },
  { es: 'el pan', emoji: '🍞' }, { es: 'el huevo', emoji: '🥚' }, { es: 'el maíz', emoji: '🌽' },
  { es: 'el perro', emoji: '🐶' }, { es: 'el gato', emoji: '🐱' }, { es: 'el caballo', emoji: '🐴' },
  { es: 'la vaca', emoji: '🐮' }, { es: 'el pájaro', emoji: '🐦' }, { es: 'el pez', emoji: '🐟' },
  { es: 'la mariposa', emoji: '🦋' }, { es: 'la tortuga', emoji: '🐢' }, { es: 'el mono', emoji: '🐒' },
  { es: 'el sol', emoji: '☀️' }, { es: 'la luna', emoji: '🌙' }, { es: 'la estrella', emoji: '⭐' },
  { es: 'la lluvia', emoji: '🌧️' }, { es: 'la montaña', emoji: '⛰️' }, { es: 'la playa', emoji: '🏖️' },
  { es: 'el árbol', emoji: '🌳' }, { es: 'la flor', emoji: '🌸' }, { es: 'el fuego', emoji: '🔥' },
  { es: 'la casa', emoji: '🏠' }, { es: 'el carro', emoji: '🚗' }, { es: 'el bus', emoji: '🚌' },
  { es: 'el avión', emoji: '✈️' }, { es: 'la bicicleta', emoji: '🚲' }, { es: 'el barco', emoji: '⛵' },
  { es: 'el libro', emoji: '📖' }, { es: 'el lápiz', emoji: '✏️' }, { es: 'el reloj', emoji: '⏰' },
  { es: 'el teléfono', emoji: '📱' }, { es: 'la computadora', emoji: '💻' }, { es: 'la llave', emoji: '🔑' },
  { es: 'el sombrero', emoji: '👒' }, { es: 'los zapatos', emoji: '👟' }, { es: 'la camisa', emoji: '👕' },
  { es: 'las gafas', emoji: '👓' }, { es: 'el regalo', emoji: '🎁' }, { es: 'la pelota', emoji: '⚽' },
  { es: 'la guitarra', emoji: '🎸' }, { es: 'el tambor', emoji: '🥁' }, { es: 'la fiesta', emoji: '🎉' },
  { es: 'el corazón', emoji: '❤️' }, { es: 'la mano', emoji: '✋' }, { es: 'el ojo', emoji: '👁️' },
  { es: 'la boca', emoji: '👄' }, { es: 'el médico', emoji: '🧑‍⚕️' }, { es: 'el profesor', emoji: '🧑‍🏫' },
  { es: 'la bandera', emoji: '🇨🇴' }, { es: 'el dinero', emoji: '💵' }, { es: 'la torta', emoji: '🎂' },
  // 🇧🇷 un toque de Brasil
  { es: 'el carnaval', emoji: '🎭' }, { es: 'la samba', emoji: '💃' }, { es: 'el gol', emoji: '🥅' },
  { es: 'la piñata', emoji: '🪅' }, { es: 'el coco', emoji: '🥥' }, { es: 'la ola', emoji: '🌊' },
  { es: 'el mango', emoji: '🥭' }, { es: 'la palmera', emoji: '🌴' }, { es: 'el loro', emoji: '🦜' },
];

// ---------- LA TIENDA: productos con precio en pesos colombianos ----------
// g = género del sustantivo (para "un" / "una"); one = singular, many = plural
const SHOP_ITEMS = [
  { id: 'huevo', emoji: '🥚', one: 'huevo', many: 'huevos', g: 'm', price: 600 },
  { id: 'arepa', emoji: '🫓', one: 'arepa', many: 'arepas', g: 'f', price: 1500 },
  { id: 'pan', emoji: '🥖', one: 'pan', many: 'panes', g: 'm', price: 800 },
  { id: 'leche', emoji: '🥛', one: 'bolsa de leche', many: 'bolsas de leche', g: 'f', price: 4200 },
  { id: 'queso', emoji: '🧀', one: 'queso', many: 'quesos', g: 'm', price: 7500 },
  { id: 'cafe', emoji: '☕', one: 'paquete de café', many: 'paquetes de café', g: 'm', price: 12300 },
  { id: 'banano', emoji: '🍌', one: 'banano', many: 'bananos', g: 'm', price: 350 },
  { id: 'manzana', emoji: '🍎', one: 'manzana', many: 'manzanas', g: 'f', price: 1800 },
  { id: 'pina', emoji: '🍍', one: 'piña', many: 'piñas', g: 'f', price: 5600 },
  { id: 'aguacate', emoji: '🥑', one: 'aguacate', many: 'aguacates', g: 'm', price: 2900 },
  { id: 'tomate', emoji: '🍅', one: 'tomate', many: 'tomates', g: 'm', price: 450 },
  { id: 'papa', emoji: '🥔', one: 'papa', many: 'papas', g: 'f', price: 300 },
  { id: 'arroz', emoji: '🍚', one: 'libra de arroz', many: 'libras de arroz', g: 'f', price: 2700 },
  { id: 'gaseosa', emoji: '🥤', one: 'gaseosa', many: 'gaseosas', g: 'f', price: 3100 },
  { id: 'chocolate', emoji: '🍫', one: 'chocolatina', many: 'chocolatinas', g: 'f', price: 1250 },
  { id: 'agua', emoji: '💧', one: 'botella de agua', many: 'botellas de agua', g: 'f', price: 2000 },
  // 🇧🇷 productos brasileños en la tienda colombiana
  { id: 'paodequeijo', emoji: '🧀', one: 'pan de queso', many: 'panes de queso', g: 'm', price: 1100 },
  { id: 'brigadeiro', emoji: '🍬', one: 'brigadeiro', many: 'brigadeiros', g: 'm', price: 900 },
  { id: 'guarana', emoji: '🥫', one: 'lata de guaraná', many: 'latas de guaraná', g: 'f', price: 3400 },
  { id: 'acai', emoji: '🫐', one: 'vaso de açaí', many: 'vasos de açaí', g: 'm', price: 8700 },
  { id: 'mango', emoji: '🥭', one: 'mango', many: 'mangos', g: 'm', price: 1600 },
];

// ---------- STOP (Basta / Tutti frutti) ----------
const STOP_CATEGORIES = [
  'Nombre', 'País o ciudad', 'Animal', 'Comida o fruta', 'Color', 'Cosa', 'Profesión', 'Parte del cuerpo',
];
const STOP_LETTERS = 'ABCDEFGHILMNOPRSTV'.split('');

// ---------- Temas para la charla ----------
const TALK_TOPICS = [
  '¿Cuál es tu comida favorita y por qué?',
  '¿Qué lugar de Colombia te gustaría visitar?',
  '¿Qué fue lo mejor que aprendiste este año?',
  '¿Qué música escuchas cuando estás feliz?',
  'Describe tu día perfecto en tres frases.',
  '¿Qué palabra en español te parece más bonita?',
  '¿Qué planes tienes para las vacaciones?',
  '¿Cuál es tu película o serie favorita?',
  'Cuéntanos un recuerdo divertido de la universidad.',
  '¿Qué consejo le darías a un estudiante nuevo?',
  '¿Prefieres la playa o la montaña? ¿Por qué?',
  '¿Qué te gustaría aprender el próximo año?',
  'Si pudieras cenar con una persona famosa, ¿con quién sería?',
  '¿Cuál es tu tradición favorita de diciembre?',
  '¿Qué significa para ti la palabra "amistad"?',
  '🇧🇷 ¿Qué comida de Brasil le recomendarías a un colombiano?',
  '🇧🇷🇨🇴 ¿En qué se parecen Brasil y Colombia? ¿En qué son diferentes?',
  '🇧🇷 ¿Cuál es tu ciudad favorita de Brasil? Descríbela en español.',
  '⚽ ¿Quién juega mejor fútbol: Brasil o Colombia? ¡Defiende tu respuesta!',
  '🎶 ¿Samba, forró, cumbia o vallenato? ¿Cuál prefieres bailar?',
  '🗣️ ¿Qué palabra en español te confunde porque se parece al portugués?',
  '🎄 ¿Cómo se celebra la Navidad en tu casa?',
  '👋 ¿Qué es lo que más vas a extrañar de este club?',
  '💌 Dale un mensaje de despedida en español a un compañero o compañera.',
  '🎓 ¿Cuál fue tu momento favorito del Spanish Languages Club en 2026?',
  '🙏 ¿Qué le quieres agradecer a Nataly y a José?',
  '🔮 ¿Dónde te ves hablando español el próximo año?',
];

// ---------- Falsos amigos portugués ↔ español (para la charla) ----------
const FALSE_FRIENDS = [
  { es: 'exquisito', pt: 'esquisito', tip: 'En español "exquisito" = delicioso. En portugués "esquisito" = raro.' },
  { es: 'embarazada', pt: 'embaraçada', tip: '"Embarazada" = grávida. Avergonzada se dice "avergonzada".' },
  { es: 'polvo', pt: 'polvo', tip: 'En español "polvo" = poeira. El animal es "pulpo".' },
  { es: 'rato', pt: 'rato', tip: 'En español "un rato" = un momento. El animal es "ratón".' },
  { es: 'oficina', pt: 'oficina', tip: 'En español "oficina" = escritório. El taller mecánico es "taller".' },
  { es: 'cena', pt: 'cena', tip: 'En español "cena" = jantar. La escena es "escena".' },
  { es: 'borrar', pt: 'borrar', tip: 'En español "borrar" = apagar. "Manchar" es borrar en portugués.' },
  { es: 'apellido', pt: 'apelido', tip: '"Apellido" = sobrenome. El apodo es "apodo".' },
  { es: 'largo', pt: 'largo', tip: 'En español "largo" = comprido. Ancho = "largo" en portugués.' },
  { es: 'salsa', pt: 'salsa', tip: 'En español "salsa" = molho (¡y un baile!). El perejil es "perejil".' },
  { es: 'pelado', pt: 'pelado', tip: 'En Colombia "pelado/a" = chico/a joven. En portugués, desnudo. 😅' },
  { es: 'tirar', pt: 'tirar', tip: 'En español "tirar" = jogar fora / lanzar. "Quitar" = tirar en portugués.' },
];

// ---------- ESCENA DE TELENOVELA ----------
const NOVELA_SCENES = [
  { title: 'La herencia de la abuela', place: 'una hacienda cafetera en el Eje Cafetero ☕',
    plot: 'La abuela dejó toda su fortuna… ¡a su loro! Pero alguien escondió el testamento verdadero.' },
  { title: 'Amor en el aeropuerto', place: 'el aeropuerto El Dorado de Bogotá ✈️',
    plot: 'Dos enamorados se despiden: uno vuelve a São Paulo y el otro se queda en Colombia. De repente aparece alguien con un secreto.' },
  { title: 'El gemelo perdido', place: 'una fiesta de fin de año en Cartagena 🎆',
    plot: 'En la fiesta aparece alguien idéntico al protagonista… ¡y dice que es su gemelo perdido!' },
  { title: 'La receta secreta', place: 'un restaurante de arepas y pan de queso 🫓🧀',
    plot: 'Alguien robó la receta secreta de las arepas y la quiere vender en Brasil.' },
  { title: 'Carnaval de traiciones', place: 'el Carnaval de Barranquilla 🎭',
    plot: 'Detrás de las máscaras del carnaval, alguien descubre que su mejor amigo/a le mintió.' },
  { title: 'La graduación', place: 'la ceremonia de graduación de Jala University 🎓',
    plot: 'Justo cuando van a entregar los diplomas, alguien grita: «¡Esa tesis la escribí yo!»' },
];
const NOVELA_ROLES = [
  { role: 'La/El protagonista', emoji: '💃', desc: 'Inocente y soñador/a. Llora con mucha facilidad.' },
  { role: 'La/El villana/o', emoji: '😈', desc: 'Quiere el dinero de todos. Se ríe así: ¡Ja, ja, ja!' },
  { role: 'La suegra', emoji: '👵', desc: 'Nadie es suficiente para su hijo/a. Muy dramática.' },
  { role: 'El galán / La galana', emoji: '🌹', desc: 'Guapo/a y romántico/a. Habla mirando al horizonte.' },
  { role: 'El gemelo malvado', emoji: '🕶️', desc: 'Idéntico al protagonista, pero con malas intenciones.' },
  { role: 'La empleada chismosa', emoji: '🧹', desc: 'Lo sabe todo de todos y lo cuenta todo.' },
  { role: 'El narrador / La narradora', emoji: '🎙️', desc: 'Presenta la escena con voz muy dramática.' },
  { role: 'La/El turista de Brasil', emoji: '🇧🇷', desc: 'Llega de visita, no entiende nada y mezcla portunhol.' },
  { role: 'El doctor / La doctora', emoji: '🩺', desc: 'Siempre trae resultados de exámenes sorprendentes.' },
  { role: 'El abogado / La abogada', emoji: '💼', desc: 'Tiene el testamento y un gran secreto.' },
];
const NOVELA_LINES = [
  '¡No puede ser!', '¡Me engañaste!', '¡Eres mi hermano perdido!', 'Tengo que confesarte algo…',
  '¡Esto no se va a quedar así!', '¡Nunca te lo voy a perdonar!', 'El bebé no es tuyo.', '¡Sal de mi casa!',
  'Te amo, pero no podemos estar juntos.', '¿Cómo te atreves?', 'Los resultados del examen dicen que…',
  '¡Ay, Dios mío!', 'Perdí la memoria… ¿quién soy?', '¡Qué vergüenza!', 'Esa fortuna es mía.',
  '¡Me voy para Brasil y no vuelvo nunca!', 'Te estuve esperando toda la vida.', '¡Ese anillo era de mi abuela!',
];

// ---------- Números en palabras (para La Tienda) ----------
const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez',
  'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
  'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos',
  'setecientos', 'ochocientos', 'novecientos'];

function below100(n) {
  if (n < 30) return UNITS[n];
  const t = Math.floor(n / 10), u = n % 10;
  return u ? `${TENS[t]} y ${UNITS[u]}` : TENS[t];
}
function below1000(n) {
  if (n === 100) return 'cien';
  const h = Math.floor(n / 100), r = n % 100;
  return [HUNDREDS[h], r ? below100(r) : ''].filter(Boolean).join(' ');
}
// Convierte 0–999 999 a palabras. "uno" se apocopa a "un" delante de "mil"/"pesos".
function numberToWords(n) {
  if (n === 0) return 'cero';
  const th = Math.floor(n / 1000), r = n % 1000;
  let out = '';
  if (th) out = th === 1 ? 'mil' : `${below1000(th).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un')} mil`;
  if (r) out += (out ? ' ' : '') + below1000(r);
  return out.replace(/uno$/, 'un');
}
function pesos(n) { return `${numberToWords(n)} pesos`; }

const API = { NOVELA_SCENES, NOVELA_ROLES, NOVELA_LINES, FALSE_FRIENDS, BINGO_WORDS, SHOP_ITEMS, STOP_CATEGORIES, STOP_LETTERS, TALK_TOPICS, numberToWords, pesos };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.D = API;
})(typeof window !== 'undefined' ? window : globalThis);
