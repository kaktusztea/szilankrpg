"""Build-gate-ek pozitív + negatív tesztje (refaktor 8. fázis).

Minden gate kétszer: a VALÓDI forrásadaton nem jelez (pozitív), egy szándékosan elrontott másolaton jelez (negatív) -
különben egy rossz útvonal vagy üres bemenet miatt csendben „0 hibát" adhatna.
Futtatás (a `data/` könyvtárból): python3 -m unittest gen.test_gates
"""
import contextlib
import copy
import io
import os
import subprocess
import sys
import tempfile
import unittest

import yaml

from .common import SOURCES_DIR, SCHEMAS_DIR, load_yaml
from .schema import validate_schema
from .naming_lint import lint
from .hatas_sablon import sablon_hibak, kifejt_statuszok, alkategoria_kifejt
from .tulajdonsag import tulajdonsag_sorrend, tulajdonsag_kategoria_hibak, esemeny_kategoria_kifejt
from .validators import fortely_lista
from .validators import (
    validate_aktiv_ful, validate_esemenyek, validate_statuszok, validate_harci_helyzet_hatasok,
    validate_effekt_hivatkozasok, id_hibak, session_toggle_hibak, proba_alcel_hibak,
    proba_alcel_refs,
)
from .szituaciok import szituacio_hibak, szituacio_mapping
from .fajok import keret_hibak
from .proba_hatranyok import MD_FAJL, kesz_lista, lap_frissitve, lista_md
from .listak import nyelv_hibak, tradicio_hibak, tavharc_szorzo_hibak
from .hivatkozas import enyhites_hiba, id_hivatkozasi_hibak, manover_ref_hibak, kepz_ref_hiba, fortely_ids, modosito_tablak
from .kiterjesztes_check import kiterjesztes_sync_hibak, kiterjesztes_leiras_hibak, md_tetel_leiras_van


def bukik(test, fn, *args):
    """A gate SystemExit-tel áll le (a várt hibaüzenetet elnyelve)."""
    with contextlib.redirect_stdout(io.StringIO()), test.assertRaises(SystemExit):
        fn(*args)


def src(*p):
    return load_yaml(os.path.join(SOURCES_DIR, *p))


class Adat:
    """A valódi forrásadat egyszer betöltve (a gate-ek ugyanígy kapják a pipeline-ban)."""
    taktikak = src('taktikak.yaml')['taktikák']
    helyzetek = src('harci_helyzetek.yaml')['harci_helyzetek']
    manoverek = src('manoverek.yaml')['manőverek']
    esemenyek = src('esemenyek.yaml')['események']
    statuszok = src('statuszok.yaml')['státuszok']
    hatasok = src('hatasok.yaml')['hatások']
    extrak = src('fegyverek', 'extrak.yaml')['extrak']
    konstansok = src('konstansok.yaml')
    esemeny_kategoria_kifejt(esemenyek, konstansok)   # as in the pipeline: `tulajdonság_kategória` → `tulajdonságok`
    effekt_modok = set(konstansok['effekt_módok'])
    harcertek_celok = konstansok.get('harcérték_célok', [])


class MdSzinkronGate(unittest.TestCase):
    def test_faj_keretek(self):
        sorrend = ['erő', 'önuralom']
        md = '```\n[ 0; +5] Erő\n[-5 ;+2] Önuralom\n```\n'   # both loose spacings occur in the md
        self.assertEqual(keret_hibak(md, {'erő': [0, 5], 'önuralom': [-5, 2]}, sorrend), [])
        self.assertEqual(len(keret_hibak(md, {'erő': [-5, 5], 'önuralom': [-5, 5]}, sorrend)), 2)
        self.assertEqual(len(keret_hibak('[-5; +5] xyz\n', {'erő': [0, 5], 'önuralom': [-5, 5]}, sorrend)), 1)
        self.assertEqual(len(keret_hibak('[-5; +5] Eroo\n', {'erő': [-5, 5], 'önuralom': [-5, 5]}, sorrend)), 1)

    def test_proba_enyhites_sorai(self):
        t = modosito_tablak()
        pe = {'képzettség': 'mászás', 'kategória': 'Körülmény', 'sorok': ['Rontott próba után Mentő dobás']}
        self.assertIsNone(enyhites_hiba(pe, t))
        self.assertIn('nincs ilyen sor', enyhites_hiba({**pe, 'sorok': ['Mentő próba (rontás után)']}, t))
        self.assertIn('kategória', enyhites_hiba({**pe, 'kategória': 'Mozgás'}, t))


class SchemaGate(unittest.TestCase):
    def test_valodi_fortely_ok(self):
        validate_schema('fortely', [src('fortelyok', 'harci', 'belharcos.yaml')], 'teszt')

    def test_ismeretlen_kulcs_bukik(self):
        d = copy.deepcopy(src('fortelyok', 'harci', 'belharcos.yaml')); d['nincs_ilyen_mezo'] = 1
        bukik(self, validate_schema, 'fortely', [d], 'teszt')

    def test_hianyzo_kotelezo_bukik(self):
        d = copy.deepcopy(src('fortelyok', 'harci', 'belharcos.yaml')); del d['név']
        bukik(self, validate_schema, 'fortely', [d], 'teszt')


class NamingGate(unittest.TestCase):
    def test_valodi_forrasok_ok(self):
        self.assertEqual(lint([SOURCES_DIR]), [])

    def test_vegyes_kisnagybetus_kulcs_bukik(self):
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, 'x.yaml'), 'w', encoding='utf-8') as f: f.write('RosszKulcs: 1\njó_kulcs: 2\n')
            self.assertEqual(len(lint([d])), 1)


class ListaGates(unittest.TestCase):
    def setUp(self):
        self.nyelvek = src('nyelvek.yaml')['nyelvek']
        self.tradiciok = src('tradiciok.yaml')['tradíciók']
        self.szorzok = src('tavharc_szorzok.yaml')

    def test_valodi_ok(self):
        self.assertEqual(nyelv_hibak(self.nyelvek) + tradicio_hibak(self.tradiciok) + tavharc_szorzo_hibak(self.szorzok), [])

    def test_ismetlodo_azonosito_bukik(self):
        self.assertEqual(len(nyelv_hibak(self.nyelvek + self.nyelvek[:1])), 1)
        self.szorzok['szél'].append(dict(self.szorzok['szél'][0]))
        self.assertEqual(len(tavharc_szorzo_hibak(self.szorzok)), 1)

    def test_ismeretlen_tradicio_tipus_bukik(self):
        self.tradiciok[0]['típus'] = 'pszi'
        self.assertEqual(len(tradicio_hibak(self.tradiciok)), 1)

    def test_ismeretlen_altipus_mezo_bukik(self):
        self.tradiciok[-1]['altípusok'][0]['panteon'] = 'x'
        bukik(self, tradicio_hibak, self.tradiciok)

    def test_hianyzo_szorzo_csoport_bukik(self):
        del self.szorzok['szél']
        bukik(self, tavharc_szorzo_hibak, self.szorzok)

    def test_sikertelen_kiteres_sor_kotelezo(self):
        for sor in self.szorzok['célpont_mozgás']: sor.pop('sikertelen_kitérés', None)
        self.assertEqual(len(tavharc_szorzo_hibak(self.szorzok)), 1)


