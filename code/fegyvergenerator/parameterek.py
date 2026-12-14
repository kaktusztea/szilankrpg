"""A parameterek.yaml betöltése (eszköz-scriptek paraméterei). Használat: `from parameterek import P`."""
import pathlib

import yaml

with open(pathlib.Path(__file__).resolve().parent / "parameterek.yaml", encoding="utf-8") as _fh:
    P = yaml.safe_load(_fh)
