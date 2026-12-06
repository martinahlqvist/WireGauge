/**
 * Tolkar ett tal från användarinmatning. Både punkt och komma godtas som
 * decimaltecken ("0,1" och "0.1" ger 0.1). Ogiltiga värden ger ett fel i
 * stället för ett tyst standardvärde, eftersom ett felaktigt antagande kan
 * leda till en underdimensionerad kabel.
 *
 * @param {number|string} value - värdet som ska tolkas
 * @param {string} name - namnet på parametern, används i felmeddelandet
 * @param {{allowZero?: boolean}} [options]
 * @returns {number}
 */
export function parsePositiveNumber(value, name, { allowZero = false } = {}) {
    const number =
        typeof value === "string"
            ? Number(value.trim().replace(",", "."))
            : value;

    if (
        typeof number !== "number" ||
        (typeof value === "string" && value.trim() === "") ||
        !Number.isFinite(number)
    ) {
        throw new TypeError(`${name} måste vara ett tal, fick: ${value}`);
    }

    if (number < 0 || (!allowZero && number === 0)) {
        throw new RangeError(
            `${name} måste vara större än ${allowZero ? "eller lika med " : ""}0, fick: ${value}`,
        );
    }

    return number;
}
