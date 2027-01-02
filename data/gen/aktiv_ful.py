"""Aktív fül adatai: taktikák, harci helyzetek, manőverek, státuszok, események, hátterek."""

import os

from .common import SOURCES_DIR, load_yaml, write_json, hibak_kilep
from .hatas_sablon import sablon_hibak, kifejt_statuszok, alkategoria_kifejt
from .tulajdonsag import tulajdonsag_sorrend, esemeny_kategoria_kifejt
from .schema import validate_schema
from .validators import (
    validate_aktiv_ful, validate_esemenyek, proba_alcel_refs, fortely_lista, id_hibak, kepzettseg_nevek,
    validate_statuszok, validate_harci_helyzet_hatasok, validate_effekt_hivatkozasok,
)


def generate_aktiv_ful():
    """taktikak.yaml, harci_helyzetek.yaml, manoverek.yaml, statuszok.yaml, esemenyek.yaml → JSON
    (hatasok.yaml csak validációhoz töltődik be, nincs JSON kimenete)"""
    taktikak = load_yaml(os.path.join(SOURCES_DIR, 'taktikak.yaml'))['taktikák']
    helyzetek = load_yaml(os.path.join(SOURCES_DIR, 'harci_helyzetek.yaml'))['harci_helyzetek']
    manoverek = load_yaml(os.path.join(SOURCES_DIR, 'manoverek.yaml'))['manőverek']
    esemenyek = load_yaml(os.path.join(SOURCES_DIR, 'esemenyek.yaml'))['események']
    statuszok = load_yaml(os.path.join(SOURCES_DIR, 'statuszok.yaml'))['státuszok']
    hatasok = load_yaml(os.path.join(SOURCES_DIR, 'hatasok.yaml'))['hatások']
    hatterek = load_yaml(os.path.join(SOURCES_DIR, 'hatterek.yaml'))
    # Fegyver-extrák a helyzetfüggő módosító `extra_ref` pointerek feloldásához (A/1: az extra az
    # igazságforrás a fegyver-specifikus manőver-módosítóra, engine_spec §42).
    extrak = load_yaml(os.path.join(SOURCES_DIR, 'fegyverek', 'extrak.yaml'))['extrak']
    extrak_by_id = {e['id']: e for e in extrak}
    _konstansok = load_yaml(os.path.join(SOURCES_DIR, 'konstansok.yaml'))
    _manover_konst = _konstansok.get('manőver', {})
    # Egységes effekt-mód enum (engine_spec §42.2) - minden hatás `mód` mezője ehhez mér.
    effekt_modok = set(_konstansok.get('effekt_módok', []))
    _immunis_sentinel = _manover_konst.get('sentinel_immunis', -99)

    validate_schema('taktika', taktikak, 'taktikak.yaml', root_key='taktikák')
    validate_schema('harci_helyzet', helyzetek, 'harci_helyzetek.yaml', root_key='harci_helyzetek')
    validate_schema('manover', manoverek, 'manoverek.yaml', root_key='manőverek')
    validate_schema('statusz', statuszok, 'statuszok.yaml', root_key='státuszok')
    validate_schema('esemeny', esemenyek, 'esemenyek.yaml', root_key='események')
    # Hátterek: két külön lista (leíró + karma), eltérő mezőkkel - külön-külön a hatter sémához mérve.
    validate_schema('hatter', hatterek.get('leíró_hátterek', []), 'hatterek.yaml[leíró]', root_key='leíró_hátterek', name_key='kategória')
    validate_schema('hatter', hatterek.get('karma_hátterek', []), 'hatterek.yaml[karma]', root_key='karma_hátterek')
    validate_aktiv_ful(taktikak, helyzetek, [], manoverek, effekt_modok)
    hibak_kilep("Esemény tulajdonság-kategória hibák", esemeny_kategoria_kifejt(esemenyek, _konstansok))
    validate_esemenyek(esemenyek, proba_alcel_refs(SOURCES_DIR, statuszok), _konstansok.get('képzettség_csoportok', []))
    # Hatás-sablonok (hatasok.yaml, engine_spec §22.4): katalógus-validáció, majd a státuszok `hatás:` sorainak kifejtése
    hibak_kilep("Státusz id hibák", id_hibak([(f"statuszok.yaml [{s.get('név')}]", s) for s in statuszok], 'státusz'))
    hibak_kilep("Státusz alkategória hibák", alkategoria_kifejt(
        statuszok, tulajdonsag_sorrend(_konstansok), kepzettseg_nevek(SOURCES_DIR)))
    hibak_kilep("Hatás-sablon validációs hibák", sablon_hibak(hatasok, effekt_modok, esemenyek))
    hibak_kilep("Státusz hatás-hivatkozás hibák", kifejt_statuszok(statuszok, hatasok, esemenyek, taktikak, fortely_lista(SOURCES_DIR), hivatkozas_kotelezo=True))
    validate_statuszok(statuszok, effekt_modok, esemenyek)
    validate_harci_helyzet_hatasok(helyzetek, effekt_modok, esemenyek, _konstansok.get('harcérték_célok', []), manoverek)
    validate_effekt_hivatkozasok(helyzetek, extrak, statuszok)

    # feltétel_kulcs generálás id-ból (yaml-ban nincs, JSON-ban kell)
    for t in taktikak:
        t['feltétel_kulcs'] = f"taktika:{t['id']}"
    for h in helyzetek:
        h['feltétel_kulcs'] = f"harci_helyzet:{h['id']}"

    # Manőver: helyzetfüggő_módosítók normalizálás ("" vagy hiányzó → [])
    for m in manoverek:
        hm = m.get('helyzetfüggő_módosítók')
        m['helyzetfüggő_módosítók'] = hm if isinstance(hm, list) else []
        _resolve_extra_ref_sorok(m, extrak_by_id, _immunis_sentinel)
        köv = m.get('követelmények')
        m['követelmények'] = köv if isinstance(köv, list) else []
        # harci_helyzet / fegyver_tiltás követelmény: a megjelenített szöveg a helyzet-nevekből (ha a yaml nem ad sajátot) / a tiltásokból.
        helyzet_nev = {h['id']: h['név'] for h in helyzetek}
        tiltas_leiras = {t['id']: t['leírás'] for h in helyzetek for t in h.get('tiltások') or []}
        for k in m['követelmények']:
            if k.get('típus') == 'fegyver_tiltás':
                k['leírás'] = ', '.join(tiltas_leiras[i] for i in k['érték'])
            if k.get('típus') == 'harci_helyzet' and not k.get('leírás'):
                nevek = ' vagy '.join(helyzet_nev[i] for i in k['érték'])
                k['leírás'] = f"{'Ellenfél: ' if k.get('kire') == 'cél' else ''}{'nincs ' if k.get('nincs') else ''}{nevek} harci helyzet"
        # fázis_info: { aktív: {fázis: szöveg}, passzív: {...} }. Üres/hiányzó → {aktív:{}, passzív:{}}.
        # Build-gate: minden fázis-betűhöz, amihez van AKTÍV szöveg, legyen PASSZÍV is (mód-tudatos UI).
        fi = m.get('fázis_info')
        if isinstance(fi, dict):
            aktív = fi.get('aktív') if isinstance(fi.get('aktív'), dict) else {}
            passzív = fi.get('passzív') if isinstance(fi.get('passzív'), dict) else {}
            hiányzó = [f for f in aktív if f not in passzív]
            if hiányzó:
                raise ValueError(
                    f"manoverek.yaml '{m.get('id')}': fázis_info passzív szöveg hiányzik "
                    f"a következő fázis(ok)hoz: {', '.join(hiányzó)} (minden aktívhoz kell passzív)"
                )
            m['fázis_info'] = {'aktív': aktív, 'passzív': passzív}
        else:
            m['fázis_info'] = {'aktív': {}, 'passzív': {}}
        fcs = m.get('fázis_cselekvő')
        m['fázis_cselekvő'] = fcs if isinstance(fcs, dict) else {}
        m.setdefault('ellenpróba_bünteti', False)
        m.setdefault('végrehajtás_té_módosító', _manover_konst['végrehajtás_TÉ_standard'])
        m.setdefault('gépi_hatás', [])

    write_json('taktikak.json', taktikak)
    write_json('harci_helyzetek.json', helyzetek)
    write_json('manoverek.json', manoverek)
    write_json('esemenyek.json', esemenyek)
    # hatasok.json NEM generálódik: az app nem tölti be, csak a validáció használja
    # Statuszok: default mezők biztosítása
    for s in statuszok:
        s.setdefault('többszörös', False)
        s.setdefault('alkategóriák', [])

    write_json('statuszok.json', statuszok)
    write_json('hatterek.json', hatterek)