class AktivFulGates(unittest.TestCase):
    A = Adat

    def test_valodi_ok(self):
        A = self.A
        validate_aktiv_ful(A.taktikak, A.helyzetek, [], A.manoverek, A.effekt_modok)
        validate_esemenyek(A.esemenyek, proba_alcel_refs(SOURCES_DIR, A.statuszok), A.konstansok['képzettség_csoportok'])
        st = copy.deepcopy(A.statuszok)
        self.assertEqual(alkategoria_kifejt(st, tulajdonsag_sorrend(A.konstansok), ['lexikum']), [])
        self.assertEqual(id_hibak([(s['név'], s) for s in st], 'státusz'), [])
        self.assertEqual(kifejt_statuszok(st, A.hatasok, A.esemenyek, A.taktikak, fortely_lista(SOURCES_DIR), hivatkozas_kotelezo=True), [])
        validate_statuszok(st, A.effekt_modok, A.esemenyek)
        validate_harci_helyzet_hatasok(A.helyzetek, A.effekt_modok, A.esemenyek, A.harcertek_celok, A.manoverek)
        self.assertEqual(sablon_hibak(A.hatasok, A.effekt_modok, A.esemenyek), [])
        validate_effekt_hivatkozasok(A.helyzetek, A.extrak, A.statuszok)

    def test_taktika_ismeretlen_tamadodobas_bukik(self):
        t = copy.deepcopy(self.A.taktikak); t[0]['támadódobás'] = 'nincs_ilyen'
        bukik(self, validate_aktiv_ful, t, self.A.helyzetek, [], self.A.manoverek, self.A.effekt_modok)

    def test_manover_gepi_hatas_ismeretlen_helyzet_bukik(self):
        m = copy.deepcopy(self.A.manoverek); m[0]['gépi_hatás'] = [{'típus': 'helyzet_be', 'kire': 'cél', 'érték': 'Nincs ilyen'}]
        bukik(self, validate_aktiv_ful, self.A.taktikak, self.A.helyzetek, [], m, self.A.effekt_modok)

    def test_manover_gepi_hatas_rossz_seb_bukik(self):
        m = copy.deepcopy(self.A.manoverek); m[0]['gépi_hatás'] = [{'típus': 'seb', 'kire': 'cél', 'érték': 3, 'seb_típus': 'X'}]
        bukik(self, validate_aktiv_ful, self.A.taktikak, self.A.helyzetek, [], m, self.A.effekt_modok)

    def test_manover_kepzettseg_szint_feltetel_bukik(self):
        for f in ('képzettség_szint:nincs_ilyen:0-2', 'képzettség_szint:akrobatika:5-3', 'képzettség_szint:akrobatika:3',
                  'cél_páncél_lefedettség:90-60', 'cél_páncél_lefedettség:90', 'cél_páncél_lefedettség:0-110'):
            m = copy.deepcopy(self.A.manoverek)
            m[0]['helyzetfüggő_módosítók'] = [{'kategória': 'X', 'mód': 'single', 'sorok': [{'érték': 1, 'leírás': 'x', 'feltétel': f}]}]
            bukik(self, validate_aktiv_ful, self.A.taktikak, self.A.helyzetek, [], m, self.A.effekt_modok)

    def test_manover_harci_helyzet_kovetelmeny_bukik(self):
        for k in ({'érték': ['nincs_ilyen']}, {'érték': []}, {'érték': ['földön_fekve'], 'kire': 'más'}, {'érték': ['földön_fekve'], 'x': 1}):
            m = copy.deepcopy(self.A.manoverek)
            m[0]['követelmények'] = [{'erősség': 'erős', 'típus': 'harci_helyzet', 'kire': 'alkalmazó', **k}]
            bukik(self, validate_aktiv_ful, self.A.taktikak, self.A.helyzetek, [], m, self.A.effekt_modok)

    def test_manover_fegyver_tiltas_kovetelmeny_bukik(self):
        for érték in (['nincs_ilyen'], [], 'belharc_fegyver'):
            m = copy.deepcopy(self.A.manoverek)
            m[0]['követelmények'] = [{'erősség': 'erős', 'típus': 'fegyver_tiltás', 'érték': érték}]
            bukik(self, validate_aktiv_ful, self.A.taktikak, self.A.helyzetek, [], m, self.A.effekt_modok)

    def test_gepi_hatas_sebzes_sfe_bukik(self):
        for gh in ({'típus': 'seb', 'kire': 'cél', 'érték': 1, 'seb_típus': 'S', 'sfé': False},
                   {'típus': 'sebzés', 'kire': 'cél', 'sfé': 'nem'}, {'típus': 'sebzés', 'kire': 'cél', 'érték': -1}):
            m = copy.deepcopy(self.A.manoverek)
            m[0]['gépi_hatás'] = [gh]
            bukik(self, validate_aktiv_ful, self.A.taktikak, self.A.helyzetek, [], m, self.A.effekt_modok)

    def test_manover_vagy_fegyver_kovetelmeny_bukik(self):
        S = {'típus': 'fegyver_sebzéstípus', 'érték': 'S'}
        for k in ({'típus': 'vagy', 'feltételek': [S]}, {'típus': 'vagy', 'feltételek': [S, {'típus': 'egyéb', 'leírás': 'x'}]},
                  {'típus': 'vagy', 'feltételek': [S, {'típus': 'fegyver_kategória', 'érték': 'nincs_ilyen'}]},
                  {'típus': 'fegyver_sebzéstípus', 'érték': 'X'}):
            m = copy.deepcopy(self.A.manoverek)
            m[0]['követelmények'] = [{'erősség': 'erős', **k}]
            bukik(self, validate_aktiv_ful, self.A.taktikak, self.A.helyzetek, [], m, self.A.effekt_modok)

    def test_lekerul_ismeretlen_akcio_bukik(self):
        h = copy.deepcopy(self.A.helyzetek); h[0]['lekerül'] = ['csere']
        bukik(self, validate_aktiv_ful, self.A.taktikak, h, [], self.A.manoverek, self.A.effekt_modok)

    def test_taktika_ismeretlen_lejarat_bukik(self):
        t = copy.deepcopy(self.A.taktikak); t[0]['lejárat'] = 'nincs_ilyen'
        bukik(self, validate_aktiv_ful, t, self.A.helyzetek, [], self.A.manoverek, self.A.effekt_modok)

    def test_taktika_ismeretlen_oldal_bukik(self):
        t = copy.deepcopy(self.A.taktikak); t[0]['oldal'] = 'támadó'
        bukik(self, validate_aktiv_ful, t, self.A.helyzetek, [], self.A.manoverek, self.A.effekt_modok)

    def test_esemeny_duplikalt_id_bukik(self):
        e = copy.deepcopy(self.A.esemenyek); e.append(copy.deepcopy(e[0]))
        bukik(self, validate_esemenyek, e)

    def _esemeny_kat_bukik(self, módosít):
        e = copy.deepcopy(self.A.esemenyek)
        módosít({x['id']: x for x in e})
        bukik(self, validate_esemenyek, e, proba_alcel_refs(SOURCES_DIR, self.A.statuszok), self.A.konstansok['képzettség_csoportok'])

    def test_proba_kategoria_ismeretlen_tulajdonsag_bukik(self):
        self._esemeny_kat_bukik(lambda d: d['fizikai_próba']['tulajdonságok'].append('nincs_ilyen'))

    def test_tulajdonsag_kategoriak(self):
        k = self.A.konstansok
        self.assertEqual(tulajdonsag_kategoria_hibak(k), [])
        self.assertEqual(len(tulajdonsag_sorrend(k)), 8)
        def hibas(módosít):
            kk = copy.deepcopy(k); módosít(kk['tulajdonság_kategóriák']); return tulajdonsag_kategoria_hibak(kk)
        self.assertTrue(hibas(lambda d: d['fizikai'].append('intelligencia')))   # overlap
        self.assertTrue(hibas(lambda d: d['szellemi'].remove('érzékenység')))    # missing
        self.assertTrue(hibas(lambda d: d['fizikai'].append('nincs_ilyen')))     # unknown
        self.assertTrue(hibas(lambda d: d.update({'harmadik': []})))             # unknown category

    def test_esemeny_kategoria_kifejt(self):
        e = copy.deepcopy(src('esemenyek.yaml')['események'])
        self.assertEqual(esemeny_kategoria_kifejt(e, self.A.konstansok), [])
        by_id = {x['id']: x for x in e}
        self.assertEqual(by_id['fizikai_próba']['tulajdonságok'], self.A.konstansok['tulajdonság_kategóriák']['fizikai'])
        self.assertNotIn('tulajdonság_kategória', by_id['szellemi_próba'])
        rossz = [{'id': 'a', 'tulajdonság_kategória': 'nincs_ilyen'}, {'id': 'b', 'tulajdonság_kategória': 'fizikai', 'tulajdonságok': ['erő']}]
        self.assertEqual(len(esemeny_kategoria_kifejt(rossz, self.A.konstansok)), 2)

    def test_proba_kategoria_ismeretlen_kepzettseg_bukik(self):
        self._esemeny_kat_bukik(lambda d: d['szociális_próba']['képzettségek'].append('nincs_ilyen'))

    def test_proba_kategoria_ismeretlen_csoport_bukik(self):
        self._esemeny_kat_bukik(lambda d: d['nem_harci_próba']['kizárt_csoportok'].append('nincs_ilyen'))

    def test_proba_kategoria_nem_proba_csoporton_bukik(self):
        self._esemeny_kat_bukik(lambda d: d['mozgás'].update({'tulajdonságok': ['erő']}))

    def test_statusz_ismeretlen_mod_bukik(self):
        s = copy.deepcopy(self.A.statuszok)
        hat = next(h for st in s for f in st['fokok'] for h in (f.get('hatások') or []))
        hat['mód'] = 'nincs_ilyen_mód'
        bukik(self, validate_statuszok, s, self.A.effekt_modok, self.A.esemenyek)

    def test_helyzet_hatas_ismeretlen_mod_bukik(self):
        h = copy.deepcopy(self.A.helyzetek)
        next(x for x in h if x.get('hatások'))['hatások'][0]['mód'] = 'nincs_ilyen_mód'
        bukik(self, validate_harci_helyzet_hatasok, h, self.A.effekt_modok, self.A.esemenyek, self.A.harcertek_celok, self.A.manoverek)

    def test_helyzet_manover_tiltas_bukik(self):
        for rossz in ({'mód': 'letilt', 'cél': 'manőver:nincs_ilyen'}, {'mód': 'hátrány', 'érték': -1, 'cél': 'manőver:kibontakozás'}):
            h = copy.deepcopy(self.A.helyzetek)
            next(x for x in h if x['id'] == 'leszorítva_1_harcol')['hatások'].append(rossz)
            bukik(self, validate_harci_helyzet_hatasok, h, self.A.effekt_modok, self.A.esemenyek, self.A.harcertek_celok, self.A.manoverek)

    def test_helyzet_megjegyzes_dobasra_ismeretlen_cel_bukik(self):
        h = copy.deepcopy(self.A.helyzetek)
        next(x for x in h if x.get('megjegyzés_dobásra'))['megjegyzés_dobásra']['nincs_ilyen_cél'] = 'szöveg'
        bukik(self, validate_harci_helyzet_hatasok, h, self.A.effekt_modok, self.A.esemenyek, self.A.harcertek_celok, self.A.manoverek)

    def _aktiv_ful_bukik(self, lista, elem_id, ront):
        """A valódi adat egy elemének elrontott másolata: a validate_aktiv_ful gate-nek buknia kell."""
        adat = {'taktikak': copy.deepcopy(self.A.taktikak), 'helyzetek': copy.deepcopy(self.A.helyzetek)}
        ront(next(x for x in adat[lista] if x['id'] == elem_id))
        bukik(self, validate_aktiv_ful, adat['taktikak'], adat['helyzetek'], [], self.A.manoverek, self.A.effekt_modok)

    def test_helyzet_hatas_feltetel_bukik(self):
        for rossz in ('tiltás:nincs_ilyen', 'taktika:roham'):
            h = copy.deepcopy(self.A.helyzetek)
            next(x for e in h for x in e['hatások'] if x.get('feltétel'))['feltétel'] = rossz
            bukik(self, validate_effekt_hivatkozasok, h, [])

    def test_helyzet_pajzs_max_meret_bukik(self):
        self._aktiv_ful_bukik('helyzetek', 'belharci_helyzet', lambda h: h.update(pajzs_max_méret='óriás'))

    def test_helyzet_manover_konnyites_bukik(self):
        for rossz in ({'kihagyott_fázisok': ['X'], 'infó': 'x'}, {'kihagyott_fázisok': [], 'infó': 'x'}, {'kihagyott_fázisok': ['M']}):
            self._aktiv_ful_bukik('helyzetek', 'meglepetés', lambda h, r=rossz: h.update(manőver_könnyítés=r))

    def test_taktika_kotelezo_tars_bukik(self):
        for rossz in ('nincs_ilyen', 'támadó', 'lovas_roham'):   # ismeretlen, fokozatos, önmaga
            self._aktiv_ful_bukik('taktikak', 'lovas_roham', lambda t, r=rossz: t.update(kötelező_társ=r))

    def test_letilt_manover_kiveve_bukik(self):
        for rossz in ({'mód': 'letilt', 'cél': 'manőver', 'kivéve': ['nincs_ilyen']}, {'mód': 'letilt', 'cél': 'manőver', 'kivéve': []},
                      {'mód': 'letilt', 'cél': 'té_dobás', 'kivéve': ['kibontakozás']}):
            self._aktiv_ful_bukik('taktikak', 'teljes_védekezés', lambda t, r=rossz: t['hatások'].append(r))
            self._aktiv_ful_bukik('helyzetek', 'leszorítva_2_tehetetlen', lambda h, r=rossz: h['hatások'].append(r))

    def test_taktika_ervenyesseg_bukik(self):
        self._aktiv_ful_bukik('taktikak', 'kiváró', lambda t: t.update(érvényesség='mindig'))
        self._aktiv_ful_bukik('taktikak', 'kiváró', lambda t: t.update(átengedi_ké='igen'))

    def test_statusz_automatikus_bukik(self):
        for ront in (lambda s: s.update(automatikus='nincs_ilyen'), lambda s: s.pop('automatikus')):
            s = copy.deepcopy(self.A.statuszok)
            ront(next(x for x in s if x['id'] == 'sérült'))
            bukik(self, validate_statuszok, s, self.A.effekt_modok, self.A.esemenyek)

    def _st(self):
        """A státuszok másolata, a build sorrendjében előkészítve (alkategória_forrás → alkategóriák)."""
        st = copy.deepcopy(self.A.statuszok)
        alkategoria_kifejt(st, tulajdonsag_sorrend(self.A.konstansok), ['lexikum'])
        return st

    def _kifejt_hiba(self, sor, kotelezo=False):
        """Egy státusz-hatás sor a Vérző (1)-be téve: a kifejtés hibát ad-e."""
        st = self._st()
        next(x for x in st if x['név'] == 'Vérző')['fokok'][0]['hatások'] = [sor]
        return kifejt_statuszok(st, self.A.hatasok, self.A.esemenyek, self.A.taktikak, fortely_lista(SOURCES_DIR), hivatkozas_kotelezo=kotelezo)

    def test_hatas_hivatkozas_ervenyes_ok(self):
        self.assertEqual(self._kifejt_hiba({'hatás': 'hátrány', 'érték': -1, 'cél': 'té_dobás'}), [])
        self.assertEqual(self._kifejt_hiba({'hatás': 'taktika_kötelező', 'taktika': 'támadó', 'fok': 'MAX'}), [])
        self.assertEqual(self._kifejt_hiba({'hatás': 'fortély_letiltás', 'fortély': 'harci_akrobatika'}), [])
        self.assertEqual(self._kifejt_hiba({'hatás': 'érzék_hátrány', 'érték': -1, 'érzék': 'Látás'}), [])
        self.assertEqual(self._kifejt_hiba({'hatás': 'érzék_kioltott'}), [])

    def test_hatas_hivatkozas_hibak(self):
        for sor in [
            {'hatás': 'nincs_ilyen_hatás'},
            {'hatás': 'mozgás_feleződik', 'érték': 1},                         # ismeretlen paraméter
            {'hatás': 'hátrány', 'érték': -1},                                  # hiányzó cél
            {'hatás': 'hátrány', 'érték': -3, 'cél': 'té_dobás'},               # nem megengedett érték
            {'hatás': 'hátrány', 'érték': -1, 'cél': 'nincs_ilyen_cél'},        # ismeretlen célpont
            {'hatás': 'automatikus_kudarc', 'cél': 'té_dobás'},                 # célpont-csoport nem próba
            {'hatás': 'taktika_kötelező', 'taktika': 'nincs_ilyen'},            # ismeretlen taktika
            {'hatás': 'taktika_kötelező', 'taktika': 'védő', 'fok': 0},         # rossz fok
            {'hatás': 'narratív', 'cél': 'általános'},                          # kötelező megjegyzés hiányzik
            {'hatás': 'fortély_letiltás', 'fortély': 'nincs_ilyen_fortély'},    # ismeretlen fortély
            {'hatás': 'érzék_hátrány', 'érték': -1, 'érzék': 'Ultrahang'},      # nem megengedett érzék
        ]:
            with self.subTest(sor=sor):
                self.assertTrue(self._kifejt_hiba(sor))

    def test_kifejtes_osszevonas(self):
        """Nincs összevonás: az ismétlődő tiltás mindkét Hatással megmarad; összeadódó mód ismétlése ugyanarra a célra hiba."""
        st = self._st()
        fok = next(x for x in st if x['név'] == 'Vérző')['fokok'][0]
        fok['hatások'] = [{'hatás': 'harcképtelenség'}, {'hatás': 'mozgás_képtelen'},
                          {'hatás': 'taktika_kötelező', 'taktika': 'támadó', 'fok': 'MAX'},
                          {'hatás': 'narratív', 'cél': 'harci_képesség', 'megjegyzés': 'x'}]
        self.assertEqual(kifejt_statuszok(st, self.A.hatasok, self.A.esemenyek, self.A.taktikak, fortely_lista(SOURCES_DIR)), [])
        self.assertEqual([(h['mód'], h['cél'], h['hatás_id']) for h in fok['hatások']],
                         [('letilt', 'harci_képesség', 'harcképtelenség'), ('letilt', 'mozgás', 'mozgás_képtelen'),
                          ('letilt', 'harci_képesség', 'mozgás_képtelen'), ('szöveges', 'harci_képesség', 'taktika_kötelező'),
                          ('szöveges', 'harci_képesség', 'narratív')])
        self.assertTrue(self._kifejt_hiba({'hatás': 'hátrány', 'érték': -1, 'cél': 'té_dobás'}) == [])
        st = self._st()
        fok = next(x for x in st if x['név'] == 'Vérző')['fokok'][0]
        fok['hatások'] = [{'hatás': 'hátrány', 'érték': -1, 'cél': 'té_dobás'}, {'hatás': 'hátrány', 'érték': -2, 'cél': 'té_dobás'}]
        self.assertTrue(kifejt_statuszok(st, self.A.hatasok, self.A.esemenyek, self.A.taktikak, fortely_lista(SOURCES_DIR)))

    def test_hatas_nev_celponttal(self):
        st = self._st()
        fok = next(x for x in st if x['név'] == 'Vérző')['fokok'][0]
        fok['hatások'] = [{'hatás': 'automatikus_kudarc', 'cél': 'szociális_próba'}, {'hatás': 'mozgás_feleződik'}]
        kifejt_statuszok(st, self.A.hatasok, self.A.esemenyek, self.A.taktikak, fortely_lista(SOURCES_DIR))
        self.assertEqual([h['hatás_név'] for h in fok['hatások']], ['Automatikus kudarc: Szociális képzettségpróba', 'Mozgás - feleződik'])

    def test_alkategoria_hibak(self):
        st = [{'id': 'a', 'alkategória_forrás': 'nincs_ilyen'}, {'id': 'b', 'alkategóriák': ['x'], 'alkategória_forrás': 'tulajdonságok'}]
        self.assertEqual(len(alkategoria_kifejt(st, ['erő'], ['lexikum'])), 2)
        st = [{'id': 'c', 'alkategória_forrás': 'tulajdonságok'}]
        self.assertEqual(alkategoria_kifejt(st, ['erő', 'ügyesség'], []), []); self.assertEqual(st[0]['alkategóriák'], ['erő', 'ügyesség'])
        # szabad_szöveg: positive int, never together with alkategória
        self.assertEqual(alkategoria_kifejt([{'id': 'd', 'szabad_szöveg': 20}], [], []), [])
        st = [{'id': 'e', 'szabad_szöveg': 0}, {'id': 'f', 'szabad_szöveg': 20, 'alkategóriák': ['x']}, {'id': 'g', 'szabad_szöveg': 20, 'alkategória_forrás': 'tulajdonságok'}]
        self.assertEqual(len(alkategoria_kifejt(st, ['erő'], [])), 3)

    def test_alkategoria_helyorzo(self):
        # Vérző: nincs alkategória → a {alkategória} helyőrző hiba
        self.assertTrue(self._kifejt_hiba({'hatás': 'érzék_hátrány', 'érték': -1, 'érzék': '{alkategória}'}))
        self.assertTrue(self._kifejt_hiba({'hatás': 'előny', 'érték': 1, 'cél': 'tulajdonságpróba', 'alcél': 'tulajdonság:{alkategória}'}))
        # alkategóriával: érvényes; nem megengedett érzék-alkategória: hiba
        st = copy.deepcopy(self.A.statuszok)
        b = next(x for x in st if x['név'] == 'Vérző'); b['fokok'] = [b['fokok'][0]]
        b['alkategóriák'] = ['Látás']; b['fokok'][0]['hatások'] = [{'hatás': 'érzék_hátrány', 'érték': -1, 'érzék': '{alkategória}'}]
        args = (self.A.hatasok, self.A.esemenyek, self.A.taktikak, fortely_lista(SOURCES_DIR))
        self.assertEqual(kifejt_statuszok([b], *args), [])
        self.assertEqual(b['fokok'][0]['hatások'][0]['alcél'], 'érzék:{alkategória}')
        b['alkategóriák'] = ['Ultrahang']; b['fokok'][0]['hatások'] = [{'hatás': 'érzék_hátrány', 'érték': -1, 'érzék': '{alkategória}'}]
        self.assertTrue(kifejt_statuszok([b], *args))

    def test_nyers_sor_kotelezo_hivatkozasnal_bukik(self):
        self.assertTrue(self._kifejt_hiba({'mód': 'hátrány', 'érték': -1, 'cél': 'té_dobás'}, kotelezo=True))
        self.assertEqual(self._kifejt_hiba({'mód': 'hátrány', 'érték': -1, 'cél': 'té_dobás'}), [])

    def test_hatas_sablon_nem_deklaralt_helyorzo_bukik(self):
        h = copy.deepcopy(self.A.hatasok); next(x for x in h if x['id'] == 'mozgás_feleződik')['név'] = 'Mozgás {nincs}'
        self.assertTrue(sablon_hibak(h, self.A.effekt_modok, self.A.esemenyek))

    def test_hatas_katalogus_ismeretlen_mod_bukik(self):
        h = copy.deepcopy(self.A.hatasok); h[0]['mechanika'][0]['mód'] = 'nincs_ilyen_mód'
        self.assertTrue(sablon_hibak(h, self.A.effekt_modok, self.A.esemenyek))

    def test_szituacios_atmegy(self):
        """A 'szituációs' jelző a kifejtett sorba kerül; hiánya esetén a kulcs kimarad."""
        st = self._st()
        fok = next(x for x in st if x['id'] == 'hangulat')['fokok'][1]
        self.assertEqual(kifejt_statuszok(st, self.A.hatasok, self.A.esemenyek, self.A.taktikak, fortely_lista(SOURCES_DIR)), [])
        self.assertTrue(all(h.get('szituációs') is True for h in fok['hatások'] if h['mód'] in ('előny', 'hátrány')))
        sérült = next(x for x in st if x['id'] == 'sérült')['fokok'][0]['hatások']
        self.assertFalse(any('szituációs' in h for h in sérült))

    def test_automatikus_kudarc_ke_dobas(self):
        """'célpontok' extra allow-list: ké_dobás megengedett a próba-csoport mellett, más harci cél nem; ismeretlen id bukik."""
        self.assertEqual(self._kifejt_hiba({'hatás': 'automatikus_kudarc', 'cél': 'ké_dobás'}), [])
        self.assertTrue(self._kifejt_hiba({'hatás': 'automatikus_kudarc', 'cél': 'té_dobás'}))
        h = copy.deepcopy(self.A.hatasok)
        next(x for x in h if x['id'] == 'automatikus_kudarc')['paraméterek']['cél']['célpontok'] = ['nincs_ilyen_cél']
        self.assertTrue(sablon_hibak(h, self.A.effekt_modok, self.A.esemenyek))

    def test_effekt_hivatkozas_ismeretlen_helyzet_bukik(self):
        x = copy.deepcopy(self.A.extrak)
        x[0]['feltétel'] = (x[0].get('feltétel') or []) + [{'típus': 'harci_helyzet', 'id': 'nincs_ilyen_helyzet'}]
        bukik(self, validate_effekt_hivatkozasok, self.A.helyzetek, x, self.A.statuszok)

    def test_nullazza_helyzetek_ismeretlen_helyzet_bukik(self):
        h = copy.deepcopy(self.A.helyzetek)
        next(x for x in h if x.get('nullázza_helyzetek'))['nullázza_helyzetek'].append('nincs_ilyen_helyzet')
        bukik(self, validate_effekt_hivatkozasok, h, self.A.extrak, self.A.statuszok)

    def test_aktiv_ful_ismeretlen_taktika_mod_bukik(self):
        t = copy.deepcopy(self.A.taktikak)
        next(x for x in t if x.get('hatások'))['hatások'][0]['mód'] = 'nincs_ilyen_mód'
        bukik(self, validate_aktiv_ful, t, self.A.helyzetek, [], self.A.manoverek, self.A.effekt_modok)


