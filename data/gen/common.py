"""Közös alapok a tábla-generátorokhoz: útvonalak, YAML/JSON I/O, magyar rendezés."""

import glob, json, os

import yaml

# Resolve data directory (a gen/ csomag szülője)
DATA_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES_DIR = os.path.join(DATA_DIR, 'sources')
SCHEMAS_DIR = os.path.join(DATA_DIR, 'schemas')
TABLES_DIR = os.path.join(DATA_DIR, 'tables')
GEN_DIR = os.path.join(DATA_DIR, 'gen')

os.makedirs(TABLES_DIR, exist_ok=True)


def hu_sort_key(s: str) -> str:
    r = s.lower()
    r = r.replace('á', 'a~').replace('é', 'e~').replace('í', 'i~')
    r = r.replace('ő', 'o~~').replace('ö', 'o~').replace('ó', 'o\x7e')
    r = r.replace('ű', 'u~~').replace('ü', 'u~').replace('ú', 'u\x7e')
    return r

def write_json(filename, data):
    path = os.path.join(TABLES_DIR, filename)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"  ✓ {filename}")


# libyaml: ugyanaz az eredmény, sokszoros sebesség; ha a PyYAML nélküle épült, a tiszta Python változat
GyorsLoader = getattr(yaml, 'CSafeLoader', yaml.SafeLoader)


class _StrictLoader(GyorsLoader):
    """SafeLoader, ami duplikált mapping-kulcsnál hibát dob.
    A PyYAML alapból CSENDBEN felülírja a korábbi értéket (pl. egy második `megkötések: []`
    eltüntette a taktikák valódi megkötéseit) - ez build-gate, nem warning."""


def _no_dup_mapping(loader, node, deep=False):
    seen = set()
    for key_node, _ in node.value:
        key = loader.construct_object(key_node, deep=deep)
        if key in seen:
            raise yaml.constructor.ConstructorError(
                None, None, f"duplikált kulcs: {key!r}", key_node.start_mark)
        seen.add(key)
    return GyorsLoader.construct_mapping(loader, node, deep)


_StrictLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _no_dup_mapping)


def load_yaml(path):
    with open(path, encoding='utf-8') as f:
        return yaml.load(f, Loader=_StrictLoader)


def forras_fajlok(sources_dir, konyvtar):
    """Egy forrás-könyvtár (fortelyok, kepzettsegek) összes yaml fájljának tartalma, útvonal szerint rendezve."""
    return [load_yaml(f) for f in sorted(glob.glob(os.path.join(sources_dir, konyvtar, '**', '*.yaml'), recursive=True))]


def hibak_kilep(cim, hibak):
    """Build-gate kimenet: ha van hiba, kiírja (cím + soronként) és leállítja a buildet (SystemExit 1)."""
    if not hibak:
        return
    print(f"  ❌ {cim}:")
    for e in hibak:
        print(f"     {e}")
    raise SystemExit(1)
