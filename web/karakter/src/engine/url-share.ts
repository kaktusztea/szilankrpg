/**
 * Karakter URL Export/Import (engine_spec §40)
 * Encode: karakter → kompakt JSON → deflate → base64url
 * Decode: base64url → inflate → kompakt JSON → karakter
 */
import { alapSession, idkKiosztása } from './fegyver-id';
import { sémaVerzióHiba } from './validate';
import { deflate, inflate } from 'pako';
import type { Hely, Karakter, Fortely, FegyverPeldany, Tulajdonsagok } from './types';
import { DEFAULT_ELOTORTENET } from './types';

// ============================================================
// base64url (RFC 4648 §5, no padding)
// ============================================================

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// ============================================================
// Kompaktálás (§40.2–40.8)
// ============================================================

/**
 * The share-link encoding order of the Tulajdonságok. Deliberately a fixed literal (part of the link format): links
 * already sent out must keep decoding even if the data order changes. A test guards that it matches
 * konstansok.tulajdonság_sorrend.
 */
export const TULAJ_ORDER = ['erő', 'edzettség', 'ügyesség', 'gyorsaság', 'intelligencia', 'emlékezet', 'önuralom', 'érzékenység'] as const;

interface CompactKarakter {
  sv: number;
  n: string;
  bn?: string;
  jk?: boolean;
  j?: string;
  t: number;
  l?: string;
  k: number;
  an: string;
  v?: string;
  tu: number[];
  hm: [number, number];
  cm: number;
  kp: [string, string, number][];
  fo: (string | number)[][];
  ht: (string | string[])[];
  fg: (string | number)[][];
  tf: (string | [string, number])[];
  pa?: Record<string, string | number | boolean>;
  pj?: string;
  fl?: { t?: [string, string, string?][]; fh?: [number, string][]; ph?: string; ut?: 1 };
  sh?: string;
}

/** The páncél fields left out of the link at these values. `alap` is always there: without it there is no páncél. */
const PÁNCÉL_ALAP: Omit<Karakter['páncél'], 'hely'> = {
  alap: '', név: '', fémalapanyag: '', idea: 0, kidolgozottság: 'átlagos', sisak: false, végtagvédettség: 0, méret_illeszkedés: 'passzol', rongálódás: 0,
};

function encodePáncél(páncél: Karakter['páncél']): CompactKarakter['pa'] {
  if (!páncél.alap) return undefined;
  const eltérő = (Object.keys(PÁNCÉL_ALAP) as (keyof typeof PÁNCÉL_ALAP)[]).filter(mező => páncél[mező] !== PÁNCÉL_ALAP[mező]);
  return {
    ...Object.fromEntries(eltérő.map(mező => [mező, páncél[mező]])),
    ...(páncél.hely ? { hely: páncél.hely } : {}),
  };
}

/** Only the known fields: the link is untrusted text. */
function decodePáncél(pa: CompactKarakter['pa']): Karakter['páncél'] {
  const mezők = Object.entries(PÁNCÉL_ALAP).map(([mező, alap]) => [mező, pa?.[mező] || alap]);
  return { ...Object.fromEntries(mezők) as typeof PÁNCÉL_ALAP, ...helyMező(pa?.hely) };
}

/** [id, fok] + elem ("", elem: an empty placeholder keeps the older position) + 1 when kiérdemelt. */
function encodeFortély({ id, fok, elem, kiérdemelt }: Fortely): (string | number)[] {
  return [id, fok, ...(elem ? ['', elem] : []), ...(kiérdemelt ? [1] : [])];
}

function decodeFortély(f: (string | number)[]): Fortely {
  const vanElem = f.length >= 4 && typeof f[2] === 'string';
  const kiérdemelt = f[f.length - 1] === 1 && (f.length === 3 || f.length === 5);
  return { id: f[0] as string, fok: f[1] as number, elem: vanElem ? f[3] as string : '', ...(kiérdemelt ? { kiérdemelt } : {}) };
}

/** [alap, név, anyag, idea], cut after the last value that differs from the default. */
function encodeFegyver({ alap, név, anyag, idea }: FegyverPeldany): (string | number)[] {
  if (idea !== 0) return [alap, név, anyag, idea];
  if (anyag !== 'acél') return [alap, név, anyag];
  return név ? [alap, név] : [alap];
}

/** tárgyak [név, méret, hely?], fegyverek [index, hely], pajzs hely (a páncélé a `pa`-ban); undefined: nothing to say. */
function encodeFelszerelés(k: Karakter): CompactKarakter['fl'] {
  const fl: NonNullable<CompactKarakter['fl']> = {};
  const { tárgyak, úton } = k.felszerelés;
  const fegyverHelyek = k.fegyverek.flatMap((f, i): [number, string][] => (f.hely ? [[i, f.hely]] : []));
  if (tárgyak.length) fl.t = tárgyak.map(t => (t.hely ? [t.név, t.méret, t.hely] : [t.név, t.méret]));
  if (fegyverHelyek.length) fl.fh = fegyverHelyek;
  if (k.pajzs.hely) fl.ph = k.pajzs.hely;
  if (úton) fl.ut = 1;
  return Object.keys(fl).length ? fl : undefined;
}