class TisztaGates(unittest.TestCase):
    def test_id_hibak(self):
        self.assertEqual(id_hibak([('a', {'id': 'jó_id'}), ('b', {'id': 'másik'})], 'fortély'), [])
        self.assertEqual(len(id_hibak([('a', {'id': 'x'}), ('b', {'id': 'x'})], 'fortély')), 1)       # duplikált
        self.assertEqual(len(id_hibak([('a', {'id': 'Nagy Betű'})], 'fortély')), 1)                    # formátum
        self.assertEqual(len(id_hibak([('a', {})], 'fortély')), 1)                                     # hiányzó

    def test_session_toggle(self):
        session = load_yaml(os.path.join(SCHEMAS_DIR, 'karakter.yaml'))['session']
        self.assertEqual(session_toggle_hibak([{'id': 'harci_akrobatika', 'session_toggle': True}], session), [])
        self.assertEqual(len(session_toggle_hibak([{'id': 'uj_toggle', 'session_toggle': True}], session)), 1)

    def test_proba_alcel(self):
        refs = {'képzettség': {'akrobatika'}}
        self.assertEqual(proba_alcel_hibak('képzettségpróba', 'képzettség:akrobatika', 'x', refs), [])
        self.assertEqual(len(proba_alcel_hibak('képzettségpróba', 'képzettség:nincs', 'x', refs)), 1)
        self.assertEqual(len(proba_alcel_hibak('képzettségpróba', 'akrobatika', 'x', refs)), 1)       # prefix nélkül


