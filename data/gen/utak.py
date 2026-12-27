"""A data layer könyvtárai. Külső csomag nélkül: a freshness ellenőrzés (cache.py) PyYAML nélkül is fut."""

import os

# Resolve data directory (a gen/ csomag szülője)
DATA_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES_DIR = os.path.join(DATA_DIR, 'sources')
SCHEMAS_DIR = os.path.join(DATA_DIR, 'schemas')
TABLES_DIR = os.path.join(DATA_DIR, 'tables')
GEN_DIR = os.path.join(DATA_DIR, 'gen')

os.makedirs(TABLES_DIR, exist_ok=True)
