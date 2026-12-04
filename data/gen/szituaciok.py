"""szituaciok.yaml → szituaciok.json (+ a képzettség / fortély "Kapcsolódó szituációk" mapping).

Az md (md/szituaciok/*.md, vagy a próba `forrás` md-je) az éles forrás: a gate csak azt nézi, hogy a yaml számai szerepelnek-e az md-ben.
"""

import os
import re

from .common import SOURCES_DIR, load_yaml, write_json, hibak_kilep
from .schema import validate_schema

MD_DIR = os.path.join(SOURCES_DIR, '..', '..', 'md')
TULAJDONSAGOK = ('erő', 'edzettség', 'ügyesség', 'gyorsaság', 'intelligencia', 'emlékezet', 'önuralom', 'érzékenység')


def szituaciok(src=SOURCES_DIR):
    return load_yaml(os.path.join(src, 'szituaciok.yaml'))['szituációk']


def szituacio_mapping(src=SOURCES_DIR):
    """{"képzettség:<id>" | "fortély:<id>": [{név, fájl}]} - a szituációk `kapcsolódik` listájából, szituáció-sorrendben."""
    m = {}
    for sz in szituaciok(src):
        for k in sz['kapcsolódik']:
            m.setdefault(k, []).append({'név': sz['név'], 'fájl': sz['fájl']})
    return m


def _szam_az_md_ben(szoveg, v, elojeles):
    # elojeles: a módosító "+3" / "-3" alakban (szóközzel is: "+ 3"), a nehézség puszta számként szerepel
    if elojeles:
        return re.search(rf'(?<![\d+-]){"[+]" if v > 0 else "-"}\s?{abs(v)}(?!\d)', szoveg) or (v == 0)
    return re.search(rf'(?<!\d){v}(?!\d)', szoveg)


def _modosito_hibak(ctx, mods, md, ellen=False):
    hibak = []
    for mo in mods or []:
        if set(mo) - {'név', 'érték', 'csoport', 'nehézségre'} or not mo.get('név') or not isinstance(mo.get('érték'), int):
            hibak.append(f"{ctx}: módosító {{név, érték: egész, csoport?, nehézségre?}} kell: {mo}")
        elif mo.get('nehézségre') and ellen:
            hibak.append(f"{ctx}: ellenpróbában nincs nehézség (nehézségre: {mo['név']})")
        elif not _szam_az_md_ben(md, mo['érték'], True):
            hibak.append(f"{ctx}: a módosító ({mo['név']}: {mo['érték']:+d}) nem szerepel az md-ben")
    return hibak


def _proba_hibak(ctx, p, md, kepz_ref_hiba):
    hibak = []
    t = p.get('tulajdonság') or []
    if not t or any(x not in TULAJDONSAGOK for x in t):
        hibak.append(f"{ctx}: tulajdonság: nem üres lista ebből: {', '.join(TULAJDONSAGOK)}")
    if p.get('képzettség'):
        h = kepz_ref_hiba(p['képzettség'])
        if h: hibak.append(f"{ctx}: {h}")
    return hibak


def szituacio_hibak(src=SOURCES_DIR, md_dir=MD_DIR):
    """Build-gate: séma, egyedi id-k, létező md, képzettség / tulajdonság-hivatkozások, a számok az md-ben."""
    from .hivatkozas import kepz_ref_hiba   # a hivatkozas a szituációkat is olvassa (körkörös import)
    hibak = []
    lista = szituaciok(src)
    validate_schema('szituacio', lista, 'szituaciok.yaml', root_key='szituációk')
    idk = [sz['id'] for sz in lista]
    hibak += [f"szituaciok.yaml: ismétlődő id: '{x}'" for x in sorted({x for x in idk if idk.count(x) > 1})]
    for sz in lista:
        ctx = f"szituaciok.yaml [{sz['id']}]"
        ut = os.path.join(md_dir, sz['fájl'])
        if not os.path.isfile(ut):
            hibak.append(f"{ctx}: nem létező md fájl: '{sz['fájl']}'")
            continue
        with open(ut, encoding='utf-8') as fh:
            szituacio_md = fh.read()
        pidk = [p.get('id') for p in sz['próbák']]
        if len(set(pidk)) != len(pidk): hibak.append(f"{ctx}: ismétlődő próba-id")
        validate_schema('szituacio', sz['próbák'], ctx, root_key='próba')
        for p in sz['próbák']:
            pctx = f"{ctx} próba {p['id']}"
            md = szituacio_md
            if p.get('forrás'):
                ut = os.path.join(md_dir, p['forrás'])
                if not os.path.isfile(ut):
                    hibak.append(f"{pctx}: nem létező forrás md: '{p['forrás']}'")
                    continue
                with open(ut, encoding='utf-8') as fh:
                    md = fh.read()
            hibak += _proba_hibak(pctx, p, md, kepz_ref_hiba)
            hibak += _modosito_hibak(pctx, p.get('módosítók'), md, bool(p.get('ellenpróba')))
            if p.get('nehézség') and p.get('ellenpróba'):
                hibak.append(f"{pctx}: nehézség és ellenpróba együtt nem")
            for n in p.get('nehézség') or []:
                if set(n) != {'érték', 'feltétel'} or not isinstance(n['érték'], int):
                    hibak.append(f"{pctx}: nehézség-sor {{érték: egész, feltétel}} kell: {n}")
                elif not _szam_az_md_ben(md, n['érték'], False):
                    hibak.append(f"{pctx}: a nehézség ({n['érték']}, {n['feltétel']}) nem szerepel az md-ben")
            e = p.get('ellenpróba')
            if e:
                validate_schema('szituacio', [e], f"{pctx} ellenpróba", root_key='ellenpróba')
                hibak += _proba_hibak(f"{pctx} ellenpróba", e, md, kepz_ref_hiba)
                hibak += _modosito_hibak(f"{pctx} ellenpróba", e.get('módosítók'), md, True)
    return hibak


def generate_szituaciok():
    hibak_kilep("Szituáció hibák (szituaciok.yaml ↔ md/szituaciok)", szituacio_hibak())
    write_json('szituaciok.json', szituaciok())
