'use strict';

const SCENES = {
  cabin: 'Snowy Cabin',
  train: 'Night Train',
  cat: 'Cat at the Window',
  alley: 'Tokyo Alley',
  pine: 'Starry Pine'
};

const THEMES = {
  midnight: { name: 'Midnight', swatch: '#6387b2', sky: '#14283f', horizon: '#42657f', ice: '#acd9ee', shadow: '#577b9a', pine: '#122f43', glow: '#b4dfff' },
  evergreen: { name: 'Evergreen', swatch: '#62988a', sky: '#102c32', horizon: '#437368', ice: '#bee4d7', shadow: '#5d9188', pine: '#153d38', glow: '#acffe1' },
  cranberry: { name: 'Cranberry', swatch: '#a86278', sky: '#301e39', horizon: '#82556e', ice: '#efd4e3', shadow: '#935f82', pine: '#362641', glow: '#ffd1e3' }
};

const DEFAULT_GIFT = { to: '', msg: '', scene: 'cabin', theme: 'midnight' };
const DEFAULT_NOTE = 'A little warmth for a snowy night.';
const SURPRISE_NOTES = [
  'Snow much love!',
  'Wish you were here ❄️',
  'メリークリスマス！🎄',
  'Warm lantern light on a snowy Tokyo night.',
  'Under the northern lights, thinking of you.',
  'May your winter be bright, gentle, and warm.',
  'Sending a little pocket of quiet snowfall.',
  '寒い夜に、あたたかい灯りと音楽を。✨',
  'Hot cocoa, starry skies, and all my best wishes.'
];
const SEEDS = [
  { id: 'seed-june', to: 'June', msg: 'A little warmth for a snowy night.', scene: 'cabin', theme: 'midnight' },
  { id: 'seed-mika', to: 'Mika', msg: '遠くにいても、心はそばに。❄️', scene: 'train', theme: 'evergreen' },
  { id: 'seed-nora', to: 'Nora', msg: 'May your December be soft and slow.', scene: 'cat', theme: 'cranberry' },
  { id: 'seed-leo', to: 'Leo', msg: 'Under the northern lights, thinking of you.', scene: 'pine', theme: 'evergreen' },
  { id: 'seed-yuki', to: 'Yuki', msg: 'あたたかい冬になりますように。', scene: 'alley', theme: 'midnight' },
  { id: 'seed-olive', to: 'Olive', msg: 'See you where the porch light glows.', scene: 'cabin', theme: 'cranberry' }
];

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const characters = value => segmenter ? Array.from(segmenter.segment(value), item => item.segment) : Array.from(value);
const limitText = (value, limit) => characters(Array.from(value).slice(0, limit * 16).join('')).slice(0, limit).join('');

function cleanText(value, limit) {
  return typeof value === 'string' ? limitText(value.replace(/[\r\n\u2028\u2029]/g, ' ').trim(), limit) : '';
}

function normalizeGift(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const to = cleanText(value.to, 32);
  const msg = cleanText(value.msg, 80);
  const from = cleanText(value.from, 32);
  if (!to || !msg || typeof value.scene !== 'string' || typeof value.theme !== 'string'
      || !Object.hasOwn(SCENES, value.scene) || !Object.hasOwn(THEMES, value.theme)) return null;
  return { to, msg, scene: value.scene, theme: value.theme, ...(from ? { from } : {}) };
}

function encodeGift(value) {
  const gift = normalizeGift(value);
  if (!gift) throw new TypeError('A gift needs a recipient, note, scene, and theme.');
  const bytes = textEncoder.encode(JSON.stringify(gift));
  return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeGift(hash) {
  if (typeof hash !== 'string') return null;
  const payload = hash.replace(/^#(?:gift=)?/, '');
  if (!/^[\w-]{1,16000}$/.test(payload) || payload.length % 4 === 1) return null;
  try {
    const bytes = Uint8Array.from(atob(payload.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));
    return normalizeGift(JSON.parse(textDecoder.decode(bytes)));
  } catch {
    return null;
  }
}

function hashText(value) {
  // FNV-1a over UTF-8 keeps the score identical across platforms.
  let hash = 0x811c9dc5;
  for (const byte of textEncoder.encode(value)) hash = Math.imul(hash ^ byte, 0x01000193);
  return hash >>> 0;
}

function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ state >>> 15, 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, 61 | mixed);
    return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
  };
}

const MELODY_ROOTS = [65, 67, 69, 72];
const MELODY_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const CHIME_OFFSETS = [0, 245, 490, 735, 1100, 1345, 1590, 1955];
const CHIME_DECAY = .95;
const CHIME_LENGTH = CHIME_OFFSETS.at(-1) + CHIME_DECAY * 1000 + 15;

function melodyFor(value) {
  const hash = hashText(value.normalize('NFC'));
  const random = randomFrom(hash);
  const root = MELODY_ROOTS[hash % MELODY_ROOTS.length];
  let position = 2 + (hash >>> 8) % 4;
  return Array.from({ length: 8 }, (_, index) => {
    const step = Math.floor(random() * 5) - 2;
    position = Math.max(0, Math.min(MELODY_SCALE.length - 1, position + step));
    const pitch = index === 7 ? (position >= 4 ? 12 : 0) : MELODY_SCALE[position];
    return root + pitch;
  });
}

function pitchHeight(pitch) {
  const lowest = MELODY_ROOTS[0];
  const highest = MELODY_ROOTS.at(-1) + MELODY_SCALE.at(-1);
  return 100 * (pitch - lowest) / (highest - lowest);
}

function pickSurprise(current = DEFAULT_GIFT, random = Math.random) {
  const scenes = Object.keys(SCENES);
  const themes = Object.keys(THEMES);
  const pick = (items, avoid) => {
    const pool = avoid ? items.filter(item => item !== avoid) : items;
    const source = pool.length ? pool : items;
    const value = Number(random());
    const clamped = Number.isFinite(value) ? Math.max(0, Math.min(0.999999999, value)) : 0;
    return source[Math.floor(clamped * source.length)];
  };
  return {
    msg: pick(SURPRISE_NOTES, current?.msg),
    scene: pick(scenes, current?.scene),
    theme: pick(themes, current?.theme)
  };
}

const WIDTH = 440;
const HEIGHT = 438;
const CX = 220;
const CY = 181;
const RADIUS = 162;
const TAU = Math.PI * 2;

