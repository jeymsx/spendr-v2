import { describe, expect, it } from 'vitest'

import { digitsForWords } from './numberWords'

describe('amounts said as words', () => {
  it.each([
    ['grab two fifty, kape one eighty, gcash', 'grab 250, kape 180, gcash'],
    ['grab two hundred fifty', 'grab 250'],
    ['grab two hundred and fifty', 'grab 250'],
    ['hotel two thousand four hundred fifty', 'hotel 2450'],
    ['hotel 2 thousand', 'hotel 2000'],
    ['rent twelve thousand', 'rent 12000'],
    ['shoes fifteen hundred', 'shoes 1500'],
    ['shoes twelve fifty', 'shoes 1250'],
    ['jeep twenty-five', 'jeep 25'],
    ['kape two fifty five', 'kape 255'],
    ['taho bente', 'taho 20'],
    ['jeep bente singko', 'jeep 25'],
    ['load singkwenta', 'load 50'],
    ['ulam sisenta', 'ulam 60'],
    ['grab dalawang daan', 'grab 200'],
    ['grab dalawang daan at limampu', 'grab 250'],
    ['gamot apat na raan', 'gamot 400'],
    ['bigas isang libo dalawang daan', 'bigas 1200'],
    ['dos siyentos singkwenta kape', '250 kape'],
    ['sapatos dos mil', 'sapatos 2000'],
    ['sandaan kay ana', '100 kay ana'],
    ['tubig kinse tapos jeep trese', 'tubig 15 tapos jeep 13'],
    // Each its own
    ['kape fifty at grab one eighty', 'kape 50 at grab 180'],
    ['kape fifty, sixty', 'kape 50, 60'],
    // Already digits, or not amounts
    ['grab 250, kape 180', 'grab 250, kape 180'],
    ['one coffee 120', 'one coffee 120'],
    ['dinner for two 900', 'dinner for two 900'],
    ['3-in-1 coffee twelve', '3-in-1 coffee 12'],
    ['7-Eleven fifty', '7-Eleven 50'],
    ['seven eleven fifty five', '7-Eleven 55'],
    ['mang tomas', 'mang tomas'],
    ['', ''],
  ])('%s', (said, digits) => {
    expect(digitsForWords(said)).toBe(digits)
  })
})
