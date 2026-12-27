/** UI layout constants (not game-rule values - those live in konstansok.yaml) */
import { tartomány } from './engine/utils';

export const MAX_FORTÉLY_FOK = 3;
/** Fortély-fok választó értékei (0 = nincs). */
export const FORTÉLY_FOK_VALUES = tartomány(0, MAX_FORTÉLY_FOK);
/** Ettől a szinttől a képzettség-szám kiemelt színű (kep-szint-high). */
export const KÉPZETTSÉG_SZINT_MAGAS = 9;
/** Seb dialógus: ennyi érték látszik rögtön, a többi a "több" gombbal. */
export const SEB_ALAP_MAX = 15;
export const SEB_BŐVÍTETT_MAX = 40;
export const MAX_KARAKTER_DB = 16;
export const MAX_NÉV = 40;
export const MAX_BECENÉV = 12;
/** Max tárolt NJK (jk === false) karakter - az NJK switcher sáv is ennyit mutat. */
export const MAX_NJK_DB = 10;
/** KM harci jelölés (NJK chip): választható betűk. */
export const KM_JEL_BETŰK = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
/** KM jelölés karika színpalettája (betűhöz determinisztikusan rendelve). Jól elkülönülő árnyalatok. */
export const KM_JEL_SZÍNEK = [
  '#e05252', '#e08a52', '#e0c452', '#a3d047', '#4caf50', '#3cbfa0',
  '#3aa7d0', '#4f7fe0', '#7a5ce0', '#b455d0', '#d0559e', '#9e6b4f',
] as const;
/** KM jelölés jegyzet max hossza. */
export const MAX_KM_JEGYZET = 120;
export const MAX_TÁVOLSÁG_MÉTER = 500;
export const MAX_KOR = 2000;
export const DEFAULT_KOR = 25;
export const UNDO_MAX = 6;
export const HINT_DURATION_MS = 2000;
export const TOAST_DURATION_MS = 2500;
export const FEEDBACK_TIMEOUT_MS = 8000;
export const VÉ_FLASH_MS = 1000;
/** VÉ history összevonási ablak: az ezen belül követő azonos irányú változások egy bejegyzésbe olvadnak. */
export const VÉ_COALESCE_MS = 5000;
export const MAX_FEGYVER_DARAB = 10;
export const MAX_AZONOS_HÁTTÉR = 10;
export const MAX_AZONOS_FORTÉLY = 10;
export const MAX_AZONOS_KÉPZETTSÉG = 10;
export const MAX_CHECKPOINTS = 20;
export const MAX_CHECKPOINT_NÉV = 20;
export const MAX_FREETEXT_NÉV = 30;
export const MAX_ELOTORTENET_MEZŐ = 200;
export const MAX_ELOTORTENET = 5000;
export const MAX_SZÁRMAZÁS = 40;
export const EGYEDI_FORTELY_SENTINEL = '__egyedi__';
export const MAX_EGYEDI_FORTELY_NÉV = 20;
export const DELETE_BTN_TAP_ZONE_PX = 25;
