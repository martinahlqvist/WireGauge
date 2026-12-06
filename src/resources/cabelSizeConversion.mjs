import { standardWireSizes } from "./constants.mjs";

const KCMIL_IN_MM2 = 0.5067;

/**
 * Räknar om en area i mm² till AWG-nummer. Avrundar alltid till den grövre
 * AWG-storleken (lägre nummer), så att AWG-kabeln aldrig blir klenare än
 * den area som behövs.
 *
 * @param {number} area - area i mm²
 * @returns {number|null} AWG-nummer, där 0 = 1/0, -1 = 2/0 osv.
 */
export function calculatedmm2ToAWG(area) {
    const standardArea = areaToStandardSize(area);

    if (!Number.isFinite(standardArea) || standardArea <= 0) return null;

    // area → diameter
    const diameter = Math.sqrt((4 * standardArea) / Math.PI);

    // diameter → AWG
    const awg = 36 - 39 * (Math.log(diameter / 0.127) / Math.log(92));

    // Liten tolerans så att en area som exakt motsvarar en AWG-storlek inte
    // avrundas ett steg för grovt på grund av flyttalsfel
    return Math.floor(awg + 1e-9);
}

/**
 * Konverterar en area i mm² till AWG. Areor grövre än 4/0 anges i kcmil
 * (1 kcmil = 0.5067 mm²), eftersom AWG-skalan slutar vid 4/0.
 *
 * @param {number} area - area i mm²
 * @returns {string|null} AWG‑storlek, t.ex. "13", "2/0" eller "297 kcmil". Avrundas
 *   alltid till grövre storlek.
 */
export function mmToAWG(area) {
    const awg = calculatedmm2ToAWG(area);
    if (awg === null) return null;

    if (awg >= 1) return String(awg);

    if (awg >= -3) return `${Math.abs(awg) + 1}/0`;

    // Avrunda uppåt så att kcmil-värdet aldrig blir klenare än arean
    const kcmil = areaToStandardSize(area) / KCMIL_IN_MM2;
    return `${Math.ceil(kcmil)} kcmil`;
}

/**
 * Hitta minsta standardkabelarea som är större än eller lika med
 * angivet område.
 *
 * @param {number} requiredArea - den teoretiskt nödvändiga kabelarean
 * @returns {number|null} den rekommenderade standardarean eller `null`
 * om inget standardmått är tillräckligt stort
 */
export function areaToStandardSize(requiredArea) {
    // Validera att input är ett nummer
    if (!Number.isFinite(requiredArea)) {
        return null;
    }

    // Hantera negativa värden
    if (requiredArea < 0) {
        return null;
    }

    // Hantera noll
    if (requiredArea === 0) {
        return 0.75;
    }

    const recommended = standardWireSizes.find((size) => size >= requiredArea);
    return recommended != null ? recommended : null;
}
