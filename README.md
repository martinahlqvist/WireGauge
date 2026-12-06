# WireGauge ⚡

> [!CAUTION]
> **Lita inte på resultaten. Rådfråga alltid en behörig elektriker.** 🔥
>
> WireGauge är ett hobbyprojekt och ger bara en ungefärlig uppskattning.
> Beräkningarna är förenklade och tar inte hänsyn till bland annat:
>
> - **säkringar** – varje kabel måste skyddas av en säkring som inte är större än kabelns strömkapacitet
> - omgivningstemperatur, t.ex. i motorrum, och annan nedsättning av strömkapaciteten
> - kabeltyp, isolering, förläggning och gällande föreskrifter och standarder
>
> Ange alltid rätt **systemspänning** och kontrollera om spänningsfallet anges
> i volt (`maxVoltageDrop`) eller procent (`maxVoltageDropPercent`).
>
> **Do not trust these results. Always consult a qualified electrician.**
> WireGauge is a hobby project that only gives a rough estimate and does not
> account for fuse sizing, temperature derating, cable type, installation
> method or applicable regulations.

Ett lättviktigt JavaScript-bibliotek för att beräkna kabelarea baserat på spänningsfall, strömstyrka och materialegenskaper.

## Funktioner

**Resistivitetsberäkning:** Stöd för koppar, silver, guld och aluminium baserat på IACS-standarden.

**Värmetålighet:** Beräknar maximal strömstyrka för kablar enligt en förenklad IEC-modell för PVC-kablar.

**Dimensionering:** Rekommenderar standardiserade kabelmått (t.ex. 1.5, 2.5, 4 mm²) genom att väga samman spänningsfall och värmeutveckling. När ingen enskild kabel räcker föreslås parallella kablar, t.ex. 2×150 mm².

**Försiktiga val:** Vid tveksamhet avrundas alltid till grövre kabel, och ogiltig inmatning ger ett fel i stället för ett gissat svar.

## Användning

```js
import { minimumWireSizeFormula } from "./src/resources/minimumWireSizeFormula.mjs";

const result = minimumWireSizeFormula({
    amps: 10, // ström i ampere
    length: 5, // kabellängd i meter, enkel väg
    systemVoltage: 12, // systemspänning i volt
    maxVoltageDropPercent: 3, // valfritt, standard 3 %
    // eller maxVoltageDrop: 0.36 (volt), men inte båda
    duty: "continuous", // eller "intermittent", t.ex. bogpropeller
    material: "copper", // copper, aluminium, silver eller gold
});

result.label; // "6 mm²"
result.voltageDrop; // beräknat spänningsfall i volt med vald kabel
result.voltageDropPercent; // samma i procent
```

Ogiltig inmatning, t.ex. ett okänt material eller ett spänningsfall över 10 %,
ger ett `TypeError` eller `RangeError` med ett felmeddelande på svenska.

## Utveckling

```bash
npm install
npm test
```
