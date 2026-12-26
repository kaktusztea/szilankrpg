#!/usr/bin/env python3
"""Fegyvergenerátor → éles md fegyver-fejezetek szinkronizálása (5 fegyverkategória + pajzsok + távfegyverek).

Fegyverenként egy code block a tag-pár (`<!-- tag: md_table_fegyver_start -->` / `_end -->`) közé;
a fájl többi része érintetlen marad. Forrás: `json_export.build()` (fegyverek.yaml a generátor
modelljén át + a kézzel írt `fegyverek_fixed.json`), Erő=0 bázisértékek; távfegyver: `tavfegyverek_fixed.json`.

Egy aktoros fegyver: lapos lista. Több aktoros fegyver: a harcértékek az aktor alatt
(a másfélkezes fegyver egykezes fogása külön aktor-sor: "(1 kézzel)").

Futtatás:  python3 code/fegyvergenerator/md_fegyvertablak_sync.py [kategória ...]
  Argumentum nélkül mindent frissít; kategória-névvel (pl. `kardvívó`, `pajzs`, `Hajítás`) csak azt.
Csak akkor ír egy fájlba, ha a tartalma valóban változott (l. AGENTS.md).
"""
import json
import sys
import textwrap
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import json_export  # noqa: E402
from parameterek import P  # noqa: E402

MD_DIR = Path(__file__).resolve().parents[2] / "md"
MEGJEGYZES_SZELESSEG = 80

_SZ = P["md_szinkron"]
# kategória → (md file, start tag, end tag)
CELOK = {k: (MD_DIR / f, _SZ["tag_start"], _SZ["tag_end"]) for k, f in _SZ["kategória_md"].items()}
CELOK["pajzs"] = (MD_DIR / _SZ["pajzs"]["md"], _SZ["pajzs"]["tag_start"], _SZ["pajzs"]["tag_end"])
KIHAGY = _SZ["távfegyver"].pop("kihagy")
for _k, _t in _SZ["távfegyver"].items():
    CELOK[_k] = (MD_DIR / _t["md"], *(f"<!-- tag: md_table_tavfegyver_{_t['tag']}_{v} -->" for v in ("start", "end")))
SP_NINCS = -99   # tavfegyverek_fixed.json sentinel: no / special damage
JELLEG = {"S": "szúró", "V": "vágó", "Z": "zúzó", "spec": "-"}


def _harcertek(m):
    return f"TÉ: {m['TÉ']};  VÉ: {m['VÉ']};  SP: {m['SP']:+d}"


def _sebesseg(m):
    return f"Sebesség: {'-' if m['Sebesség'] is None else m['Sebesség']}"


def _sebzes(m):
    return [f"Sebzésjelleg: {m['jelleg']}{' · FP' if m['FP'] else ''}", f"Sebzéstípus: {m['sebzéstípus']}"]


def _megjegyzes(w):
    return textwrap.wrap(f"Megjegyzés: {w['megjegyzés'] or '-'}", MEGJEGYZES_SZELESSEG - 2,
                         subsequent_indent="  ", break_long_words=False, break_on_hyphens=False)


def _hatotav(w):
    szorzo = w["hatótáv_erő_szorzó"]
    return f"{w['hatótáv_bázis']}m" + ("" if not szorzo else " + Erő" if szorzo == 1 else f" + (Erő x {szorzo})")


def tav_blokk(w):
    """One ranged weapon (tavfegyverek_fixed.json record) as code block text. Mágiatáv: the spell gives its values ("spec")."""
    spec = "spec" if w["kategória"] == "mágikus" else None
    sp = "-" if w["SP"] == SP_NINCS else f"{w['SP']:+d}"
    extrak = [json_export._EXTRAK[e]["név"] for e in w["extrák"]]
    sorok = [f"CÉ: {w['CÉ']};  Osztó: {w['Osztó']};  SP: {spec or sp}",
             f"Sebesség: {spec or ('-' if w['Sebesség'] < 0 else w['Sebesség'])}",
             f"Hatótáv: {spec or _hatotav(w)}", f"Átütés: {spec or w['Átütés']}", f"Erőlimit: {w['erőbónusz_limit']}",
             f"Sebzésjelleg: {spec or JELLEG[w['sebzésjelleg']]}", f"Forgatás: {w['forgatás']}",
             *(["Extrák:", *(f"  {e}" for e in extrak)] if extrak else ["Extrák: -"]), *_megjegyzes(w)]
    return "\n".join([w["név"], *(f"  {s}" for s in sorok)])


