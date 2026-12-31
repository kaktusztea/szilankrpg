#!/usr/bin/env python3
"""Generate tables/*.json from YAML source files.

A generátorok a `gen/` csomagban élnek (egy modul = egy adatterület), ez a fájl
csak a CLI-t, a freshness ellenőrzést és a sorrendet tartja.

Run from repo root or from data/ directory.
Usage: python3 data/generate_tables.py
       python3 data/generate_tables.py --force   # skip freshness check
"""

import os, sys

# A gen/ csomag importálható legyen bármelyik munkakönyvtárból indítva
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from gen.cache import sources_unchanged, invalidate_hash, write_hash  # noqa: E402

try:
    import yaml  # noqa: E402, F401
except ModuleNotFoundError:
    # The dev server runs this at every start: with up-to-date tables it must start from a plain terminal too.
    if '--force' not in sys.argv and sources_unchanged():
        print("Tables up-to-date, skipping generation (PyYAML hiányzik: a build-gate-ek sem futottak).")
        sys.exit(0)
    sys.exit("Hiányzik a PyYAML, a táblák pedig elavultak. Teendő: conda activate worker, majd újra.")

from gen.common import SOURCES_DIR, hibak_kilep  # noqa: E402
from gen.konstansok import generate_konstansok  # noqa: E402
from gen.kepzettsegek import generate_kepzettsegek  # noqa: E402
from gen.fortelyok import generate_fortelyok, generate_kiterjesztesek, generate_primer_fortelyok  # noqa: E402
from gen.fajok import generate_fajok  # noqa: E402
from gen.szituaciok import generate_szituaciok  # noqa: E402
from gen.aktiv_ful import generate_aktiv_ful  # noqa: E402
from gen.listak import generate_listak  # noqa: E402
from gen.proba_hatranyok import generate_proba_hatranyok  # noqa: E402
from gen.fegyverek_v2 import sum_figyelmeztetes, generate_fegyverek_v2, generate_sebzesjelleg_pancel_matrix, generate_fegyver_extrak, generate_fegyver_idea_tabla, generate_tavfegyverek_v2  # noqa: E402
from gen.naming_lint import lint as lint_naming  # noqa: E402
from gen.kiterjesztes_check import kiterjesztes_sync_hibak, kiterjesztes_leiras_hibak  # noqa: E402
from gen.hivatkozas import id_hivatkozasi_hibak, manover_ref_hibak  # noqa: E402

# Generálási sorrend: a későbbiek az előzők kimenetére építhetnek
GENERATORS = [
    generate_konstansok,
    generate_kepzettsegek,
    generate_fortelyok,
    generate_kiterjesztesek,
    generate_primer_fortelyok,
    generate_fajok,
    generate_szituaciok,
    generate_aktiv_ful,
    generate_proba_hatranyok,   # md/030_07 from statuszok.json
    generate_listak,
    generate_fegyverek_v2,
    generate_sebzesjelleg_pancel_matrix,
    generate_fegyver_extrak,
    generate_fegyver_idea_tabla,
    generate_tavfegyverek_v2,
]


def main():
    force = '--force' in sys.argv

    # Naming-convention build-gate: MINDIG fut (a freshness-skip előtt is)
    hibak_kilep("YAML naming-convention hibák (nem-mozaikszó nagybetűs kulcs/érték)", lint_naming([SOURCES_DIR]))

    if not force and sources_unchanged():
        print("Tables up-to-date, skipping generation.")
        sum_figyelmeztetes()   # puha gate: a skip ágon is látszódjon
        return

    print("Generating tables...")
    invalidate_hash()   # a failed run must not leave a valid hash behind (see cache.invalidate_hash)
    for generate in GENERATORS:
        generate()

    # Post-hoc build-gate-ek (a generált táblákat / forrásokat olvassák)
    hibak_kilep("Fortély → manőver referenciális hibák", manover_ref_hibak())
    hibak_kilep("Fortély / képzettség id-hivatkozási hibák", id_hivatkozasi_hibak())
    hibak_kilep("Kiterjesztés md ↔ data layer eltérések (a képzettség md a source of truth)", kiterjesztes_sync_hibak())
    hibak_kilep("Kiterjesztés leírás: md-formázás maradéka (a fortély yaml kiterjeszti leírását javítsd)", kiterjesztes_leiras_hibak())
    write_hash()     # a következő futás skip-ellenőrzéséhez
    sum_figyelmeztetes()   # SUM-balansz puha gate (csak figyelmeztet)
    print("Done.")


if __name__ == '__main__':
    main()
