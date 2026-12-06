import { expect, test } from "vitest";
import {
    minimumWireSizeFormula,
    INTERMITTENT_CURRENT_FACTOR,
} from "./minimumWireSizeFormula.mjs";
import { getMaxCurrentForArea } from "./getMaxCurrentForArea.mjs";

// prettier-ignore
test("Laddkretsen", () => {
    const A = 50;
    const drop = 0.1;
    expect(minimumWireSizeFormula(A, 1.5, drop).recommended).toBe(35);
    expect(minimumWireSizeFormula(A, 2.5, drop).recommended).toBe(50);
    expect(minimumWireSizeFormula(A, 3.5, drop).recommended).toBe(70);
    expect(minimumWireSizeFormula(A, 4.5, drop).recommended).toBe(95);
    expect(minimumWireSizeFormula(A, 5.5, drop).recommended).toBe(120);
});

// prettier-ignore
test("Bogpropeller eller ankarvinsch (intermittent)", () => {
    const A = 250;
    const drop = 1;
    expect(minimumWireSizeFormula(A, 2.5, drop, "intermittent").recommended).toBe(25);
    expect(minimumWireSizeFormula(A, 3.5, drop, "intermittent").recommended).toBe(35);
    expect(minimumWireSizeFormula(A, 4.5, drop, "intermittent").recommended).toBe(50);
    expect(minimumWireSizeFormula(A, 5.5, drop, "intermittent").recommended).toBe(70);
});

// prettier-ignore
test("Lanternor i mast", () => {
    const A = 2;
    const drop = 0.5;
    //expect(minimumWireSizeFormula(A, 18, drop).recommended).toBe(2.5);
    expect(minimumWireSizeFormula(A, 20, drop).recommended).toBe(4);
    expect(minimumWireSizeFormula(A, 25, drop).recommended).toBe(4);
});

// prettier-ignore
test("Matning till elcentral", () => {
    const A = 50;
    const drop = 0.5; // V
    expect(minimumWireSizeFormula(A, 2.5, drop).recommended).toBe(10);
    expect(minimumWireSizeFormula(A, 3.5, drop).recommended).toBe(16);
    expect(minimumWireSizeFormula(A, 4.5, drop).recommended).toBe(25);
    expect(minimumWireSizeFormula(A, 5.5, drop).recommended).toBe(25);
    expect(minimumWireSizeFormula(A, 6.5, drop).recommended).toBe(25);
    expect(minimumWireSizeFormula(A, 7.5, drop).recommended).toBe(35);
    expect(minimumWireSizeFormula(A, 8.5, drop).recommended).toBe(35);
});

// prettier-ignore
test("Solpanel eller laddare", () => {
    const A = 4;
    const drop = 0.1; // V
    expect(minimumWireSizeFormula(A, 2.5, drop).recommended).toBe(4);
    expect(minimumWireSizeFormula(A, 3.5, drop).recommended).toBe(6);
    expect(minimumWireSizeFormula(A, 4.5, drop).recommended).toBe(10);
    expect(minimumWireSizeFormula(A, 5.5, drop).recommended).toBe(10);
    expect(minimumWireSizeFormula(A, 6.5, drop).recommended).toBe(10);
    expect(minimumWireSizeFormula(A, 8.5, drop).recommended).toBe(16);
});

test("Parallella kablar när en enskild kabel inte räcker", () => {
    // Sutars exempel: 750 A, 17 m total kabel, 1 V → 229.5 mm² (2×120 hos Sutars)
    const result = minimumWireSizeFormula(750, 8.5, 1, "intermittent");
    expect(result.cables).toBe(2);
    expect(result.recommended).toBe(150);
    expect(result.label).toBe("2×150 mm²");
});

test("En enskild kabel föredras när den räcker", () => {
    const result = minimumWireSizeFormula(50, 1.5, 0.1);
    expect(result.cables).toBe(1);
    expect(result.recommended).toBe(35);
    expect(result.label).toBe("35 mm²");
});

test("Parallella kablar vid hög kontinuerlig ström", () => {
    // 500 A kontinuerligt klarar ingen enskild kabel (240 mm² ≈ 415 A),
    // två buntade kablar delar på strömmen
    const result = minimumWireSizeFormula(500, 1, 1);
    expect(result.cables).toBe(2);
    expect(500 / 2).toBeLessThanOrEqual(
        getMaxCurrentForArea(result.recommended, true),
    );
});

