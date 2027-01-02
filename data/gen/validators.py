"""Referenciális és tartalmi validátorok az Aktív fül adataihoz (taktikák, helyzetek, hatások)."""

import os
import re

from .common import SOURCES_DIR, forras_fajlok, hibak_kilep, load_yaml

# A tiltás-feltételek fegyverenként kiértékelt forrásai (web: engine/fegyver-effekt.ts → tiltásokFegyverre).
TILTAS_FORRASOK = {'fegyver.fegyverhossz', 'fegyver.harcmodor', 'fegyver.forgatás', 'fegyver.név', 'fegyver.foglyul_ejtett'}


def tiltas_ids_of(helyzetek):
    """Minden harci helyzet `tiltások[].id`-je (a `tiltás:<id>` hivatkozások célkészlete)."""
    return {t.get('id') for h in helyzetek for t in (h.get('tiltások') or [])}


# Próba-alcél (§42.4): a cél határozza meg a kötelező prefixet.
ALCEL_PROBA_PREFIX = {'képzettségpróba': 'képzettség', 'tulajdonságpróba': 'tulajdonság', 'érzék_próba': 'érzék',
                      'fortély': 'fortély',   # fortély: Fortély hatás letiltása (md/081), alcél fortély:<id>
                      'VÉ': 'felszerelés',    # the VÉ part of one gear piece (Pajzshasználat: felszerelés:pajzs, pajzsVédelem)
                      'szociális_próba': 'tulajdonság'}   # a dobáshoz választott Tulajdonságra szűkít (Trauma: Önuralom / Érzékenység)


def proba_alcel_hibak(cel, alcel, ctx, refs):
    """Egy fortély-/státusz-hatás alcéljának ellenőrzése: `prefix:név`, a prefix a célhoz illik, a név létezik
    (refs: {'képzettség': id-k (2026-10-17), 'tulajdonság': karakter-séma kulcsok, 'érzék': Érzék-státusz alkategóriák})."""
    if not alcel: return []
    pre, _, nev = alcel.partition(':')
    if not nev: return [f"{ctx}: alcél '{alcel}' - 'prefix:név' alak kell"]
    want = ALCEL_PROBA_PREFIX.get(cel)
    if want != pre: return [f"{ctx}: alcél prefix '{pre}' nem illik a célhoz '{cel}' (várt: '{want}')"]
    if nev not in refs.get(pre, set()): return [f"{ctx}: ismeretlen {pre} '{nev}'"]
    return []


def proba_alcel_refs(sources_dir, statuszok):
    kepz = {d['id'] for d in forras_fajlok(sources_dir, 'kepzettsegek')}
    tul = set(load_yaml(os.path.join(sources_dir, '..', 'schemas', 'karakter.yaml'))['tulajdonságok'])
    erz = {a for s in statuszok for a in (s.get('alkategóriák') or [])}
    fort = {f['id'] for f in fortely_lista(sources_dir)}
    return {'képzettség': kepz, 'tulajdonság': tul, 'érzék': erz, 'fortély': fort, 'felszerelés': {'pajzs'}}


def kepzettseg_nevek(sources_dir):
    """A képzettség-forrásfájlok {id: név} párjai, id szerint rendezve (sources/kepzettsegek/**/*.yaml)."""
    ki = {d['id']: d.get('név', d['id']) for d in forras_fajlok(sources_dir, 'kepzettsegek') if d.get('id')}
    return dict(sorted(ki.items()))


def fortely_lista(sources_dir):
    """A fortély-forrásfájlok {id, név} párjai (sources/fortelyok/**/*.yaml)."""
    return [{'id': d['id'], 'név': d.get('név', d['id'])} for d in forras_fajlok(sources_dir, 'fortelyok') if d.get('id')]