/** [faj, leíró, karma], cut after the last filled one. */
function encodeHátterek({ faj, leíró, karma }: Karakter['hátterek']): CompactKarakter['ht'] {
  if (karma.length) return [faj, leíró, karma];
  return leíró.length ? [faj, leíró] : [faj];
}

/** Empty / default values become undefined: JSON.stringify leaves them out of the link. */
function compactEncode(k: Karakter): CompactKarakter {
  return {
    sv: k.schema_version,
    n: k.név,
    t: k.tsz,
    k: k.kor,
    an: k.anyanyelv,
    tu: TULAJ_ORDER.map(key => k.tulajdonságok[key]),
    hm: [k.HM_TÉ, k.HM_VÉ],
    cm: k.CM,
    kp: k.képzettségek.map(kp => [kp.id, kp.elem, kp.szint]),
    fo: k.fortélyok.map(encodeFortély),
    ht: encodeHátterek(k.hátterek),
    fg: k.fegyverek.map(encodeFegyver),
    tf: k.távfegyverek.map(t => (t.idea !== 0 ? [t.alap, t.idea] : t.alap)),
    bn: k.becenév || undefined,
    jk: k.jk === false ? false : undefined,
    j: k.játékos || undefined,
    l: k.leírás || undefined,
    v: k.vallás || undefined,
    pa: encodePáncél(k.páncél),
    pj: k.pajzs.méret || undefined,
    fl: encodeFelszerelés(k),
    sh: k.előtörténet?.származás_helye || undefined,
  };
}

/** `{ hely }` from the link (untrusted text): only the two known values, otherwise nothing. */
const helyMező = (h: unknown): { hely?: Hely } => (h === 'nincs' || h === 'külső' ? { hely: h } : {});

function compactDecode(c: CompactKarakter): Omit<Karakter, 'uid' | 'mentés_dátum' | 'jegyzetek' | 'napló' | 'session' | 'checkpoints'> {
  const fegyverHely = new Map(c.fl?.fh);
  const [faj, leíró, karma] = c.ht as [string, string[]?, string[]?];
  return {
    schema_version: c.sv,
    név: c.n,
    becenév: c.bn ?? '',
    jk: c.jk ?? true,
    játékos: c.j ?? '',
    tsz: c.t,
    leírás: c.l ?? '',
    kor: c.k,
    anyanyelv: c.an,
    vallás: c.v ?? '',
    tulajdonságok: Object.fromEntries(TULAJ_ORDER.map((key, i) => [key, c.tu[i] ?? 0])) as unknown as Tulajdonsagok,
    HM_TÉ: c.hm[0],
    HM_VÉ: c.hm[1],
    CM: c.cm,
    képzettségek: c.kp.map(([id, elem, szint]) => ({ id, elem, szint })),
    fortélyok: c.fo.map(decodeFortély),
    hátterek: { faj: faj || '', leíró: leíró ?? [], karma: karma ?? [] },
    fegyverek: idkKiosztása(c.fg.map(([alap, név, anyag, idea], i) => ({
      alap: alap as string, név: (név as string) ?? '', anyag: (anyag as string) ?? 'acél', idea: (idea as number) ?? 0, ...helyMező(fegyverHely.get(i)),
    }))),
    távfegyverek: idkKiosztása(c.tf.map(t => (Array.isArray(t) ? { alap: t[0], idea: t[1] } : { alap: t, idea: 0 }))),
    páncél: decodePáncél(c.pa),
    pajzs: { méret: c.pj ?? '', ...helyMező(c.fl?.ph) },
    felszerelés: {
      tárgyak: (c.fl?.t ?? []).map(([név, méret, hely]) => ({ név, méret: méret as 'kicsi' | 'közepes' | 'nagy', ...helyMező(hely) })),
      úton: c.fl?.ut === 1,
    },
    előtörténet: { ...DEFAULT_ELOTORTENET, származás_helye: c.sh ?? DEFAULT_ELOTORTENET.származás_helye },
    kiterjesztés_negálva: [],
  };
}

// ============================================================
// Public API
// ============================================================


export function encodeKarakterUrl(karakter: Karakter): string {
  const compact = compactEncode(karakter);
  const json = JSON.stringify(compact);
  const compressed = deflate(new TextEncoder().encode(json), { level: 9 });
  const hash = toBase64Url(compressed);
  return `${window.location.origin}${window.location.pathname}#${hash}`;
}

/**
 * Karakter hash kinyerése beillesztett szövegből: lehet teljes URL (`...#hash`),
 * vagy önmagában a base64url hash. Üres string, ha nincs benne értelmezhető rész.
 */
export function extractHashFromText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.includes('#') ? trimmed.split('#').slice(1).join('#') : trimmed;
}

export function decodeKarakterFromHash(hash: string): { karakter: Karakter } | { error: string } {
  try {
    const bytes = fromBase64Url(hash);
    const json = new TextDecoder().decode(inflate(bytes));
    const compact: CompactKarakter = JSON.parse(json);

    const vHiba = sémaVerzióHiba(compact.sv);
    if (vHiba) {
      return { error: vHiba };
    }

    const partial = compactDecode(compact);
    const karakter: Karakter = {
      ...partial,
      uid: '',  // caller generates
      mentés_dátum: '',
      jegyzetek: '',
      napló: [],
      checkpoints: [],
      session: alapSession(partial.fegyverek),
    };
    return { karakter };
  } catch {
    return { error: 'Érvénytelen karakter link.' };
  }
}
