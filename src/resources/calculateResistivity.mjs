import { baseResistivity } from "./constants.mjs";

/**
 * Ledningsförmåga i procent av IACS (100 % = mjukglödgad koppar)
 */
const IACS_PERCENT = {
    copper: 100.0, // Standard mjukglödgad koppar är 100%
    silver: 105.0,
    gold: 70.0,
    aluminium: 61.0, // legerat aluminium EC61 (rent aluminium (1350-grad) 64.94)
};

/**
 * Alternativa stavningar som betyder samma material
 */
const MATERIAL_ALIASES = {
    aluminum: "aluminium",
};

/**
 * Lista över material som stöds
 */
export const supportedMaterials = Object.keys(IACS_PERCENT);

/**
 * Normaliserar materialnamnet och kastar fel om materialet är okänt, så att
 * ett felstavat material aldrig tyst räknas som koppar.
 *
 * @param {string} material
 * @returns {string} materialnamnet som det står i IACS-tabellen
 */
export function normalizeMaterial(material) {
    const key = String(material).trim().toLowerCase();
    const normalized = MATERIAL_ALIASES[key] ?? key;

    if (!(normalized in IACS_PERCENT)) {
        throw new RangeError(
            `Okänt material: ${material}. Stöds: ${supportedMaterials.join(", ")}`,
        );
    }

    return normalized;
}

/**
 * Beräkna resistivitet hos olika material
 * @param {string} material
 * @returns resistivitet i Ω·m
 */
export function calculateResistivity(material) {
    const iacsPercent = IACS_PERCENT[normalizeMaterial(material)];

    // Dividera med procentandelen (som decimal) eftersom
    // bättre ledningsförmåga = lägre resistivitet
    return baseResistivity / (iacsPercent / 100);
}
