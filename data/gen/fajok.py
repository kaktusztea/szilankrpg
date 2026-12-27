"""fajok/*.yaml → fajok.json, faj_tulajdonsag_keretek.json, faj_meret.json, faj_fortelyok.json"""

import os
import re

from .common import SOURCES_DIR, load_yaml, write_json, hibak_kilep
from .tulajdonsag import tulajdonsag_sorrend
from .schema import validate_schema


_MD_DIR = os.path.join(os.path.dirname(os.path.dirname(SOURCES_DIR)), 'md', 'hatterek.faji')
_KERET = re.compile(r'^\[\s*([+-]?\d+)\s*;\s*([+-]?\d+)\s*\]\s+(\S.*?)\s*$', re.M)


def keret_hibak(md, keretek, sorrend):
    """Tulajdonság-keretek: faj md szövege (source of truth) ↔ yaml. Amit az md nem nevez meg, az [-5; +5]."""
    vart = {t: [-5, 5] for t in sorrend}
    for a, b, nev in _KERET.findall(md):
        if nev == 'xyz': continue   # ki nem dolgozott faj sablon-sora
        celok = sorrend if nev == 'a határ minden Tulajdonságra' else [nev.lower()]
        if not set(celok) <= set(sorrend): return [f"ismeretlen Tulajdonság az md-ben: '{nev}'"]
        for t in celok: vart[t] = [int(a), int(b)]
    return [f"{t}: md {vart[t]}, yaml {keretek.get(t)}" for t in sorrend if vart[t] != keretek.get(t)]


def generate_fajok():
    """fajok/*.yaml → fajok.json (nevek) + faj_tulajdonsag_keretek.json"""
    fdir = os.path.join(SOURCES_DIR, 'fajok')
    names = []
    keretek = {}
    meret = {}
    faj_fortelyok = {}   # faj → {fortély-id: max_fok} (érzék + ajánlott) - a `faj` követelmény-típus forrása
    errors = []
    sorrend = tulajdonsag_sorrend(load_yaml(os.path.join(SOURCES_DIR, 'konstansok.yaml')))
    for f in sorted(os.listdir(fdir)):
        if not f.endswith('.yaml'):
            continue
        data = load_yaml(os.path.join(fdir, f))
        ctx = f"fajok/{f}"
        validate_schema('faj', [data], ctx)
        if not data.get('név'): errors.append(f"{ctx}: hiányzó 'név'")
        tk = data.get('tulajdonság_keretek', {})
        if not tk: errors.append(f"{ctx}: hiányzó 'tulajdonság_keretek'")
        else:
            missing = set(sorrend) - set(tk.keys())
            if missing: errors.append(f"{ctx}: hiányzó tulajdonság keretek: {missing}")
            with open(os.path.join(_MD_DIR, f.replace('.yaml', '.md')), encoding='utf-8') as fh:
                errors += [f"{ctx} tulajdonság_keretek ↔ md: {h}" for h in keret_hibak(fh.read(), tk, sorrend)]
        names.append(data['név'])
        keretek[data['név']] = tk
        mk = data.get('méret_kategória')
        if not isinstance(mk, int) or not 1 <= mk <= 7: errors.append(f"{ctx}: méret_kategória 1-7 egész kell (kapott: {mk!r})")
        meret[data['név']] = mk
        ff = {}
        for e in (data.get('érzék_fortélyok') or []) + (data.get('ajánlott_fortélyok') or []):
            if e.get('név'): ff[e['név']] = max(ff.get(e['név'], 0), e.get('max_fok', 0))
        faj_fortelyok[data['név']] = ff
    hibak_kilep("Faj validációs hibák", errors)
    write_json('fajok.json', names)
    write_json('faj_tulajdonsag_keretek.json', keretek)
    write_json('faj_meret.json', meret)
    write_json('faj_fortelyok.json', faj_fortelyok)