def validate_effekt_hivatkozasok(helyzetek, extrak, statuszok=()):
    """`tiltás:<id>` és `ellenfél_harci_helyzet:<id>` hivatkozások létező célra mutassanak
    (fegyver_override feltétel + extra hatás cél / al-feltétel). Különben a hatás CSENDBEN nem élne.
    Továbbá az extrák strukturált `feltétel[]` listájában a `típus: harci_helyzet` / `típus: státusz`
    hivatkozások is létező helyzet-id-re / státusz-névre mutassanak (különben az extra SOHA nem aktiválódik)."""
    errors = []
    tiltasok = tiltas_ids_of(helyzetek)
    helyzet_ids = {h.get('id') for h in helyzetek}
    statusz_ids = {s.get('id') for s in statuszok}
    def ref(s, hely):
        if not isinstance(s, str) or ':' not in s: return
        pre, _, val = s.partition(':')
        if pre == 'tiltás' and val not in tiltasok: errors.append(f"{hely}: ismeretlen tiltás '{val}'")
        if pre == 'ellenfél_harci_helyzet' and val not in helyzet_ids: errors.append(f"{hely}: ismeretlen harci helyzet '{val}'")
    for h in helyzetek:
        for x in h.get('nullázza_helyzetek') or []:
            if x not in helyzet_ids: errors.append(f"harci_helyzetek ({h.get('név')}) nullázza_helyzetek: ismeretlen harci helyzet '{x}'")
        for p in (h.get('fegyver_override') or {}).get('feltétel') or []:
            ref(p.get('forrás'), f"harci_helyzetek ({h.get('név')}) fegyver_override")
        for x in h.get('hatások') or []:
            # a helyzet-hatás feltétele csak fegyver-tiltás lehet (más kulcsot a gyűjtő nem kap)
            if x.get('feltétel') and not x['feltétel'].startswith('tiltás:'): errors.append(f"harci_helyzetek ({h.get('név')}) hatások.feltétel: 'tiltás:<id>' kell: '{x['feltétel']}'")
            ref(x.get('feltétel'), f"harci_helyzetek ({h.get('név')}) hatások.feltétel")
    for e in extrak:
        for x in e.get('hatás') or []:
            ref(x.get('cél'), f"extrak [{e.get('id')}] hatás.cél")
            ref(x.get('feltétel'), f"extrak [{e.get('id')}] hatás.feltétel")
            if isinstance(x.get('cél'), str) and x['cél'].startswith('tiltás:') and x.get('mód') != 'letilt':
                errors.append(f"extrak [{e.get('id')}]: tiltás-cél csak mód 'letilt' lehet (kapott '{x.get('mód')}')")
        for f in e.get('feltétel') or []:
            if f.get('típus') == 'harci_helyzet' and f.get('id') not in helyzet_ids:
                errors.append(f"extrak [{e.get('id')}]: ismeretlen harci helyzet '{f.get('id')}' (feltétel)")
            if f.get('típus') == 'státusz' and f.get('név') not in statusz_ids:
                errors.append(f"extrak [{e.get('id')}]: ismeretlen státusz-id '{f.get('név')}' (feltétel)")
    hibak_kilep("Effekt-hivatkozás hibák (tiltás / ellenfél_harci_helyzet)", errors)


