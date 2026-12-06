import { getMaxCurrentForArea } from "./getMaxCurrentForArea.mjs";
import { calculateResistivity } from "./calculateResistivity.mjs";
import { standardWireSizes } from "./constants.mjs";

/**
 * Beräkna minsta rekommenderade tjocklek på kabel
 * @param {*} ampere
 * @param {*} längd i meter (enkel väg)
 * @param {*} spänningsfall volt
 * @param {*} duty
 * @param {*} material
 * @param {number} maxParallel - högsta antal parallella kablar (standard 2)
 * @returns {{theoreticalAreaByDrop: number, recommended: number|string,
 *   cables: number, label: string}} `recommended` är arean per kabel och
 *   `cables` antalet parallella kablar. Parallella kablar föreslås bara när
 *   ingen enskild standardkabel räcker.
 */
export function minimumWireSizeFormula(
    amps,
    length,
    maxVoltageDrop,
    duty,
    material,
    maxParallel = 2,
) {
    if (!material) {
        material = "copper";
    }

    if (!duty) {
        duty = "continuous";
    }

    if (!maxVoltageDrop || isNaN(maxVoltageDrop)) {
        maxVoltageDrop = 0.3;
    }

    length = length * 2;

    const rho = calculateResistivity(material);
    const heatAndCorrosionFactor = 1.1;
    const rhoConverted = rho * 1e6;
    const area = amps * length * rhoConverted;
    const requiredArea = (area / maxVoltageDrop) * heatAndCorrosionFactor;

    for (let cables = 1; cables <= maxParallel; cables++) {
        // Parallella kablar ligger tätt ihop, så räkna med nedsatt kapacitet
        const isBundled = cables > 1;
        const recommended = standardWireSizes.find((size) => {
            const voltageDropOk = size * cables >= requiredArea;
            const heatOk =
                amps / cables <= getMaxCurrentForArea(size, isBundled);

            return duty === "continuous"
                ? voltageDropOk && heatOk
                : voltageDropOk;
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
