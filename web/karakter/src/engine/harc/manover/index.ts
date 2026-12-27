/**
 * Manőver rules (engine_spec §47): everything the Manőver dobás popup shows and the headless sim resolves, free of rendering.
 */
export type { Mód, FázisEredmény, ManőverDef } from './tipusok';
export { aktívFegyverInfo, extraHordozóNév, kézbenLévőExtrák } from './targyak';
export type { AktívFegyverInfo } from './targyak';
export { szitFeltételTeljesül, szitModKezdőÁllapot, szitModSentinelLehetetlen, szitModSentinelExtraId, szitTáblákMódszerint, szitModÁllapot } from './helyzetfuggo';
export { követelményTeljesül, használatHiány, helyzetKövetelményHiány, fegyverMódHiány, követelményÁllapot, követelményCimke, követelményJelölés } from './kovetelmeny';
export type { KövetelményDöntés, KövetelményÁllapot } from './kovetelmeny';
export { könnyítőHelyzetek, aktívKönnyítések, parseFázisok, könnyítettFázisok, fejlécChip, fázisCselekvő, fázisSikeres, manőverFázisSikeres, getFázisFelirat, FÁZIS_FELIRAT, manőverVégeredmény } from './fazis';
export type { KönnyítőHelyzet } from './fazis';
export { calcManőverPont, getBelharcFok, ellenpróbaTöbblet, ellenpróbaBiztosKudarc, manőverEllenpróbaForrások, manőverEllenpróbaMódosító, manőverMaxMP } from './ellenproba';
export { eredményHatás, sikertelenManőverVéCsökkentés, gépiHelyzetVáltozás } from './hatas';