def validate_aktiv_ful(taktikak, helyzetek, _szituaciok, manoverek, effekt_modok):
    """Validate aktív fül YAML sources against schemas."""
    errors = []
    # Taktikák
    valid_megkotes_tipus = {'harci_helyzet', 'fortély', 'harcmodor', 'szituáció', 'támadások', 'többes_harc', 'per_küzdelem', 'távfegyver_kategória', 'nekifutás'}
    valid_megkotes_mod = {'tiltott', 'szükséges', 'min', 'max'}
    for i, t in enumerate(taktikak):
        ctx = f"taktikák[{i}] ({t.get('név', '?')})"
        if not t.get('név'): errors.append(f"{ctx}: hiányzó 'név'")
        if not t.get('id'): errors.append(f"{ctx}: hiányzó 'id'")
        if not isinstance(t.get('fokozatos'), bool): errors.append(f"{ctx}: 'fokozatos' nem boolean")
        km = t.get('kombó_mód', '')
        if km not in ('whitelist', 'blacklist'): errors.append(f"{ctx}: 'kombó_mód' invalid: '{km}'")
        if not isinstance(t.get('kombó_lista'), list): errors.append(f"{ctx}: 'kombó_lista' nem lista")
        if t.get('fokozatos') and not t.get('fokok'): errors.append(f"{ctx}: fokozatos de nincs 'fokok'")
        if t.get('támadódobás', 'vé_csökkentés') != 'vé_csökkentés':
            errors.append(f"{ctx}: 'támadódobás' invalid: '{t.get('támadódobás')}' (érvényes: vé_csökkentés)")
        if t.get('lejárat', 'első_csere') != 'első_csere':
            errors.append(f"{ctx}: 'lejárat' invalid: '{t.get('lejárat')}' (érvényes: első_csere)")
        if t.get('érvényesség', 'első_támadás_seb_nélkül') != 'első_támadás_seb_nélkül':
            errors.append(f"{ctx}: 'érvényesség' invalid: '{t.get('érvényesség')}' (érvényes: első_támadás_seb_nélkül)")
        if not isinstance(t.get('átengedi_ké', False), bool): errors.append(f"{ctx}: 'átengedi_ké' nem boolean")
        if t.get('oldal', 'védő') != 'védő':
            errors.append(f"{ctx}: 'oldal' invalid: '{t.get('oldal')}' (érvényes: védő)")
        if not t.get('fokozatos') and not isinstance(t.get('módosítók', {}), dict): errors.append(f"{ctx}: 'módosítók' nem dict")
        if 'kötelező_társ' in t and not any(x.get('id') == t['kötelező_társ'] and not x.get('fokozatos') and x is not t for x in taktikak):
            errors.append(f"{ctx}: 'kötelező_társ' invalid: '{t['kötelező_társ']}' (másik, nem fokozatos taktika id-ja kell)")
        # Nem-fokozatos taktika opcionális strukturált hatások egy dobáscélra/numerikus célra.
        # Több elem egy célra: §42.3 precedencia (override = bázis-csere, utána flat/szorzó).
        # elszenvedett_vé_csökkentés_alap: a taktikát alkalmazó ELSZENVEDETT VÉ csökkentése (Teljes Védekezés: 1 + k20P).
        valid_hatas_cel = {'té_dobás', 'sebzésdobás', 'cé_dobás', 'vé_csökkentés', 'elszenvedett_vé_csökkentés_alap', 'manőver', 'varázslás'}
        if not t.get('fokozatos'):
            for j, h in enumerate(t.get('hatások') or []):
                hctx = f"{ctx} hatások[{j}]"
                if h.get('mód') not in effekt_modok:
                    errors.append(f"{hctx}: 'mód' invalid: '{h.get('mód')}' (konstansok.effekt_módok)")
                if h.get('cél') not in valid_hatas_cel:
                    errors.append(f"{hctx}: 'cél' invalid: '{h.get('cél')}' (érvényes: {valid_hatas_cel})")
        # Megkötések validáció
        for j, mk in enumerate(t.get('megkötések') or []):
            mctx = f"{ctx} megkötések[{j}]"
            if mk.get('típus') not in valid_megkotes_tipus:
                errors.append(f"{mctx}: 'típus' invalid: '{mk.get('típus')}' (érvényes: {valid_megkotes_tipus})")
            if mk.get('mód') not in valid_megkotes_mod:
                errors.append(f"{mctx}: 'mód' invalid: '{mk.get('mód')}' (érvényes: {valid_megkotes_mod})")
            # érték kötelező kivéve többes_harc, nekifutás
            if mk.get('típus') not in ('többes_harc', 'nekifutás') and 'érték' not in mk:
                errors.append(f"{mctx}: hiányzó 'érték' (típus: {mk.get('típus')})")
    # `kivéve`: csak `letilt manőver` hatáson, létező manőver-id-kkal
    manover_ids = {m.get('id') for m in manoverek}
    for x in [*taktikak, *helyzetek]:
        for h in x.get('hatások') or []:
            if 'kivéve' in h and ((h.get('mód'), h.get('cél')) != ('letilt', 'manőver') or not h['kivéve'] or set(h['kivéve']) - manover_ids):
                errors.append(f"{x.get('név')}: 'kivéve' csak `letilt manőver` hatáson, létező manőver-id-kkal: {h}")
    # Harci helyzetek
    tiltas_ids = set()
    for i, h in enumerate(helyzetek):
        ctx = f"harci_helyzetek[{i}] ({h.get('név', '?')})"
        if not h.get('név'): errors.append(f"{ctx}: hiányzó 'név'")
        if not h.get('id'): errors.append(f"{ctx}: hiányzó 'id'")
        if not h.get('infó'): errors.append(f"{ctx}: hiányzó 'infó'")
        errors += lekerul_hibak(ctx, h)
        if h.get('pajzs_max_méret', 'kis') not in ('kis', 'közepes', 'nagy'):
            errors.append(f"{ctx}: 'pajzs_max_méret' invalid: '{h.get('pajzs_max_méret')}' (érvényes: kis | közepes | nagy)")
        könnyítés = h.get('manőver_könnyítés')
        if könnyítés is not None:
            fázisok = könnyítés.get('kihagyott_fázisok')
            if not fázisok or not set(fázisok) <= {'M', 'V', 'E'} or not könnyítés.get('infó') or set(könnyítés) != {'kihagyott_fázisok', 'infó'}:
                errors.append(f"{ctx}: manőver_könnyítés {{kihagyott_fázisok: [M|V|E], infó}} kell: {könnyítés}")
        # Nevesített tiltások (§42.4): {id, leírás, feltétel[]}, a feltétel forrása fegyverenként kiértékelhető érték
        for j, t in enumerate(h.get('tiltások') or []):
            tctx = f"{ctx} tiltások[{j}]"
            if not t.get('id') or not t.get('leírás'): errors.append(f"{tctx}: hiányzó 'id' / 'leírás'")
            if t.get('id') in tiltas_ids: errors.append(f"{tctx}: duplikált tiltás id '{t.get('id')}'")
            tiltas_ids.add(t.get('id'))
            felt = t.get('feltétel')
            # üres lista = minden fegyverre él (pl. belharc_fegyver: csak extra oldja fel)
            if not isinstance(felt, list): errors.append(f"{tctx}: 'feltétel' lista kell")
            for p in felt or []:
                if p.get('forrás') not in TILTAS_FORRASOK:
                    errors.append(f"{tctx}: ismeretlen forrás '{p.get('forrás')}' (engedett: {sorted(TILTAS_FORRASOK)})")
        # fegyver_override: a fegyver-komponens bázis-cseréje (§42.4) - cél harcérték, alcél felszerelés:fegyver
        for j, m in enumerate((h.get('fegyver_override') or {}).get('módosítók') or []):
            if m.get('cél') not in ('TÉ', 'VÉ', 'SP') or m.get('alcél') != 'felszerelés:fegyver':
                errors.append(f"{ctx} fegyver_override.módosítók[{j}]: cél TÉ/VÉ/SP + alcél 'felszerelés:fegyver' kell (kapott {m.get('cél')!r}, {m.get('alcél')!r})")
    # Manőverek
    valid_tipus = {'általános', 'belharcos', 'lovas'}
    helyzet_nevek = {h.get('név') for h in helyzetek}
    helyzet_ids = {h.get('id') for h in helyzetek}
    fegyver_kategoriak = set(load_yaml(os.path.join(SOURCES_DIR, 'konstansok.yaml'))['fegyver_kategória_harcmodor'])
    for i, m in enumerate(manoverek):
        ctx = f"manőverek[{i}] ({m.get('név', '?')})"
        if not m.get('név'): errors.append(f"{ctx}: hiányzó 'név'")
        if not m.get('id'): errors.append(f"{ctx}: hiányzó 'id'")
        if m.get('típus') not in valid_tipus: errors.append(f"{ctx}: 'típus' invalid: '{m.get('típus')}'")
        if not isinstance(m.get('nehézség'), (int, float)): errors.append(f"{ctx}: 'nehézség' nem szám")
        if not m.get('fázisok'): errors.append(f"{ctx}: hiányzó 'fázisok'")
        if not m.get('hatás'): errors.append(f"{ctx}: hiányzó 'hatás'")
        for k in m.get('követelmények') or []:
            for f in ([k] + (k.get('feltételek') or [])):
                if f.get('típus') == 'fegyver_sebzéstípus' and (f.get('érték') not in ('V', 'S', 'Z') or not isinstance(f.get('bármely_mód', False), bool)):
                    errors.append(f"{ctx}: fegyver_sebzéstípus követelmény {{érték: V|S|Z, bármely_mód?: bool}} kell: {f}")
                if f.get('típus') == 'fegyver_kategória' and f.get('érték') not in fegyver_kategoriak:
                    errors.append(f"{ctx}: fegyver_kategória követelmény ismeretlen kategória: {f.get('érték')!r}")
            if k.get('típus') == 'vagy':
                fs = k.get('feltételek')
                if (set(k) - {'erősség', 'típus', 'feltételek', 'leírás'} or not isinstance(fs, list) or len(fs) < 2
                        or any(f.get('típus') not in ('képzettség', 'fortély', 'fegyver_kategória', 'fegyver_sebzéstípus') or 'erősség' in f for f in fs)):
                    errors.append(f"{ctx}: vagy követelmény {{erősség, feltételek: [>=2 gépi (képzettség / fortély / fegyver_*), erősség nélkül], leírás?}} kell: {k}")
            if k.get('típus') == 'fegyver_tiltás' and (not k.get('érték') or not isinstance(k['érték'], list) or set(k['érték']) - tiltas_ids):
                errors.append(f"{ctx}: fegyver_tiltás követelmény {{erősség, érték: [létező harci helyzet tiltás-id...]}} kell: {k}")
            if k.get('típus') == 'harci_helyzet':
                ids = k.get('érték')
                if (set(k) - {'erősség', 'típus', 'kire', 'érték', 'nincs', 'leírás'} or k.get('kire') not in ('alkalmazó', 'cél')
                        or not isinstance(ids, list) or not ids or not isinstance(k.get('nincs', False), bool)):
                    errors.append(f"{ctx}: harci_helyzet követelmény {{erősség, kire: alkalmazó|cél, érték: [id...], nincs?, leírás?}} kell: {k}")
                else:
                    for i in ids:
                        if i not in helyzet_ids: errors.append(f"{ctx}: harci_helyzet követelmény ismeretlen helyzet-id: {i!r}")
        for tab in m.get('helyzetfüggő_módosítók') or []:
            for sor in tab.get('sorok') or []:
                f = sor.get('feltétel') or ''
                if f.startswith('cél_páncél_lefedettség:'):
                    mm = re.fullmatch(r'cél_páncél_lefedettség:(\d+)-(\d+)', f)
                    if not mm or int(mm.group(1)) > int(mm.group(2)) or int(mm.group(2)) > 100:
                        errors.append(f"{ctx}: hibás feltétel '{f}' (cél_páncél_lefedettség:<min>-<max>, 0..100)")
                if f.startswith('cél_harci_helyzet:') and f.split(':', 1)[1] not in helyzet_ids:
                    errors.append(f"{ctx}: hibás feltétel '{f}' (cél_harci_helyzet:<létező helyzet-id>)")
                if f.startswith('képzettség_szint:'):
                    mm = re.fullmatch(r'képzettség_szint:([^:/]+)(?:/[^:]+)?:(\d+)-(\d+)', f)
                    from .hivatkozas import kepzettseg_ids
                    if not mm or int(mm.group(2)) > int(mm.group(3)) or mm.group(1) not in kepzettseg_ids():
                        errors.append(f"{ctx}: hibás feltétel '{f}' (képzettség_szint:<létező képzettség>:<min>-<max>)")
        for gh in m.get('gépi_hatás') or []:
            t = gh.get('típus')
            if set(gh) - {'típus', 'kire', 'érték', 'seb_típus', 'sfé', 'csupasz'} or gh.get('kire') not in ('alkalmazó', 'cél'):
                errors.append(f"{ctx}: gépi_hatás {{típus, kire: alkalmazó|cél, érték?, seb_típus?, sfé?, csupasz?}} kell: {gh}")
            elif 'sfé' in gh and (t != 'sebzés' or not isinstance(gh['sfé'], bool)):
                errors.append(f"{ctx}: gépi_hatás sfé (bool) csak sebzés típusnál: {gh}")
            elif 'csupasz' in gh and (t != 'sebzés' or not isinstance(gh['csupasz'], bool)):
                errors.append(f"{ctx}: gépi_hatás csupasz (bool) csak sebzés típusnál: {gh}")
            elif t == 'sebzés' and 'érték' in gh and (not isinstance(gh['érték'], int) or isinstance(gh['érték'], bool) or gh['érték'] < 0):
                errors.append(f"{ctx}: gépi_hatás sebzés érték: +ÉP bónusz (nemnegatív egész): {gh}")
            elif t in ('helyzet_be', 'helyzet_ki'):
                if gh.get('érték') not in helyzet_nevek: errors.append(f"{ctx}: gépi_hatás ismeretlen harci helyzet: {gh.get('érték')!r}")
            elif t == 'seb':
                if not isinstance(gh.get('érték'), int) or gh.get('seb_típus') not in ('S', 'V', 'Z', 'FP'):
                    errors.append(f"{ctx}: gépi_hatás seb: érték (egész ÉP) + seb_típus S/V/Z/FP kell: {gh}")
            elif t not in ('sebzés', 'támadás_vesztés', 'halál', 'közelharcból_ki'):
                errors.append(f"{ctx}: gépi_hatás ismeretlen típus: {t!r}")
    # ID egyediség
    taktika_ids = [t.get('id') for t in taktikak if t.get('id')]
    helyzet_ids = [h.get('id') for h in helyzetek if h.get('id')]
    manover_ids = [m.get('id') for m in manoverek if m.get('id')]
    for ids, label in [(taktika_ids, 'taktika'), (helyzet_ids, 'harci_helyzet'), (manover_ids, 'manőver')]:
        dupes = [x for x in ids if ids.count(x) > 1]
        if dupes: errors.append(f"{label} duplikált id-k: {set(dupes)}")
    hibak_kilep("Aktív fül validációs hibák", errors)