function line(ctx, color, width, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function polygon(ctx, color, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function oval(ctx, x, y, rx, ry, fill, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function box(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function rounded(ctx, x, y, w, h, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function linear(ctx, x1, y1, x2, y2, stops) {
  const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
  for (const [stop, color] of stops) gradient.addColorStop(stop, color);
  return gradient;
}

function radial(ctx, x, y, r, stops) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [stop, color] of stops) gradient.addColorStop(stop, color);
  return gradient;
}

function arc(ctx, radius, start, end, color, width) {
  ctx.beginPath();
  ctx.arc(CX, CY, radius, start, end);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function sphereClip(ctx) {
  ctx.beginPath();
  ctx.arc(CX, CY, RADIUS, 0, TAU);
  ctx.clip();
}

function sparkle(ctx, x, y, r, color) {
  polygon(ctx, color, [[x, y-r], [x+r*.22, y-r*.22], [x+r*.73, y], [x+r*.22, y+r*.22],
    [x, y+r], [x-r*.22, y+r*.22], [x-r*.73, y], [x-r*.22, y-r*.22]]);
}

function paintAurora(ctx, tint) {
  const ribbons = [
    {
      y0: 112, c1x: 138, c1y: 52, c2x: 248, c2y: 132, y1: 68, h: 46,
      stops: [[0, '#4be4ba00'], [.22, '#62f2c862'], [.52, tint.glow + '78'], [.8, '#9e88ff54'], [1, '#b58cff00']]
    },
    {
      y0: 146, c1x: 162, c1y: 88, c2x: 274, c2y: 158, y1: 102, h: 36,
      stops: [[0, '#5ad4ee00'], [.28, '#7af7d452'], [.62, '#67c8f266'], [.86, '#d99ef53c'], [1, '#d99ef500']]
    },
    {
      y0: 82, c1x: 175, c1y: 38, c2x: 290, c2y: 94, y1: 54, h: 28,
      stops: [[0, '#85ffdb00'], [.35, '#99ffe244'], [.7, '#a594ff48'], [1, '#a594ff00']]
    }
  ];
  for (const r of ribbons) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(64, r.y0);
    ctx.bezierCurveTo(r.c1x, r.c1y, r.c2x, r.c2y, 376, r.y1);
    ctx.lineTo(376, r.y1 + r.h);
    ctx.bezierCurveTo(r.c2x, r.c2y + r.h * .92, r.c1x, r.c1y + r.h * .92, 64, r.y0 + r.h);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 64, r.y0, 376, r.y1 + r.h, r.stops);
    ctx.fill();
    ctx.clip();
    for (let x = 76; x < 368; x += 9) {
      const shimmer = linear(ctx, x, 34, x, 178, [[0, '#ffffff00'], [.45, '#d6fff426'], [1, '#ffffff00']]);
      box(ctx, x, 34, 3.2, 145, shimmer);
    }
    ctx.restore();
  }
}

function paintSky(ctx, scene, tint) {
  box(ctx, 48, 11, 344, 338, linear(ctx, 0, 35, 0, 296, [[0, tint.sky], [.73, tint.horizon], [1, tint.ice]]));
  if (scene === 'pine') paintAurora(ctx, tint);
  const moonX = scene === 'train' ? 149 : scene === 'pine' ? 128 : scene === 'alley' ? 226 : 277;
  const moonY = scene === 'cat' ? 111 : scene === 'pine' ? 92 : scene === 'alley' ? 88 : 99;
  const moonR = scene === 'alley' ? 14 : 17;
  circle(ctx, moonX, moonY, 66, radial(ctx, moonX, moonY, 66, [[0, tint.glow + '72'], [.32, tint.glow + '37'], [1, tint.glow + '00']]));
  circle(ctx, moonX, moonY, moonR, linear(ctx, moonX, moonY-moonR, moonX, moonY+moonR, [[0, '#fff2cf'], [1, '#c3d8df']]));
  oval(ctx, moonX+4.5, moonY+3.5, 4.3, 2.2, '#768fa223', -.4);
  circle(ctx, moonX-5.5, moonY-4.5, 1.8, '#768fa226');
  const starCount = scene === 'pine' ? 102 : 74;
  const stars = randomFrom(123 + scene.length * 17);
  for (let index = 0; index < starCount; index++) {
    const x = 66 + stars() * 308;
    const y = 28 + stars() * 185;
    const size = .35 + stars() * (scene === 'pine' ? 1.1 : .95);
    if (Math.hypot(x - moonX, y - moonY) < 22) continue;
    ctx.globalAlpha = .22 + stars() * .68;
    circle(ctx, x, y, size, index % 9 === 0 ? '#fff0c8' : '#edf8ff');
  }
  ctx.globalAlpha = 1;
  sparkle(ctx, 144, 111, 4.6, '#e2f5ffbe');
  sparkle(ctx, 309, 139, 4, '#f3deb8a8');
  sparkle(ctx, 215, 68, 4, '#f1f8ffb0');
  if (scene === 'pine') {
    sparkle(ctx, 286, 82, 5.2, '#e6fff8d4');
    sparkle(ctx, 174, 62, 4.2, '#fff0c6cc');
    sparkle(ctx, 326, 108, 3.8, '#d4f4ffc4');
  }

  const peaks = [[50,205],[83,171],[101,178],[133,145],[166,181],[179,173],[204,198],[232,157],
    [252,173],[281,139],[314,173],[328,162],[352,184],[392,159],[400,288],[47,288]];
  polygon(ctx, tint.ice + '62', peaks);
  polygon(ctx, tint.shadow + 'be', [[52,215],[133,145],[124,170],[142,165],[165,194],[178,186],[202,205],
    [232,157],[229,177],[240,175],[257,198],[281,139],[276,161],[298,157],[319,189],[327,175],[354,203],[391,179],[399,285],[46,285]]);
  polygon(ctx, tint.ice + 'a7', [[113,165],[133,145],[152,165],[140,160],[135,166],[129,159]]);
  polygon(ctx, tint.ice + '95', [[262,158],[281,139],[303,161],[288,155],[281,162],[276,154]]);
  ctx.beginPath();
  ctx.moveTo(48, 249);
  ctx.bezierCurveTo(111, 219, 129, 215, 192, 232);
  ctx.bezierCurveTo(259, 247, 318, 182, 394, 218);
  ctx.lineTo(394, 294);
  ctx.lineTo(48, 294);
  ctx.fillStyle = linear(ctx, 0, 217, 0, 278, [[0, tint.ice + 'a0'], [1, tint.shadow]]);
  ctx.fill();
}

function pine(ctx, x, bottom, height, tint, light = 1) {
  const width = height * .32;
  box(ctx, x-height*.027, bottom-height*.11, height*.054, height*.11, tint.pine);
  for (let level = 0; level < 5; level++) {
    const y = bottom - height * (1 - level * .145);
    const w = width * (.34 + level * .17);
    const drop = height * (.27 + level * .014);
    polygon(ctx, tint.pine, [[x,y], [x+w*.45,y+drop*.55], [x+w,y+drop], [x+w*.28,y+drop*.94],
      [x,y+drop*1.09], [x-w*.61,y+drop], [x-w,y+drop*1.027], [x-w*.51,y+drop*.53]]);
    ctx.globalAlpha = light * (.7 + level * .035);
    polygon(ctx, tint.ice, [[x,y+height*.018], [x-w*.11,y+drop*.51], [x-w*.77,y+drop*.92],
      [x-w*.43,y+drop*.66], [x-w*.38,y+drop*.49]]);
    ctx.globalAlpha = 1;
    line(ctx, tint.shadow, .65, [[x-w*.3,y+drop*.68], [x,y+drop*.59], [x+w*.36,y+drop*.73]]);
  }
}

function paintSnowbank(ctx, tint) {
  ctx.beginPath();
  ctx.moveTo(48, 266);
  ctx.bezierCurveTo(99, 251, 139, 255, 181, 262);
  ctx.bezierCurveTo(249, 274, 312, 236, 396, 266);
  ctx.lineTo(398, 353);
  ctx.lineTo(47, 353);
  ctx.fillStyle = linear(ctx, 0, 258, 0, 342, [[0, tint.ice], [.47, '#e0edf0'], [1, tint.shadow]]);
  ctx.fill();
  const random = randomFrom(226);
  for (let index = 0; index < 67; index++) {
    const x = 61 + random() * 302;
    const y = 273 + random() * 65;
    line(ctx, index % 3 ? '#fcfeff65' : tint.shadow + '50', .6, [[x,y],[x+1+random()*6,y-.35]]);
  }
}

function paintCabin(ctx, tint) {
  const glow = radial(ctx, 206, 241, 106, [[0, '#ffbd7182'], [.38, '#f8a55b45'], [1, '#ffd78f00']]);
  oval(ctx, 219, 267, 106, 47, glow);
  const trail = linear(ctx, 0, 259, 0, 342, [[0, '#ffd093aa'], [1, tint.ice + '00']]);
  ctx.beginPath();
  ctx.moveTo(218, 260);
  ctx.bezierCurveTo(228, 286, 264, 282, 261, 302);
  ctx.bezierCurveTo(258, 320, 230, 331, 217, 344);
  ctx.lineTo(309, 344);
  ctx.bezierCurveTo(293, 315, 303, 306, 276, 294);
  ctx.bezierCurveTo(253, 278, 241, 273, 229, 260);
  ctx.fillStyle = trail;
  ctx.fill();
  oval(ctx, 217, 273, 91, 13, tint.shadow + '96', -.025);
  const smoke = [[257,166,6,3],[261,157,9,4],[257,148,11,5],[248,139,13,5],[253,129,17,5]];
  for (const [x,y,rx,ry] of smoke) oval(ctx,x,y,rx,ry,'#d3eaf231',-.17);
  polygon(ctx, '#69493f', [[252,165],[266,163],[266,202],[252,207]]);
  box(ctx, 249, 161, 20, 6, '#b5adb0');
  for (const y of [171, 177, 183]) line(ctx, '#c1947e', .75, [[253,y],[266,y-2]]);
  polygon(ctx, '#56423c', [[217,203],[273,205],[281,252],[239,269],[145,268],[145,206]]);
  polygon(ctx, linear(ctx,145,0,239,0,[[0,'#664033'],[.53,'#9f6747'],[1,'#633f37']]),
    [[145,220],[195,179],[239,214],[239,269],[145,268]]);
  polygon(ctx, '#533b38', [[239,214],[276,202],[281,252],[239,269]]);
  for (let y = 218; y <= 267; y += 6) {
    line(ctx, '#35272791', 1.32, [[146,y],[238,y+.4]]);
    line(ctx, '#c48c6260', .8, [[148,y+1.4],[237,y+1.8]]);
    if (y < 254) line(ctx, '#291f236e', 1, [[240,y+1],[280,y-13]]);
  }
  polygon(ctx, '#2f333f', [[130,220],[190,167],[244,168],[285,206],[244,224],[193,184],[140,229]]);
  polygon(ctx, '#8eb1c0', [[193,170],[244,168],[286,204],[246,213],[235,207]]);
  polygon(ctx, '#f1f1e8', [[128,216],[190,163],[246,164],[289,202],[248,209],[237,203],[193,176],
    [175,185],[165,194],[154,203],[140,220]]);
  line(ctx, '#fff9df', 2, [[133,214],[190,164],[244,165],[258,177]]);
  line(ctx, '#496678', 1.8, [[138,222],[193,178],[242,214],[247,220],[285,207]]);
  for (const [x,y,l] of [[139,220,7],[150,212,4],[233,205,6],[247,212,8],[254,210,4],[273,205,4]]) {
    line(ctx, '#d2ebf0', 1.3, [[x,y],[x+.4,y+l]]);
  }
  const warm = linear(ctx, 0, 223, 0, 251, [[0, '#ffe1a0'], [1, '#f4a455']]);
  for (const x of [152, 215]) {
    oval(ctx, x+9, 235, 20, 19, radial(ctx,x+9,235,20,[[0,'#ffb55c9a'],[1,'#ffb55c00']]));
    box(ctx, x-1, 225, 20, 22, '#402b29');
    box(ctx, x+1, 226, 16, 18, warm);
    line(ctx, '#75513a', 1.3, [[x+9,226],[x+9,245]]);
    line(ctx, '#75513a', 1.2, [[x+1,235],[x+17,235]]);
    box(ctx, x-2, 245, 22, 2, '#e2c6a2');
  }
  polygon(ctx, '#d89058', [[257,223],[269,219],[269,236],[257,241]]);
  line(ctx, '#3a2930', 1.3, [[263,221],[263,240]]);
  line(ctx, '#3a2930', 1.3, [[257,232],[269,228]]);
  rounded(ctx, 181, 229, 24, 38, 2, '#3b2b2b', '#be8a5d');
  rounded(ctx, 185, 233, 16, 31, 1, '#704b3b', '#503531');
  box(ctx, 189, 236, 8, 10, '#f0b877');
  circle(ctx, 198, 252, 1.6, '#e8b974');
  box(ctx, 174, 266, 38, 4, '#62463f');
  box(ctx, 171, 270, 45, 3, '#b1bcc2');
  box(ctx, 173, 269, 42, 1, '#ecede5');
  oval(ctx, 193, 204, 7, 7, '#493431');
  oval(ctx, 193, 204, 5, 5, '#edba74');
  line(ctx, '#795039', 1, [[188,204],[198,204]]);
  circle(ctx, 207, 224, 1.7, '#ffd891');
  circle(ctx, 178, 224, 1.7, '#ffd891');
}

function wheel(ctx, x, y, radius) {
  circle(ctx, x, y, radius, '#17212e');
  circle(ctx, x, y, radius*.77, '#804e4a');
  circle(ctx, x, y, radius*.61, '#26303c');
  for (let spoke = 0; spoke < 6; spoke++) {
    const angle = spoke * TAU/6;
    line(ctx, '#c18a61', .9, [[x,y],[x+Math.cos(angle)*radius*.67,y+Math.sin(angle)*radius*.67]]);
  }
  circle(ctx, x, y, radius*.25, '#dbb383');
}

function paintTrain(ctx, tint) {
  polygon(ctx, '#785a4960', [[74,263],[368,257],[380,280],[70,284]]);
  for (let x = 80; x <= 371; x += 13) line(ctx, '#655b60', 2.2, [[x,270],[x-8,280]]);
  line(ctx, '#314556', 4, [[72,274],[378,266]]);
  line(ctx, '#d1ae8b', 1.1, [[72,272],[378,264]]);
  line(ctx, '#53677a', 2, [[68,281],[380,272]]);
  const smoke = [[302,189,7,4],[297,181,10,5],[284,175,14,5],[270,168,15,6],[252,166,22,6],
    [231,156,23,7],[209,153,28,7],[180,144,29,8]];
  for (const [x,y,rx,ry] of smoke) {
    oval(ctx,x,y,rx,ry,'#d3e7ec49',.16);
    oval(ctx,x-2,y-2,rx*.73,ry*.65,'#dceff132',.14);
  }
  const body = linear(ctx, 0, 217, 0, 256, [[0,'#8d5052'], [.48,'#72373f'], [1,'#3b2733']]);
  const trim = '#e2ae71';
  for (const x of [121, 179]) {
    rounded(ctx, x, 220, 55, 36, 3, body, '#352837');
    rounded(ctx, x-2, 212, 60, 10, 4, '#233345', '#b4cad2');
    line(ctx, '#eeded0', 1.2, [[x+3,213],[x+52,213]]);
    for (let i = 0; i < 3; i++) {
      const win = x+6+i*15;
      box(ctx, win-1, 226, 13, 15, '#45303b');
      box(ctx, win, 227, 11, 13, linear(ctx, 0, 226, 0, 241, [[0,'#fff0bb'],[1,'#df9255']]));
      line(ctx, '#9a633e', .9, [[win+5,227],[win+5,240]]);
      line(ctx, '#ffd495', .8, [[win,240],[win+10,240]]);
    }
    line(ctx, trim, 1, [[x+3,246],[x+52,246]]);
    box(ctx, x-2, 252, 60, 4, '#2a2c38');
    wheel(ctx, x+11, 259, 7.5);
    wheel(ctx, x+44, 259, 7.5);
  }
  rounded(ctx, 234, 207, 30, 45, 3, body, '#442f3c');
  rounded(ctx, 231, 202, 37, 8, 3, '#263342', '#a2b5c1');
  box(ctx, 241, 213, 15, 18, '#624634');
  box(ctx, 242, 214, 13, 15, '#f2bb73');
  line(ctx, '#956144', 1.5, [[248,214],[248,229]]);
  rounded(ctx, 258, 219, 53, 28, 9, linear(ctx, 0, 219, 0, 247, [[0,'#536371'],[.33,'#2b3e51'],[1,'#212c38']]), '#886d60');
  rounded(ctx, 298, 200, 9, 24, 2, '#363e48', '#9a7e69');
  rounded(ctx, 295, 197, 15, 5, 2, '#4c4e52', '#ae9174');
  rounded(ctx, 272, 212, 10, 9, 4, '#9c7558', '#dfb181');
  line(ctx, trim, 1.2, [[260,226],[305,226]]);
  line(ctx, trim, 1, [[265,224],[265,242]]);
  line(ctx, trim, 1, [[293,221],[293,242]]);
  box(ctx, 231, 246, 85, 7, '#69383c');
  line(ctx, trim, 1, [[233,247],[313,247]]);
  polygon(ctx, '#ba8a70', [[311,244],[315,245],[327,260],[310,260]]);
  for (const x of [313,316,319]) line(ctx,'#4b3940',1,[[x,248],[x+3,258]]);
  wheel(ctx, 248, 256, 13);
  wheel(ctx, 276, 256, 11);
  wheel(ctx, 303, 256, 10);
  line(ctx, '#e8c19a', 2, [[248,259],[275,259],[302,256]]);
  polygon(ctx, linear(ctx, 309, 0, 388, 0, [[0, '#ffd791a4'], [1, '#ffd79100']]),
    [[308,228],[389,217],[388,258],[307,235]]);
  oval(ctx, 310, 231, 5, 6, '#f7c47f');
  circle(ctx, 312, 231, 3, '#fff1c6');
  for (const x of [102, 355]) {
    line(ctx, '#394253', 2.5, [[x,270],[x,229]]);
    polygon(ctx, '#26313d', [[x-5,233],[x-4,225],[x,222],[x+4,225],[x+5,233]]);
    box(ctx, x-2, 226, 4, 6, '#ffda87');
    circle(ctx, x, 229, 14, radial(ctx,x,229,14,[[0,'#ffd5955e'],[1,'#ffcf7b00']]));
  }
}

function archPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(149, 265);
  ctx.lineTo(149, 167);
  ctx.bezierCurveTo(149, 119, 180, 101, 220, 101);
  ctx.bezierCurveTo(260, 101, 291, 119, 291, 167);
  ctx.lineTo(291, 265);
  ctx.closePath();
}

function paintCat(ctx, tint) {
  oval(ctx, 220, 263, 109, 26, radial(ctx,220,263,109,[[0,'#ffaf6380'],[1,'#ffb07000']]));
  ctx.save();
  ctx.shadowColor = '#0b1223b5';
  ctx.shadowBlur = 13;
  ctx.shadowOffsetY = 6;
  archPath(ctx);
  ctx.fillStyle = '#563836';
  ctx.fill();
  ctx.restore();
  ctx.save();
  archPath(ctx);
  ctx.clip();
  box(ctx, 149, 101, 142, 165, linear(ctx, 0, 102, 0, 266, [[0,'#7c4f50'],[.42,'#cb7b63'],[.81,'#f2bf7e'],[1,'#b46b50']]));
  circle(ctx, 234, 203, 92, radial(ctx,234,203,92,[[0,'#ffe0a7af'],[1,'#ffd39300']]));
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(220, 0);
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(0, 103);
    ctx.quadraticCurveTo(27, 133, 45, 184);
    ctx.quadraticCurveTo(37, 218, 22, 260);
    ctx.lineTo(74, 263);
    ctx.lineTo(74, 101);
    ctx.fillStyle = '#884c58';
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(13+i*10,108);
      ctx.quadraticCurveTo(43+i*6,161,47+i*6,191);
      ctx.quadraticCurveTo(43+i*7,217,29+i*8,260);
      ctx.strokeStyle = i % 2 ? '#5839488e' : '#be6f735e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    line(ctx, '#dcab72', 2, [[43,187],[60,191],[73,190]]);
    ctx.restore();
  }
  box(ctx, 216, 106, 7, 153, '#5d3d3b');
  box(ctx, 218, 106, 2, 152, '#bc7e58');
  box(ctx, 147, 166, 148, 7, '#55383b');
  box(ctx, 147, 166, 148, 2, '#c18a62');
  polygon(ctx, '#ffecc433', [[225,112],[241,115],[284,157],[284,166],[277,166]]);
  polygon(ctx, '#ffecc42f', [[155,177],[161,177],[216,226],[216,233],[210,233]]);
  box(ctx, 256, 229, 5, 21, '#fae1a4');
  box(ctx, 258, 226, 1, 4, '#553936');
  oval(ctx, 258.5, 223, 2.4, 5.8, '#fff3b8', .12);
  circle(ctx, 259, 224, 19, radial(ctx,259,224,19,[[0,'#fff1a085'],[1,'#fff1a000']]));

  const fur = linear(ctx, 0, 194, 0, 256, [[0,'#3d303c'],[1,'#201f2d']]);
  ctx.beginPath();
  ctx.moveTo(208, 246);
  ctx.bezierCurveTo(192, 254, 181, 252, 178, 244);
  ctx.bezierCurveTo(176, 237, 183, 232, 187, 235);
  ctx.bezierCurveTo(180, 244, 192, 244, 205, 236);
  ctx.closePath();
  ctx.fillStyle = fur;
  ctx.fill();
  oval(ctx, 218, 237, 22, 19, fur, -.35);
  oval(ctx, 226, 213, 17, 15, fur);
  polygon(ctx, fur, [[211,209],[211,190],[224,201],[230,200],[240,191],[242,210]]);
  polygon(ctx, '#b17471', [[214,200],[214,194],[220,200]]);
  polygon(ctx, '#a16467', [[232,201],[238,195],[238,202]]);
  line(ctx, '#f8c982', 1.1, [[227,212],[230,213],[233,212]]);
  line(ctx, '#d7a179', .6, [[237,217],[249,215]]);
  line(ctx, '#d7a179', .6, [[237,219],[247,220]]);
  line(ctx, '#9d5959', 1.5, [[216,226],[225,229],[232,226]]);
  circle(ctx, 229, 227, 1.6, '#e7b581');
  ctx.restore();
  archPath(ctx);
  ctx.strokeStyle = '#392a32';
  ctx.lineWidth = 12;
  ctx.stroke();
  archPath(ctx);
  ctx.strokeStyle = '#91624d';
  ctx.lineWidth = 7;
  ctx.stroke();
  archPath(ctx);
  ctx.strokeStyle = '#d5a875';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  rounded(ctx, 139, 254, 162, 12, 4, '#483742', '#a4775b');
  rounded(ctx, 136, 253, 168, 5, 3, tint.ice);
  for (let x = 150; x < 298; x += 7) circle(ctx, x, 254, 1 + (x % 3) / 3, '#eef7f2');
}

