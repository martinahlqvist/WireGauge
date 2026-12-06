import { expect, test } from "vitest";
import {
    minimumWireSizeFormula,
    INTERMITTENT_CURRENT_FACTOR,
    DEFAULT_VOLTAGE_DROP_PERCENT,
} from "./minimumWireSizeFormula.mjs";
import { getMaxCurrentForArea } from "./getMaxCurrentForArea.mjs";

/**
 * Exemplen från Sutars lathund gäller 12 V-system med spänningsfall i volt
 */
const sutars = (amps, length, maxVoltageDrop, duty) =>
    minimumWireSizeFormula({
        amps,
        length,
        systemVoltage: 12,
        maxVoltageDrop,
        duty,
    }).recommended;

// prettier-ignore
test("Laddkretsen", () => {
    const A = 50;
    const drop = 0.1;
    expect(sutars(A, 1.5, drop)).toBe(35);
    expect(sutars(A, 2.5, drop)).toBe(50);
    expect(sutars(A, 3.5, drop)).toBe(70);
    expect(sutars(A, 4.5, drop)).toBe(95);
    expect(sutars(A, 5.5, drop)).toBe(120);
});

// prettier-ignore
test("Bogpropeller eller ankarvinsch (intermittent)", () => {
    const A = 250;
    const drop = 1;
    expect(sutars(A, 2.5, drop, "intermittent")).toBe(25);
    expect(sutars(A, 3.5, drop, "intermittent")).toBe(35);
    expect(sutars(A, 4.5, drop, "intermittent")).toBe(50);
    expect(sutars(A, 5.5, drop, "intermittent")).toBe(70);
});

// prettier-ignore
test("Lanternor i mast", () => {
    const A = 2;
    const drop = 0.5;
    // Lathunden säger 2.5 mm² för 18 m, men även Sutars egen formel ger 4 mm²
    expect(sutars(A, 18, drop)).toBe(4);
    expect(sutars(A, 20, drop)).toBe(4);
    expect(sutars(A, 25, drop)).toBe(4);
});

// prettier-ignore
test("Matning till elcentral", () => {
    const A = 50;
    // Lathunden säger 1 V, men dess värden stämmer bara med 0.5 V
    const drop = 0.5;
    expect(sutars(A, 2.5, drop)).toBe(10);
    expect(sutars(A, 3.5, drop)).toBe(16);
    expect(sutars(A, 4.5, drop)).toBe(25);
    expect(sutars(A, 5.5, drop)).toBe(25);
    expect(sutars(A, 6.5, drop)).toBe(25);
    expect(sutars(A, 7.5, drop)).toBe(35);
    expect(sutars(A, 8.5, drop)).toBe(35);
});

// prettier-ignore
test("Solpanel eller laddare", () => {
    const A = 4;
    const drop = 0.1; // V
    expect(sutars(A, 2.5, drop)).toBe(4);
    expect(sutars(A, 3.5, drop)).toBe(6);
    expect(sutars(A, 4.5, drop)).toBe(10);
    expect(sutars(A, 5.5, drop)).toBe(10);
    expect(sutars(A, 6.5, drop)).toBe(10);
    expect(sutars(A, 8.5, drop)).toBe(16);
});

test("Spänningsfall i procent ger samma resultat som motsvarande volt", () => {
    const percent = minimumWireSizeFormula({
        amps: 10,
        length: 5,
        systemVoltage: 12,
        maxVoltageDropPercent: 3,
    });
    const volt = minimumWireSizeFormula({
        amps: 10,
        length: 5,
        systemVoltage: 12,
        maxVoltageDrop: 0.36,
    });
    expect(percent.recommended).toBe(volt.recommended);
    expect(percent.maxVoltageDrop).toBe(0.36);
    expect(volt.maxVoltageDropPercent).toBe(3);
});

test("Standard är 3 % av systemspänningen", () => {
    expect(DEFAULT_VOLTAGE_DROP_PERCENT).toBe(3);
    const result = minimumWireSizeFormula({
        amps: 10,
        length: 5,
        systemVoltage: 24,
    });
    expect(result.maxVoltageDropPercent).toBe(3);
    expect(result.maxVoltageDrop).toBe(0.72);
});

test("Samma procent ger klenare kabel vid högre systemspänning", () => {
    const at12 = minimumWireSizeFormula({
        amps: 10,
        length: 5,
        systemVoltage: 12,
    });
    const at24 = minimumWireSizeFormula({
        amps: 10,
        length: 5,
        systemVoltage: 24,
    });
    expect(at24.recommended).toBeLessThan(at12.recommended);
});

test("Procent angivet som volt upptäcks", () => {
    // 3 V i ett 12 V-system är 25 %, nästan säkert menat som 3 %
    expect(() =>
        minimumWireSizeFormula({
            amps: 10,
            length: 5,
            systemVoltage: 12,
            maxVoltageDrop: 3,
        }),
    ).toThrow(/procent som volt/);
});

test("Resultatet visar beräknat spänningsfall med vald kabel", () => {
    const result = minimumWireSizeFormula({
        amps: 10,
        length: 5,
        systemVoltage: 12,
    });
    expect(result.voltageDrop).toBeGreaterThan(0);
    expect(result.voltageDrop).toBeLessThanOrEqual(result.maxVoltageDrop);
    expect(result.voltageDropPercent).toBeLessThanOrEqual(3);
});