def validate_esemenyek(esemenyek, refs=None, kepz_csoportok=None):
    """Validate esemenyek.yaml. `refs` (proba_alcel_refs) / `kepz_csoportok` megadásakor a próba-kategória
    definíciók (md/010_11) hivatkozásait is: tulajdonság / képzettség / csoport létezik, csak `próba` célponton.
    A fizikai / szellemi lefedést a `tulajdonság_kategóriák` gate őrzi (gen/tulajdonsag.py); a `tulajdonság_kategória`
    hivatkozást a hívó ez előtt fejti ki (`esemeny_kategoria_kifejt`)."""
    errors = []
    valid_csoport = {'harci', 'próba', 'fizikai', 'képesség', 'egyéb'}
    ids_seen = set()
    for i, e in enumerate(esemenyek):
        ctx = f"események[{i}] ({e.get('id', '?')})"
        if not e.get('id'): errors.append(f"{ctx}: hiányzó 'id'")
        if not e.get('név'): errors.append(f"{ctx}: hiányzó 'név'")
        if e.get('csoport') not in valid_csoport: errors.append(f"{ctx}: 'csoport' invalid: '{e.get('csoport')}'")
        if e.get('id') in ids_seen: errors.append(f"{ctx}: duplikált id!")
        ids_seen.add(e.get('id'))
        mezok = {k: e.get(k) for k in ('tulajdonságok', 'képzettségek', 'kizárt_csoportok') if e.get(k)}
        if mezok and e.get('csoport') != 'próba': errors.append(f"{ctx}: próba-kategória mező csak 'próba' csoportban")
        if refs is not None:
            for t in e.get('tulajdonságok') or []:
                if t not in refs['tulajdonság']: errors.append(f"{ctx}: ismeretlen tulajdonság '{t}'")
            for k in e.get('képzettségek') or []:
                if k not in refs['képzettség']: errors.append(f"{ctx}: ismeretlen képzettség '{k}'")
        if kepz_csoportok is not None:
            for c in e.get('kizárt_csoportok') or []:
                if c not in kepz_csoportok: errors.append(f"{ctx}: ismeretlen képzettség-csoport '{c}'")
    hibak_kilep("Esemény validációs hibák", errors)