function paintLantern(ctx, x, y, rx, ry, red = true) {
  circle(ctx, x, y, ry * 3.1, radial(ctx, x, y, ry * 3.1, [
    [0, red ? '#ff8b4a7a' : '#ffdb8a80'],
    [.45, red ? '#ff6a3d33' : '#ffbe6633'],
    [1, '#ff8b4a00']
  ]));
  const fill = radial(ctx, x - rx * .2, y - ry * .2, ry * 1.35, red
    ? [[0, '#ffcf88'], [.42, '#ea6648'], [1, '#9c2c34']]
    : [[0, '#fff7d4'], [.5, '#f6c878'], [1, '#b87643']]);
  oval(ctx, x, y, rx, ry, fill);
  for (const offset of [-ry * .42, 0, ry * .42]) {
    const hw = Math.sqrt(Math.max(0, 1 - (offset / ry) ** 2)) * rx;
    line(ctx, red ? '#6b1d2678' : '#7c4c2a66', .65, [[x - hw, y + offset], [x + hw, y + offset]]);
  }
  box(ctx, x - rx * .52, y - ry - 1.5, rx * 1.04, 2.2, '#241b22');
  box(ctx, x - rx * .46, y + ry - .6, rx * .92, 2.1, '#241b22');
}

function paintAlley(ctx, tint) {
  // Distant narrow alley silhouette and misty vanishing light
  circle(ctx, 218, 224, 52, radial(ctx, 218, 224, 52, [[0, '#ffcb8a48'], [.5, tint.glow + '24'], [1, '#0000']]));
  box(ctx, 184, 178, 24, 82, '#212a39');
  box(ctx, 232, 176, 24, 84, '#1e2736');
  polygon(ctx, '#dceaf0', [[182, 179], [208, 176], [208, 181], [182, 183]]);
  polygon(ctx, '#dceaf0', [[230, 176], [258, 179], [258, 183], [230, 180]]);
  box(ctx, 194, 200, 7, 10, '#f7be72a8');
  box(ctx, 238, 198, 7, 10, '#a8e4ffa0');
  circle(ctx, 218, 208, 2.2, '#ffe8b0');
  circle(ctx, 218, 208, 15, radial(ctx, 218, 208, 15, [[0, '#ffd88a66'], [1, '#ffd88a00']]));

  // Snowy stone lane with warm left reflection + cool vending-machine glow on right
  polygon(ctx, linear(ctx, 0, 250, 0, 344, [[0, tint.shadow + 'c8'], [.42, '#c8dae5'], [1, tint.shadow]]),
    [[198, 250], [238, 250], [306, 344], [134, 344]]);
  oval(ctx, 176, 282, 74, 34, radial(ctx, 176, 282, 74, [[0, '#ffa95c78'], [.5, '#ff8e4736'], [1, '#ff8e4700']]));
  oval(ctx, 258, 276, 78, 36, radial(ctx, 258, 276, 78, [[0, '#9beeff88'], [.48, '#66d6f53d'], [1, '#66d6f500']]));
  for (const [x, y, w, h] of [[194, 276, 18, 5], [220, 284, 22, 6], [182, 297, 24, 6], [218, 304, 26, 7], [200, 319, 28, 7]]) {
    oval(ctx, x, y, w * .5, h * .5, '#465e733b');
  }

  // Left wooden machiya / izakaya buildings
  polygon(ctx, '#28212b', [[148, 166], [190, 174], [190, 264], [148, 268]]);
  polygon(ctx, '#eef6f8', [[144, 166], [193, 173], [191, 178], [144, 171]]);
  box(ctx, 159, 188, 15, 16, '#39282c');
  box(ctx, 161, 190, 11, 12, '#f5ba6e');
  line(ctx, '#583b32', .9, [[166.5, 190], [166.5, 202]]);

  // Front-left izakaya facade
  polygon(ctx, linear(ctx, 78, 0, 172, 0, [[0, '#261e27'], [.55, '#432e30'], [1, '#312329']]),
    [[78, 148], [166, 160], [166, 276], [78, 276]]);
  for (let y = 164; y <= 270; y += 7) {
    line(ctx, '#1b141c6b', 1, [[80, y], [165, y + 2]]);
  }
  // Upper shoji window
  box(ctx, 108, 170, 30, 21, '#251a20');
  box(ctx, 110, 172, 26, 17, linear(ctx, 0, 172, 0, 189, [[0, '#ffe8a8'], [1, '#e8954c']]));
  for (const x of [118, 127]) line(ctx, '#5d3a2f', 1, [[x, 172], [x, 189]]);
  line(ctx, '#5d3a2f', 1, [[110, 180], [136, 180]]);

  // Upper snow-capped roof
  polygon(ctx, '#222836', [[72, 152], [116, 134], [174, 156], [166, 164], [74, 157]]);
  polygon(ctx, '#edf5f8', [[72, 148], [116, 130], [176, 153], [168, 159], [115, 139], [74, 154]]);
  line(ctx, '#fffdf4', 1.5, [[84, 144], [116, 131], [162, 149]]);

  // Ground-floor warm glowing shoji door + indigo noren curtain
  oval(ctx, 132, 246, 36, 30, radial(ctx, 132, 246, 36, [[0, '#ffb45c8a'], [1, '#ffb45c00']]));
  box(ctx, 104, 220, 52, 54, '#271a1f');
  box(ctx, 107, 223, 46, 48, linear(ctx, 0, 223, 0, 271, [[0, '#ffe5a3'], [.6, '#f4a253'], [1, '#cc703d']]));
  for (const x of [118, 130, 142]) line(ctx, '#58372c', 1.2, [[x, 223], [x, 271]]);
  for (const y of [235, 247, 259]) line(ctx, '#58372c', 1.1, [[107, y], [153, y]]);
  // Noren curtain panels
  for (let i = 0; i < 3; i++) {
    const nx = 107 + i * 15.6;
    rounded(ctx, nx, 222, 13.6, 19, 1.5, '#253c5e', '#172842');
    circle(ctx, nx + 6.8, 231, 2.3, '#dce8f2a8');
  }
  // Protruding snow-dusted awning
  polygon(ctx, '#2b303e', [[94, 211], [172, 214], [168, 223], [92, 219]]);
  polygon(ctx, '#eef6f8', [[94, 208], [174, 212], [170, 217], [92, 214]]);
  for (const [x, l] of [[104, 5], [126, 4], [152, 6], [167, 5]]) {
    line(ctx, '#d4edf5', 1.1, [[x, 216], [x, 216 + l]]);
  }
  // Vertical glowing izakaya sign
  rounded(ctx, 166, 180, 14, 34, 2.5, '#ffe7ad', '#5e3c2d');
  circle(ctx, 173, 197, 20, radial(ctx, 173, 197, 20, [[0, '#ffd48566'], [1, '#ffd48500']]));
  for (const y of [187, 194, 201, 208]) line(ctx, '#6e372c', 1.2, [[170, y], [176, y]]);

  // Right alley buildings
  polygon(ctx, '#202938', [[248, 168], [292, 162], [292, 262], [248, 260]]);
  polygon(ctx, '#e4f0f5', [[245, 167], [294, 161], [294, 166], [245, 171]]);

  // Front-right dark slate/timber shop building
  polygon(ctx, linear(ctx, 264, 0, 362, 0, [[0, '#2a3342'], [.6, '#232c3b'], [1, '#1a2230']]),
    [[266, 154], [360, 144], [360, 276], [266, 274]]);
  polygon(ctx, '#202938', [[258, 155], [322, 134], [366, 148], [360, 155], [264, 162]]);
  polygon(ctx, '#eaf4f8', [[258, 151], [322, 130], [366, 144], [361, 150], [322, 138], [262, 156]]);
  // Warm right-side upper window
  box(ctx, 304, 174, 26, 19, '#1b2230');
  box(ctx, 306, 176, 22, 15, linear(ctx, 0, 176, 0, 191, [[0, '#ffe3a6'], [1, '#df9352']]));
  line(ctx, '#4f3834', 1, [[317, 176], [317, 191]]);
  // Small glowing door right of vending machine
  box(ctx, 304, 225, 30, 48, '#231e28');
  box(ctx, 307, 228, 24, 34, linear(ctx, 0, 228, 0, 262, [[0, '#ffdc9c'], [1, '#d88246']]));
  line(ctx, '#4d3530', 1.1, [[319, 228], [319, 262]]);
  polygon(ctx, '#283140', [[298, 214], [346, 212], [346, 220], [298, 222]]);
  polygon(ctx, '#eaf4f8', [[298, 211], [346, 209], [346, 215], [298, 217]]);

  // Hero Glowing Japanese Vending Machine (自動販売機)
  oval(ctx, 274, 236, 54, 48, radial(ctx, 274, 236, 54, [[0, '#aef2ff78'], [.48, '#66d2f532'], [1, '#66d2f500']]));
  rounded(ctx, 255, 206, 38, 66, 3, '#d9e5ee', '#2b3949');
  // Snow cap on top of vending machine
  polygon(ctx, '#f2f9fc', [[254, 206], [294, 206], [292, 210], [256, 210]]);
  // Crimson lower band
  box(ctx, 256, 245, 36, 26, '#b94148');
  box(ctx, 256, 245, 36, 2.5, '#f2d3b3');
  // Illuminated drink display case
  rounded(ctx, 259, 211, 30, 31, 1.5, linear(ctx, 0, 211, 0, 242, [[0, '#f2feff'], [.55, '#c7f4ff'], [1, '#92e1fa']]), '#426073');
  const rows = [
    ['#d94b54', '#e8a846', '#56a868', '#3e7cc2', '#f2efe8', '#d94b54'],
    ['#488ad1', '#f0c458', '#d6514b', '#5ea66a', '#488ad1', '#e88b48'],
    ['#d94b54', '#5c9e64', '#f2efe8', '#d94b54', '#e8a846', '#3e7cc2']
  ];
  rows.forEach((cans, rIdx) => {
    const ry = 214 + rIdx * 9.5;
    cans.forEach((col, cIdx) => {
      box(ctx, 261 + cIdx * 4.4, ry, 3.2, 5.8, col);
      box(ctx, 261 + cIdx * 4.4, ry, 3.2, 1.1, '#ffffffaa');
    });
    // Cold (blue) and hot (red) indicator strips
    box(ctx, 260.5, ry + 6.5, 13, 1.4, '#3a8ee0');
    box(ctx, 274.5, ry + 6.5, 13, 1.4, '#df4b48');
  });
  // Dispenser flap and coin panel
  rounded(ctx, 261, 255, 22, 11, 1.5, '#1d2735', '#52343c');
  box(ctx, 263, 257, 18, 3, '#7bd9f53d');
  box(ctx, 285, 250, 4.5, 8, '#263242');
  circle(ctx, 287.2, 252, 1, '#9bf7c4');

  // Overhead power lines & lantern wire across the alley
  ctx.strokeStyle = '#18212ea8';
  ctx.lineWidth = .9;
  for (const [x1, y1, cx, cy, x2, y2] of [
    [122, 148, 214, 166, 308, 148],
    [152, 166, 218, 181, 284, 165],
    [164, 182, 216, 194, 264, 182]
  ]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }

  // Hanging glowing chochin paper lanterns
  paintLantern(ctx, 162, 228, 6, 8.2, true);
  paintLantern(ctx, 182, 198, 5, 7, false);
  paintLantern(ctx, 206, 189, 4.4, 6.2, true);
  paintLantern(ctx, 232, 189, 4.4, 6.2, false);
  paintLantern(ctx, 252, 197, 5, 7, true);
  paintLantern(ctx, 114, 226, 5.4, 7.4, true);

  // Soft snow drifts tucking building bases into the snowbank
  oval(ctx, 116, 276, 48, 10, tint.ice + 'd8');
  oval(ctx, 314, 276, 48, 10, tint.ice + 'd8');
}

