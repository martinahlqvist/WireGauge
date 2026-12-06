import { expect, test } from "vitest";
import { calculateResistivity } from "./calculateResistivity.mjs";

test("Copper resistivity", () => {
    expect(calculateResistivity("copper")).toBe(1.7241e-8);
});

test("Silver resistivity", () => {
    expect(calculateResistivity("silver")).toBe(1.6419999999999997e-8);
});

test("Aluminium accepterar även amerikansk stavning", () => {
    expect(calculateResistivity("aluminum")).toBe(
        calculateResistivity("aluminium"),
    );
    expect(calculateResistivity(" Aluminium ")).toBe(
        calculateResistivity("aluminium"),
    );
});

test("Okänt material ger fel i stället för koppar", () => {
    expect(() => calculateResistivity("koppar")).toThrow(RangeError);
    expect(() => calculateResistivity(undefined)).toThrow(RangeError);
});