LEKERUL_AKCIOK = ('támadás', 'manőver')


def lekerul_hibak(ctx, x):
    """`lekerül`: optional list of actions after which the helyzet / státusz goes off."""
    l = x.get('lekerül', [])
    if not isinstance(l, list) or any(a not in LEKERUL_AKCIOK for a in l) or len(set(l)) != len(l):
        return [f"{ctx}: 'lekerül' invalid: {l!r} (lista, érvényes: {', '.join(LEKERUL_AKCIOK)})"]
    return []


def validate_statuszok(statuszok, effekt_modok, esemenyek):
    """Validate statuszok.yaml - struktúra + referenciális integritás.

    A státusz hatások `mód` mezője a konstansok.yaml → effekt_módok egyike (engine_spec §42.2),
    NEM a hatasok.yaml katalógus-id-kre hivatkozik.
    """
    errors = []
    valid_kategoria = {'fizikai', 'szellemi', 'harci', 'mágikus'}
    valid_esemeny_ids = {e['id'] for e in esemenyek}
    alcel_refs = proba_alcel_refs(SOURCES_DIR, statuszok)
    # Automatikus státusz: forrásonként pontosan egy (a webapp a forrás alapján keresi meg)
    automatikus = [s['automatikus'] for s in statuszok if 'automatikus' in s]
    if sorted(automatikus) != ['akadály', 'sérülés']:
        errors.append(f"'automatikus': forrásonként (akadály, sérülés) pontosan egy státusz kell, kapott: {automatikus}")
    for i, s in enumerate(statuszok):
        ctx = f"státuszok[{i}] ({s.get('név', '?')})"
        if not s.get('név'): errors.append(f"{ctx}: hiányzó 'név'")
        if s.get('kategória') not in valid_kategoria: errors.append(f"{ctx}: 'kategória' invalid: '{s.get('kategória')}'")
        errors += lekerul_hibak(ctx, s)
        fokok = s.get('fokok')
        if not fokok or not isinstance(fokok, list): errors.append(f"{ctx}: hiányzó vagy üres 'fokok'")
        else:
            for j, f in enumerate(fokok):
                fctx = f"{ctx} fokok[{j}]"
                if not isinstance(f.get('fok'), int): errors.append(f"{fctx}: 'fok' nem szám")
                if not f.get('alcím'): errors.append(f"{fctx}: hiányzó 'alcím'")
                hatasok_lista = f.get('hatások')
                if not hatasok_lista or not isinstance(hatasok_lista, list): errors.append(f"{fctx}: hiányzó vagy üres 'hatások'")
                else:
                    for k, h in enumerate(hatasok_lista):
                        hctx = f"{fctx} hatások[{k}]"
                        if not isinstance(h, dict): errors.append(f"{hctx}: nem objektum"); continue
                        if h.get('mód') not in effekt_modok: errors.append(f"{hctx}: ismeretlen mód: '{h.get('mód')}'")
                        if h.get('cél') not in valid_esemeny_ids: errors.append(f"{hctx}: ismeretlen cél esemény: '{h.get('cél')}'")
                        alcel = h.get('alcél') or ''
                        if '{alkategória}' in alcel:
                            for alk in s.get('alkategóriák') or []:
                                errors.extend(proba_alcel_hibak(h.get('cél'), alcel.replace('{alkategória}', alk), f"{hctx} [{alk}]", alcel_refs))
                        else:
                            errors.extend(proba_alcel_hibak(h.get('cél'), h.get('alcél'), hctx, alcel_refs))
    hibak_kilep("Státusz validációs hibák", errors)