test("Parallella kablar när en enskild kabel inte räcker", () => {
    // Sutars exempel: 750 A, 17 m total kabel, 1 V → 229.5 mm² (2×120 hos Sutars)
    const result = minimumWireSizeFormula({
        amps: 750,
        length: 8.5,
        systemVoltage: 12,
        maxVoltageDrop: 1,
        duty: "intermittent",
    });
    expect(result.cables).toBe(2);
    expect(result.recommended).toBe(150);
    expect(result.label).toBe("2×150 mm²");
    expect(result.voltageDrop).toBeLessThanOrEqual(1);
});

test("En enskild kabel föredras när den räcker", () => {
    const result = minimumWireSizeFormula({
        amps: 50,
        length: 1.5,
        systemVoltage: 12,
        maxVoltageDrop: 0.1,
    });
    expect(result.cables).toBe(1);
    expect(result.recommended).toBe(35);
    expect(result.label).toBe("35 mm²");
});

test("Parallella kablar vid hög kontinuerlig ström", () => {
    // 500 A kontinuerligt klarar ingen enskild kabel (240 mm² ≈ 415 A),
    // två buntade kablar delar på strömmen
    const result = minimumWireSizeFormula({
        amps: 500,
        length: 1,
        systemVoltage: 12,
        maxVoltageDrop: 1,
    });
    expect(result.cables).toBe(2);
    expect(500 / 2).toBeLessThanOrEqual(
        getMaxCurrentForArea(result.recommended, true),
    );
});

test("Size out of range när inte ens max antal parallella räcker", () => {
    const result = minimumWireSizeFormula({
        amps: 2000,
        length: 10,
        systemVoltage: 12,
        maxVoltageDrop: 0.1,
        duty: "intermittent",
    });
    expect(result.recommended).toBe("Size out of range");
    expect(result.cables).toBe(0);
    expect(result.voltageDrop).toBe(null);
});

test("maxParallel = 1 stänger av parallella kablar", () => {
    const result = minimumWireSizeFormula({
        amps: 750,
        length: 8.5,
        systemVoltage: 12,
        maxVoltageDrop: 1,
        duty: "intermittent",
        maxParallel: 1,
    });
    expect(result.recommended).toBe("Size out of range");
});

test("Decimalkomma tolkas som decimaltecken", () => {
    const withComma = minimumWireSizeFormula({
        amps: "50",
        length: "2,5",
        systemVoltage: "12",
        maxVoltageDrop: "0,1",
    });
    expect(withComma.recommended).toBe(50);
    expect(
        minimumWireSizeFormula({
            amps: 10,
            length: 5,
            systemVoltage: 12,
            maxVoltageDropPercent: "2,5",
        }).maxVoltageDropPercent,
    ).toBe(2.5);
});

test("Ogiltig inmatning ger fel i stället för ett svar", () => {
    const valid = { amps: 50, length: 2, systemVoltage: 12 };
    const call = (overrides) => () =>
        minimumWireSizeFormula({ ...valid, ...overrides });

    expect(call({})).not.toThrow();
    expect(call({ maxVoltageDrop: "abc" })).toThrow(TypeError);
    expect(call({ maxVoltageDrop: 0 })).toThrow(RangeError);
    expect(call({ maxVoltageDropPercent: -3 })).toThrow(RangeError);
    expect(call({ maxVoltageDropPercent: 20 })).toThrow(RangeError);
    expect(call({ maxVoltageDrop: 0.3, maxVoltageDropPercent: 3 })).toThrow(
        TypeError,
    );
    expect(call({ amps: -50 })).toThrow(RangeError);
    expect(call({ amps: NaN })).toThrow(TypeError);
    expect(call({ amps: undefined })).toThrow(TypeError);
    expect(call({ length: 0 })).toThrow(RangeError);
    expect(call({ systemVoltage: undefined })).toThrow(TypeError);
    expect(call({ systemVoltage: 0 })).toThrow(RangeError);
    expect(call({ duty: "kort" })).toThrow(RangeError);
    expect(call({ material: "koppar" })).toThrow(RangeError);
    expect(call({ maxParallel: 0 })).toThrow(RangeError);
});

test("Det gamla anropet med positionsparametrar ger fel", () => {
    expect(() => minimumWireSizeFormula(50, 2.5, 0.1)).toThrow(TypeError);
    expect(() => minimumWireSizeFormula()).toThrow(TypeError);
});

test("Intermittent drift har en övre gräns för strömmen", () => {
    // Utan gräns skulle bara spänningsfallet avgöra: 300 A på 0.5 m ger då 6 mm²
    const result = minimumWireSizeFormula({
        amps: 300,
        length: 0.5,
        systemVoltage: 12,
        maxVoltageDrop: 1,
        duty: "intermittent",
    });
    expect(result.recommended).toBeGreaterThanOrEqual(35);
    expect(300).toBeLessThanOrEqual(
        getMaxCurrentForArea(result.recommended) * INTERMITTENT_CURRENT_FACTOR,
    );
});

test("Aluminium kräver grövre kabel än koppar", () => {
    const options = {
        amps: 50,
        length: 2.5,
        systemVoltage: 12,
        maxVoltageDrop: 0.1,
    };
    const copper = minimumWireSizeFormula(options);
    const aluminium = minimumWireSizeFormula({
        ...options,
        material: "aluminum",
    });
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
