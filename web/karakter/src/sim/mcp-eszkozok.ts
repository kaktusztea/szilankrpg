/** Tool list of the MCP server (sim/mcp.ts): names, descriptions for the agent, input schemas. */

/** Upper bound for `monte` in one call (an MCP client times out on long calls; 6 a 6 ellen ~1 s / harc). */
export const MONTE_MAX = 500;

const szöveg = (s: { type: 'string'; description: string }) => s;
export const ESZKÖZÖK = [
  { name: 'betolt', description: 'Forgatókönyv vagy csapatfájl betöltése új munkamenetbe. Vissza: munkamenet id, jelenet, keret-figyelmeztetések.',
    inputSchema: { type: 'object', required: ['fajl'], properties: {
      fajl: szöveg({ type: 'string', description: 'forgatókönyv.json vagy *.csapat.json útvonala (relatív: a repó gyökeréhez képest; abszolút is lehet)' }),
      tiszta: { type: 'boolean', description: 'sebek, helyzetek, taktikák, státuszok nélkül indul (mint a CLI --tiszta)' } } } },
  { name: 'lepes', description: 'Egy lépés végrehajtása a munkamenetben (lépés-formátum: sim_spec.md / sim_agent_manual.md 5.). Hibás lépésnél hibaüzenet, az állapot nem változik.',
    inputSchema: { type: 'object', required: ['munkamenet', 'lepes'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'a betolt által adott id' }), lepes: { type: 'object', description: 'egy lépés JSON-ja, pl. {"lépés":"támadás","ki":"a","cél":"b"}' } } } },
  { name: 'nezet', description: 'A munkamenet tömör jelenete (kör, ki következik, harcosonként a döntéshez kellő adatok).',
    inputSchema: { type: 'object', required: ['munkamenet'], properties: { munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }) } } },
  { name: 'allapot', description: 'A teljes világ, vagy egy harcos karakter JSON-ja (a webappba betölthető).',
    inputSchema: { type: 'object', required: ['munkamenet'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }), harcos: szöveg({ type: 'string', description: 'opcionális harcos id' }) } } },
  { name: 'naplo_mentes', description: 'A munkamenet naplója fájlba (visszajátszható: replay).',
    inputSchema: { type: 'object', required: ['munkamenet', 'fajl'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }), fajl: szöveg({ type: 'string', description: 'cél útvonal' }) } } },
  { name: 'harc_indit', description: 'Automatikus harc a munkamenet állapotából. irányítás: harcos id → taktikai_ai (alap) / egyszeru / kulso. A kulso harcosokról kérdés jön (fajta: kör / támadás / ellenMp, jelenettel) - válasz: harc_valasz. Vége: eredmény.',
    inputSchema: { type: 'object', required: ['munkamenet'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }),
      iranyitas: { type: 'object', description: '{ "<harcos id>": "taktikai_ai" | "egyszeru" | "kulso" }' },
      max_kor: { type: 'integer', description: 'alap 40' }, haldoklas_kor: { type: 'integer', description: 'haldoklás-próba N körönként (0: a végén)' } } } },
  { name: 'harc_valasz', description: 'Válasz a harc kérdésére: kör → { lépések?: [...], távharc?: true }; támadás → egy lépés (a kérdezett harcosé); ellenMp → szám. Rossz válasznál ugyanaz a kérdés jön, hibával.',
    inputSchema: { type: 'object', required: ['munkamenet', 'valasz'], properties: {
      munkamenet: szöveg({ type: 'string', description: 'munkamenet id' }), valasz: { description: 'objektum, lépés vagy szám (l. fent)' } } } },
  { name: 'monte', description: `Monte Carlo: N automatikus harc (taktikai_ai / egyszeru) egymást követő seedekkel, statisztika (győzelem, körök, oldalak, harcosok, döntések). n ≤ ${MONTE_MAX}; többet seed_tol-lal részletekben.`,
    inputSchema: { type: 'object', required: ['fajl'], properties: {
      fajl: szöveg({ type: 'string', description: 'forgatókönyv útvonala' }), n: { type: 'integer', description: 'alap 100' }, seed_tol: { type: 'integer', description: 'alap 1' },
      tiszta: { type: 'boolean', description: 'tiszta lappal indul' }, iranyitas: { type: 'object', description: '{ "<id>": "taktikai_ai" | "egyszeru" }' },
      max_kor: { type: 'integer', description: 'alap 40' }, haldoklas_kor: { type: 'integer', description: 'alap 0' } } } },
  { name: 'kombo', description: 'Taktika-kombókereső: a `ki` harcos minden szabályos kombója (közelharc, max 4 taktika, körönként újra bejelentve) n egyszeru párharcot vív, majd a legjobb `top` körmérkőzést (csak 1 v 1, tükrözött karakter). szabaly: mai (mai kombólisták) / negy_kerdes (javaslat) / szabad (csak megkötések, ±VÉ). Lassú: kombónként n harc (~15 ms / harc).',
    inputSchema: { type: 'object', required: ['fajl', 'ki'], properties: {
      fajl: szöveg({ type: 'string', description: 'forgatókönyv útvonala' }), ki: { type: 'string', description: 'harcos id' },
      szabaly: { type: 'string', enum: ['mai', 'negy_kerdes', 'szabad'], description: 'alap mai' }, n: { type: 'integer', description: `alap 100, max ${MONTE_MAX}` },
      top: { type: 'integer', description: 'körmérkőzés mérete, alap 8 (0: nincs)' }, n_donto: { type: 'integer', description: `páronként, alap 200, max ${MONTE_MAX}` },
      tiszta: { type: 'boolean', description: 'tiszta lappal indul' }, max_kor: { type: 'integer', description: 'alap 40' } } } },
  { name: 'ellenoriz', description: 'Karakteralkotási keretek (KP, tulajdonság pont, képzettség szint, CM, HM, faj-határ) és fő harcértékek tagonként - csapatfájlhoz vagy forgatókönyvhöz.',
    inputSchema: { type: 'object', required: ['fajl'], properties: { fajl: szöveg({ type: 'string', description: 'csapatfájl vagy forgatókönyv útvonala' }) } } },
  { name: 'replay', description: 'Egy napló visszajátszása a mai szabályokkal: rendben, vagy az eltérések.',
    inputSchema: { type: 'object', required: ['fajl', 'naplo'], properties: {
      fajl: szöveg({ type: 'string', description: 'forgatókönyv útvonala' }), naplo: szöveg({ type: 'string', description: 'napló útvonala' }),
      tiszta: { type: 'boolean', description: 'ha a munkamenet tiszta lappal indult' } } } },
];