def validate_harci_helyzet_hatasok(helyzetek, effekt_modok, esemenyek, harcertek_celok, manoverek):
    """Validate harci_helyzetek.yaml `hatások[]` - mód a konstansok.effekt_módok-ból, cél esemény-id VAGY
    csupasz harcérték-cél (konstansok.yaml → harcérték_célok, engine_spec §42.4); `letilt` módnál `manőver:<id>` is
    (egy adott manőver tiltása, létező id)."""
    errors = []
    valid_cel = {e['id'] for e in esemenyek} | set(harcertek_celok)
    manover_celok = {f"manőver:{m['id']}" for m in manoverek}
    for h in helyzetek:
        for k, x in enumerate(h.get('hatások') or []):
            hctx = f"harci_helyzetek ({h.get('név', '?')}) hatások[{k}]"
            if not isinstance(x, dict): errors.append(f"{hctx}: nem objektum"); continue
            if x.get('mód') not in effekt_modok: errors.append(f"{hctx}: ismeretlen mód: '{x.get('mód')}'")
            if x.get('cél') not in (valid_cel | manover_celok if x.get('mód') == 'letilt' else valid_cel): errors.append(f"{hctx}: ismeretlen cél: '{x.get('cél')}'")
        # megjegyzés_dobásra: cél = létező esemény-id, szöveg nem üres
        for cél, szöveg in (h.get('megjegyzés_dobásra') or {}).items():
            hctx = f"harci_helyzetek ({h.get('név', '?')}) megjegyzés_dobásra[{cél}]"
            if cél not in valid_cel: errors.append(f"{hctx}: ismeretlen cél")
            if not (isinstance(szöveg, str) and szöveg.strip()): errors.append(f"{hctx}: üres szöveg")
    hibak_kilep("Harci helyzet hatás validációs hibák", errors)


