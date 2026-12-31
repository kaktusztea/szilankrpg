"""Képzettségpróba hátrányok lap (md/030_07): a tag-pár közötti listákat a státuszok kifejtett hatásaiból írja.

A lap a Státuszok "fordított kivonata", ezért kézzel nem szerkesztendő; a tag-páron kívüli szöveg érintetlen marad.
Forrás: statuszok.json (kifejtett hatások) + konstansok.yaml `felszerelés.hátrány_sáv` (Felszerelés keret).
"""

import json
import os

from .common import SOURCES_DIR, TABLES_DIR, hibak_kilep, hu_sort_key, load_yaml

MD_FAJL = os.path.join(os.path.dirname(os.path.dirname(SOURCES_DIR)), 'md', '030_07_kepzettsegproba_hatranyok.md')
TAG_START = '<!-- tag: md_lista_proba_hatranyok_start -->'
TAG_END = '<!-- tag: md_lista_proba_hatranyok_end -->'
FIGYELMEZTETES = '<!-- generált lista (data/gen/proba_hatranyok.py): kézzel ne szerkeszd, a forrás a data/sources/ statuszok.yaml és konstansok.yaml -->'

# heading → (effect targets, heading of the `letilt` group)
SZEKCIOK = {
    'Képzettségpróba hátrányok (összes)': (('képzettségpróba', 'érzék_próba'), 'Automatikus kudarc'),
    'Fizikai képzettségpróba hátrányok': (('fizikai_próba',), 'Automatikus kudarc'),
    'Szellemi képzettségpróba hátrányok': (('szellemi_próba',), 'Automatikus kudarc'),
    'Szociális képzettségpróba hátrányok': (('szociális_próba',), 'Automatikus kudarc'),
    'Mágiahasználat hátrányok': (('varázslás',), 'Nem varázsolhatsz'),
}


def _csoport(h, letilt_cim):
    """Group heading of one effect; None = not a disadvantage (Előny)."""
    return {'hátrány': f"`Hátrány{h.get('érték')}`", 'letilt': letilt_cim, 'szöveges': 'Egyéb'}.get(h['mód'])


def _alcel(alcelok):
    """`képzettség:észlelés` → "Észlelés"; `tulajdonság:x` + `tulajdonság:y` → "X / Y használatakor"."""
    if not alcelok or alcelok[0].startswith('érzék:'):   # the senses are named in the effect's own megjegyzés
        return ''
    if '{alkategória}' in alcelok[0]:
        return 'adott Képzettségre'
    nevek = ' / '.join(a.split(':')[1].replace('_', ' ').capitalize() for a in alcelok)
    return nevek + (' használatakor' if alcelok[0].startswith('tulajdonság:') else '')


def _statusz_sorok(statuszok, celok, letilt_cim):
    """[(group, line)] of one section; rows differing only in the name of a same-kind `alcél` are merged into one line."""
    sorok = {}
    for s in sorted(statuszok, key=lambda s: hu_sort_key(s['név'])):
        for f in s['fokok']:
            for h in f.get('hatások') or []:
                csoport = _csoport(h, letilt_cim)
                if h.get('cél') in celok and csoport:
                    # "Hátrány-1" as a grade name would only repeat the group heading
                    alcim = '' if f['alcím'].startswith('Hátrány') else f" {f['alcím']}"
                    alcel = h.get('alcél') or ''
                    # the kind is part of the key: a general penalty must not be narrowed by a specific one
                    kulcs = (csoport, f"- {s['név']} (`{f['fok']}`){alcim}", h.get('megjegyzés'), alcel.split(':')[0])
                    sorok.setdefault(kulcs, []).extend([alcel] if alcel else [])
    return [(cs, ' - '.join(filter(None, (eleje, _alcel(alcelok), megj)))) for (cs, eleje, megj, _), alcelok in sorok.items()]


def _felszereles_sorok(sav):
    """Felszerelés keret rows (Fizikai section): one per konstansok `hátrány_sáv` step, automatic failure below the last."""
    sorok = [(f'`Hátrány{ertek}`', f'- Felszerelés keret aktuális értéke: `-{tul}`') for tul, ertek in sav.items()]
    return sorok + [('Automatikus kudarc', f'- Felszerelés keret aktuális értéke: `-{max(sav)}` alatt')]


def lista_md(statuszok, hatrany_sav):
    """The generated part of the page (between the tags)."""
    szekciok = []
    for cim, (celok, letilt_cim) in SZEKCIOK.items():
        sorok = _felszereles_sorok(hatrany_sav) if celok == ('fizikai_próba',) else []
        sorok += _statusz_sorok(statuszok, celok, letilt_cim)
        blokkok = [f'### {cim}']
        hatranyok = sorted({cs for cs, _ in sorok if cs.startswith('`Hátrány')})
        for csoport in (*hatranyok, letilt_cim, 'Egyéb'):
            tetelek = [sor for cs, sor in sorok if cs == csoport]
            if tetelek:
                blokkok += [csoport, '\n'.join(tetelek)]
        szekciok.append('\n\n'.join(blokkok))
    return '\n\n---\n\n'.join(szekciok)


def lap_frissitve(szoveg, lista):
    """The page text with the list replaced between the tags; None if the tag pair is missing."""
    eleje, start, tobbi = szoveg.partition(TAG_START)
    _, end, vege = tobbi.partition(TAG_END)
    return f'{eleje}{start}\n{FIGYELMEZTETES}\n\n{lista}\n\n{end}{vege}' if start and end else None


def kesz_lista():
    with open(os.path.join(TABLES_DIR, 'statuszok.json'), encoding='utf-8') as f:
        statuszok = json.load(f)
    return lista_md(statuszok, load_yaml(os.path.join(SOURCES_DIR, 'konstansok.yaml'))['felszerelés']['hátrány_sáv'])


def generate_proba_hatranyok():
    with open(MD_FAJL, encoding='utf-8') as f:
        regi = f.read()
    uj = lap_frissitve(regi, kesz_lista())
    hibak_kilep('Képzettségpróba hátrányok lap', [] if uj else [f'{os.path.basename(MD_FAJL)}: hiányzik a tag-pár ({TAG_START} ... {TAG_END})'])
    if uj != regi:
        with open(MD_FAJL, 'w', encoding='utf-8') as f:
            f.write(uj)
        print(f'  ✓ md/{os.path.basename(MD_FAJL)}')