function paintStar(ctx, x, y, outerR, innerR, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function paintStarryPine(ctx, tint) {
  // Warm golden glow reflected on the snowbank beneath the tree
  oval(ctx, 220, 280, 116, 32, radial(ctx, 220, 280, 116, [[0, '#ffd4857a'], [.45, '#f2b76b33'], [1, '#f2b76b00']]));
  oval(ctx, 220, 278, 66, 12, tint.shadow + '96');

  // Trunk
  rounded(ctx, 211, 252, 18, 27, 2, linear(ctx, 211, 0, 229, 0, [[0, '#3a241f'], [.5, '#684435'], [1, '#2f1d1a']]));

  // Grand 7-tier decorated Christmas tree
  const tiers = [
    { topY: 106, w: 19, h: 30 },
    { topY: 124, w: 30, h: 35 },
    { topY: 145, w: 41, h: 38 },
    { topY: 168, w: 52, h: 42 },
    { topY: 193, w: 63, h: 45 },
    { topY: 219, w: 74, h: 47 },
    { topY: 244, w: 84, h: 40 }
  ];
  for (let i = tiers.length - 1; i >= 0; i--) {
    const { topY, w, h } = tiers[i];
    const bot = topY + h;
    // Deep shadow underside
    polygon(ctx, '#0b2528', [
      [220, topY], [220 + w * .56, topY + h * .55], [220 + w, bot],
      [220 + w * .45, bot - 3], [220, bot + 5], [220 - w * .45, bot - 3],
      [220 - w, bot], [220 - w * .56, topY + h * .55]
    ]);
    // Rich conifer body
    const boughGrad = linear(ctx, 220 - w, topY, 220 + w, bot, [
      [0, '#1f5a4a'], [.48, '#14443c'], [1, tint.pine]
    ]);
    polygon(ctx, boughGrad, [
      [220, topY], [220 + w * .52, topY + h * .52], [220 + w * .95, bot - 2],
      [220 + w * .42, bot - 5], [220, bot + 2], [220 - w * .42, bot - 5],
      [220 - w * .95, bot - 2], [220 - w * .52, topY + h * .52]
    ]);
    // Crisp snow-frosted branch tips on both sides
    ctx.globalAlpha = .72;
    polygon(ctx, tint.ice, [
      [220, topY + 2], [220 - w * .22, topY + h * .44], [220 - w * .84, bot - 4],
      [220 - w * .48, bot - 7], [220 - w * .4, topY + h * .48]
    ]);
    ctx.globalAlpha = .46;
    polygon(ctx, '#eef9fd', [
      [220, topY + 2], [220 + w * .24, topY + h * .44], [220 + w * .82, bot - 4],
      [220 + w * .48, bot - 7], [220 + w * .38, topY + h * .48]
    ]);
    ctx.globalAlpha = 1;
  }

  // Draped golden tinsel garlands and warm fairy lights
  const garlands = [
    [206, 134, 220, 144, 234, 136],
    [194, 158, 220, 171, 246, 160],
    [183, 184, 220, 200, 257, 186],
    [172, 212, 220, 230, 268, 214],
    [161, 240, 220, 260, 279, 242]
  ];
  for (const [x1, y1, cx, cy, x2, y2] of garlands) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = '#f3cc808c';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    const bulbs = 6;
    for (let b = 0; b <= bulbs; b++) {
      const t = b / bulbs;
      const mt = 1 - t;
      const bx = mt * mt * x1 + 2 * mt * t * cx + t * t * x2;
      const by = mt * mt * y1 + 2 * mt * t * cy + t * t * y2;
      circle(ctx, bx, by, 7, radial(ctx, bx, by, 7, [[0, '#ffdc8a7a'], [1, '#ffdc8a00']]));
      circle(ctx, bx, by, 1.5, '#fff6cc');
    }
  }

  // Jewel-toned glass ornaments with specular glint
  const ornaments = [
    [220, 129, '#f3c46b'],
    [209, 151, '#df5569'], [232, 153, '#7ce3cc'],
    [198, 175, '#f5efe6'], [221, 179, '#f3c46b'], [243, 177, '#df5569'],
    [188, 203, '#7ce3cc'], [211, 206, '#df5569'], [233, 204, '#f3c46b'], [254, 204, '#f5efe6'],
    [176, 231, '#f3c46b'], [199, 234, '#7ce3cc'], [222, 235, '#df5569'], [245, 233, '#f5efe6'], [265, 231, '#f3c46b'],
    [168, 257, '#df5569'], [194, 260, '#f3c46b'], [219, 262, '#7ce3cc'], [246, 260, '#df5569'], [271, 256, '#7ce3cc']
  ];
  for (const [ox, oy, col] of ornaments) {
    circle(ctx, ox, oy + .9, 3.2, '#09182075');
    circle(ctx, ox, oy, 3.1, col);
    circle(ctx, ox - 1, oy - 1, .95, '#ffffffcc');
  }

  // Radiant golden star topper
  circle(ctx, 220, 102, 34, radial(ctx, 220, 102, 34, [[0, '#fff2b09c'], [.36, '#ffcb6e4a'], [1, '#ffcb6e00']]));
  sparkle(ctx, 220, 102, 15, '#fff4be85');
  paintStar(ctx, 220, 102, 10.5, 4.6, '#f6c86a');
  paintStar(ctx, 220, 102, 6.2, 2.8, '#fff7d4');

  // Wrapped miniature gifts nestled in the snow at the tree base
  const gifts = [
    [179, 267, 18, 14, '#c74a5a', '#f5d28c'],
    [199, 270, 14, 12, '#3a6c60', '#f7ebd4'],
    [226, 271, 17, 12, '#e3b366', '#9e3545'],
    [246, 267, 16, 14, '#3d5e85', '#eaf3f8']
  ];
  for (const [gx, gy, gw, gh, fill, ribbon] of gifts) {
    oval(ctx, gx + gw * .5, gy + gh + 1, gw * .65, 3, tint.shadow + '80');
    rounded(ctx, gx, gy, gw, gh, 1.5, fill, '#1a232e66');
    box(ctx, gx + gw * .5 - 1.3, gy, 2.6, gh, ribbon);
    box(ctx, gx, gy + gh * .45 - 1, gw, 2.2, ribbon);
    oval(ctx, gx + gw * .5 - 2.3, gy - 1.2, 2.6, 1.4, ribbon, -.3);
    oval(ctx, gx + gw * .5 + 2.3, gy - 1.2, 2.6, 1.4, ribbon, .3);
  }
}

function paintLandscape(ctx, scene, tint) {
  const random = randomFrom(991);
  for (let x = 79; x < 370; x += 9 + random() * 8) {
    const height = 21 + random() * 41;
    const clearCenter = (scene === 'cat' && x >= 146 && x <= 296)
      || (scene === 'alley' && x >= 88 && x <= 352)
      || (scene === 'pine' && x >= 148 && x <= 292);
    if (!clearCenter) pine(ctx, x, 261 - random() * 19, height, tint, .38);
  }
  paintSnowbank(ctx, tint);
  if (scene === 'cabin') paintCabin(ctx, tint);
  if (scene === 'train') paintTrain(ctx, tint);
  if (scene === 'cat') paintCat(ctx, tint);
  if (scene === 'alley') paintAlley(ctx, tint);
  if (scene === 'pine') paintStarryPine(ctx, tint);
  const front = scene === 'train'
    ? [[79,299,77],[98,300,63],[352,304,70],[374,303,85]]
    : scene === 'alley'
      ? [[76,298,64],[364,298,66]]
      : scene === 'pine'
        ? [[88,294,76],[112,289,55],[328,289,55],[352,294,76]]
        : [[91,290,85],[112,284,65],[124,293,49],[307,287,48],[336,291,71],[354,291,83]];
  for (const [x,y,h] of front) {
    oval(ctx, x+3, y-3, h*.29, 4, tint.shadow + '69', -.06);
    pine(ctx, x, y, h, tint, .95);
  }
  const snow = randomFrom(36);
  for (let i = 0; i < 24; i++) {
    const x = 87 + snow()*268;
    const y = 292 + snow()*41;
    oval(ctx, x, y, 1 + snow()*3, .55, '#f8faff9d', -.08);
  }
}

