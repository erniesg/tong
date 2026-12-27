// One character "look" schema shared by every art direction. A look stores
// option ids and palette indices only; each direction decides how an option is
// modelled and may supply its own colour script for the same indices.

export const PALETTES = {
  skin: ['#fbe3d2', '#f3cfb3', '#e2b08a', '#c08a63', '#8a5a3c'],
  hair: ['#17151b', '#3b2a22', '#70482f', '#c39a62', '#e88fae', '#5c74c4', '#dcd8d0'],
  eye: ['#4a2c18', '#7a4c28', '#1c1c22', '#58768f', '#5f7d4c'],
  top: ['#17171b', '#f3efe6', '#d8472c', '#3f6fd1', '#8db67a', '#e8b84a', '#c6a0dc'],
  bottom: ['#41659b', '#1d1d22', '#d9cfbe', '#7b8a69', '#8a3c3c'],
  shoe: ['#f3efe6', '#17171b', '#d8472c'],
};

export const OPTIONS = {
  hair: ['long', 'bob', 'ponytail', 'short', 'buns'],
  bangs: ['full', 'curtain', 'none'],
  eyeShape: ['almond', 'round', 'cat', 'droopy'],
  eyelid: ['mono', 'double'],
  mouth: ['neutral', 'smile', 'pout'],
  top: ['leather', 'hoodie', 'tee', 'cardigan'],
  bottom: ['jeans', 'wide', 'skirt'],
  shoes: ['sneakers', 'boots'],
  glasses: ['none', 'round', 'square'],
  hat: ['none', 'cap', 'beanie'],
  earring: ['none', 'cross', 'hoop'],
};

export const RANGES = { eyeSize: [0.8, 1.25] };

/** Canon Ha-eun: long black hair, full fringe, winged liner, cropped leather jacket, cross earring. */
export const HAEUN = Object.freeze({
  skin: 0, hair: 'long', bangs: 'full', hairColor: 0,
  eyeShape: 'cat', eyeSize: 1.0, eyelid: 'double', eyeColor: 0, liner: true,
  mouth: 'neutral', blush: true,
  top: 'leather', topColor: 0, bottom: 'jeans', bottomColor: 0,
  shoes: 'boots', shoeColor: 1,
  glasses: 'none', hat: 'none', earring: 'cross', necklace: true,
});

/** Where the creator starts: a new trainee, deliberately not Ha-eun. */
export const PLAYER = Object.freeze({
  skin: 1, hair: 'bob', bangs: 'curtain', hairColor: 2,
  eyeShape: 'round', eyeSize: 1.05, eyelid: 'mono', eyeColor: 1, liner: false,
  mouth: 'smile', blush: true,
  top: 'hoodie', topColor: 4, bottom: 'wide', bottomColor: 2,
  shoes: 'sneakers', shoeColor: 0,
  glasses: 'none', hat: 'none', earring: 'none', necklace: false,
});

const pick = (arr, r) => arr[Math.floor(r() * arr.length)];

export function randomLook(r = Math.random) {
  const idx = (key) => Math.floor(r() * PALETTES[key].length);
  return {
    skin: idx('skin'), hair: pick(OPTIONS.hair, r), bangs: pick(OPTIONS.bangs, r), hairColor: idx('hair'),
    eyeShape: pick(OPTIONS.eyeShape, r), eyeSize: +(0.8 + r() * 0.45).toFixed(2), eyelid: pick(OPTIONS.eyelid, r),
    eyeColor: idx('eye'), liner: r() < 0.4, mouth: pick(OPTIONS.mouth, r), blush: r() < 0.7,
    top: pick(OPTIONS.top, r), topColor: idx('top'), bottom: pick(OPTIONS.bottom, r), bottomColor: idx('bottom'),
    shoes: pick(OPTIONS.shoes, r), shoeColor: idx('shoe'),
    glasses: r() < 0.6 ? 'none' : pick(['round', 'square'], r),
    hat: r() < 0.6 ? 'none' : pick(['cap', 'beanie'], r),
    earring: pick(OPTIONS.earring, r), necklace: r() < 0.4,
  };
}