def blokk(w, sum_=None):
    """One weapon as code block text (without the fences). `sum_`: extra "Táp SUM" line (wiki_fegyverlista.py only)."""
    modok, elso = w["módok"], w["módok"][0]
    if len(modok) == 1:
        # "kivétel": internal marker of the handwritten weapons (fegyverek_fixed.json), means nothing to a player
        aktorok = ["Aktorok: -"] if elso["aktor"] == "kivétel" else ["Aktorok:", f"  {elso['aktor']}"]
        sorok = [_harcertek(elso), _sebesseg(elso), f"Hossz: {w['fegyverhossz']}", f"Átütés: {elso['Átütés']}",
                 f"Erőlimit: {elso['Erőlimit']}", *aktorok, *_sebzes(elso),
                 f"Forgatás: {elso['Forgatás']}"]
    else:
        sorok = [f"Hossz: {w['fegyverhossz']}", f"Forgatás: {elso['Forgatás']}", "Aktorok:"]
        for m in modok:
            egykez = " (1 kézzel)" if m["Forgatás"] != elso["Forgatás"] else ""
            sorok += [f"  {m['aktor']}{egykez}"]
            sorok += [f"    {s}" for s in (*_sebzes(m), _harcertek(m), _sebesseg(m),
                                           f"Átütés: {m['Átütés']}", f"Erőlimit: {m['Erőlimit']}")]
    akadaly = f";  Akadály: {w['akadály']}" if w["akadály"] else ""
    sorok.append(f"Felszerelés pont: {w['felszerelés_pont']}{akadaly}")
    extrak = [e["név"] for e in w["extrák"]] + (["Övön hordható"] if w["övön_hordható"] else [])
    sorok += ["Extrák:", *(f"  {e}" for e in extrak)] if extrak else ["Extrák: -"]
    if sum_ is not None:
        sorok.append(f"Táp SUM: {sum_:+d}")
    kovetelmeny = w.get("használat_követelmény", [])
    min_ero = next((k["érték"] for k in kovetelmeny if k["típus"] == "tulajdonság"), "-")   # only Erő exists, own field below
    if hasznalat := [k for k in kovetelmeny if k["típus"] != "tulajdonság"]:
        sorok += ["Használat:", *dict.fromkeys(f"  {k['leírás']}" for k in hasznalat)]   # grades of one fortély share a line
    sorok.append(f"Súly: {w['súly']};  Min Erő: {min_ero}")
    sorok += _megjegyzes(w)
    return "\n".join([w["név"], *(f"  {s}" for s in sorok)])


def sync(kategoria, blokkok):
    md_path, tag_start, tag_end = CELOK[kategoria]
    text = md_path.read_text(encoding="utf-8")
    start, end = text.find(tag_start), text.find(tag_end)
    if start == -1 or end == -1 or end < start:
        print(f"ERROR: tag pár nem található: {md_path}", file=sys.stderr)
        return 2
    new_text = text[:start + len(tag_start)] + "\n\n" + "\n\n".join(f"```\n{b}\n```" for b in blokkok) + "\n\n" + text[end:]
    if new_text == text:
        print(f"{kategoria}: nincs változás - {md_path.name} érintetlen.")
        return 0
    md_path.write_text(new_text, encoding="utf-8")
    print(f"{kategoria}: frissítve - {md_path.name} ({len(blokkok)} fegyver)")
    return 0


def main():
    kategoriak = sys.argv[1:] or list(CELOK)
    ismeretlen = [k for k in kategoriak if k not in CELOK]
    if ismeretlen:
        print(f"ERROR: ismeretlen kategória: {', '.join(ismeretlen)} (választható: {', '.join(CELOK)})", file=sys.stderr)
        return 2
    blokkok = {k: [] for k in CELOK}
    for w in json_export.build():
        blokkok[w["kategória"]].append(blokk(w))
    tav = json.loads((json_export.bal.DATA_DIR / "tavfegyverek_fixed.json").read_text(encoding="utf-8"))
    for w in sorted((w for w in tav if w["név"] not in KIHAGY), key=lambda w: json_export.hu_sort_key(w["név"])):
        blokkok[w["harcmodor"]].append(tav_blokk(w))
    return max(sync(k, blokkok[k]) for k in kategoriak)


if __name__ == "__main__":
    sys.exit(main())