test("Size out of range när inte ens max antal parallella räcker", () => {
    const result = minimumWireSizeFormula(2000, 10, 0.1, "intermittent");
    expect(result.recommended).toBe("Size out of range");
    expect(result.cables).toBe(0);
});

test("maxParallel = 1 stänger av parallella kablar", () => {
    const result = minimumWireSizeFormula(
        750,
        8.5,
        1,
        "intermittent",
        "copper",
        1,
    );
    expect(result.recommended).toBe("Size out of range");
});

test("Decimalkomma tolkas som decimaltecken", () => {
    expect(minimumWireSizeFormula("50", "2,5", "0,1").recommended).toBe(50);
    expect(minimumWireSizeFormula(50, 2.5, "0,1").recommended).toBe(
        minimumWireSizeFormula(50, 2.5, 0.1).recommended,
    );
});

test("Ogiltig inmatning ger fel i stället för ett svar", () => {
    expect(() => minimumWireSizeFormula(50, 2.5, "abc")).toThrow(TypeError);
    expect(() => minimumWireSizeFormula(50, 2.5, 0)).toThrow(RangeError);
    expect(() => minimumWireSizeFormula(-50, 2, 0.1)).toThrow(RangeError);
    expect(() => minimumWireSizeFormula(50, 0, 0.1)).toThrow(RangeError);
    expect(() => minimumWireSizeFormula(NaN, 2, 0.1)).toThrow(TypeError);
    expect(() => minimumWireSizeFormula(50, 2, 0.1, "kort")).toThrow(
        RangeError,
    );
    expect(() =>
        minimumWireSizeFormula(50, 2, 0.1, undefined, "koppar"),
    ).toThrow(RangeError);
    expect(() =>
        minimumWireSizeFormula(50, 2, 0.1, undefined, undefined, 0),
    ).toThrow(RangeError);
});

test("Utelämnat spänningsfall ger standardvärdet 0.3 V", () => {
    expect(minimumWireSizeFormula(10, 5).recommended).toBe(
        minimumWireSizeFormula(10, 5, 0.3).recommended,
    );
});

test("Intermittent drift har en övre gräns för strömmen", () => {
    // Utan gräns skulle bara spänningsfallet avgöra: 300 A på 0.5 m ger då 6 mm²
    const result = minimumWireSizeFormula(300, 0.5, 1, "intermittent");
    expect(result.recommended).toBeGreaterThanOrEqual(35);
    expect(300).toBeLessThanOrEqual(
        getMaxCurrentForArea(result.recommended) * INTERMITTENT_CURRENT_FACTOR,
    );
});

test("Aluminium kräver grövre kabel än koppar", () => {
    const copper = minimumWireSizeFormula(50, 2.5, 0.1);
    const aluminium = minimumWireSizeFormula(50, 2.5, 0.1, undefined, "aluminum");
    expect(aluminium.recommended).toBeGreaterThan(copper.recommended);
});

// https://www.insulatedcables.co.in/electrical-cable-size-calculator.html

// prettier-ignore

// Exempel från https://sutars.com/support/kabeldimensionering/lathund-for-kabeldimensionering/

/*
Laddkretsen
Generator 50 A till batteribanken. Mellan batterierna kan en klenare kabel användas. 
Beräknat på max 0,1V drop

Avstånd (m) Total Kabellängd (m)	Kabelarea (mm²)
1.5	        3	                    35
2.5	        5	                    50
3.5	        7                   	70
4.5	        9                   	95
5.5	        11                  	120


Bogpropeller eller ankarvinsch
Mellan propeller / vinsch och batteri. Denna gäller även för större startmotorer. 3,5hk = 2500 w ≈ 250 .
Beräknat på max 1V drop

Avstånd (m)	Total Kabellängd (m)	Kabelarea (mm²)
2.5	        5                   	25
3.5	        7                   	35
4.5	        9                      	50
5.5	        11                  	70
6.5	        13                  	95
7.5	        15                  	120


Lanternor i mast
25 W = 2 A
Beräknat på max 0,5V drop

Avstånd (m)	Total Kabellängd (m)	Kabelarea (mm²)
18	        36	                    2,5
20	        40	                    4
25	        50	                    4


Matning till elcentral
Mellan batteri och elcentral.
500 W = 50 A
Beräknat på max 1V drop

Avstånd (m)	Total Kabellängd (m)	Kabelarea (mm²)
2.5	        5                   	10
3.5	        7                   	16
4.5	        9                   	25
5.5	        11                  	25
6.5	        13                  	25
7.5	        15                  	35
8.5	        17                  	35

*/