/** Resolve a palette colour for a look, letting a direction override the shared colour script. */
export function colorOf(look, key, stylePalettes) {
  const map = { skin: 'skin', hairColor: 'hair', eyeColor: 'eye', topColor: 'top', bottomColor: 'bottom', shoeColor: 'shoe' };
  const pal = (stylePalettes && stylePalettes[map[key]]) || PALETTES[map[key]];
  return pal[Math.min(pal.length - 1, Math.max(0, look[key] | 0))];
}

/** Creator layout: bilingual labels (the game teaches Korean), grouped by what the camera should frame. */
export const CATEGORIES = [
  { id: 'face', ko: '얼굴', en: 'Face', frame: 'face', fields: ['skin', 'eyeShape', 'eyeSize', 'eyelid', 'eyeColor', 'liner', 'mouth', 'blush'] },
  { id: 'hair', ko: '머리', en: 'Hair', frame: 'head', fields: ['hair', 'bangs', 'hairColor', 'hat'] },
  { id: 'outfit', ko: '옷', en: 'Outfit', frame: 'body', fields: ['top', 'topColor', 'bottom', 'bottomColor', 'shoes', 'shoeColor'] },
  { id: 'extras', ko: '소품', en: 'Extras', frame: 'head', fields: ['glasses', 'earring', 'necklace'] },
];

export const FIELDS = {
  skin: { ko: '피부', en: 'Skin', kind: 'swatch', palette: 'skin' },
  eyeShape: { ko: '눈 모양', en: 'Eye shape', kind: 'chips', names: { almond: 'Almond', round: 'Round', cat: 'Cat', droopy: 'Soft' } },
  eyeSize: { ko: '눈 크기', en: 'Eye size', kind: 'range', ends: ['Small', 'Large'] },
  eyelid: { ko: '쌍꺼풀', en: 'Eyelid', kind: 'chips', names: { mono: 'Monolid', double: 'Double' } },
  eyeColor: { ko: '눈동자', en: 'Eye colour', kind: 'swatch', palette: 'eye' },
  liner: { ko: '아이라인', en: 'Winged liner', kind: 'toggle' },
  mouth: { ko: '입', en: 'Mouth', kind: 'chips', names: { neutral: 'Neutral', smile: 'Smile', pout: 'Pout' } },
  blush: { ko: '볼터치', en: 'Blush', kind: 'toggle' },
  hair: { ko: '머리 모양', en: 'Hairstyle', kind: 'chips', names: { long: 'Long', bob: 'Bob', ponytail: 'Ponytail', short: 'Short', buns: 'Buns' } },
  bangs: { ko: '앞머리', en: 'Fringe', kind: 'chips', names: { full: 'Full', curtain: 'Curtain', none: 'None' } },
  hairColor: { ko: '머리색', en: 'Hair colour', kind: 'swatch', palette: 'hair' },
  hat: { ko: '모자', en: 'Hat', kind: 'chips', names: { none: 'None', cap: 'Cap', beanie: 'Beanie' } },
  top: { ko: '상의', en: 'Top', kind: 'chips', names: { leather: 'Leather jacket', hoodie: 'Hoodie', tee: 'T-shirt', cardigan: 'Cardigan' } },
  topColor: { ko: '상의 색', en: 'Top colour', kind: 'swatch', palette: 'top' },
  bottom: { ko: '하의', en: 'Bottoms', kind: 'chips', names: { jeans: 'Jeans', wide: 'Wide trousers', skirt: 'Skirt' } },
  bottomColor: { ko: '하의 색', en: 'Bottoms colour', kind: 'swatch', palette: 'bottom' },
  shoes: { ko: '신발', en: 'Shoes', kind: 'chips', names: { sneakers: 'Sneakers', boots: 'Boots' } },
  shoeColor: { ko: '신발 색', en: 'Shoe colour', kind: 'swatch', palette: 'shoe' },
  glasses: { ko: '안경', en: 'Glasses', kind: 'chips', names: { none: 'None', round: 'Round', square: 'Square' } },
  earring: { ko: '귀걸이', en: 'Earring', kind: 'chips', names: { none: 'None', cross: 'Cross', hoop: 'Hoop' } },
  necklace: { ko: '목걸이', en: 'Necklace', kind: 'toggle' },
};