class HivatkozasGates(unittest.TestCase):
    def test_id_hivatkozas_valodi_ok(self):
        self.assertEqual(id_hivatkozasi_hibak(), [])

    def test_kepz_ref(self):
        self.assertIsNone(kepz_ref_hiba('akrobatika'))
        self.assertIsNotNone(kepz_ref_hiba('nincs_ilyen_kepzettseg'))
        self.assertIn('harci_akrobatika', fortely_ids())

    def test_manover_ref(self):
        self.assertEqual(manover_ref_hibak(), [])   # valódi (generált) táblák
        rossz = [{'név': 'X', 'fokok': [{'fok': 1, 'módosítók': [{'cél': 'manőver:nincs_ilyen'}]}]}]
        self.assertEqual(len(manover_ref_hibak(rossz, {'lefegyverzés'})), 1)
        self.assertEqual(manover_ref_hibak([{'név': 'X', 'fokok': [{'fok': 1, 'módosítók': [{'cél': 'manőver:a'}]}]}], {'a'}), [])

    def test_kiterjesztes_sync_valodi_ok(self):
        self.assertEqual(kiterjesztes_sync_hibak(), [])

    def test_kiterjesztes_leiras_valodi_ok(self):
        self.assertEqual(kiterjesztes_leiras_hibak(), [])

    def test_md_tetel_leiras_felismeres(self):
        sorok = ['- [A](x.md): Leírás a sorban.', '- [B](x.md):', '  - alpont leírás', '- [C](x.md)\\', '(közös megjegyzés)', '- [D](x.md)']
        self.assertTrue(md_tetel_leiras_van(sorok, 0, ': Leírás a sorban.'))
        self.assertTrue(md_tetel_leiras_van(sorok, 1, ':'))           # sub-bullets under it
        self.assertFalse(md_tetel_leiras_van(sorok, 3, '\\'))        # only the md line break
        self.assertFalse(md_tetel_leiras_van(sorok, 5, ''))

    def test_kiterjesztes_leiras_md_maradek_bukik(self):
        kit = {'természetjárás': [
            {'fortély': 'tájtípus_sivatagi', 'leírás': '\\'},
            {'fortély': 'tájtípus_erdős', 'leírás': ''},
            {'fortély': 'keresés_rejtés', 'leírás': 'Nyomok észrevétele.'},
        ]}
        hibak = kiterjesztes_leiras_hibak(kit)
        self.assertEqual(len(hibak), 1)
        self.assertIn('tájtípus_sivatagi', hibak[0])



