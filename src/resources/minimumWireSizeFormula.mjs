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

/**
 * Tillåtet spänningsfall i procent av systemspänningen när inget anges
 */
export const DEFAULT_VOLTAGE_DROP_PERCENT = 3;

/**
 * Högsta tillåtna spänningsfall i procent. Ett högre värde är nästan alltid
 * ett misstag, t.ex. procent som angetts som volt (3 V i ett 12 V-system är
 * 25 %).
 */
export const MAX_VOLTAGE_DROP_PERCENT = 10;

/**
 * Faktor för uppvärmning och korrosion som läggs på resistiviteten
 */
const HEAT_AND_CORROSION_FACTOR = 1.1;

const DUTIES = ["continuous", "intermittent"];

/**
 * Beräkna minsta rekommenderade tjocklek på kabel.
 *
 * Spänningsfallet anges antingen i procent av systemspänningen
 * (`maxVoltageDropPercent`) eller i volt (`maxVoltageDrop`), aldrig båda.
 * Anges inget används 3 %.
 *
 * @param {object} options
 * @param {number|string} options.amps - ström i ampere
 * @param {number|string} options.length - kabellängd i meter, enkel väg
 * @param {number|string} options.systemVoltage - systemspänning i volt, t.ex. 12
 * @param {number|string} [options.maxVoltageDropPercent] - tillåtet
 *   spänningsfall i procent av systemspänningen
 * @param {number|string} [options.maxVoltageDrop] - tillåtet spänningsfall i volt
 * @param {"continuous"|"intermittent"} [options.duty] - standard "continuous"
 * @param {string} [options.material] - standard "copper"
 * @param {number} [options.maxParallel] - högsta antal parallella kablar,
 *   standard 2
 * @returns {{
 *   theoreticalAreaByDrop: number,
 *   recommended: number|string,
 *   cables: number,
 *   label: string,
 *   maxVoltageDrop: number,
 *   maxVoltageDropPercent: number,
 *   voltageDrop: number|null,
 *   voltageDropPercent: number|null,
 * }} `recommended` är arean per kabel och `cables` antalet parallella
 *   kablar. `voltageDrop` är det beräknade spänningsfallet med den
 *   rekommenderade kabeln. Parallella kablar föreslås bara när ingen enskild
 *   standardkabel räcker.
 * @throws {TypeError|RangeError} vid ogiltig inmatning
 */
export function minimumWireSizeFormula(options) {
    if (options === null || typeof options !== "object") {
        throw new TypeError(
            "minimumWireSizeFormula tar ett objekt, t.ex. { amps: 10, length: 5, systemVoltage: 12 }",
        );
    }

    const {
        duty = "continuous",
        material: materialInput = "copper",
        maxParallel = 2,
    } = options;

    const amps = parsePositiveNumber(options.amps, "Ström");
    const length = parsePositiveNumber(options.length, "Längd");
    const systemVoltage = parsePositiveNumber(
        options.systemVoltage,
        "Systemspänning",
    );
    const material = normalizeMaterial(materialInput);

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

    const { maxVoltageDrop, maxVoltageDropPercent } = resolveVoltageDrop(
        options,
        systemVoltage,
    );

    const totalLength = length * 2;
    // Ω·mm²/m, med marginal för uppvärmning och korrosion
    const rho =
        calculateResistivity(material) * 1e6 * HEAT_AND_CORROSION_FACTOR;
    const requiredArea = (amps * totalLength * rho) / maxVoltageDrop;

    const currentFactor =
        duty === "continuous" ? 1 : INTERMITTENT_CURRENT_FACTOR;

    const result = {
        theoreticalAreaByDrop: round(requiredArea),
        recommended: "Size out of range",
        cables: 0,
        label: "Size out of range",
        maxVoltageDrop: round(maxVoltageDrop, 3),
        maxVoltageDropPercent: round(maxVoltageDropPercent),
        voltageDrop: null,
        voltageDropPercent: null,
    };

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
            const voltageDrop =
                (amps * totalLength * rho) / (recommended * cables);

            return {
                ...result,
                recommended,
                cables,
                label:
                    cables === 1
                        ? `${recommended} mm²`
                        : `${cables}×${recommended} mm²`,
                voltageDrop: round(voltageDrop, 3),
                voltageDropPercent: round((voltageDrop / systemVoltage) * 100),
            };
        }
    }

    return result;
}

/**
 * Räknar fram tillåtet spänningsfall i både volt och procent och kontrollerar
 * att det är rimligt i förhållande till systemspänningen.
 */
function resolveVoltageDrop(options, systemVoltage) {
    const hasVolt = isGiven(options.maxVoltageDrop);
    const hasPercent = isGiven(options.maxVoltageDropPercent);

    if (hasVolt && hasPercent) {
        throw new TypeError(
            "Ange antingen maxVoltageDrop (volt) eller maxVoltageDropPercent (procent), inte båda",
        );
    }

    let maxVoltageDrop;
    let maxVoltageDropPercent;

    if (hasVolt) {
        maxVoltageDrop = parsePositiveNumber(
            options.maxVoltageDrop,
            "Spänningsfall",
        );
        maxVoltageDropPercent = (maxVoltageDrop / systemVoltage) * 100;
    } else {
        maxVoltageDropPercent = hasPercent
            ? parsePositiveNumber(
                  options.maxVoltageDropPercent,
                  "Spänningsfall i procent",
              )
            : DEFAULT_VOLTAGE_DROP_PERCENT;
        maxVoltageDrop = (systemVoltage * maxVoltageDropPercent) / 100;
    }

    if (maxVoltageDropPercent > MAX_VOLTAGE_DROP_PERCENT) {
        throw new RangeError(
            `Spänningsfallet ${round(maxVoltageDrop, 3)} V är ${round(maxVoltageDropPercent)} % av ${systemVoltage} V, ` +
                `högst ${MAX_VOLTAGE_DROP_PERCENT} % tillåts. Har du angett procent som volt?`,
        );
    }

    return { maxVoltageDrop, maxVoltageDropPercent };
}

function isGiven(value) {
    return value !== undefined && value !== null && value !== "";
}

function round(value, decimals = 2) {
    const factor = 10 ** decimals;
    return Math.round(value * factor) / factor;
}