function paintGlass(ctx, tint) {
  ctx.save();
  sphereClip(ctx);
  const edge = ctx.createRadialGradient(CX-21, CY-26, 81, CX, CY, RADIUS);
  edge.addColorStop(0, '#ffffff00');
  edge.addColorStop(.73, tint.glow + '04');
  edge.addColorStop(.92, tint.glow + '37');
  edge.addColorStop(.981, '#e8faff8a');
  edge.addColorStop(1, '#65a8c444');
  circle(ctx, CX, CY, RADIUS, edge);
  circle(ctx, CX, CY, RADIUS, radial(ctx, 118, 105, 87, [[0,'#dff5ff2f'],[.39,'#dbf3ff12'],[1,'#fff0']]));
  const reflection = linear(ctx, 98, 51, 168, 137, [[0,'#effbffd7'],[.35,'#f0fbff66'],[1,'#ffffff00']]);
  ctx.beginPath();
  ctx.moveTo(87, 112);
  ctx.bezierCurveTo(103, 71, 136, 49, 177, 38);
  ctx.bezierCurveTo(156, 51, 131, 77, 115, 108);
  ctx.bezierCurveTo(101, 135, 90, 145, 84, 142);
  ctx.bezierCurveTo(77, 139, 80, 128, 87, 112);
  ctx.fillStyle = reflection;
  ctx.fill();
  oval(ctx, 112, 84, 7, 25, '#f7fbff56', .81);
  oval(ctx, 131, 61, 3.2, 10, '#ffffff8a', 1);
  oval(ctx, 154, 48, 2.5, 9, '#ffffff55', 1.16);
  const right = linear(ctx, 380, 182, 308, 246, [[0,'#edfbff6b'],[1,'#ffffff00']]);
  ctx.beginPath();
  ctx.moveTo(368, 140);
  ctx.bezierCurveTo(388, 180, 376, 238, 350, 265);
  ctx.bezierCurveTo(361, 241, 363, 220, 356, 192);
  ctx.bezierCurveTo(352, 168, 359, 158, 368, 140);
  ctx.fillStyle = right;
  ctx.fill();
  ctx.restore();

  const rim = linear(ctx, 94, 42, 339, 321, [[0,'#f4fbffe8'],[.22,'#a1d3edbb'],[.59,'#aecee660'],[.82,'#d4f2f4dd'],[1,'#5a8caaad']]);
  arc(ctx, RADIUS, 0, TAU, rim, 1.45);
  arc(ctx, RADIUS + 2, 3.33, 5.43, '#accce747', .7);
  arc(ctx, RADIUS - 3.6, .12, .90, '#e3f8fbbb', 1.05);
  arc(ctx, RADIUS - 6, 3.55, 4.28, '#f8fdff74', 1);
  arc(ctx, RADIUS - 5, 5.55, 5.97, '#e9f9ff75', .8);
  arc(ctx, RADIUS - 7, 1.94, 2.95, '#badff581', .8);
}

function paintSeal(ctx, tint) {
  ctx.save();
  sphereClip(ctx);
  circle(ctx, CX, CY, RADIUS, radial(ctx, 167, 133, 222, [[0,'#d2e4ebd9'],[.55,tint.glow+'ad'],[1,'#7e99b7ec']]));
  const ice = randomFrom(740);
  for (let index = 0; index < 620; index++) {
    const x = 55 + ice() * 330;
    const y = 18 + ice() * 328;
    circle(ctx, x, y, .3 + ice() * 1.25, index % 4 ? '#f1fbff4a' : '#405a763c');
  }
  for (const [x,y,r] of [[118,120,18],[153,223,13],[269,111,19],[312,227,28],[194,271,15],[289,276,10]]) {
    for (let index = 0; index < 6; index++) {
      const angle = index * TAU/6;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      line(ctx,'#fff9',.8,[[0,0],[0,-r]]);
      line(ctx,'#fff9',.75,[[-r*.2,-r*.52],[0,-r*.74],[r*.2,-r*.52]]);
      ctx.restore();
    }
  }
  ctx.save();
  ctx.translate(CX, CY-4);
  ctx.rotate(-.26);
  const band = linear(ctx, 0,-20,0,20,[[0,'#bd6a71'],[.16,'#8b3a49'],[.55,'#743040'],[1,'#b2505b']]);
  box(ctx,-180,-16,360,32,band);
  line(ctx, '#edb68d', 1.1, [[-180,-12],[180,-12]]);
  line(ctx, '#edb68d', 1.1, [[-180,12],[180,12]]);
  ctx.restore();
  ctx.restore();

  ctx.save();
  ctx.translate(CX, CY-4);
  ctx.shadowColor = '#31111c8c';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  polygon(ctx, '#913f4d', [[-7,3],[-34,34],[-22,31],[-21,45],[4,7],[11,43],[20,34],[30,38],[8,1]]);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side,1);
    ctx.beginPath();
    ctx.moveTo(2,0);
    ctx.bezierCurveTo(14,-27,43,-29,41,-11);
    ctx.bezierCurveTo(39,5,19,9,2,3);
    ctx.fillStyle = linear(ctx,2,5,28,-23,[[0,'#713040'],[.58,'#a84b5b'],[1,'#e0918a']]);
    ctx.fill();
    ctx.lineWidth = .9;
    ctx.strokeStyle = '#edb68d';
    ctx.stroke();
    ctx.restore();
  }
  rounded(ctx, -6, -6, 12, 14, 3, '#c17172', '#e2aa88');
  ctx.restore();
}