class FrissessegCache(unittest.TestCase):
    """A failed generation must not leave a valid source hash (else restoring the sources skips regeneration)."""

    def test_bukott_futas_utan_nincs_ervenyes_hash(self):
        import tempfile
        import sys as _sys
        from unittest import mock
        from . import cache
        import generate_tables
        with tempfile.TemporaryDirectory() as tmp:
            hash_file = os.path.join(tmp, '.sources_hash')
            with mock.patch.object(cache, 'HASH_FILE', hash_file):
                cache.write_hash()                       # state after a previous successful run
                self.assertTrue(cache.sources_unchanged())

                def bukik_generator():
                    raise SystemExit(1)                  # a generator / gate stops the run mid-way
                with mock.patch.object(generate_tables, 'GENERATORS', [bukik_generator]), \
                        mock.patch.object(_sys, 'argv', ['generate_tables.py', '--force']), \
                        contextlib.redirect_stdout(io.StringIO()), self.assertRaises(SystemExit):
                    generate_tables.main()
                self.assertFalse(cache.sources_unchanged(), 'a bukott futás után nem maradhat érvényes hash')

    def _yaml_nelkul(self, friss, *kapcsolok):
        """The generator started in a new process that has no PyYAML (like the plain terminal of the dev server)."""
        kod = (f"import sys; sys.modules['yaml'] = None; sys.argv = ['generate_tables.py', *{list(kapcsolok)}]\n"
               f"from gen import cache; cache.sources_unchanged = lambda: {friss}\n"
               "import generate_tables")
        return subprocess.run([sys.executable, '-c', kod], cwd=os.path.dirname(SOURCES_DIR), capture_output=True, text=True)

    def test_pyyaml_nelkul_csak_friss_tablaknal_indul(self):
        self.assertEqual(self._yaml_nelkul(True).returncode, 0)
        for futas in (self._yaml_nelkul(False), self._yaml_nelkul(True, '--force')):
            self.assertEqual(futas.returncode, 1)
            self.assertIn('Hiányzik a PyYAML', futas.stderr)


