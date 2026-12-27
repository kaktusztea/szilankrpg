"""Egyszerű listák: nyelvek.yaml, tradiciok.yaml, tavharc_szorzok.yaml → az azonos nevű táblák."""

import os

from .common import SOURCES_DIR, load_yaml, write_json, hibak_kilep
from .schema import validate_schema

TRADICIO_TIPUSOK = ('mágikus', 'szakrális')


def ismetlodo_hibak(sorok, kulcs, ctx):
    """Az azonosító mező minden sorban különböző kell legyen."""
    ertekek = [s[kulcs] for s in sorok]
    return [f"{ctx}: ismétlődő {kulcs} '{e}'" for e in sorted({e for e in ertekek if ertekek.count(e) > 1})]


def nyelv_hibak(nyelvek):
    validate_schema('nyelv', nyelvek, 'nyelvek.yaml', root_key='nyelvek')
    return ismetlodo_hibak(nyelvek, 'név', 'nyelvek.yaml')


def tradicio_hibak(tradiciok):
    validate_schema('tradicio', tradiciok, 'tradiciok.yaml', root_key='tradíciók')
    hibak = ismetlodo_hibak(tradiciok, 'név', 'tradiciok.yaml')
    for t in tradiciok:
        ctx = f"tradiciok.yaml [{t['név']}]"
        if t['típus'] not in TRADICIO_TIPUSOK:
            hibak.append(f"{ctx}: ismeretlen típus '{t['típus']}' ({' | '.join(TRADICIO_TIPUSOK)})")
        validate_schema('tradicio', t['altípusok'], ctx, root_key='altípusok')
        hibak += ismetlodo_hibak(t['altípusok'], 'név', ctx)
    return hibak


def tavharc_szorzo_hibak(szorzok):
    validate_schema('tavharc_szorzok', [szorzok], 'tavharc_szorzok.yaml')
    hibak = []
    for csoport, sorok in szorzok.items():
        ctx = f'tavharc_szorzok.yaml [{csoport}]'
        validate_schema('tavharc_szorzok', sorok, ctx, root_key=csoport, name_key='leírás')
        hibak += ismetlodo_hibak(sorok, 'id', ctx)
    if sum(1 for s in szorzok['célpont_mozgás'] if s.get('sikertelen_kitérés')) != 1:
        hibak.append('tavharc_szorzok.yaml [célpont_mozgás]: pontosan egy sikertelen_kitérés sor kell')
    return hibak


def generate_listak():
    nyelvek = load_yaml(os.path.join(SOURCES_DIR, 'nyelvek.yaml'))['nyelvek']
    tradiciok = load_yaml(os.path.join(SOURCES_DIR, 'tradiciok.yaml'))['tradíciók']
    szorzok = load_yaml(os.path.join(SOURCES_DIR, 'tavharc_szorzok.yaml'))
    hibak_kilep('Lista-hibák', nyelv_hibak(nyelvek) + tradicio_hibak(tradiciok) + tavharc_szorzo_hibak(szorzok))
    write_json('nyelvek.json', nyelvek)
    write_json('tradiciok.json', tradiciok)
    write_json('tavharc_szorzok.json', szorzok)
