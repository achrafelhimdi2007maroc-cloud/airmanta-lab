import { describe, expect, it } from 'vitest';
import {
  compareAlimenterVariants,
  compareConvertirVariants,
  compareDistribuerVariants,
  compareDodMargins,
  compareThermalJouleScenarios,
  compareTransmettreVariants,
  evaluateAirManta,
  simulateMission,
} from './airMantaPhysics';
import { DESIGN_PRESETS } from './presets';

function getPreset(id: string) {
  const found = DESIGN_PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`Preset ${id} not found`);
  return found.design;
}

describe('AirMantaLab first-principles physics & 4-block Chaîne d’Énergie', () => {
  it('matches verified CATIA V5 Prototype 1 non-flying baseline (~3980 g, 0 L sealed)', () => {
    const p1 = getPreset('p1_catia');
    const m = evaluateAirManta(p1);

    expect(m.effectiveSealedVolumeL).toBe(0);
    expect(m.totalMassG).toBeCloseTo(3980.4, 0);
    expect(m.netBuoyancyG).toBeLessThan(-3900);
    expect(m.status.level).toBe('bad');
    // 2212 at 3.14:1 runs at ~3.7% no-load speed -> heavy Joule loss
    expect(m.motorSpeedRatioPct).toBeLessThan(6);
    expect(m.totalJouleLossW).toBeGreaterThan(8);
  });

  it('matches verified CATIA V5 Prototype 2-B indoor positive buoyancy (650.4 L, 580.8 g CAD / 615.9 g real)', () => {
    const p2Real = getPreset('p2_optimal');
    const mReal = evaluateAirManta(p2Real);
    const mCad = evaluateAirManta({
      ...p2Real,
      structure: { ...p2Real.structure, includeBuildProvision: false },
    });

    expect(mReal.effectiveSealedVolumeL).toBeCloseTo(650.4, 0);
    expect(mReal.grossLiftG).toBeCloseTo(637.5, 0);
    expect(mCad.airframeMassG).toBeCloseTo(411.6, 0);
    expect(mCad.totalMassG).toBeCloseTo(580.8, 0);
    expect(mReal.totalMassG).toBeCloseTo(615.9, 0);
    expect(mReal.netBuoyancyG).toBeGreaterThan(15);
    expect(mReal.pendulumArmMm).toBeGreaterThan(250);
    expect(mReal.wingEnvelopeClearanceMm).toBeGreaterThan(35);
    expect(mReal.status.level).toBe('good');
    expect(mReal.runtimeMin).toBeGreaterThan(28);
    expect(mReal.runtimeMin).toBeLessThan(55);
  });

  it('enforces the 80% LiPo DoD margin in Bloc 1 Alimenter and flags violations above 80%', () => {
    const p2 = getPreset('p2_optimal');
    const m80 = evaluateAirManta({ ...p2, alimenter: { ...p2.alimenter, dodLimitPct: 80 } });
    const m60 = evaluateAirManta({ ...p2, alimenter: { ...p2.alimenter, dodLimitPct: 60 } });
    const m95 = evaluateAirManta({ ...p2, alimenter: { ...p2.alimenter, dodLimitPct: 95 } });

    expect(m80.dodViolation).toBe(false);
    expect(m95.dodViolation).toBe(true);
    expect(m60.usableBatteryWh).toBeLessThan(m80.usableBatteryWh);
    expect(m80.runtimeMin).toBeGreaterThan(m60.runtimeMin);

    const curve = compareDodMargins(p2);
    expect(curve).toHaveLength(8);
    expect(curve.find((c) => c.dodLimitPct === 80)?.safe).toBe(true);
    expect(curve.find((c) => c.dodLimitPct === 85)?.safe).toBe(false);
  });

  it('compares motorized vs unmotorized (Bloc 3 Convertir & Bloc 4 Transmettre)', () => {
    const p2 = getPreset('p2_optimal');
    const noMotor = getPreset('p2_no_motor');
    const mMotor = evaluateAirManta(p2);
    const mNoMotor = evaluateAirManta(noMotor);

    expect(mNoMotor.hasMotor).toBe(false);
    expect(mNoMotor.totalMassG).toBeLessThan(mMotor.totalMassG - 80);
    expect(mNoMotor.netBuoyancyG).toBeGreaterThan(mMotor.netBuoyancyG + 80);
    expect(mNoMotor.totalJouleLossW).toBeLessThan(mMotor.totalJouleLossW);
    expect(mNoMotor.cruiseSpeedMs).toBe(0);
    expect(mNoMotor.netGroundSpeedMs).toBeLessThan(0); // drifts with draft
    expect(mMotor.netGroundSpeedMs).toBeGreaterThan(0); // overcomes indoor draft
  });

  it('models Joule heating impact on helium ΔT, ΔP, permeation, and post-cooling pressure conservation', () => {
    const p2 = getPreset('p2_optimal');
    const p2Heater = getPreset('p2_joule_heater');

    const resNormal = simulateMission(p2);
    const resHeater = simulateMission(p2Heater);

    expect(resHeater.metrics.heatToEnvelopeW).toBeGreaterThan(resNormal.metrics.heatToEnvelopeW * 10);
    expect(resHeater.sim.peakTempC).toBeGreaterThan(resNormal.sim.peakTempC + 0.3);
    expect(resHeater.sim.peakOverpressurePa).toBeGreaterThan(resNormal.sim.peakOverpressurePa + 50);
    expect(resHeater.metrics.permeationRatePctPerDay).toBeGreaterThan(resNormal.metrics.permeationRatePctPerDay);
    expect(resHeater.metrics.runtimeMin).toBeLessThan(resNormal.metrics.runtimeMin * 0.4);
    expect(resHeater.metrics.scores.sobriete).toBeLessThan(resNormal.metrics.scores.sobriete);
  });

  it('produces finite, bounded comparative matrices for all 4 Chaîne d’Énergie blocks', () => {
    const p2 = getPreset('p2_optimal');
    const alim = compareAlimenterVariants(p2);
    const dist = compareDistribuerVariants(p2);
    const conv = compareConvertirVariants(p2);
    const trans = compareTransmettreVariants(p2);
    const therm = compareThermalJouleScenarios(p2);

    expect(alim.length).toBe(7);
    expect(dist.length).toBe(5);
    expect(conv.length).toBe(5);
    expect(trans.length).toBe(5);
    expect(therm.length).toBe(5);

    // LDO distribution wastes more Joule heat than FOC Buck
    const ldo = dist.find((d) => d.id === 'esc_30a_ldo_p1')!;
    const foc = dist.find((d) => d.id === 'esc_foc_bec')!;
    expect(ldo.metrics.blocks[1].jouleLossW).toBeGreaterThan(foc.metrics.blocks[1].jouleLossW);

    for (const row of [...alim, ...dist, ...conv, ...trans]) {
      expect(Number.isFinite(row.metrics.totalMassG)).toBe(true);
      expect(Number.isFinite(row.metrics.totalJouleLossW)).toBe(true);
      expect(Number.isFinite(row.metrics.pressureRetention24hPct)).toBe(true);
    }
  });

  it('supports the 3 selectable 3D Air Manta body shapes including CATIA integrated silhouette', () => {
    const mantaCatia = getPreset('p2_manta_catia');
    const p2Cabane = getPreset('p2_optimal');

    const mManta = evaluateAirManta(mantaCatia);
    const mCabane = evaluateAirManta(p2Cabane);

    expect(mantaCatia.envelope.bodyShape).toBe('manta_catia_integrated');
    expect(mManta.netBuoyancyG).toBeGreaterThan(10);
    // Integrated manta hull has lower drag -> higher cruise speed than suspended cabane blimp
    expect(mManta.cruiseSpeedMs).toBeGreaterThan(mCabane.cruiseSpeedMs);
  });
});
