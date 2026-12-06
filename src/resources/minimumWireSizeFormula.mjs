import { getMaxCurrentForArea } from "./getMaxCurrentForArea.mjs";
import {
    calculateResistivity,
    normalizeMaterial,
} from "./calculateResistivity.mjs";
import { standardWireSizes } from "./constants.mjs";
import { parsePositiveNumber } from "./validate.mjs";

/**
 * Hur mycket mer ström än den kontinuerliga kapaciteten en kabel får bära
 * vid kortvarig drift ("intermittent"), t.ex. bogpropeller eller ankarvinsch
 * som går några minuter i taget. Ett grovt, försiktigt antagande: utan
 * gräns skulle bara spänningsfallet avgöra och korta kablar med hög ström
 * kunna bli farligt klena.
 */
export const INTERMITTENT_CURRENT_FACTOR = 2.5;

const DUTIES = ["continuous", "intermittent"];

/**
 * Beräkna minsta rekommenderade tjocklek på kabel
 * @param {number|string} amps - ström i ampere
 * @param {number|string} length - längd i meter (enkel väg)
 * @param {number|string} [maxVoltageDrop] - tillåtet spänningsfall i volt
 *   (inte procent), standard 0.3 V om det utelämnas
 * @param {"continuous"|"intermittent"} [duty] - standard "continuous"
 * @param {string} [material] - standard "copper"
 * @param {number} [maxParallel] - högsta antal parallella kablar (standard 2)
 * @returns {{theoreticalAreaByDrop: number, recommended: number|string,
 *   cables: number, label: string}} `recommended` är arean per kabel och
 *   `cables` antalet parallella kablar. Parallella kablar föreslås bara när
 *   ingen enskild standardkabel räcker.
 * @throws {TypeError|RangeError} vid ogiltig inmatning
 */
export function minimumWireSizeFormula(
    amps,
    length,
    maxVoltageDrop,
    duty,
    material,
    maxParallel = 2,
) {
    amps = parsePositiveNumber(amps, "Ström");
    length = parsePositiveNumber(length, "Längd");
    maxVoltageDrop =
        maxVoltageDrop == null || maxVoltageDrop === ""
            ? 0.3
            : parsePositiveNumber(maxVoltageDrop, "Spänningsfall");
    material = normalizeMaterial(material ?? "copper");
    duty = duty ?? "continuous";

    if (!DUTIES.includes(duty)) {
        throw new RangeError(
            `Okänd drifttyp: ${duty}. Stöds: ${DUTIES.join(", ")}`,
        );
    }

    if (!Number.isInteger(maxParallel) || maxParallel < 1) {
        throw new RangeError(
            `maxParallel måste vara ett heltal ≥ 1, fick: ${maxParallel}`,
        );
    }

    const totalLength = length * 2;

    const rho = calculateResistivity(material);
    const heatAndCorrosionFactor = 1.1;
    const rhoConverted = rho * 1e6;
    const area = amps * totalLength * rhoConverted;
    const requiredArea = (area / maxVoltageDrop) * heatAndCorrosionFactor;

    const currentFactor =
        duty === "continuous" ? 1 : INTERMITTENT_CURRENT_FACTOR;

    for (let cables = 1; cables <= maxParallel; cables++) {
        // Parallella kablar ligger tätt ihop, så räkna med nedsatt kapacitet
        const isBundled = cables > 1;
        const recommended = standardWireSizes.find((size) => {
            const voltageDropOk = size * cables >= requiredArea;
            const heatOk =
                amps / cables <=
                getMaxCurrentForArea(size, isBundled, material) * currentFactor;

            return voltageDropOk && heatOk;
        });

        if (recommended) {
            return {
                theoreticalAreaByDrop: requiredArea.toFixed(2) * 1,
                recommended,
                cables,
                label:
                    cables === 1
                        ? `${recommended} mm²`
                        : `${cables}×${recommended} mm²`,
            };
        }
    }

    return {
        theoreticalAreaByDrop: requiredArea.toFixed(2) * 1,
        recommended: "Size out of range",
        cables: 0,
        label: "Size out of range",
    };
}
