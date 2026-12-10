/* Avatares personalizables (SVG). Código compacto: s0h0c0e0t0a0
   s = piel · h = peinado · c = color de pelo · e = ojos · t = camiseta · a = accesorio */
(function (root) {
  const INK = '#1B1840';
  const SKIN = ['#FFDCC2', '#F2C29B', '#D99B6C', '#B87446', '#8C5530', '#5E3A22'];
  const HAIRC = ['#1F1A1A', '#5A3418', '#A0612B', '#E2B04A', '#C8432B', '#7D4FD1'];
  // camisetas: Colombia, Brasil, Jala, guayaba, cielo, blanca
  const SHIRT = [
    { fill: '#FFC93C', trim: '#2A4BC7', bg: '#FFE7A3', name: 'Colombia' },
    { fill: '#FFDF2B', trim: '#0FA36B', bg: '#BDEFD5', name: 'Brasil' },
    { fill: '#2A3590', trim: '#FFC93C', bg: '#C9CFF5', name: 'Jala' },
    { fill: '#FF5D8F', trim: '#B8285A', bg: '#FFD3E1', name: 'Guayaba' },
    { fill: '#3A86FF', trim: '#1B4FB0', bg: '#CFE1FF', name: 'Cielo' },
    { fill: '#FFFFFF', trim: '#E63946', bg: '#FFD9D2', name: 'Blanca' },
  ];
  const LIMITS = { s: 6, h: 7, c: 6, e: 3, t: 6, a: 6 };
  const OPTIONS = {
    s: { label: 'Piel', n: 6 },
    h: { label: 'Peinado', n: 7, names: ['Corto', 'Largo', 'Rizos', 'Moño', 'Rapado', 'Cola', 'Sin pelo'] },
    c: { label: 'Color de pelo', n: 6 },
    e: { label: 'Mirada', n: 3, names: ['Normal', 'Feliz', 'Guiño'] },
    t: { label: 'Camiseta', n: 6, names: SHIRT.map((s) => s.name) },
    a: { label: 'Accesorio', n: 6, names: ['Nada', 'Sombrero vueltiao', 'Gafas', 'Gorra', 'Flor', 'Audífonos'] },
  };
  const RE = /^s[0-5]h[0-6]c[0-5]e[0-2]t[0-5]a[0-5]$/;

  function parse(code) {
    if (!RE.test(code || '')) return null;
    const o = {}; for (let i = 0; i < code.length; i += 2) o[code[i]] = +code[i + 1];
    return o;
  }
  const encode = (o) => `s${o.s}h${o.h}c${o.c}e${o.e}t${o.t}a${o.a}`;
  function random() {
    const o = {}; for (const [k, n] of Object.entries(LIMITS)) o[k] = Math.floor(Math.random() * n);
    if (Math.random() < .5) o.a = 0;
    return encode(o);
  }

  function svg(code, size = 40) {
    const o = parse(code) || parse('s1h0c0e0t0a0');
    const skin = SKIN[o.s], hair = HAIRC[o.c], sh = SHIRT[o.t];
    const st = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
    let back = '', front = '';
    switch (o.h) {
      case 0: front = `<path d="M19 29c-1-11 6-17 13-17s14 6 13 17c-3-5-7-8-13-8s-10 3-13 8z" fill="${hair}" ${st}/>`; break;
      case 1:
        back = `<path d="M17 30c0-13 7-19 15-19s15 6 15 19v18c-4 2-8 2-10 0H27c-2 2-6 2-10 0z" fill="${hair}" ${st}/>`;
        front = `<path d="M19 30c0-11 6-17 13-17 8 0 13 6 13 15-6-1-11-4-14-9-2 6-6 9-12 11z" fill="${hair}" ${st}/>`; break;
      case 2:
        back = `<circle cx="32" cy="26" r="18" fill="${hair}" ${st}/>`;
        front = `<path d="M19 27c0-4 3-6 5-5 0-3 4-5 6-3 2-2 6-1 6 2 3-1 6 1 6 4 2 0 4 2 3 5-5-3-9-4-13-4s-9 1-13 1z" fill="${hair}" ${st}/>`; break;
      case 3:
        back = `<circle cx="32" cy="11" r="7" fill="${hair}" ${st}/>`;
        front = `<path d="M19 29c-1-11 6-16 13-16s14 5 13 16c-4-4-8-6-13-6s-9 2-13 6z" fill="${hair}" ${st}/>`; break;
      case 4: front = `<path d="M20 25c2-8 7-11 12-11s10 3 12 11c-4-2-8-3-12-3s-8 1-12 3z" fill="${hair}" opacity=".85"/>`; break;
      case 5:
        back = `<path d="M44 22c8 2 10 12 6 22-2-6-5-10-9-12z" fill="${hair}" ${st}/>`;
        front = `<path d="M19 29c-1-11 6-16 13-16s14 5 13 16c-4-4-8-6-13-6s-9 2-13 6z" fill="${hair}" ${st}/>`; break;
      default: break;
    }
    // con sombrero o gorra: el moño no se sale por encima y el pelo de la frente queda debajo
    if (o.a === 1 || o.a === 3) {
      if (o.h === 3) back = '';
      if (o.h === 2) back = `<path d="M15 30c0-9 6-11 8-10l18 0c2-1 8 1 8 10 0 6-2 10-4 12H19c-2-2-4-6-4-12z" fill="${hair}" ${st}/>`;
      if (o.a === 1) front = '';
    }
    const eyes = [
      `<circle cx="27" cy="31" r="2" fill="${INK}"/><circle cx="37" cy="31" r="2" fill="${INK}"/>`,
      `<path d="M25 32q2-3 4 0M35 32q2-3 4 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,
      `<circle cx="27" cy="31" r="2" fill="${INK}"/><path d="M35 31h4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`,
    ][o.e];
    const acc = [
      '',
      // sombrero vueltiao
      `<ellipse cx="32" cy="18" rx="23" ry="5" fill="#F4E9CC" ${st}/><path d="M12 19q20 5 40 0" fill="none" stroke="${INK}" stroke-width="1.6"/>
       <path d="M22 18q1-12 10-12t10 12z" fill="#F4E9CC" ${st}/><path d="M23 13h18M22.5 16h19" stroke="${INK}" stroke-width="1.8"/>`,
      // gafas
      `<g fill="#fff" fill-opacity=".35" ${st}><circle cx="27" cy="31" r="5"/><circle cx="37" cy="31" r="5"/></g><path d="M32 31h0" ${st}/>`,
      // gorra
      `<path d="M19 25c0-9 6-13 13-13s13 4 13 13z" fill="${sh.trim}" ${st}/><path d="M42 24h10c1 2-1 4-4 4H43z" fill="${sh.trim}" ${st}/>`,
      // flor
      `<g transform="translate(44 18)" ${st}><circle r="3.4" cx="0" cy="-4" fill="#FF5D8F"/><circle r="3.4" cx="4" cy="0" fill="#FF5D8F"/><circle r="3.4" cx="0" cy="4" fill="#FF5D8F"/><circle r="3.4" cx="-4" cy="0" fill="#FF5D8F"/><circle r="2.4" fill="#FFC93C"/></g>`,
      // audífonos
      `<path d="M17 32c0-13 7-19 15-19s15 6 15 19" fill="none" stroke="${INK}" stroke-width="3"/><rect x="13" y="28" width="7" height="10" rx="3" fill="#E63946" ${st}/><rect x="44" y="28" width="7" height="10" rx="3" fill="#E63946" ${st}/>`,
    ][o.a];
    return `<svg class="av-svg" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="${sh.bg}"/>
      <clipPath id="clip-${code}-${size}"><circle cx="32" cy="32" r="31"/></clipPath>
      <g clip-path="url(#clip-${code}-${size})">
        ${back}
        <path d="M9 66c1-12 10-19 23-19s22 7 23 19z" fill="${sh.fill}" ${st}/>
        <path d="M26 47.5q6 6 12 0" fill="none" stroke="${sh.trim}" stroke-width="3"/>
        <rect x="28" y="40" width="8" height="8" rx="2" fill="${skin}" ${st}/>
        <circle cx="19" cy="32" r="3.2" fill="${skin}" ${st}/><circle cx="45" cy="32" r="3.2" fill="${skin}" ${st}/>
        <ellipse cx="32" cy="30" rx="13" ry="14" fill="${skin}" ${st}/>
        ${front}
        ${eyes}
        <circle cx="24" cy="36" r="2.4" fill="#FF7B9C" opacity=".45"/><circle cx="40" cy="36" r="2.4" fill="#FF7B9C" opacity=".45"/>
        <path d="M28 37q4 4 8 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
        ${acc}
      </g>
      <circle cx="32" cy="32" r="31" fill="none" stroke="${INK}" stroke-width="2.5"/>
    </svg>`;
  }

  root.Avatar = { svg, parse, encode, random, RE, OPTIONS, SKIN, HAIRC, SHIRT };
})(typeof window !== 'undefined' ? window : globalThis);