class SzituacioGate(unittest.TestCase):
    """szituaciok.yaml ↔ md/szituaciok (gen/szituaciok.py): a valódi adat átmegy, a sodródás bukik."""

    def _hibak(self, módosít):
        sz = copy.deepcopy(src('szituaciok.yaml'))
        módosít({x['id']: x for x in sz['szituációk']})
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, 'szituaciok.yaml'), 'w', encoding='utf-8') as f:
                yaml.safe_dump(sz, f, allow_unicode=True)
            return szituacio_hibak(d)

    def test_valodi_atmegy(self):
        self.assertEqual(szituacio_hibak(), [])

    def test_md_ben_nem_szereplo_nehezseg_bukik(self):
        self.assertTrue(self._hibak(lambda d: d['elugrani_lovaskocsi_elol']['próbák'][0]['nehézség'][0].update(érték=22)))

    def test_md_ben_nem_szereplo_modosito_bukik(self):
        self.assertTrue(self._hibak(lambda d: d['koteltanc']['próbák'][0]['módosítók'][0].update(érték=-4)))

    def test_proba_forras_md(self):
        p = lambda d: d['fegyverrantas']['próbák'][0]
        self.assertTrue(self._hibak(lambda d: p(d)['nehézség'][0].update(érték=22)))
        self.assertTrue(self._hibak(lambda d: p(d).pop('forrás')))
        self.assertTrue(self._hibak(lambda d: p(d).update(forrás='nincs_ilyen.md')))

    def test_ismeretlen_kepzettseg_es_tulajdonsag_bukik(self):
        self.assertTrue(self._hibak(lambda d: d['koteltanc']['próbák'][0].update(képzettség='nincs_ilyen')))
        self.assertTrue(self._hibak(lambda d: d['pialas']['próbák'][0].update(tulajdonság=['erőnlét'])))

    def test_nehezseg_es_ellenproba_egyutt_bukik(self):
        self.assertTrue(self._hibak(lambda d: d['pialas']['próbák'][0].update(nehézség=[{'érték': 5, 'feltétel': 'x'}])))

    def test_mapping_a_kapcsolodikbol(self):
        m = szituacio_mapping()
        self.assertIn({'név': 'Esés magasból', 'fájl': 'szituaciok/eses_magasbol.md'}, m['képzettség:akrobatika'])