ID_FORMÁTUM = re.compile(r'^[0-9a-záéíóöőúüű]+(_[0-9a-záéíóöőúüű]+)*$')


def id_hibak(elemek, mi):
    """Build-gate: minden elemnek van `id`-je, formátuma kanonikus és egyedi (2026-10-17, id-átállás F1)."""
    errors, látott = [], {}
    for ctx, d in elemek:
        i = d.get('id', '')
        if not i: errors.append(f"{ctx}: hiányzó 'id'"); continue
        if not ID_FORMÁTUM.match(i): errors.append(f"{ctx}: {mi}-id formátum: '{i}' (kisbetű, ékezet, _ elválasztó)")
        if i in látott: errors.append(f"{ctx}: duplikált {mi}-id '{i}' (már: {látott[i]})")
        látott[i] = ctx
    return errors


def session_toggle_hibak(fortelyok, session_schema):
    """session_toggle fortély: a runtime állapota a karakter `session.<fortély id>` boolean mezője (a webapp
    `fortélyToggleAktív` erre támaszkodik) - a mezőnek léteznie kell a karakter.yaml session-sémájában."""
    hibak = []
    for f in fortelyok:
        if not f.get('session_toggle'):
            continue
        if not isinstance(session_schema.get(f['id']), bool):
            hibak.append(f"fortély '{f['id']}': session_toggle, de a karakter.yaml session szekciójában nincs "
                         f"'{f['id']}' boolean mező")
    return hibak