function paintBase(ctx, recipient) {
  ctx.save();
  ctx.translate(220, 411);
  ctx.scale(1, .12);
  circle(ctx, 0, 0, 168, radial(ctx, 0, 0, 168, [[0,'#01050de6'],[.61,'#02060bbc'],[1,'#03070b00']]));
  ctx.restore();

  const brass = linear(ctx, 88, 0, 353, 0, [[0,'#251b1e'],[.07,'#76513e'],[.19,'#b18557'],[.37,'#d2a66e'],
    [.57,'#a2754b'],[.81,'#8f6040'],[.93,'#51372e'],[1,'#271e21']]);
  const wood = linear(ctx, 83, 0, 360, 0, [[0,'#211b23'],[.09,'#47302e'],[.29,'#785039'],[.47,'#7a4e35'],
    [.7,'#51332c'],[.91,'#392724'],[1,'#20191e']]);
  oval(ctx, 220, 337, 120, 19, '#261d23');
  oval(ctx, 220, 333, 119, 15, brass);
  oval(ctx, 220, 330, 110, 10, '#3a3032');
  ctx.beginPath();
  ctx.moveTo(106, 337);
  ctx.bezierCurveTo(106, 357, 99, 375, 81, 386);
  ctx.quadraticCurveTo(76, 394, 82, 400);
  ctx.bezierCurveTo(107, 420, 333, 420, 359, 400);
  ctx.quadraticCurveTo(364, 394, 359, 386);
  ctx.bezierCurveTo(342, 375, 334, 357, 334, 337);
  ctx.bezierCurveTo(283, 353, 158, 353, 106, 337);
  ctx.closePath();
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const grain = randomFrom(419);
  for (let index = 0; index < 33; index++) {
    const y = 343 + grain() * 57;
    ctx.beginPath();
    ctx.moveTo(78, y);
    ctx.bezierCurveTo(159, y+12+grain()*10, 294, y+8+grain()*12, 363, y);
    ctx.strokeStyle = index % 3 ? '#edab6524' : '#190e2370';
    ctx.lineWidth = .35 + grain();
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(105, 334);
  ctx.bezierCurveTo(148, 353, 287, 353, 335, 334);
  ctx.lineTo(334, 341);
  ctx.bezierCurveTo(287, 361, 153, 360, 105, 341);
  ctx.closePath();
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(82, 388);
  ctx.bezierCurveTo(124, 409, 316, 410, 358, 388);
  ctx.lineTo(359, 396);
  ctx.bezierCurveTo(305, 419, 135, 419, 81, 396);
  ctx.closePath();
  ctx.fillStyle = brass;
  ctx.fill();
  ctx.lineWidth = .8;
  ctx.strokeStyle = '#dba9709c';
  ctx.stroke();
  const plaque = linear(ctx,0,362,0,396,[[0,'#83613f'],[.13,'#d1a877'],[.36,'#e1b883'],[.79,'#b18251'],[1,'#694931']]);
  rounded(ctx, 151, 362, 138, 34, 6, '#261c21', '#b58b62');
  rounded(ctx, 153, 364, 134, 30, 5, plaque, '#edc28b');
  for (const x of [160, 280]) {
    circle(ctx, x, 379, 1.6, '#6e4d37');
    line(ctx, '#f0c894', .55, [[x-1,379.5],[x+1,378.5]]);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const inscription = recipient ? 'For ' + recipient : 'For you';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = '#3b291e';
  if (ctx.measureText(inscription).width > 108) ctx.font = 'italic 12px Georgia, serif';
  const letters = characters(inscription);
  if (ctx.measureText(inscription).width > 108) {
    while (letters.length && ctx.measureText(letters.join('') + '…').width > 108) letters.pop();
    letters.push('…');
  }
  ctx.fillText(letters.join(''), 220, 380);
}

const layerCache = new Map();

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function sceneLayers(scene, theme, resolution) {
  const key = scene + '/' + theme + '/' + resolution;
  if (layerCache.has(key)) return layerCache.get(key);
  const tint = THEMES[theme];
  const layers = ['sky', 'land', 'glass'].map(() => surface(WIDTH*resolution, HEIGHT*resolution));
  const [sky, land, glass] = layers.map(layer => {
    const ctx = layer.getContext('2d');
    ctx.scale(resolution, resolution);
    return ctx;
  });
  paintSky(sky, scene, tint);
  paintLandscape(land, scene, tint);
  paintGlass(glass, tint);
  // Keep enough layers for all 5 scenes and thumbnails without retaining every DPR.
  if (layerCache.size >= 24) layerCache.delete(layerCache.keys().next().value);
  const result = { sky: layers[0], land: layers[1], glass: layers[2] };
  layerCache.set(key, result);
  return result;
}

function paintFlakes(ctx, flakes, time = 0, calm = false) {
  for (const flake of flakes) {
    const glint = calm ? .95 : .88 + Math.sin(time*1.7 + flake.phase)*.12;
    ctx.globalAlpha = flake.opacity * glint;
    if (flake.spark) sparkle(ctx, flake.x, flake.y, flake.size * 2.5, '#fff8e7');
    else circle(ctx, flake.x, flake.y, flake.size, '#f3faff');
  }
  ctx.globalAlpha = 1;
}

function composeGlobe(ctx, layers, gift, options = {}) {
  const { flakes = [], tiltX = 0, tiltY = 0, seal = null, base = null, time = 0, calm = false } = options;
  ctx.save();
  sphereClip(ctx);
  ctx.drawImage(layers.sky, -tiltX*.26, -tiltY*.26, WIDTH, HEIGHT);
  ctx.drawImage(layers.land, tiltX, tiltY, WIDTH, HEIGHT);
  paintFlakes(ctx, flakes, time, calm);
  ctx.restore();
  ctx.drawImage(layers.glass, 0, 0, WIDTH, HEIGHT);
  if (seal) ctx.drawImage(seal, 0, 0, WIDTH, HEIGHT);
  if (base) ctx.drawImage(base, 0, 0, WIDTH, HEIGHT);
  else paintBase(ctx, gift.to);
}

function createFlakes(count, random = Math.random) {
  return Array.from({ length: count }, (_, index) => {
    const angle = random() * TAU;
    const distance = Math.sqrt(random()) * (RADIUS-5);
    return {
      x: CX + Math.cos(angle)*distance,
      y: CY + Math.sin(angle)*distance,
      vx: 0, vy: 8, rest: 0,
      size: .58 + Math.pow(random(), 2.2)*1.95,
      opacity: .37 + random()*.59,
      phase: random()*TAU,
      spark: index % 23 === 0
    };
  });
}

function drawPreview(canvas, gift, panorama = false) {
  const ctx = canvas.getContext('2d');
  const layers = sceneLayers(gift.scene, gift.theme, 1);
  if (panorama) {
    const y = gift.scene === 'cat' ? 112 : gift.scene === 'pine' ? 84 : gift.scene === 'alley' ? 140 : 147;
    ctx.drawImage(layers.sky, 71, y, 298, 130, 0, 0, canvas.width, canvas.height);
    ctx.drawImage(layers.land, 71, y, 298, 130, 0, 0, canvas.width, canvas.height);
    return;
  }
  ctx.scale(canvas.width/WIDTH, canvas.height/HEIGHT);
  composeGlobe(ctx, layers, gift, { flakes: createFlakes(28, randomFrom(402)), calm: true });
}

function createGlobe(canvas, reducedMotion) {
  const ctx = canvas.getContext('2d');
  let gift = DEFAULT_GIFT;
  let sealed = false;
  let sealLayer = null;
  let base = null;
  let layers;
  let resolution = 1;
  let calm = reducedMotion.matches;
  let flakes = [];
  let frame = 0;
  let last = 0;
  let time = 0;
  let energy = 0;
  let tiltX = 0;
  let tiltY = 0;
  let aimX = 0;
  let aimY = 0;

  function draw() {
    if (!layers) return;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    composeGlobe(ctx, layers, gift, { flakes, tiltX, tiltY, seal: sealed ? sealLayer : null, base, time, calm });
  }

  function setGift(nextGift, nextSealed = false) {
    const repaintBase = !base || gift.to !== nextGift.to;
    const repaintSeal = nextSealed && (!sealLayer || gift.theme !== nextGift.theme);
    if (!layers || gift.scene !== nextGift.scene || gift.theme !== nextGift.theme) {
      layers = sceneLayers(nextGift.scene, nextGift.theme, resolution);
    }
    gift = nextGift;
    sealed = nextSealed;
    if (repaintBase) {
      base = surface(WIDTH*resolution, HEIGHT*resolution);
      const baseContext = base.getContext('2d');
      baseContext.scale(resolution, resolution);
      paintBase(baseContext, gift.to);
    }
    if (repaintSeal) {
      sealLayer = surface(WIDTH*resolution, HEIGHT*resolution);
      const sealContext = sealLayer.getContext('2d');
      sealContext.scale(resolution, resolution);
      paintSeal(sealContext, THEMES[gift.theme]);
    }
    draw();
  }

  function resize(force = false) {
    const width = canvas.getBoundingClientRect().width || WIDTH;
    const dpr = window.devicePixelRatio || 1;
    const size = Math.max(1, Math.round(width * Math.min(2, dpr)));
    if (!force && layers && canvas.width === size) return;
    canvas.width = size;
    canvas.height = Math.max(1, Math.round(size * HEIGHT/WIDTH));
    ctx.setTransform(size/WIDTH, 0, 0, canvas.height/HEIGHT, 0, 0);
    resolution = size > WIDTH ? 2 : 1;
    const count = calm ? 38 : Math.min(350, Math.round(width * .37 * Math.min(1.9, dpr)));
    flakes = createFlakes(count, calm ? randomFrom(417) : Math.random);
    layers = null;
    base = null;
    sealLayer = null;
    setGift(gift, sealed);
  }

  function tick(now) {
    if (document.hidden || calm) {
      frame = 0;
      return;
    }
    const dt = last ? Math.min(.042, (now-last)/1000) : 0;
    last = now;
    time += dt;
    energy *= Math.exp(-dt * .83);
    aimX *= Math.exp(-dt * 2.1);
    aimY *= Math.exp(-dt * 2.1);
    tiltX += (aimX-tiltX) * Math.min(1, dt*8);
    tiltY += (aimY-tiltY) * Math.min(1, dt*8);
    const resistance = Math.exp(-dt * 1.75);
    const rim = RADIUS-3;
    for (const flake of flakes) {
      const dx = flake.x-CX;
      const dy = flake.y-CY;
      if (flake.rest > 0) {
        flake.rest -= dt;
        if (flake.rest <= 0) {
          flake.x = CX + (Math.random()-.5)*RADIUS*1.7;
          flake.y = CY-Math.sqrt(RADIUS*RADIUS-(flake.x-CX)**2)+4;
          flake.vx = 0;
          flake.vy = 8;
        }
        continue;
      }
      flake.vx = flake.vx*resistance + (Math.sin(time*1.6+flake.phase)*9 - dy*energy*.72) * dt;
      flake.vy = flake.vy*resistance + (21 + dx*energy*.58) * dt;
      flake.x += flake.vx*dt;
      flake.y += flake.vy*dt;
      const x = flake.x-CX;
      const y = flake.y-CY;
      const distance = Math.hypot(x,y);
      if (distance > rim) {
        const nx = x/distance;
        const ny = y/distance;
        flake.x = CX + nx*rim;
        flake.y = CY + ny*rim;
        const normal = flake.vx*nx + flake.vy*ny;
        if (normal > 0) {
          flake.vx -= normal*nx*1.25;
          flake.vy -= normal*ny*1.25;
        }
        if (energy < .25 && ny > .55) flake.rest = 1 + Math.random()*3;
      }
    }
    draw();
    frame = requestAnimationFrame(tick);
  }

  function syncAnimation() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (!document.hidden && !calm) frame = requestAnimationFrame(tick);
  }

  function move(dx, dy, strength = 1) {
    if (calm) return;
    energy = Math.min(3.5, energy + strength*.8);
    aimX = Math.max(-8, Math.min(8, aimX + dx*.09));
    aimY = Math.max(-4, Math.min(4, aimY + dy*.06));
    for (const flake of flakes) {
      flake.rest = 0;
      const scatter = Math.random()-.5;
      flake.vx = Math.max(-320, Math.min(320, flake.vx + dx*.64 + scatter*40*strength));
      flake.vy = Math.max(-320, Math.min(320, flake.vy + dy*.4 - (16+scatter*26)*strength));
    }
  }

  document.addEventListener('visibilitychange', syncAnimation);
  if (typeof reducedMotion.addEventListener === 'function') {
    reducedMotion.addEventListener('change', event => {
      calm = event.matches;
      tiltX = tiltY = aimX = aimY = energy = 0;
      resize(true);
      syncAnimation();
    });
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => resize()).observe(canvas);
  window.addEventListener('resize', () => resize());
  resize(true);
  syncAnimation();
  return { setGift, move };
}

function createChime(initialMuted) {
  let audio;
  let output;
  let reverb;
  let active;
  let activeOscillators = [];
  let stopTimer;
  let muted = initialMuted;
  let generation = 0;

  async function unlock() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      if (!audio) {
        audio = new Audio();
        output = audio.createGain();
        output.gain.value = muted ? 0 : .68;
        output.connect(audio.destination);
        reverb = audio.createConvolver();
        const length = Math.floor(audio.sampleRate * 1.08);
        const impulse = audio.createBuffer(2, length, audio.sampleRate);
        const random = randomFrom(314);
        for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
          const samples = impulse.getChannelData(channel);
          for (let i = 0; i < length; i++) {
            samples[i] = (random()*2-1) * (1-i/length)**3.8;
          }
        }
        reverb.buffer = impulse;
        const wet = audio.createGain();
        wet.gain.value = .24;
        reverb.connect(wet);
        wet.connect(output);
      }
      if (audio.state !== 'running') await audio.resume();
      return audio.state === 'running';
    } catch {
      return false;
    }
  }

  function stop() {
    generation++;
    window.clearTimeout(stopTimer);
    stopTimer = 0;
    if (active && audio) active.gain.setTargetAtTime(.0001, audio.currentTime, .022);
    if (activeOscillators.length && audio) {
      const stopAt = audio.currentTime + .09;
      for (const osc of activeOscillators) {
        try { osc.stop(stopAt); } catch {}
      }
      activeOscillators = [];
    }
  }

  async function play(notes) {
    stop();
    const playId = generation;
    if (muted || !await unlock() || muted || playId !== generation) return;
    const start = audio.currentTime + .014;
    const bus = audio.createGain();
    const oscillators = [];
    active = bus;
    activeOscillators = oscillators;
    bus.connect(output);
    bus.connect(reverb);
    for (const [index, midi] of notes.entries()) {
      const time = start + CHIME_OFFSETS[index] / 1000;
      const frequency = 440 * 2**((midi-69)/12);
      for (const [ratio, amplitude, decay, shape] of [[1,.145,CHIME_DECAY,'sine'],[2,.035,.51,'triangle'],[3.99,.016,.24,'sine'],[6.14,.007,.13,'sine']]) {
        const oscillator = audio.createOscillator();
        const envelope = audio.createGain();
        oscillator.type = shape;
        oscillator.frequency.value = ratio*frequency;
        envelope.gain.setValueAtTime(.0001, time);
        envelope.gain.exponentialRampToValueAtTime(amplitude*(index % 4 === 0 ? 1 : .84), time + .009);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + decay);
        oscillator.connect(envelope);
        envelope.connect(bus);
        oscillator.start(time);
        oscillators.push(oscillator);
        oscillator.onended = () => {
          oscillator.disconnect();
          envelope.disconnect();
          if (index === notes.length - 1 && ratio === 1) {
            bus.disconnect();
            if (active === bus) active = null;
            if (activeOscillators === oscillators) activeOscillators = [];
          }
        };
      }
    }
    stopTimer = window.setTimeout(() => {
      if (activeOscillators !== oscillators) return;
      const endAt = audio ? audio.currentTime + .01 : 0;
      for (const osc of oscillators) {
        try { osc.stop(endAt); } catch {}
      }
      activeOscillators = [];
      stopTimer = 0;
    }, CHIME_LENGTH + 40);
  }

  function setMuted(value) {
    muted = value;
    if (muted) stop();
    if (!audio) return;
    output.gain.setTargetAtTime(muted ? 0 : .68, audio.currentTime, .021);
  }

  return { unlock, play, stop, setMuted };
}

const STORAGE_KEY = 'chimeglobe.v1';
let memoryState;

function readDeviceState() {
  if (memoryState) return memoryState;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const value = JSON.parse(saved);
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    }
  } catch {
    // Access can be blocked for file URLs or when browser storage is disabled.
  }
  return { gifts: [], bells: {}, shakes: 0, muted: false };
}

function writeDeviceState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    memoryState = undefined;
  } catch {
    // Keep the current session usable even when persistent storage is unavailable.
    memoryState = state;
  }
}

function plainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function savedGifts(state) {
  if (!Array.isArray(state.gifts)) return [];
  const seen = new Set(SEEDS.map(row => row.id));
  return state.gifts.filter(row => {
    if (!row || typeof row.id !== 'string' || seen.has(row.id) || !normalizeGift(row)) return false;
    seen.add(row.id);
    return true;
  });
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

const ShelfStore = {
  async getAll() {
    const state = readDeviceState();
    const bells = plainObject(state.bells);
    const belled = plainObject(state.belled);
    return [...savedGifts(state), ...SEEDS].map(gift => {
      const total = Object.hasOwn(bells, gift.id) ? count(bells[gift.id]) : 0;
      const rung = (Object.hasOwn(belled, gift.id) && belled[gift.id] === true) || total > 0;
      return { ...gift, bells: total, belled: rung };
    });
  },
  async add(value) {
    const gift = normalizeGift(value);
    if (!gift) return null;
    const state = readDeviceState();
    const gifts = savedGifts(state);
    const signature = encodeGift(gift);
    const existing = [...gifts, ...SEEDS].find(row => encodeGift(row) === signature);
    if (existing) return existing;
    const id = 'made-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    const row = { ...gift, id };
    writeDeviceState({ ...state, gifts: [row, ...gifts] });
    return row;
  },
  async bell(id) {
    if (typeof id !== 'string') return 0;
    const state = readDeviceState();
    if (![...savedGifts(state), ...SEEDS].some(gift => gift.id === id)) return 0;
    const currentBells = plainObject(state.bells);
    const currentBelled = plainObject(state.belled);
    const existing = Object.hasOwn(currentBells, id) ? count(currentBells[id]) : 0;
    if ((Object.hasOwn(currentBelled, id) && currentBelled[id] === true) || existing > 0) return existing;
    const bells = { ...currentBells, [id]: existing + 1 };
    const belled = { ...currentBelled, [id]: true };
    writeDeviceState({ ...state, bells, belled });
    return bells[id];
  }
};

function wrapText(ctx, value, maxWidth) {
  const lines = [];
  let lineText = '';
  for (const token of value.match(/\s+|[^\s]+/gu) || []) {
    if (ctx.measureText(lineText + token).width <= maxWidth) {
      lineText += token;
      continue;
    }
    if (lineText.trim()) lines.push(lineText.trim());
    lineText = '';
    if (ctx.measureText(token).width <= maxWidth) lineText = token.trimStart();
    else {
      for (const glyph of characters(token.trim())) {
        if (ctx.measureText(lineText + glyph).width > maxWidth && lineText) {
          lines.push(lineText);
          lineText = '';
        }
        lineText += glyph;
      }
    }
  }
  if (lineText.trim()) lines.push(lineText.trim());
  return lines;
}

function makePostcard(gift) {
  const canvas = surface(1080, 1350);
  const ctx = canvas.getContext('2d');
  const tint = THEMES[gift.theme];
  box(ctx, 0, 0, 1080, 1350, tint.sky);
  box(ctx, 0, 0, 1080, 1350, radial(ctx, 540, 522, 750, [[0,tint.horizon],[.72,tint.sky],[1,'#0c1521']]));
  ctx.strokeStyle = '#cfa5747c';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(38, 38, 1004, 1274);
  const stars = randomFrom(661);
  for (let index = 0; index < 110; index++) {
    const x = 55 + stars()*970;
    const y = 62 + stars()*907;
    if (Math.abs(x-540) < 240 && y < 186) continue;
    circle(ctx, x, y, .5 + stars()*1.7, index % 6 ? '#e6f5ff82' : '#f8d7a4c6');
  }
  sparkle(ctx, 540, 90, 14, '#eac38d');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6dbb4';
  ctx.font = '31px Georgia, serif';
  ctx.fillText('ChimeGlobe', 540, 146);
  ctx.save();
  ctx.translate(123, 155);
  ctx.scale(1.895, 1.895);
  composeGlobe(ctx, sceneLayers(gift.scene, gift.theme, 2), gift, {
    flakes: createFlakes(106, randomFrom(4488)), calm: true
  });
  ctx.restore();
  line(ctx, '#d2aa7485', 1, [[390,992],[690,992]]);
  ctx.fillStyle = '#f6dbb4';
  ctx.font = '33px Georgia, serif';
  ctx.fillText(gift.to ? 'For ' + gift.to : 'For you', 540, 1042, 870);
  ctx.fillStyle = '#fff1dd';
  const message = '“' + (gift.msg || DEFAULT_NOTE) + '”';
  let fontSize = 45;
  ctx.font = fontSize + 'px Georgia, serif';
  let lines = wrapText(ctx, message, 887);
  while ((lines.length-1)*fontSize*1.15 > 150 && fontSize > 14) {
    fontSize -= 2;
    ctx.font = fontSize + 'px Georgia, serif';
    lines = wrapText(ctx, message, 887);
  }
  lines.forEach((entry, index) => ctx.fillText(entry, 540, 1099 + index*fontSize*1.15, 887));
  if (gift.from) {
    ctx.fillStyle = '#ddc5ad';
    ctx.font = '25px Georgia, serif';
    ctx.fillText('From ' + gift.from, 540, 1144 + (lines.length-1)*fontSize*1.15, 870);
  }
  return canvas;
}

function initialize() {
  const $ = id => document.getElementById(id);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const globe = createGlobe($('globe'), reducedMotion);
  const form = $('gift-form');
  const recipientInput = $('recipient');
  const senderInput = $('sender');
  const messageInput = $('message');
  const shareDialog = $('share-dialog');
  const melodyPanel = $('melody');
  const melodyStatus = $('melody-status-text');
  const melodyDots = CHIME_OFFSETS.map(() => {
    const dot = document.createElement('span');
    dot.className = 'melody-dot';
    return dot;
  });
  $('melody-strip').append(...melodyDots);
  let current = { ...DEFAULT_GIFT };
  let mode = 'maker';
  let muted = readDeviceState().muted === true;
  const chime = createChime(muted);
  let gesture = null;
  let shelfVersion = 0;
  let previewNote;
  let previewPitches;
  let melodyTimer;
  let activeDot;
  let playing = false;

  function icon(name) {
    const namespace = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(namespace, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(namespace, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.append(use);
    return svg;
  }

  let saySeq = 0;

  function say(message) {
    const seq = ++saySeq;
    const status = $('status');
    status.textContent = '';
    requestAnimationFrame(() => {
      if (seq === saySeq) status.textContent = message;
    });
  }

  function updateMute() {
    const button = $('mute');
    button.setAttribute('aria-label', muted ? 'Sound off — unmute chimes' : 'Sound on — mute chimes');
    button.querySelector('use').setAttribute('href', muted ? '#i-muted' : '#i-sound');
    button.querySelector('span').textContent = muted ? 'Sound off' : 'Sound on';
    if (playing) melodyStatus.textContent = muted ? 'Now playing (muted)' : 'Now playing';
  }

  function updateCounters() {
    const state = readDeviceState();
    const made = savedGifts(state).length;
    const shakes = count(state.shakes);
    $('counters').textContent = made + ' ' + (made === 1 ? 'globe' : 'globes') + ' made · ' + shakes + ' ' + (shakes === 1 ? 'shake' : 'shakes');
  }

  function clearMelodyStatus() {
    window.clearTimeout(melodyTimer);
    activeDot?.classList.remove('is-active');
    activeDot = null;
    playing = false;
    melodyPanel.classList.remove('is-playing');
    melodyStatus.textContent = '';
  }

  function updateMelodyPreview(announce) {
    const note = (current.msg || DEFAULT_NOTE).normalize('NFC');
    if (note === previewNote) return;
    const pitches = melodyFor(note);
    const changed = previewPitches?.some((pitch, index) => pitch !== pitches[index]);
    previewNote = note;
    previewPitches = pitches;
    melodyDots.forEach((dot, index) => dot.style.setProperty('--pitch', pitchHeight(pitches[index]) + '%'));
    if (changed) {
      chime.stop();
      if (announce) {
        window.clearTimeout(melodyTimer);
        activeDot?.classList.remove('is-active');
        activeDot = null;
        playing = false;
        melodyPanel.classList.remove('is-playing');
        if (melodyStatus.textContent !== 'New melody ready') melodyStatus.textContent = 'New melody ready';
        melodyTimer = window.setTimeout(clearMelodyStatus, 2000);
      } else {
        clearMelodyStatus();
      }
    }
  }

  function refresh(announceMelody = false) {
    const sealed = mode === 'sealed';
    const viewingGift = mode !== 'maker';
    const scene = SCENES[current.scene];
    $('maker').hidden = viewingGift;
    $('gift-panel').hidden = !viewingGift;
    $('preview-scene').textContent = scene;
    $('globe-hint').querySelector('span').textContent = sealed ? 'Tap or shake to unwrap' : 'Tap or drag to shake';
    $('globe-button').setAttribute('aria-label', sealed ? 'Unwrap your snowglobe' : 'Shake ' + scene + ' snowglobe');
    $('play').disabled = sealed;
    $('postcard').disabled = sealed;
    melodyPanel.hidden = sealed;
    updateMelodyPreview(announceMelody);
    if (viewingGift) {
      $('page-title').textContent = 'A winter wish for you.';
      $('page-description').textContent = sealed ? 'Your globe is sealed with a note and its own chime.' : 'Shake your globe anytime to hear its chime.';
      $('gift-title').textContent = (sealed ? 'A globe for ' : 'For ') + current.to;
      $('gift-instruction').hidden = !sealed;
      $('gift-note').hidden = sealed;
      $('gift-note').textContent = sealed ? '' : current.msg;
      $('gift-from').hidden = sealed || !current.from;
      $('gift-from').textContent = sealed || !current.from ? '' : 'From ' + current.from;
      $('unwrap').hidden = !sealed;
      $('make-back').hidden = sealed;
    } else {
      $('page-title').textContent = 'A little winter to send.';
      $('page-description').textContent = 'Turn a holiday note into a snowglobe with its own music-box chime.';
    }
    globe.setGift(current, sealed);
  }

  function setField(input, limit) {
    const value = limitText(input.value, limit);
    if (input.value !== value) {
      const caret = input.selectionStart;
      input.value = value;
      if (caret !== null) input.setSelectionRange(Math.min(caret, value.length), Math.min(caret, value.length));
    }
  }

  function syncForm(announceMelody = false) {
    setField(recipientInput, 32);
    setField(senderInput, 32);
    setField(messageInput, 80);
    $('character-count').textContent = characters(messageInput.value).length + ' / 80';
    const data = new FormData(form);
    const previous = current;
    current = {
      to: cleanText(recipientInput.value, 32),
      from: cleanText(senderInput.value, 32),
      msg: cleanText(messageInput.value, 80),
      scene: data.get('scene'),
      theme: data.get('theme')
    };
    if (previous.theme !== current.theme) drawSceneChoices(current.theme);
    if (Object.keys(current).some(key => current[key] !== previous[key])) $('stage-status').textContent = '';
    refresh(announceMelody);
  }

  function makeChoice(group, key, title, active) {
    const label = document.createElement('label');
    const control = document.createElement('input');
    control.className = 'sr-only';
    control.type = 'radio';
    control.name = group;
    control.value = key;
    control.checked = key === active;
    const choice = document.createElement('span');
    choice.className = 'choice ' + group + '-choice';
    const text = document.createElement('span');
    text.textContent = title;
    choice.append(text);
    label.append(control, choice);
    return { label, choice };
  }

  for (const [key, title] of Object.entries(SCENES)) {
    const { label, choice } = makeChoice('scene', key, title, DEFAULT_GIFT.scene);
    const thumbnail = surface(204, 84);
    thumbnail.setAttribute('aria-hidden', 'true');
    choice.prepend(thumbnail);
    $('scene-picker').append(label);
  }
  for (const [key, theme] of Object.entries(THEMES)) {
    const { label, choice } = makeChoice('theme', key, theme.name, DEFAULT_GIFT.theme);
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.setAttribute('aria-hidden', 'true');
    swatch.style.setProperty('--swatch', theme.swatch);
    choice.prepend(swatch);
    $('theme-picker').append(label);
  }

  function drawSceneChoices(theme) {
    for (const label of $('scene-picker').children) {
      drawPreview(label.querySelector('canvas'), { scene: label.querySelector('input').value, theme }, true);
    }
  }

  function beginMaking(gift = DEFAULT_GIFT) {
    if (location.hash.startsWith('#gift=')) {
      try {
        history.replaceState(null, '', location.pathname + location.search);
      } catch {
        location.hash = '';
      }
    }
    chime.stop();
    clearMelodyStatus();
    $('stage-status').textContent = '';
    mode = 'maker';
    recipientInput.value = gift.to;
    senderInput.value = gift.from || '';
    messageInput.value = gift.msg;
    form.elements.scene.value = gift.scene;
    form.elements.theme.value = gift.theme;
    syncForm();
  }

  function applyHash() {
    if (!location.hash.startsWith('#gift=')) {
      if (mode !== 'maker') beginMaking();
      return;
    }
    const gift = decodeGift(location.hash);
    if (gift) {
      chime.stop();
      clearMelodyStatus();
      $('stage-status').textContent = '';
      current = gift;
      mode = 'sealed';
      refresh();
    } else {
      beginMaking();
      const notice = 'This gift link could not be opened. You can make a new globe below.';
      $('page-description').textContent = notice;
      say(notice);
    }
  }

  function playCurrent() {
    clearMelodyStatus();
    const start = performance.now();
    playing = true;
    melodyPanel.classList.add('is-playing');
    melodyStatus.textContent = muted ? 'Now playing (muted)' : 'Now playing';

    function lightNote() {
      const elapsed = performance.now() - start;
      if (elapsed >= CHIME_LENGTH) {
        clearMelodyStatus();
        return;
      }
      const index = CHIME_OFFSETS.findLastIndex(offset => offset <= elapsed);
      activeDot?.classList.remove('is-active');
      activeDot = melodyDots[index];
      activeDot.classList.add('is-active');
      const next = CHIME_OFFSETS[index + 1] ?? CHIME_LENGTH;
      melodyTimer = window.setTimeout(lightNote, Math.ceil(next - elapsed));
    }

    void chime.play(previewPitches);
    lightNote();
  }

  function shake(dx = 38, dy = -18) {
    const unwrapped = mode === 'sealed';
    if (unwrapped) {
      mode = 'revealed';
      refresh();
      say('Globe opened. ' + current.msg + (current.from ? ' From ' + current.from + '.' : ''));
    }
    globe.move(dx, dy, 2.6);
    const state = readDeviceState();
    writeDeviceState({ ...state, shakes: count(state.shakes) + 1 });
    updateCounters();
    playCurrent();
  }

  async function renderShelf() {
    const version = ++shelfVersion;
    const gifts = await ShelfStore.getAll();
    if (version !== shelfVersion) return;
    const fresh = document.createDocumentFragment();
    for (const gift of gifts) {
      const item = document.createElement('article');
      item.className = 'shelf-item';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'shelf-open';
      open.setAttribute('aria-label', 'Preview the globe for ' + gift.to + ': ' + gift.msg);
      const preview = surface(224, 223);
      preview.setAttribute('aria-hidden', 'true');
      drawPreview(preview, gift);
      const name = document.createElement('span');
      name.className = 'shelf-name';
      name.dir = 'auto';
      name.textContent = gift.to;
      const message = document.createElement('span');
      message.className = 'shelf-message';
      message.dir = 'auto';
      message.textContent = gift.msg;
      open.append(preview, name, message);
      open.addEventListener('click', () => {
        beginMaking(gift);
        playCurrent();
        globe.move(40, -24, 2.4);
        $('globe-button').focus({ preventScroll: true });
        $('workbench').scrollIntoView({ block: 'start' });
      });
      const bell = document.createElement('button');
      bell.type = 'button';
      bell.className = 'bell';
      const bellCount = document.createElement('span');
      let isBelled = Boolean(gift.belled);
      let bellPending = false;
      function updateBell(total, rung) {
        isBelled = rung;
        bellCount.textContent = total;
        bell.setAttribute('aria-pressed', String(rung));
        bell.setAttribute('aria-label', (rung ? 'Bell rung for ' : 'Ring the bell for ') + gift.to + ' (' + total + ' ' + (total === 1 ? 'ring' : 'rings') + ')');
      }
      updateBell(gift.bells, isBelled);
      bell.append(icon('bell'), bellCount);
      bell.addEventListener('click', async () => {
        if (bellPending) return;
        if (isBelled) {
          say('You already rang the bell for ' + gift.to + '.');
          return;
        }
        bellPending = true;
        try {
          const total = await ShelfStore.bell(gift.id);
          if (total > 0) {
            updateBell(total, true);
            say('Bell rung for ' + gift.to + '.');
          }
        } finally {
          bellPending = false;
        }
      });
      item.append(open, bell);
      fresh.append(item);
    }
    $('shelf-list').replaceChildren(fresh);
  }

  document.addEventListener('pointerdown', () => { if (!muted) void chime.unlock(); }, { once: true, capture: true, passive: true });
  $('mute').addEventListener('click', () => {
    muted = !muted;
    chime.setMuted(muted);
    if (!muted) void chime.unlock();
    writeDeviceState({ ...readDeviceState(), muted });
    updateMute();
    say(muted ? 'Sound off.' : 'Sound on.');
  });
  $('play').addEventListener('click', playCurrent);

  const globeButton = $('globe-button');
  globeButton.addEventListener('pointerdown', event => {
    if (gesture || event.button !== 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, travel: 0, shaken: false };
    try {
      globeButton.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events where pointer capture is unavailable.
    }
  });
  globeButton.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX-gesture.x;
    const dy = event.clientY-gesture.y;
    const scale = 17 / Math.max(8, event.timeStamp-gesture.at);
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    gesture.at = event.timeStamp;
    gesture.travel += Math.hypot(dx,dy);
    const vx = Math.max(-125, Math.min(125, dx*scale));
    const vy = Math.max(-125, Math.min(125, dy*scale));
    if (!gesture.shaken && gesture.travel >= 12) {
      gesture.shaken = true;
      shake(vx, vy);
    } else if (gesture.shaken) {
      globe.move(vx*.35, vy*.35, .22);
    }
  });
  globeButton.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.shaken) shake();
    gesture = null;
  });
  globeButton.addEventListener('lostpointercapture', () => { gesture = null; });
  globeButton.addEventListener('click', event => { if (event.detail === 0) shake(); });

  function unwrap() {
    shake();
    $('make-back').focus();
  }
  $('unwrap').addEventListener('click', unwrap);
  $('make-back').addEventListener('click', () => {
    const backTo = current.from || '';
    beginMaking({ ...DEFAULT_GIFT, to: backTo, scene: current.scene, theme: current.theme });
    (backTo ? messageInput : recipientInput).focus();
  });

  const motion = $('enable-motion');
  if (window.isSecureContext && typeof window.DeviceMotionEvent === 'function' && navigator.maxTouchPoints > 0) {
    motion.hidden = false;
    motion.addEventListener('click', async () => {
      try {
        if (typeof DeviceMotionEvent.requestPermission === 'function' && await DeviceMotionEvent.requestPermission() !== 'granted') {
          motion.textContent = 'Motion unavailable';
          return;
        }
        let lastShake = 0;
        window.addEventListener('devicemotion', event => {
          const a = event.acceleration;
          if (!a || document.hidden || gesture || performance.now() - lastShake < 850) return;
          if (Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) > 20) {
            lastShake = performance.now();
            shake(48, -31);
          }
        });
        motion.textContent = 'Motion enabled';
        motion.disabled = true;
      } catch {
        motion.textContent = 'Motion unavailable';
      }
    });
  }

  form.addEventListener('input', event => {
    if (!event.isComposing) {
      event.target.setCustomValidity('');
      syncForm(event.target === messageInput);
    }
  });
  form.addEventListener('compositionend', event => {
    event.target.setCustomValidity('');
    syncForm(event.target === messageInput);
  });
  for (const example of document.querySelectorAll('[data-note]')) {
    example.addEventListener('click', () => {
      messageInput.value = example.dataset.note;
      messageInput.setCustomValidity('');
      syncForm(true);
      messageInput.focus();
    });
  }
  const surpriseButton = $('surprise');
  if (surpriseButton) {
    surpriseButton.addEventListener('click', () => {
      const surprise = pickSurprise(current);
      messageInput.value = surprise.msg;
      messageInput.setCustomValidity('');
      form.elements.scene.value = surprise.scene;
      form.elements.theme.value = surprise.theme;
      syncForm(true);
      globe.move(34, -20, 1.9);
      playCurrent();
      say('Surprise globe ready: ' + SCENES[surprise.scene] + ' with ' + THEMES[surprise.theme].name + ' tint.');
    });
  }

  function reportMissingGiftField() {
    const field = current.to ? messageInput : recipientInput;
    field.setCustomValidity(current.to ? 'Write a holiday note.' : 'Enter a recipient’s name.');
    field.reportValidity();
  }

  function giftUrl(gift) {
    const url = new URL(location.href);
    url.search = '';
    url.hash = 'gift=' + encodeGift(gift);
    return url;
  }

  function openShare(gift, url) {
    $('gift-url').value = url.href;
    $('share-recipient').textContent = gift.to;
    $('share-status').textContent = '';
    $('file-note').hidden = url.protocol !== 'file:';
    $('native-share').hidden = url.protocol === 'file:' || typeof navigator.share !== 'function'
      || (typeof navigator.canShare === 'function' && !navigator.canShare({ url: url.href }));
    shareDialog.showModal();
    $('copy-link').focus();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    syncForm();
    const gift = normalizeGift(current);
    if (!gift) {
      reportMissingGiftField();
      return;
    }
    openShare(gift, giftUrl(gift));
    void ShelfStore.add(gift).then(() => {
      updateCounters();
      return renderShelf();
    });
  });

  async function copyText(value) {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
      // Some browsers deny the clipboard API but allow copying a selected field.
    }
    const focused = document.activeElement;
    const field = document.createElement('input');
    field.className = 'sr-only';
    field.readOnly = true;
    field.value = value;
    (shareDialog.open ? shareDialog : document.body).append(field);
    try {
      field.focus({ preventScroll: true });
      field.select();
      field.setSelectionRange(0, value.length);
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      focused?.focus({ preventScroll: true });
    }
  }

  function selectGiftLink() {
    const field = $('gift-url');
    field.focus();
    field.select();
    field.setSelectionRange(0, field.value.length);
    $('share-status').textContent = 'Link selected. Copy it using your device’s copy command.';
  }

  $('copy-gift').addEventListener('click', async () => {
    const status = $('stage-status');
    status.textContent = '';
    if (mode === 'maker') syncForm();
    const gift = normalizeGift(current);
    if (!gift) {
      reportMissingGiftField();
      return;
    }
    const url = giftUrl(gift);
    if (await copyText(url.href)) {
      status.textContent = url.protocol === 'file:' ? 'Link copied. File links open on this device only.' : 'Link copied - send it to someone';
    } else {
      openShare(gift, url);
      selectGiftLink();
    }
  });

  $('copy-link').addEventListener('click', async () => {
    $('share-status').textContent = '';
    if (await copyText($('gift-url').value)) $('share-status').textContent = 'Gift link copied.';
    else selectGiftLink();
  });
  $('native-share').addEventListener('click', async () => {
    try {
      await navigator.share({ title: 'A ChimeGlobe for you', url: $('gift-url').value });
    } catch (error) {
      if (error?.name !== 'AbortError') $('share-status').textContent = 'Sharing is unavailable. You can copy the link.';
    }
  });
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
  }
  for (const button of document.querySelectorAll('[data-close]')) {
    button.addEventListener('click', () => button.closest('dialog').close());
  }
  $('build-log').addEventListener('click', () => $('log-dialog').showModal());

  $('postcard').addEventListener('click', () => {
    const status = $('stage-status');
    status.textContent = '';
    const canvas = makePostcard(current);
    canvas.toBlob(blob => {
      if (!blob) {
        status.textContent = 'The postcard could not be saved. Try again.';
        return;
      }
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = 'chimeglobe-postcard.png';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      status.textContent = 'Postcard saved.';
    }, 'image/png');
  });

  document.querySelector('.skip-link')?.addEventListener('click', event => {
    event.preventDefault();
    const main = $('main');
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: 'start' });
  });
  document.querySelector('.brand').addEventListener('click', event => {
    event.preventDefault();
    beginMaking();
    window.scrollTo({ top: 0 });
  });
  document.querySelector('nav a').addEventListener('click', event => {
    if (!location.hash.startsWith('#gift=')) return;
    event.preventDefault();
    const shelf = $('shelf');
    shelf.focus({ preventScroll: true });
    shelf.scrollIntoView({ block: 'start' });
  });
  window.addEventListener('hashchange', applyHash);
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    memoryState = undefined;
    muted = readDeviceState().muted === true;
    chime.setMuted(muted);
    updateMute();
    updateCounters();
    void renderShelf();
  });

  updateMute();
  updateCounters();
  drawSceneChoices(current.theme);
  applyHash();
  updateMelodyPreview(false);
  void renderShelf();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SCENES,
    THEMES,
    SURPRISE_NOTES,
    pickSurprise,
    encodeGift,
    decodeGift,
    normalizeGift,
    melodyFor,
    pitchHeight,
    hashText,
    characters,
    ShelfStore
  };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') initialize();