class MdFegyverBlokk(unittest.TestCase):
    """md_fegyvertablak_sync.blokk: one / more aktor layout, Felszerelés pont rule."""

    @classmethod
    def setUpClass(cls):
        sys.path.insert(0, os.path.join(os.path.dirname(SOURCES_DIR), '..', 'code', 'fegyvergenerator'))
        import json_export
        import md_fegyvertablak_sync
        cls.sync, cls.export = md_fegyvertablak_sync, json_export

    @staticmethod
    def _fegyver(*forgatások, **mezők):
        mód = {'aktor': 'él', 'jelleg': 'vágó-íves', 'sebzéstípus': 'elsődleges', 'TÉ': 4, 'VÉ': 3, 'SP': 6,
               'Átütés': 0, 'Sebesség': 8, 'Erőlimit': 99, 'FP': False}
        return {'név': 'X', 'kategória': 'kardvívó', 'megjegyzés': '', 'fegyverhossz': 3, 'akadály': 0, 'súly': 'átlagos',
                'övön_hordható': False, 'felszerelés_pont': 0, 'extrák': [], 'módok': [{**mód, 'Forgatás': f} for f in forgatások], **mezők}

    def test_egy_aktor_lapos(self):
        sorok = self.sync.blokk(self._fegyver('egykezes')).split('\n')
        self.assertEqual(sorok[:3], ['X', '  TÉ: 4;  VÉ: 3;  SP: +6', '  Sebesség: 8'])
        self.assertEqual(sorok[-3:], ['  Extrák: -', '  Súly: átlagos;  Min Erő: -', '  Megjegyzés: -'])
        self.assertIn('\n  Táp SUM: +2\n  Súly: ', self.sync.blokk(self._fegyver('egykezes'), 2))
        kivétel = self._fegyver('egykezes')
        kivétel['módok'][0]['aktor'] = 'kivétel'
        self.assertIn('\n  Aktorok: -\n  Sebzésjelleg:', self.sync.blokk(kivétel))

    def test_tavfegyver(self):
        w = {'név': 'X', 'kategória': 'hajító', 'CÉ': 3, 'Osztó': 2, 'SP': 3, 'Sebesség': 9, 'Átütés': 0, 'erőbónusz_limit': 1, 'sebzésjelleg': 'Z',
             'forgatás': 'egykezes', 'hatótáv_bázis': 5, 'hatótáv_erő_szorzó': 3, 'extrák': ['tavharc_hurok'], 'megjegyzés': ''}
        self.assertEqual(self.sync.tav_blokk(w), '''X
  CÉ: 3;  Osztó: 2;  SP: +3
  Sebesség: 9
  Hatótáv: 5m + (Erő x 3)
  Átütés: 0
  Erőlimit: 1
  Sebzésjelleg: zúzó
  Forgatás: egykezes
  Extrák:
    Távharc Hurok
  Megjegyzés: -''')
        self.assertIn('SP: -\n  Sebesség: -\n', self.sync.tav_blokk({**w, 'SP': -99, 'Sebesség': -1}))
        self.assertIn('SP: spec\n  Sebesség: spec\n  Hatótáv: spec\n', self.sync.tav_blokk({**w, 'kategória': 'mágikus'}))

    def test_tobb_aktor_beagyazott_es_egykezes_fogas(self):
        b = self.sync.blokk(self._fegyver('másfélkezes', 'másfélkezes · 1 kézzel'))
        self.assertIn('\n    él\n      Sebzésjelleg: vágó-íves', b)
        self.assertIn('\n    él (1 kézzel)\n', b)

    def test_suly_es_ero_kovetelmeny(self):
        kész = self.export.build()
        erő = lambda w: next((k['érték'] for k in w.get('használat_követelmény', []) if k['típus'] == 'tulajdonság'), 0)
        b = self.sync.blokk(next(w for w in kész if w['név'] == 'Balta'))
        self.assertNotIn('Használat', b)   # Erő has its own field
        self.assertIn('\n  Súly: nehéz;  Min Erő: 2\n  Megjegyzés: ', b)
        # handwritten: Nagy Pajzs from its weight, Közepes Pajzs from its own value
        fix = {w['név']: (w['súly'], erő(w)) for w in kész if w['kategória'] == 'pajzs'}
        self.assertEqual(fix, {'Kis Pajzs': ('könnyű', 0), 'Közepes Pajzs': ('átlagos', 1), 'Nagy Pajzs': ('nehéz', 2)})
        # lost hand (md/068_01_07): only the generated kétkezes weapons have one-handed values, Garott needs both hands
        alabárd = next(w for w in kész if w['név'] == 'Alabárd')['egykezes_módok'][0]
        self.assertEqual([alabárd[m] for m in ('TÉ', 'VÉ', 'Átütés', 'Erőlimit')], [4, 6, 0, 0])
        self.assertFalse([w['név'] for w in kész if 'egykezes_módok' in w and w['módok'][0]['Forgatás'] != 'kétkezes'])
        # handwritten weapons are listed in ABC order among the generated ones
        lándzsavívó = [w['név'] for w in kész if w['kategória'] == 'lándzsavívó']
        self.assertEqual(lándzsavívó[1:5], ['Bot, hosszú', 'Kopja, harci', 'Kopja, torna', 'Lándzsa, átlagos'])
        # effective category: Idea 4 makes the base "nehéz" one step lighter
        slan = next(w for w in kész if w['név'] == 'Kard, Slan csatakard')
        self.assertEqual((slan['súly'], erő(slan)), ('átlagos', 0))

    def test_hasznalat_kovetelmeny(self):
        self.assertNotIn('Használat', self.sync.blokk(self._fegyver('egykezes')))
        garott = next(w for w in self.export.build() if w['név'] == 'Garott')
        self.assertIn('\n  Használat:\n    Orvtámadás, utána a kialakult Belharci helyzet\n    Két ép kéz\n    A célpont ', self.sync.blokk(garott))
        import fegyverek_validator as v
        sema, forras = v._load('fegyverek.schema.yaml'), v._forras_ertekek()
        def hibak(kategória='pajzs', fegyver='x', **k):
            h = []
            v._hasznalat('x', {'név': fegyver, 'kategória': kategória, 'használat_követelmény': [{'leírás': 'l', 'hiány': 'tiltás', **k}]}, sema, forras, h)
            return len(h)
        self.assertEqual(hibak(típus='harci_helyzet', érték=['orvtámadás']), 0)
        self.assertEqual(hibak(típus='fortély', név='mesterfegyver', érték=1), 0)
        self.assertEqual([hibak(típus='kéz', érték='gyengébb'), hibak(típus='kéz', érték='jobb')], [0, 1])
        self.assertEqual([hibak(típus='státusz', név='kéz', nincs=True), hibak(típus='státusz', név='nincs_ilyen')], [0, 1])
        self.assertEqual([hibak(típus='harci_helyzet', érték=['nincs_ilyen']), hibak(típus='harci_helyzet'), hibak(típus='fortély', név='mesterfegyver'),
                          hibak(típus='ismeretlen'), hibak(típus='egyéb', hiány='más')], [1] * 5)
        # grades: effect list; TÉ / VÉ only for shields (VÉ for parrying weapons too), Hátrány for any weapon
        hátrány, rossz_pár = [{'cél': 'té_dobás', 'mód': 'hátrány', 'érték': -1}], [{'cél': 'VÉ', 'mód': 'hátrány', 'érték': -1}]
        self.assertEqual([hibak(típus='egyéb', hiány=hátrány, kategória='romboló'), hibak(típus='egyéb', hiány=rossz_pár)], [0, 1])
        fele, rossz = [{'cél': 'VÉ', 'mód': 'szorzó', 'érték': 0.5}], [{'cél': 'VÉ', 'mód': 'szorzó', 'érték': 5}]
        self.assertEqual([hibak(típus='egyéb', hiány=fele), hibak(típus='egyéb', hiány=rossz), hibak(típus='egyéb', hiány=[]),
                          hibak(típus='egyéb', hiány=fele, kategória='romboló')], [0, 1, 1, 1])
        # parrying weapon: VÉ allowed, TÉ not
        té = [{'cél': 'TÉ', 'mód': 'flat', 'érték': -1}]
        self.assertEqual([hibak(típus='egyéb', hiány=h, kategória='kardvívó', fegyver='Hárító: Köpeny') for h in (fele, té)], [0, 1])
        nagy = next(w for w in self.export.build() if w['név'] == 'Nagy Pajzs')
        self.assertIn('\n  Használat:\n    Pajzshasználat fortély\n  Súly:', self.sync.blokk(nagy))   # 3 grades, one line

    def test_felszereles_pont_es_akadaly(self):
        pont = lambda *f, **m: self.export.felszereles_pont(self._fegyver(*f, **m))
        self.assertEqual([pont('egykezes', súly='nehéz'), pont('másfélkezes', súly='súlyos'), pont('kétkezes')], [1, 2, 2])
        self.assertEqual(pont('egykezes', kategória='pajzs', név='Nagy Pajzs'), 2)
        kész = {w['név']: w['felszerelés_pont'] for w in self.export.build()}
        self.assertEqual([kész['Garott'], kész['Balta']], [0, 1])   # Garott: own value in fegyverek_fixed.json
        akadály = {w['név']: w['akadály'] for w in self.export.build()}
        self.assertEqual([akadály[n] for n in ('Kis Pajzs', 'Közepes Pajzs', 'Nagy Pajzs', 'Bot, hosszú', 'Pika, széles hegyű')], [0, 1, 2, 0, 2])
        self.assertIn('  Felszerelés pont: 2;  Akadály: 1\n', self.sync.blokk(self._fegyver('kétkezes', akadály=1, felszerelés_pont=2)))