def _resolve_extra_ref_sorok(manőver, extrak_by_id, immunis_sentinel):
    """Helyzetfüggő módosító `extra_ref` pointerek feloldása az extrak.yaml-ből (A/1, §42).

    A pointer-sor (`{extra_ref: "<id>"}`) helyére a generátor kitölti:
      - `érték`   : az extra `manőver_ellenpróba`-hatásának értéke, amelynek al-feltétele
                    a jelen manőverre (`manőver:<manőver_id>`) szól - dobásmódosító a dobó
                    (az extra `állapot`-a szerinti) fél szemszögéből (pozitív = a dobónak kedvez).
                    `letilt` módú hatásnál az érték az `immunis_sentinel` (passzív automatikus siker),
      - `leírás`  : "Fegyver extra: <extra név>",
      - `feltétel`: `fegyver_extra:<id>` (auto-match: az aktív fegyver VAGY a használt pajzs hordozza-e az extrát).
    A tábla `mód_oldal` mezőjének (default "aktív") EGYEZNIE kell az extra `állapot`-ával
    (ha az extra megadja), különben build hiba - így a passzív extra csak passzív-oldali táblába kerülhet.
    Így EGY igazságforrás (extra) adja az értéket + a leírást + a match-feltételt; a manőver-tábla
    csak a pointert (helyet) tartja. Ismeretlen id / hiányzó manőver-hatás → build hiba.
    """
    mid = manőver.get('id')
    for tab in manőver['helyzetfüggő_módosítók']:
        tab_oldal = tab.get('mód_oldal', 'aktív')
        for i, sor in enumerate(tab['sorok']):
            ref = sor.get('extra_ref')
            if not ref:
                continue
            extra = extrak_by_id.get(ref)
            if extra is None:
                raise ValueError(f"manoverek.yaml: '{manőver.get('név')}' extra_ref='{ref}' nincs az extrak.yaml-ban")
            # Az extra oldalisága (állapot rekord-mező) egyezzen a tábla oldalával.
            extra_oldal = extra.get('állapot')
            if extra_oldal is not None and extra_oldal != tab_oldal:
                raise ValueError(
                    f"manoverek.yaml: '{manőver.get('név')}' extra_ref='{ref}' - az extra "
                    f"állapot='{extra_oldal}', de a tábla mód_oldal='{tab_oldal}'")
            kulcs = f"manőver:{mid}"
            hatás = next((h for h in (extra.get('hatás') or [])
                          if h.get('cél') == 'manőver_ellenpróba' and h.get('feltétel') == kulcs), None)
            if hatás is None:
                raise ValueError(
                    f"manoverek.yaml: '{manőver.get('név')}' extra_ref='{ref}' - az extrának nincs "
                    f"manőver_ellenpróba hatása a(z) '{kulcs}' al-feltétellel")
            # letilt mód → sentinel-érték (a popup külön ágon kezeli); egyébként a flat érték.
            érték = immunis_sentinel if hatás.get('mód') == 'letilt' else hatás['érték']
            tab['sorok'][i] = {
                'érték': érték,
                'leírás': f"Fegyver extra: {extra['név']}",
                'feltétel': f"fegyver_extra:{ref}",
            }
