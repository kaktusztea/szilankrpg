/**
 * Közelharci kör a sim-ben (md/063_01, md/064_02_*): kör eleje (VÉ regeneráció), kezdeményezés + támadási sor,
 * támadás (találat / VÉ csökkentés / sebzés / SFÉ / ÉP / S4 próba / Kaszabolás), haldoklás, Győzelmi szabály.
 * Az egy-karakteres számítás mind az engine-ből (ugyanaz, amit a Harc fül mutat); itt a két fél csatolása.
 */
export { HARC_KULCSOK } from './lepesek';
export type { HarcLépés } from './lepesek';
export { cserél, pajzsotHasznál, sessionCsere, haldoklik, harcképtelen } from './allapot';
export { függőManőverHiba, sorbólKövetkező, passz, kihúzás, párEllenőrzés } from './sor';
export { körEleje, kezdeményezés } from './kor';
export { hosszFegyverviszony, párFegyverviszony, fegyverhossz, közrefogott } from './fegyverviszony';
export { nekifutásHiányzik, taktikaTiltóHelyzet, lekerülLe, fárasztásTiltott, rohamLejár } from './taktika';
export { sebLépés, sebAlkalmaz, haldoklásPróba, stabilizál, győzelmi } from './seb';
export { támadás, fixVéCsökkentésCélon, csapás } from './csapas';