class ProbaHatranyokTeszt(unittest.TestCase):
    """md/030_07: generated from the statuses (gen/proba_hatranyok.py), so a manual edit or a stale page fails."""

    def test_lap_egyezik_az_adattal(self):
        with open(MD_FAJL, encoding='utf-8') as f:
            lap = f.read()
        self.assertEqual(lap, lap_frissitve(lap, kesz_lista()), 'Futtasd: python3 data/generate_tables.py --force')
        self.assertNotEqual(lap, lap_frissitve(lap, kesz_lista().replace('Bódultság', 'Más')))
        self.assertIsNone(lap_frissitve(lap.replace('hatranyok_end', ''), kesz_lista()))

    def test_lista(self):
        def hatás(mód, cél, **k):
            return {'mód': mód, 'cél': cél, **k}
        szorongás = [hatás('hátrány', 'szociális_próba', érték=-1, alcél=f'tulajdonság:{t}') for t in ('önuralom', 'érzékenység')]
        fokok = [{'fok': 1, 'alcím': 'Gyenge', 'hatások': szorongás + [hatás('előny', 'képzettségpróba', érték=1)]},
                 {'fok': 2, 'alcím': 'Hátrány-2', 'hatások': [hatás('letilt', 'varázslás', megjegyzés='mindig')]}]
        lista = lista_md([{'név': 'Próba', 'fokok': fokok}], {1: -1})
        self.assertIn('`Hátrány-1`\n\n- Próba (`1`) Gyenge - Önuralom / Érzékenység használatakor\n', lista)   # merged into one line
        self.assertIn('Nem varázsolhatsz\n\n- Próba (`2`) - mindig', lista)
        self.assertIn('Automatikus kudarc\n\n- Felszerelés keret aktuális értéke: `-1` alatt', lista)
        self.assertEqual(lista.count('Próba (`'), 2)   # Előny is not listed
        # a general penalty keeps its own line next to a narrowed one; a new Hátrány grade gets its own group
        vegyes = [hatás('hátrány', 'szellemi_próba', érték=-3), hatás('hátrány', 'szellemi_próba', érték=-3, alcél='képzettség:észlelés')]
        lista = lista_md([{'név': 'Próba', 'fokok': [{'fok': 1, 'alcím': 'Gyenge', 'hatások': vegyes}]}], {1: -1})
        self.assertIn('`Hátrány-3`\n\n- Próba (`1`) Gyenge\n- Próba (`1`) Gyenge - Észlelés', lista)


if __name__ == '__main__':
    unittest.main()
