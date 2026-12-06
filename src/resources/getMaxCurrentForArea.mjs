import { fusingCurrent } from "./fusingCurrent.mjs";
import { calculateResistivity } from "./calculateResistivity.mjs";
import { baseResistivity } from "./constants.mjs";

/**
 * Maximal ström för ytan i mm2
 * @param {number} area - area i mm²
 * @param {boolean} isBundled - om kablarna ligger tätt ihop
 * @param {string} material - ledarmaterial (standard koppar)
 * @returns Max ampere
 */
export function getMaxCurrentForArea(
    area,
    isBundled = false,
    material = "copper",
) {
    // En förenklad modell av IEC-tabeller för PVC-kabel i luft (koppar)
    // Kapaciteten ökar inte linjärt med arean
    const baseCapacity = 13.5 * Math.pow(area, 0.625);

    // Värmeutvecklingen är I² · R, så vid samma temperatur skalar strömmen
    // med roten ur förhållandet mellan resistiviteterna
    const materialFactor = Math.sqrt(
        baseResistivity / calculateResistivity(material),
    );

    let factor = materialFactor;
    if (isBundled) factor *= 0.7; // Sänk kapacitet om kablar ligger tätt
    return baseCapacity * factor;
}

/**
 * Returnerar en profil för kabelns strömgränser
 */
export function getCableSafetyProfile(area, material, isBundled = false) {
    const maxSafe = getMaxCurrentForArea(area, isBundled, material);
    const fusingPoint = fusingCurrent(area, material);

    return {
        safeLimit: Math.round(maxSafe), // Gräns för daglig drift
        fusingLimit: Math.round(fusingPoint), // Gräns för totalt haveri
        safetyMargin: Math.round((fusingPoint / maxSafe) * 100) + "%",
    };
}
