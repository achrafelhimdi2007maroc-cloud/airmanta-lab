import {
  BATTERY_CATALOG,
  BODY_SHAPES,
  CONVERTER_CATALOG,
  DISTRIBUTION_CATALOG,
  ENVELOPE_FILMS,
  LUBRICATION_MODES,
  TAIL_ACTUATORS,
  TRANSMISSION_CATALOG,
  WIRE_GAUGES,
} from './presets';
import type {
  AirMantaDesign,
  AirMantaMetrics,
  BatteryId,
  BlockPowerMetrics,
  ConverterId,
  DiagnosticStatus,
  DistributionTopologyId,
  EngineeringScores,
  MassItem,
  MissionSample,
  MissionSimResult,
  MissionWhatIf,
  TransmissionId,
} from '../types/airmanta';

const G = 9.80665;
const R_U = 8.3144626;
const M_AIR = 0.0289654; // kg/mol
const M_H2O = 0.01801528; // kg/mol
const M_HE = 0.004002602; // kg/mol
const SIGMA_SB = 5.670374419e-8;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeAirDensity(tempC: number, pressureHpa: number, humidityPct: number): number {
  const pAtm = pressureHpa * 100;
  const tK = tempC + 273.15;
  const pSat = 610.78 * Math.exp((17.27 * tempC) / (tempC + 237.3));
  const pv = clamp(humidityPct / 100, 0, 1) * pSat;
  return ((pAtm - pv) * M_AIR + pv * M_H2O) / (R_U * tK);
}

export function computeHeliumMixDensity(
  tempC: number,
  pressureHpa: number,
  overpressurePa: number,
  purityPct: number
): number {
  const pGas = pressureHpa * 100 + Math.max(0, overpressurePa);
  const tK = tempC + 273.15;
  const yHe = clamp(purityPct / 100, 0.5, 1.0);
  const mMix = yHe * M_HE + (1 - yHe) * M_AIR;
  return (pGas * mMix) / (R_U * tK);
}

export function computeEllipsoidSurfaceM2(lM: number, wM: number, hM: number): number {
  const a = Math.max(0.05, lM / 2);
  const b = Math.max(0.05, wM / 2);
  const c = Math.max(0.05, hM / 2);
  const p = 1.6075;
  return 4 * Math.PI * Math.pow((Math.pow(a * b, p) + Math.pow(a * c, p) + Math.pow(b * c, p)) / 3, 1 / p);
}

/**
 * Exact quadratic solution for elastic envelope internal overpressure deltaP (Pa)
 * given moles fraction nFrac = n/n0, temperature ratio tRatio = T/T0,
 * ambient pressure pAtm, initial overpressure dp0, and membrane compliance cMem (1/Pa).
 */
export function solveElasticOverpressurePa(
  pAtm: number,
  dp0: number,
  nFrac: number,
  tRatio: number,
  cMem: number
): number {
  const rhs = (pAtm + dp0) * (1 + cMem * dp0) * nFrac * tRatio;
  // (pAtm + dp) * (1 + cMem * dp) = rhs
  // cMem * dp^2 + (1 + cMem * pAtm) * dp + (pAtm - rhs) = 0
  if (cMem <= 1e-12) {
    return rhs - pAtm;
  }
  const B = 1 + cMem * pAtm;
  const C = pAtm - rhs;
  const disc = Math.max(0, B * B - 4 * cMem * C);
  return (-B + Math.sqrt(disc)) / (2 * cMem);
}

/**
 * Arrhenius + Fick daily helium permeation loss rate (%/24h) scaled by
 * surface/volume ratio, temperature T_He (K), and overpressure deltaP (Pa).
 */
export function computePermeationPctPerDay(
  filmBasePctDay: number,
  activationEnergyJmol: number,
  tempHeC: number,
  overpressurePa: number,
  surfaceM2: number,
  volumeM3: number,
  sealed: boolean
): number {
  if (!sealed || volumeM3 <= 1e-4) return 100;
  const tK = tempHeC + 273.15;
  const tRef = 293.15;
  const arrhenius = Math.exp((-activationEnergyJmol / R_U) * (1 / tK - 1 / tRef));
  const dpFactor = Math.max(0.15, Math.max(0, overpressurePa) / 200);
  // Reference S/V for P2-B (4.77 / 0.6504 = 7.33 m^-1)
  const svRatio = surfaceM2 / volumeM3 / 7.334;
  return clamp(filmBasePctDay * arrhenius * dpFactor * svRatio, 0.05, 100);
}

export function evaluateAirManta(design: AirMantaDesign): AirMantaMetrics {
  const bodyShapeSpec = BODY_SHAPES[design.envelope.bodyShape ?? 'p2_lenticular_cabane'];
  const film = ENVELOPE_FILMS[design.envelope.filmId];
  const batt = BATTERY_CATALOG[design.alimenter.batteryId];
  const dist = DISTRIBUTION_CATALOG[design.distribuer.topologyId];
  const wire = WIRE_GAUGES[design.distribuer.wireGauge];
  const conv = CONVERTER_CATALOG[design.convertir.converterId];
  const tailAct = TAIL_ACTUATORS[design.convertir.tailActuators];
  const trans = TRANSMISSION_CATALOG[design.transmettre.transmissionId];
  const lub = LUBRICATION_MODES[design.transmettre.lubrication];

  const isP1 = design.structure.prototypeBase === 'p1_catia';
  const prov = design.structure.includeBuildProvision;

  // 1. Envelope geometry & mass
  const lM = design.envelope.lengthMm / 1000;
  const wM = design.envelope.widthMm / 1000;
  const hM = design.envelope.heightMm / 1000;

  let volumeL: number;
  let envelopeSurfaceM2: number;
  let frontalAreaM2: number;
  let envelopeMassG: number;

  if (film.isRigidOpen) {
    // Prototype 1 CATIA rigid fairing AR_01_02: 17.94 L internal cavity if closed, 875.87 g shell
    const scaleVol = (lM * wM * hM) / (0.62 * 0.276 * 0.176);
    volumeL = 17.94 * scaleVol;
    envelopeSurfaceM2 = 0.7338 * Math.pow(scaleVol, 2 / 3);
    frontalAreaM2 = Math.max(0.03, (Math.PI / 4) * wM * hM);
    envelopeMassG = 875.87 * Math.pow(scaleVol, 2 / 3);
  } else {
    const volM3 = (Math.PI / 6) * lM * wM * hM * bodyShapeSpec.volumeFillFactor;
    volumeL = volM3 * 1000;
    envelopeSurfaceM2 = computeEllipsoidSurfaceM2(lM, wM, hM) * Math.pow(bodyShapeSpec.volumeFillFactor, 2 / 3);
    frontalAreaM2 = (Math.PI / 4) * wM * hM * (design.envelope.bodyShape === 'manta_catia_integrated' ? 0.88 : 1.0);
    const rawFilmG = envelopeSurfaceM2 * (film.thicknessUm * 1e-6) * film.densityKgM3 * 1000 + 0.4;
    envelopeMassG = rawFilmG + (prov ? film.weldProvisionG : 0);
  }

  const effectiveSealedVolumeL = design.envelope.sealed && !film.isRigidOpen ? volumeL : 0;

  // 2. Passive Airframe Mass (excluding the 4 energy chain blocks)
  const spanScale = design.structure.wingspanMm / 1500;
  let frameCabaneG: number;
  let sparsG: number;
  let membraneG: number;
  let ribsCollarsG: number;
  let tailStructureG: number;

  if (isP1) {
    // Exact Prototype 1 CATIA measurements (AR_01_Core + AR_02/03 + AR_04 + AR_05 + AR_11)
    frameCabaneG = 1627.13;
    sparsG = 173.14 * spanScale + (prov ? 95.22 * spanScale : 0);
    membraneG = 517.98 * spanScale * spanScale + (prov ? 103.6 * spanScale * spanScale : 0);
    ribsCollarsG = 229.72 * spanScale;
    tailStructureG = 360.85;
  } else {
    // Exact Prototype 2 CATIA measurements (AR_01_01/03 + AR_02/03 + AR_04 + AR_05 + AR_11_01/02)
    frameCabaneG = 108.97 + (prov ? 4.0 : 0);
    sparsG = (63.88 + (prov ? 2.0 : 0)) * spanScale;
    membraneG = (18.84 + (prov ? 1.0 : 0)) * spanScale * spanScale;
    ribsCollarsG = 72.32 * spanScale;
    tailStructureG = 13.11; // Tail boom 4.62 + Depron surfaces 8.49
  }

  // 3. Individual Masses of the 4 Chaîne d'Énergie Blocks
  const mBloc1AlimenterG = batt.massCatiaG + (prov ? batt.massProvisionG : 0);
  const wireMassG =
    !prov || design.distribuer.topologyId === 'none_passive'
      ? 0
      : Math.max(0, (design.distribuer.wireLengthCm / 100) * wire.gPerMeterPair - (design.distribuer.wireGauge === 'awg22' && design.distribuer.wireLengthCm === 35 ? 3.22 : 0));
  const auxHeaterHardwareG = design.distribuer.auxHeaterW > 0 ? 4.5 + design.distribuer.auxHeaterW * 0.25 : 0;
  const mBloc2DistribuerG =
    dist.massCatiaG + (prov ? dist.massProvisionG : 0) + (design.distribuer.topologyId === 'none_passive' ? 0 : Math.max(0, wireMassG)) + auxHeaterHardwareG;
  const mBloc3ConvertirG =
    conv.massCatiaG +
    (prov ? conv.massProvisionG : 0) +
    tailAct.massCatiaG +
    (prov ? tailAct.massProvisionG : 0);
  const mBloc4TransmettreG = trans.massCatiaG + (prov ? trans.massProvisionG : 0);

  const passiveAirframeG = frameCabaneG + sparsG + membraneG + ribsCollarsG + tailStructureG;
  const airframeMassG =
    passiveAirframeG + mBloc1AlimenterG + mBloc2DistribuerG + mBloc3ConvertirG + mBloc4TransmettreG;
  const totalMassG = airframeMassG + envelopeMassG;

  // 4. Aerostatic Buoyancy
  const rhoAir = computeAirDensity(
    design.env.ambientTempC,
    design.env.pressureHpa,
    design.env.humidityPct
  );
  const rhoHe = computeHeliumMixDensity(
    design.env.ambientTempC,
    design.env.pressureHpa,
    design.envelope.initialOverpressurePa,
    design.env.heliumPurityPct
  );
  const specificLiftGL = Math.max(0, rhoAir - rhoHe); // kg/m3 === g/L
  const grossLiftG = specificLiftGL * effectiveSealedVolumeL;
  const netBuoyancyG = grossLiftG - totalMassG;
  const missingHeliumL =
    netBuoyancyG >= 0 || specificLiftGL <= 0.05 ? 0 : Math.abs(netBuoyancyG) / specificLiftGL;

  // 5. CG, CB & Pendular Stability
  const cbXMm = 300.0;
  const cbZMm = film.isRigidOpen
    ? -31.3
    : design.envelope.bodyShape === 'manta_catia_integrated'
      ? Math.max(45, design.envelope.cabaneHeightMm * 0.45)
      : design.envelope.bodyShape === 'hybrid_bionic_manta'
        ? Math.max(120, design.envelope.cabaneHeightMm * 0.65)
        : design.envelope.cabaneHeightMm;
  const airframeCgX = isP1 ? 346.4 : 306.27 + (mBloc1AlimenterG - 28.5) * -0.45 + (mBloc3ConvertirG - 37.2) * 0.25;
  const airframeCgZ = isP1 ? -20.3 : -10.4;
  const cgXMm = (airframeMassG * airframeCgX + envelopeMassG * cbXMm) / Math.max(1, totalMassG);
  const cgZMm = (airframeMassG * airframeCgZ + envelopeMassG * cbZMm) / Math.max(1, totalMassG);
  const pendulumArmMm = cbZMm - cgZMm;
  const longitudinalOffsetMm = cgXMm - cbXMm;
  const restoringMomentNmPerRad = (totalMassG / 1000) * G * (Math.max(0, pendulumArmMm) / 1000);

  // Wing clearance at top dead center (+flapAmplitudeDeg) at Y = 500 mm (from P2 geometry)
  const ampRad = (design.transmettre.flapAmplitudeDeg * Math.PI) / 180;
  const yCheck = 425 * spanScale; // distance from root pivot (75 mm) to Y=500 mm
  const zWingTopMm = yCheck * Math.sin(ampRad) + 20;
  const envBottomAtY500Mm =
    cbZMm - (design.envelope.heightMm / 2) * Math.sqrt(Math.max(0.05, 1 - Math.pow(500 / Math.max(550, design.envelope.widthMm / 2), 2)));
  const wingEnvelopeClearanceMm =
    film.isRigidOpen
      ? 0
      : design.envelope.bodyShape === 'manta_catia_integrated'
        ? 45.0 // Lateral wing-root shoulder articulation outside manta body flanks (CATIA Air_ray layout)
        : envBottomAtY500Mm - zWingTopMm;

  // 6. Kinematics & Chaîne d'Énergie (Back-to-Front: Transmettre -> Convertir -> Distribuer -> Alimenter)
  const hasMotor =
    conv.hasMotor &&
    trans.hasTransmission &&
    batt.cells > 0 &&
    dist.supportsMotor &&
    design.convertir.flapFreqHz > 0.05;

  const flapFreqHz = hasMotor ? design.convertir.flapFreqHz : 0;
  const gearRatio = hasMotor ? Math.max(1, design.transmettre.gearRatio) : 0;
  const wingMassEachKg = ((sparsG + membraneG + ribsCollarsG) / 2) / 1000;
  const wingInertiaKgM2 = isP1
    ? 0.01336 * Math.pow(spanScale, 3)
    : 0.00588 * (wingMassEachKg / 0.0775) * Math.pow(spanScale, 2);

  // Tip peak-to-peak amplitude A_tip (m)
  const semiSpanM = (design.structure.wingspanMm / 2 - 75) / 1000;
  const aTipM = 2 * semiSpanM * Math.sin(ampRad);

  // Wing torque & aerodynamic flapping power (calibrated directly to P2 report: 0.505 N.m/wing at 2 Hz, ~4.1 W electrical)
  const omegaFlap = 2 * Math.PI * flapFreqHz;
  const tInertialNm = hasMotor ? wingInertiaKgM2 * ampRad * omegaFlap * omegaFlap : 0;
  const phaseFactor = clamp(Math.sin((Math.abs(design.transmettre.phaseLagDeg) * Math.PI) / 180) / 0.5, 0.55, 1.35);
  const tAeroNm = hasMotor ? 0.155 * Math.pow(flapFreqHz / 2.0, 2) * Math.pow(ampRad / 0.377, 2) * Math.pow(spanScale, 3) * (rhoAir / 1.2) : 0;
  const wingTorqueNm = tInertialNm + tAeroNm;
  const conrodForceN = hasMotor ? (2.0 * wingTorqueNm) / 0.038 : 0; // 2x shock factor, 38 mm rocker horn
  const sfConrod = conrodForceN > 0.1 ? Math.min(99, (trans.sfConrodBase * 26.6) / conrodForceN) : 99;
  const sfSpar = conrodForceN > 0.1 ? Math.min(99, ((isP1 ? 24.0 : 16.8) * 26.6) / conrodForceN) : 99;

  // Useful mechanical power delivered to both wings (aerodynamic work + cyclic inertial damping)
  const pWingOutW = hasMotor
    ? (1.72 * Math.pow(flapFreqHz / 2.0, 2.35) * Math.pow(ampRad / 0.377, 1.8) * Math.pow(spanScale, 3) * (rhoAir / 1.2) +
        0.28 * tInertialNm * flapFreqHz) *
      (isP1 ? 1.55 : 1.0)
    : 0;

  // Cruise speed & thrust (undulating ribbon Strouhal St ~ 0.30 balanced against lenticular/manta hull drag)
  const cdHull = film.isRigidOpen ? 0.35 : bodyShapeSpec.cdHull;
  const thrustN = hasMotor
    ? 0.046 * Math.pow(flapFreqHz / 1.2, 1.85) * Math.pow(ampRad / 0.377, 1.5) * Math.pow(spanScale, 2) * phaseFactor * (rhoAir / 1.2)
    : 0;
  const cruiseSpeedMs =
    hasMotor && frontalAreaM2 > 0.01
      ? Math.sqrt((2 * thrustN) / (rhoAir * cdHull * frontalAreaM2))
      : 0;
  const hullDragAtCruiseN = 0.5 * rhoAir * cdHull * frontalAreaM2 * cruiseSpeedMs * cruiseSpeedMs;
  const netGroundSpeedMs = cruiseSpeedMs - design.env.draftSpeedMs;
  const strouhalNumber = cruiseSpeedMs > 0.05 ? (flapFreqHz * aTipM) / cruiseSpeedMs : 0;

  // --- BLOC 4 : TRANSMETTRE ---
  const transEff = hasMotor ? clamp(trans.baseEfficiency + lub.effDelta, 0.55, 0.95) : 1.0;
  const pTransInW = hasMotor ? pWingOutW / transEff : 0;
  const pJoule4TransW = hasMotor ? pTransInW - pWingOutW : 0;

  // --- BLOC 3 : CONVERTIR ---
  const vNom = batt.nominalV;
  const motorRpm = hasMotor ? 60 * flapFreqHz * gearRatio : 0;
  const noLoadRpm = hasMotor ? conv.kv * Math.max(3.7, vNom) : 0;
  const motorSpeedRatioPct = noLoadRpm > 0 ? (motorRpm / noLoadRpm) * 100 : 0;

  // Motor current & copper Joule losses (explicitly models P1's 3.7% speed cogging & stall heating!)
  let motorCurrentA = 0;
  let pMotorJouleCuW = 0;
  let pMotorCoreW = 0;
  let pMotorInW = 0;

  if (hasMotor) {
    const omegaMotor = Math.max(2.0, (2 * Math.PI * motorRpm) / 60);
    const tMotorMean = pTransInW / omegaMotor;
    const nMot = conv.motorCount;
    const iLoadPerMot = tMotorMean / Math.max(0.001, conv.ktNmPerA * nMot);
    // Low-speed cogging & PWM ripple multiplier when operating far below nominal BEMF (< 15% no-load speed)
    const speedRatio = clamp(motorSpeedRatioPct / 100, 0.01, 1.2);
    const coggingFactor = speedRatio < 0.18 ? 1 + Math.pow((0.18 - speedRatio) / 0.06, 2) * 1.45 : 1.0;
    const iPerMot = (conv.noLoadCurrentA / nMot + iLoadPerMot) * Math.sqrt(coggingFactor);
    motorCurrentA = iPerMot * nMot;
    pMotorJouleCuW = nMot * iPerMot * iPerMot * conv.phaseResistanceOhm * coggingFactor;
    pMotorCoreW = Math.max(0.18 * nMot, pTransInW * (1 / conv.nominalPeakEff - 1) * 0.45);
    pMotorInW = pTransInW + pMotorJouleCuW + pMotorCoreW;
  }

  // Tail servos (part of Convertir mechanical actuators, powered on 5V rail if battery present)
  const servosActive = batt.cells > 0 && design.distribuer.topologyId !== 'none_passive' && design.convertir.tailActuators !== 'none';
  const pServoInW = servosActive ? tailAct.avgPowerW : 0;
  const pServoJouleW = servosActive ? pServoInW * 0.62 : 0;
  const pServoMechOutW = servosActive ? pServoInW - pServoJouleW : 0;

  const pConvInW = pMotorInW + pServoInW;
  const pConvOutW = pTransInW + pServoMechOutW;
  const pJoule3ConvW = pMotorJouleCuW + pMotorCoreW + pServoJouleW;
  const convEffPct = pConvInW > 0.01 ? (pConvOutW / pConvInW) * 100 : 0;

  // --- BLOC 2 : DISTRIBUER ---
  const auxHeaterActiveW =
    batt.cells > 0 && design.distribuer.topologyId !== 'none_passive' ? Math.max(0, design.distribuer.auxHeaterW) : 0;
  const pLogicW = batt.cells > 0 && design.distribuer.topologyId !== 'none_passive' ? dist.quiescentLogicW : 0;
  const p5vRailOutW = pServoInW + pLogicW;

  let pRegLossW = 0;
  if (p5vRailOutW > 0 && vNom > 0) {
    if (dist.regulatorType === 'ldo_linear' && vNom > 5.0) {
      const i5v = p5vRailOutW / 5.0;
      pRegLossW = (vNom - 5.0) * i5v;
    } else if (dist.regulatorType === 'buck_sync') {
      pRegLossW = p5vRailOutW * (1 / dist.regulatorEff - 1);
    }
  }

  const vEffEst = Math.max(3.4, vNom);
  const iMotorBusA = pMotorInW / vEffEst;
  const pEscLossW = hasMotor
    ? iMotorBusA * iMotorBusA * dist.rdsOnOhm + pMotorInW * dist.switchingLossFrac
    : 0;

  const rWireOhm = 2 * (design.distribuer.wireLengthCm / 100) * wire.ohmPerMeter;
  const pDistPreWireW = pConvInW + pLogicW + pRegLossW + pEscLossW + auxHeaterActiveW;
  const iBusApprox = vNom > 0 ? pDistPreWireW / vEffEst : 0;
  const pWireJouleW = batt.cells > 0 && design.distribuer.topologyId !== 'none_passive' ? iBusApprox * iBusApprox * rWireOhm : 0;

  const pDistInW = pDistPreWireW + pWireJouleW;
  const pJoule2DistW = pEscLossW + pRegLossW + pWireJouleW + pLogicW * 0.85 + auxHeaterActiveW;
  const distEffPct = pDistInW > 0.01 ? ((pConvInW) / pDistInW) * 100 : 100;

  // --- BLOC 1 : ALIMENTER (LiPo 1S/2S/3S + DoD 80% margin + Voltage Sag + Internal Joule) ---
  const rIntPackOhm = batt.cells * (design.alimenter.rIntOverrideMohm / 1000);
  let batteryVoltageLoadV = vNom;
  let batteryCurrentA = 0;
  if (batt.cells > 0 && pDistInW > 0) {
    // 4 fixed-point iterations for V_load = V_nom - I * R_int
    for (let k = 0; k < 4; k++) {
      batteryCurrentA = pDistInW / Math.max(2.5, batteryVoltageLoadV);
      batteryVoltageLoadV = Math.max(2.5, vNom - batteryCurrentA * rIntPackOhm);
    }
  }
  const voltageSagV = Math.max(0, vNom - batteryVoltageLoadV);
  const pJoule1AlimW = batteryCurrentA * batteryCurrentA * rIntPackOhm;
  const totalElectricalPowerW = pDistInW + pJoule1AlimW;
  const alimEffPct = totalElectricalPowerW > 0.01 ? (pDistInW / totalElectricalPowerW) * 100 : 100;

  const totalBatteryWh = (vNom * batt.capacityMah) / 1000;
  const dodLimitPct = clamp(design.alimenter.dodLimitPct, 50, 95);
  const dodViolation = batt.cells > 0 && dodLimitPct > 80;
  const usableBatteryWh = totalBatteryWh * (dodLimitPct / 100);
  const cRateActual = batt.capacityMah > 0 ? batteryCurrentA / (batt.capacityMah / 1000) : 0;
  const runtimeMin =
    totalElectricalPowerW > 0.02 && usableBatteryWh > 0
      ? (usableBatteryWh / totalElectricalPowerW) * 60
      : batt.cells === 0
        ? 0
        : 999;

  const chainEfficiencyPct =
    totalElectricalPowerW > 0.01 && hasMotor ? (pWingOutW / totalElectricalPowerW) * 100 : 0;

  // Total Joule & thermal dissipation across all 4 blocks
  const totalJouleLossW = pJoule1AlimW + pJoule2DistW + pJoule3ConvW + pJoule4TransW;
  const totalThermalHeatW = totalJouleLossW; // auxHeaterW is already inside pJoule2DistW
  const thermalCouplingFrac = clamp(design.distribuer.thermalCouplingPct / 100, 0, 0.95);
  const heatToEnvelopeW = totalThermalHeatW * thermalCouplingFrac;

  // 7. Thermal & Helium Pressure Conservation (Steady-State + Mission Coupling)
  // Series thermal resistance across thin film: 1/U = 1/h_in(He) + 1/(h_out(air) + h_rad)
  const hInHe = 4.6; // internal natural convection inside lenticular helium envelope [W/(m^2.K)]
  const hOutConv = 2.1 + 1.5 * Math.pow(Math.max(cruiseSpeedMs, design.env.draftSpeedMs), 0.55);
  const emissivity = design.envelope.filmId.startsWith('mylar') ? 0.08 : 0.38;
  const tAmbK = design.env.ambientTempC + 273.15;
  const hRad = 4 * emissivity * SIGMA_SB * Math.pow(tAmbK, 3);
  const hOutTotal = hOutConv + hRad;
  const heatTransferCoeffWm2K = 1 / (1 / hInHe + 1 / hOutTotal);
  const envelopeHeatLossWK = Math.max(0.5, heatTransferCoeffWm2K * envelopeSurfaceM2);

  const steadyDeltaTK = effectiveSealedVolumeL > 0 ? heatToEnvelopeW / envelopeHeatLossWK : 0;
  const steadyHeliumTempC = design.env.ambientTempC + steadyDeltaTK;

  // Effective membrane compliance cMem (1/Pa)
  const rEqM = effectiveSealedVolumeL > 0 ? Math.cbrt((3 * (effectiveSealedVolumeL / 1000)) / (4 * Math.PI)) : 0.2;
  // Thermoplastic PU laminate biaxial operating modulus ~ 520 MPa; Mylar ~ 3800 MPa
  const eBiaxialPa = (design.envelope.filmId === 'pu_30um' ? 520 : film.elasticModulusMPa) * 1e6;
  const cMem = (3 * 0.55 * rEqM) / (2 * eBiaxialPa * Math.max(1e-5, film.thicknessUm * 1e-6));

  const pAtm = design.env.pressureHpa * 100;
  const dp0 = design.envelope.initialOverpressurePa;
  const rawSteadyDp =
    effectiveSealedVolumeL > 0
      ? solveElasticOverpressurePa(pAtm, dp0, 1.0, (steadyHeliumTempC + 273.15) / tAmbK, cMem)
      : 0;
  const reliefValveOpened = effectiveSealedVolumeL > 0 && rawSteadyDp > design.envelope.reliefValvePa;
  const steadyOverpressurePa = Math.min(rawSteadyDp, design.envelope.reliefValvePa);

  const filmHoopStressMPa =
    effectiveSealedVolumeL > 0 ? (steadyOverpressurePa * rEqM) / (2 * film.thicknessUm * 1e-6) / 1e6 : 0;
  const seamSafetyFactor =
    steadyOverpressurePa > 1 ? film.seamLimitPa / steadyOverpressurePa : 99;

  // Run fast time-domain mission simulation (120 min: powered + cooling) for exact pressure conservation
  const sim = simulateMissionInternal(design, {
    effectiveSealedVolumeL,
    envelopeSurfaceM2,
    envelopeMassG,
    totalMassG,
    rhoAir,
    rhoHe,
    totalElectricalPowerW,
    totalJouleLossW,
    heatToEnvelopeW,
    usableBatteryWh,
    totalBatteryWh,
    dodLimitPct,
    envelopeHeatLossWK,
    cMem,
    cruiseSpeedMs,
    netGroundSpeedMs,
    film,
  });

  const permeationRatePctPerDay = computePermeationPctPerDay(
    film.basePermPctPerDay20C200Pa,
    film.activationEnergyJmol,
    steadyHeliumTempC,
    steadyOverpressurePa,
    envelopeSurfaceM2,
    effectiveSealedVolumeL / 1000,
    design.envelope.sealed && !film.isRigidOpen
  );

  // 24h retention: flight loss + remaining (24h - 2h) ambient permeation
  const ambientPermDay = computePermeationPctPerDay(
    film.basePermPctPerDay20C200Pa,
    film.activationEnergyJmol,
    design.env.ambientTempC,
    Math.max(20, sim.postCoolingOverpressurePa),
    envelopeSurfaceM2,
    effectiveSealedVolumeL / 1000,
    design.envelope.sealed && !film.isRigidOpen
  );
  const n24hFrac = Math.max(0.01, (sim.finalHeliumRetainedPct / 100) * (1 - (ambientPermDay / 100) * (22 / 24)));
  const pressureRetention2hPct = dp0 > 1 && effectiveSealedVolumeL > 0 ? clamp((sim.postCoolingOverpressurePa / dp0) * 100, 0, 120) : 0;
  // 24h Helium gas & buoyancy conservation % (vs 2h gauge overpressure retention above)
  const pressureRetention24hPct = effectiveSealedVolumeL > 0 ? clamp(n24hFrac * 100, 0, 100) : 0;

  // Elastic buoyancy shift during thermal expansion
  const thermalVolGainFrac = cMem * Math.max(0, steadyOverpressurePa - dp0);
  const thermalBuoyancyShiftG = effectiveSealedVolumeL > 0 ? grossLiftG * thermalVolGainFrac * 0.45 : 0;

  // 8. Build the 4 Block Power Summary objects
  const blocks: [BlockPowerMetrics, BlockPowerMetrics, BlockPowerMetrics, BlockPowerMetrics] = [
    {
      id: 'alimenter',
      label: 'Bloc 1 · ALIMENTER',
      techLabel: batt.shortLabel,
      massG: mBloc1AlimenterG,
      powerInW: totalElectricalPowerW,
      powerOutW: pDistInW,
      jouleLossW: pJoule1AlimW,
      efficiencyPct: alimEffPct,
      currentA: batteryCurrentA,
      temperatureRiseC: pJoule1AlimW * 8.5,
      status:
        batt.cells === 0
          ? 'good'
          : dodViolation || cRateActual > design.alimenter.cRating * 0.8 || voltageSagV > vNom * 0.12
            ? 'bad'
            : pJoule1AlimW > 0.35
              ? 'warn'
              : 'good',
      note:
        batt.cells === 0
          ? '0 énergie embarquée (passif)'
          : `DoD ${dodLimitPct}% (${usableBatteryWh.toFixed(2)} Wh) · Sag -${voltageSagV.toFixed(2)} V`,
    },
    {
      id: 'distribuer',
      label: 'Bloc 2 · DISTRIBUER',
      techLabel: dist.shortLabel,
      massG: mBloc2DistribuerG,
      powerInW: pDistInW,
      powerOutW: pConvInW,
      jouleLossW: pJoule2DistW,
      efficiencyPct: distEffPct,
      currentA: batteryCurrentA,
      temperatureRiseC: pJoule2DistW * 12.0,
      status:
        auxHeaterActiveW > 0
          ? 'bad'
          : dist.regulatorType === 'ldo_linear' || pJoule2DistW > 1.2
            ? 'warn'
            : 'good',
      note:
        auxHeaterActiveW > 0
          ? `Inclut +${auxHeaterActiveW.toFixed(1)} W chauffage Joule volontaire`
          : `Câbles ${design.distribuer.wireGauge.toUpperCase()} · Couplage He ${design.distribuer.thermalCouplingPct}%`,
    },
    {
      id: 'convertir',
      label: 'Bloc 3 · CONVERTIR',
      techLabel: conv.shortLabel,
      massG: mBloc3ConvertirG,
      powerInW: pConvInW,
      powerOutW: pConvOutW,
      jouleLossW: pJoule3ConvW,
      efficiencyPct: convEffPct,
      currentA: motorCurrentA,
      temperatureRiseC: pJoule3ConvW * 7.5,
      status: !hasMotor
        ? 'warn'
        : motorSpeedRatioPct < 15 || pJoule3ConvW > 6.0
          ? 'bad'
          : convEffPct < 60
            ? 'warn'
            : 'good',
      note: !hasMotor
        ? 'Sans moteur · 0 poussée active'
        : `${Math.round(motorRpm)} tr/min (${motorSpeedRatioPct.toFixed(1)}% vide) · ${conv.motorCount} mot.`,
    },
    {
      id: 'transmettre',
      label: 'Bloc 4 · TRANSMETTRE',
      techLabel: trans.shortLabel,
      massG: mBloc4TransmettreG,
      powerInW: pTransInW,
      powerOutW: pWingOutW,
      jouleLossW: pJoule4TransW,
      efficiencyPct: transEff * 100,
      currentA: 0,
      temperatureRiseC: pJoule4TransW * 6.0,
      status: !trans.hasTransmission
        ? 'warn'
        : trans.symmetryErrorDeg > 0.5 || sfConrod < 5 || isP1
          ? 'bad'
          : transEff < 0.8
            ? 'warn'
            : 'good',
      note: !trans.hasTransmission
        ? 'Aucune chaîne battante'
        : `Rapport ${gearRatio.toFixed(1)}:1 · Symétrie ±${trans.symmetryErrorDeg.toFixed(2)}° · SF ${sfConrod.toFixed(1)}`,
    },
  ];

  // 9. Multi-Criteria Engineering Scores (0 - 100)
  const has3AxisControl =
    hasMotor && (tailAct.has3Axis || (conv.motorCount === 2 && design.convertir.tailActuators !== 'none'));

  // Efficacité: global chain efficiency + cruise authority against draft + 3-axis control
  const effChainScore = hasMotor ? clamp((chainEfficiencyPct / 58) * 55, 0, 55) : 12;
  const draftScore = hasMotor
    ? netGroundSpeedMs > 0.4
      ? 28
      : netGroundSpeedMs > 0
        ? 16
        : 4
    : 0;
  const ctrlScore = has3AxisControl ? 17 : hasMotor ? 9 : tailAct.has3Axis ? 6 : 0;
  const efficacite = Math.round(clamp(effChainScore + draftScore + ctrlScore, 0, 100));

  // Sobriété: airframe < 450 g + low electrical power + low Joule waste + DoD <= 80% + single/no motor simplicity
  const massSobriety = clamp(100 - Math.max(0, airframeMassG - 320) * 0.14, 0, 42);
  const powerSobriety =
    totalElectricalPowerW <= 0.1
      ? 32
      : clamp(32 - Math.max(0, totalElectricalPowerW - 2.0) * 2.1, 0, 32);
  const jouleSobriety = clamp(18 - totalJouleLossW * 1.4, 0, 18);
  const dodBonus = dodViolation ? 0 : 8;
  const sobriete = Math.round(clamp(massSobriety + powerSobriety + jouleSobriety + dodBonus, 0, 100));

  // Conservation Hélium: sealed envelope + 2h gauge pressure retention + 24h gas conservation + seam SF + low ΔT
  let conservationHe = 0;
  if (effectiveSealedVolumeL > 0) {
    const dp2hScore = clamp((pressureRetention2hPct / 100) * 35, 0, 35);
    const gas24hScore = clamp(((pressureRetention24hPct - 90) / 10) * 30, 0, 30);
    const seamScore = clamp((seamSafetyFactor / 3.5) * 20, 0, 20);
    const thermalStability = clamp(15 - steadyDeltaTK * 8.5 - (sim.valveTriggered ? 15 : 0), 0, 15);
    conservationHe = Math.round(clamp(dp2hScore + gas24hScore + seamScore + thermalStability, 0, 100));
  }

  // Optimisation: positive buoyancy + pendulum stability + clearance + runtime + structural SF
  const buoyScore =
    netBuoyancyG >= 15
      ? 35
      : netBuoyancyG >= 0
        ? 25 + (netBuoyancyG / 15) * 10
        : clamp(20 + netBuoyancyG * 0.08, 0, 20);
  const stabScore = clamp((pendulumArmMm / 280) * 20, 0, 20);
  const clearScore = wingEnvelopeClearanceMm >= 40 ? 15 : wingEnvelopeClearanceMm > 0 ? 8 : 0;
  const endurScore = hasMotor ? clamp((runtimeMin / 35) * 18, 0, 18) : 10;
  const sfScore = sfSpar >= 10 && sfConrod >= 15 ? 12 : 5;
  const optimisation = Math.round(clamp(buoyScore + stabScore + clearScore + endurScore + sfScore, 0, 100));

  const global = Math.round(0.28 * efficacite + 0.26 * sobriete + 0.24 * optimisation + 0.22 * conservationHe);
  const scores: EngineeringScores = { efficacite, sobriete, optimisation, conservationHe, global };

  // 10. Diagnostic Status Stamp
  const reasons: string[] = [];
  let status: DiagnosticStatus;

  if (effectiveSealedVolumeL <= 0 || netBuoyancyG < -80) {
    reasons.push(
      effectiveSealedVolumeL <= 0
        ? `Aucun volume hélium étanche (coque ouverte P1 : 0 L utiles).`
        : `Déficit aérostatique critique de ${netBuoyancyG.toFixed(0)} g (${missingHeliumL.toFixed(0)} L manquants).`
    );
    if (motorSpeedRatioPct > 0 && motorSpeedRatioPct < 15) {
      reasons.push(`Moteur à ${motorSpeedRatioPct.toFixed(1)} % de sa vitesse à vide : cogging & effet Joule excessif (${pJoule3ConvW.toFixed(1)} W).`);
    }
    status = {
      level: 'bad',
      title: 'Non-Volant · Trop Lourd',
      subtitle: `${netBuoyancyG.toFixed(0)} g de déficit He`,
      reasons,
    };
  } else if (sim.valveTriggered || steadyOverpressurePa > film.seamLimitPa * 0.85 || auxHeaterActiveW >= 10) {
    reasons.push(
      `Effet Joule couplé (${heatToEnvelopeW.toFixed(1)} W) : pic ΔP = ${sim.peakOverpressurePa.toFixed(0)} Pa, perte post-refroidissement de -${sim.pressureDropPostCoolPa.toFixed(0)} Pa.`
    );
    reasons.push(`Autonomie réduite à ${runtimeMin.toFixed(1)} min (anti-sobre).`);
    status = {
      level: 'bad',
      title: 'Alerte Joule / Pression He',
      subtitle: `Pic ${sim.peakOverpressurePa.toFixed(0)} Pa · ${runtimeMin.toFixed(0)} min`,
      reasons,
    };
  } else if (dodViolation) {
    reasons.push(`Marge LiPo DoD réglée à ${dodLimitPct}% (> 80% max recommandé) : risque de décharge profonde < 3,5 V/cellule.`);
    status = {
      level: 'warn',
      title: 'Marge DoD > 80 %',
      subtitle: 'Risque vieillissement LiPo',
      reasons,
    };
  } else if (!hasMotor) {
    reasons.push(`Sobriété et conservation He maximales (+${netBuoyancyG.toFixed(0)} g de marge), mais poussée active nulle.`);
    reasons.push(`Dérive libre de ${(design.env.draftSpeedMs).toFixed(2)} m/s face au courant d'air intérieur.`);
    status = {
      level: 'warn',
      title: 'Aérostatique Passif',
      subtitle: `+${netBuoyancyG.toFixed(0)} g · Sans moteur`,
      reasons,
    };
  } else if (netBuoyancyG < 0) {
    reasons.push(`Marge statique légèrement négative (${netBuoyancyG.toFixed(1)} g) : requiert portance dynamique ou +${missingHeliumL.toFixed(0)} L He.`);
    status = {
      level: 'warn',
      title: 'Flottabilité Limite',
      subtitle: `${netBuoyancyG.toFixed(1)} g (vol dynamique)`,
      reasons,
    };
  } else if (wingEnvelopeClearanceMm < 15) {
    reasons.push(`Garde aile/enveloppe insuffisante (${wingEnvelopeClearanceMm.toFixed(1)} mm) au point mort haut.`);
    status = {
      level: 'warn',
      title: 'Risque Collision Aile',
      subtitle: `Garde ${wingEnvelopeClearanceMm.toFixed(1)} mm`,
      reasons,
    };
  } else {
    reasons.push(`Flottabilité positive +${netBuoyancyG.toFixed(1)} g sous ${effectiveSealedVolumeL.toFixed(1)} L, garde +${wingEnvelopeClearanceMm.toFixed(1)} mm.`);
    reasons.push(`Effet Joule maîtrisé (${totalJouleLossW.toFixed(2)} W) · Conservation pression 24h : ${pressureRetention24hPct.toFixed(1)} %.`);
    status = {
      level: 'good',
      title: 'Vol Validé · Sobre',
      subtitle: `+${netBuoyancyG.toFixed(1)} g · ${runtimeMin.toFixed(0)} min`,
      reasons,
    };
  }

  const massBreakdown: MassItem[] = [
    { label: 'Enveloppe / Carénage', massG: envelopeMassG, category: 'envelope' },
    { label: 'Structure & Ailes', massG: passiveAirframeG, category: 'structure' },
    { label: '1. Alimenter', massG: mBloc1AlimenterG, category: 'alimenter' },
    { label: '2. Distribuer', massG: mBloc2DistribuerG, category: 'distribuer' },
    { label: '3. Convertir', massG: mBloc3ConvertirG, category: 'convertir' },
    { label: '4. Transmettre', massG: mBloc4TransmettreG, category: 'transmettre' },
  ];

  return {
    volumeL,
    effectiveSealedVolumeL,
    envelopeSurfaceM2,
    frontalAreaM2,
    rhoAir,
    rhoHe,
    specificLiftGL,
    grossLiftG,
    airframeMassG,
    envelopeMassG,
    totalMassG,
    netBuoyancyG,
    missingHeliumL,
    cgXMm,
    cgZMm,
    cbXMm,
    cbZMm,
    pendulumArmMm,
    longitudinalOffsetMm,
    restoringMomentNmPerRad,
    wingEnvelopeClearanceMm,
    hasMotor,
    flapFreqHz,
    motorRpm,
    motorSpeedRatioPct,
    wingInertiaKgM2,
    wingTorqueNm,
    conrodForceN,
    sfSpar,
    sfConrod,
    thrustN,
    hullDragAtCruiseN,
    cruiseSpeedMs,
    netGroundSpeedMs,
    strouhalNumber,
    has3AxisControl,
    blocks,
    chainEfficiencyPct,
    totalElectricalPowerW,
    totalJouleLossW,
    auxHeaterW: auxHeaterActiveW,
    totalThermalHeatW,
    heatToEnvelopeW,
    batteryVoltageNomV: vNom,
    batteryVoltageLoadV,
    voltageSagV,
    batteryCurrentA,
    cRateActual,
    totalBatteryWh,
    usableBatteryWh,
    dodLimitPct,
    dodViolation,
    runtimeMin,
    heatTransferCoeffWm2K,
    envelopeHeatLossWK,
    steadyDeltaTK,
    steadyHeliumTempC,
    steadyOverpressurePa,
    peakOverpressurePa: sim.peakOverpressurePa,
    filmHoopStressMPa,
    seamSafetyFactor,
    reliefValveOpened: reliefValveOpened || sim.valveTriggered,
    permeationRatePctPerDay,
    heliumLostFlightPct: 100 - sim.finalHeliumRetainedPct,
    postCoolingOverpressurePa: sim.postCoolingOverpressurePa,
    pressureRetention2hPct,
    pressureRetention24hPct,
    thermalBuoyancyShiftG,
    scores,
    status,
    massBreakdown,
  };
}

interface InternalSimParams {
  effectiveSealedVolumeL: number;
  envelopeSurfaceM2: number;
  envelopeMassG: number;
  totalMassG: number;
  rhoAir: number;
  rhoHe: number;
  totalElectricalPowerW: number;
  totalJouleLossW: number;
  heatToEnvelopeW: number;
  usableBatteryWh: number;
  totalBatteryWh: number;
  dodLimitPct: number;
  envelopeHeatLossWK: number;
  cMem: number;
  cruiseSpeedMs: number;
  netGroundSpeedMs: number;
  film: (typeof ENVELOPE_FILMS)[keyof typeof ENVELOPE_FILMS];
}

function simulateMissionInternal(design: AirMantaDesign, p: InternalSimParams): MissionSimResult {
  const totalSimMin = Math.max(60, design.env.flightDurationMin + 45);
  const dtMin = 0.5; // 30 s resolution -> smooth 150-240 samples
  const dtSec = dtMin * 60;
  const steps = Math.round(totalSimMin / dtMin);

  const pAtm = design.env.pressureHpa * 100;
  const tAmbC = design.env.ambientTempC;
  const tAmbK = tAmbC + 273.15;
  const dp0 = p.effectiveSealedVolumeL > 0 ? design.envelope.initialOverpressurePa : 0;

  // Thermal capacity C_th = m_He * cv_He + m_env * c_PU
  const mHeKg = (p.effectiveSealedVolumeL / 1000) * p.rhoHe;
  const cThJK = Math.max(250, mHeKg * 3116 + (p.envelopeMassG / 1000) * 1600);

  let tempHeC = tAmbC;
  let nFrac = 1.0; // fraction of initial helium moles remaining
  let socPct = p.totalBatteryWh > 0 ? 100 : 0;
  const minSocPct = 100 - p.dodLimitPct;

  let xPosM = 0;
  let zAltM = p.effectiveSealedVolumeL > 0 && (p.rhoAir - p.rhoHe) * p.effectiveSealedVolumeL >= p.totalMassG ? 2.2 : 0;
  let peakTempC = tAmbC;
  let peakOverpressurePa = dp0;
  let valveTriggered = false;
  let dodCutoffReached = false;
  let cutoffTimeMin = design.env.flightDurationMin;
  let ventedCumulativePct = 0;

  const samples: MissionSample[] = [];

  for (let i = 0; i <= steps; i++) {
    const tMin = i * dtMin;
    const powered =
      tMin < design.env.flightDurationMin &&
      p.totalElectricalPowerW > 0.01 &&
      (p.totalBatteryWh <= 0 || socPct > minSocPct + 0.05);

    if (tMin < design.env.flightDurationMin && !powered && p.totalBatteryWh > 0 && !dodCutoffReached && p.totalElectricalPowerW > 0.01) {
      dodCutoffReached = true;
      cutoffTimeMin = tMin;
    }

    const qIn = powered ? p.heatToEnvelopeW : 0;
    const pElecNow = powered ? p.totalElectricalPowerW : 0;
    const pJouleNow = powered ? p.totalJouleLossW : 0;

    // Solve overpressure at current (nFrac, tempHeC)
    let dpNow =
      p.effectiveSealedVolumeL > 0
        ? solveElasticOverpressurePa(pAtm, dp0, nFrac, (tempHeC + 273.15) / tAmbK, p.cMem)
        : 0;

    // Relief valve venting if ΔP exceeds threshold
    if (p.effectiveSealedVolumeL > 0 && dpNow > design.envelope.reliefValvePa) {
      valveTriggered = true;
      const dpMax = design.envelope.reliefValvePa;
      const targetNFrac =
        ((pAtm + dpMax) * (1 + p.cMem * dpMax)) /
        ((pAtm + dp0) * (1 + p.cMem * dp0) * ((tempHeC + 273.15) / tAmbK));
      const vented = Math.max(0, nFrac - targetNFrac);
      ventedCumulativePct += vented * 100;
      nFrac = Math.min(nFrac, targetNFrac);
      dpNow = dpMax;
    }

    // Instantaneous buoyancy considering retained helium & elastic expansion
    const volNowL = p.effectiveSealedVolumeL * (1 + p.cMem * Math.max(0, dpNow - dp0));
    const grossLiftNowG = Math.max(0, p.rhoAir * volNowL - p.rhoHe * p.effectiveSealedVolumeL * nFrac);
    const netBuoyNowG = p.effectiveSealedVolumeL > 0 ? grossLiftNowG - p.totalMassG : -p.totalMassG;

    // Flight speed & position during powered/unpowered window
    const speedNow = powered ? p.netGroundSpeedMs : -design.env.draftSpeedMs * 0.85;
    if (i > 0 && tMin <= design.env.flightDurationMin) {
      if (netBuoyNowG >= -25) {
        xPosM += speedNow * dtSec;
        const targetAlt = clamp(2.0 + netBuoyNowG * 0.015, 0.3, 4.5);
        zAltM += (targetAlt - zAltM) * 0.25;
      } else {
        zAltM = Math.max(0, zAltM - 0.8);
      }
    }

    if (tempHeC > peakTempC) peakTempC = tempHeC;
    if (dpNow > peakOverpressurePa) peakOverpressurePa = dpNow;

    samples.push({
      tMin: Number(tMin.toFixed(2)),
      phase: powered ? 'powered' : 'cooling',
      socPct: Number(socPct.toFixed(1)),
      heliumTempC: Number(tempHeC.toFixed(3)),
      overpressurePa: Number(Math.max(0, dpNow).toFixed(1)),
      heliumMassRetainedPct: Number((nFrac * 100).toFixed(3)),
      netBuoyancyG: Number(netBuoyNowG.toFixed(1)),
      xPosM: Number(xPosM.toFixed(1)),
      zAltM: Number(zAltM.toFixed(2)),
      speedMs: Number(speedNow.toFixed(2)),
      totalPowerW: Number(pElecNow.toFixed(2)),
      jouleTotalW: Number(pJouleNow.toFixed(2)),
      heatToEnvelopeW: Number(qIn.toFixed(2)),
      ventedCumulativePct: Number(ventedCumulativePct.toFixed(3)),
    });

    // Advance ODEs to next step
    if (p.effectiveSealedVolumeL > 0) {
      // Exact exponential relaxation for stability regardless of dtSec
      const tauSec = cThJK / p.envelopeHeatLossWK;
      const tEq = tAmbC + qIn / p.envelopeHeatLossWK;
      tempHeC = tEq + (tempHeC - tEq) * Math.exp(-dtSec / tauSec);

      // Permeation loss during dtSec
      const permDay = computePermeationPctPerDay(
        p.film.basePermPctPerDay20C200Pa,
        p.film.activationEnergyJmol,
        tempHeC,
        Math.max(0, dpNow),
        p.envelopeSurfaceM2,
        p.effectiveSealedVolumeL / 1000,
        true
      );
      const fracLost = (permDay / 100) * (dtSec / 86400);
      nFrac = Math.max(0.1, nFrac - fracLost);
    }

    if (powered && p.totalBatteryWh > 0) {
      const whUsed = pElecNow * (dtSec / 3600);
      socPct = Math.max(minSocPct, socPct - (whUsed / p.totalBatteryWh) * 100);
    }
  }

  const last = samples[samples.length - 1];
  return {
    samples,
    cutoffTimeMin: Number(cutoffTimeMin.toFixed(1)),
    peakTempC: Number(peakTempC.toFixed(2)),
    peakOverpressurePa: Number(peakOverpressurePa.toFixed(1)),
    postCoolingOverpressurePa: last.overpressurePa,
    finalHeliumRetainedPct: last.heliumMassRetainedPct,
    pressureDropPostCoolPa: Number(Math.max(0, dp0 - last.overpressurePa).toFixed(1)),
    distanceCoveredM: Number(xPosM.toFixed(1)),
    driftedBackwards: xPosM < -1.0,
    valveTriggered,
    dodCutoffReached,
  };
}

export function simulateMission(
  design: AirMantaDesign,
  whatIf?: Partial<MissionWhatIf>
): { designUsed: AirMantaDesign; metrics: AirMantaMetrics; sim: MissionSimResult } {
  const effective: AirMantaDesign = {
    ...design,
    alimenter: {
      ...design.alimenter,
      dodLimitPct: whatIf?.dodLimitPct ?? design.alimenter.dodLimitPct,
    },
    distribuer: {
      ...design.distribuer,
      thermalCouplingPct: whatIf?.thermalCouplingPct ?? design.distribuer.thermalCouplingPct,
      auxHeaterW: whatIf?.disableAuxHeater ? 0 : design.distribuer.auxHeaterW,
    },
    convertir: {
      ...design.convertir,
      converterId: whatIf?.disableMotor ? 'none_motor' : design.convertir.converterId,
      flapFreqHz: whatIf?.disableMotor ? 0 : design.convertir.flapFreqHz,
    },
    transmettre: {
      ...design.transmettre,
      transmissionId: whatIf?.disableMotor ? 'none_passive' : design.transmettre.transmissionId,
    },
    env: {
      ...design.env,
      ambientTempC: whatIf?.ambientTempC ?? design.env.ambientTempC,
      heliumPurityPct: whatIf?.heliumPurityPct ?? design.env.heliumPurityPct,
      draftSpeedMs: whatIf?.draftSpeedMs ?? design.env.draftSpeedMs,
    },
  };

  const metrics = evaluateAirManta(effective);
  const film = ENVELOPE_FILMS[effective.envelope.filmId];
  const rEqM =
    metrics.effectiveSealedVolumeL > 0
      ? Math.cbrt((3 * (metrics.effectiveSealedVolumeL / 1000)) / (4 * Math.PI))
      : 0.2;
  const eBiaxialPa = (effective.envelope.filmId === 'pu_30um' ? 520 : film.elasticModulusMPa) * 1e6;
  const cMem = (3 * 0.55 * rEqM) / (2 * eBiaxialPa * Math.max(1e-5, film.thicknessUm * 1e-6));

  const sim = simulateMissionInternal(effective, {
    effectiveSealedVolumeL: metrics.effectiveSealedVolumeL,
    envelopeSurfaceM2: metrics.envelopeSurfaceM2,
    envelopeMassG: metrics.envelopeMassG,
    totalMassG: metrics.totalMassG,
    rhoAir: metrics.rhoAir,
    rhoHe: metrics.rhoHe,
    totalElectricalPowerW: metrics.totalElectricalPowerW,
    totalJouleLossW: metrics.totalJouleLossW,
    heatToEnvelopeW: metrics.heatToEnvelopeW,
    usableBatteryWh: metrics.usableBatteryWh,
    totalBatteryWh: metrics.totalBatteryWh,
    dodLimitPct: metrics.dodLimitPct,
    envelopeHeatLossWK: metrics.envelopeHeatLossWK,
    cMem,
    cruiseSpeedMs: metrics.cruiseSpeedMs,
    netGroundSpeedMs: metrics.netGroundSpeedMs,
    film,
  });

  return { designUsed: effective, metrics, sim };
}

/**
 * Per-block comparative sweeps: holds the rest of the current build constant
 * and sweeps every option inside Alimenter, Distribuer, Convertir, or Transmettre.
 */
export function compareAlimenterVariants(base: AirMantaDesign) {
  const ids: BatteryId[] = [
    'none',
    'lipo_1s_300',
    'lipo_2s_300',
    'lipo_2s_450',
    'lipo_2s_850',
    'lipo_3s_1300',
    'liion_2s_18650',
  ];
  return ids.map((batteryId) => {
    const b = BATTERY_CATALOG[batteryId];
    const next: AirMantaDesign = {
      ...base,
      alimenter: {
        ...base.alimenter,
        batteryId,
        rIntOverrideMohm: b.defaultRIntPerCellMohm,
        cRating: b.defaultCRating,
      },
    };
    return { id: batteryId, label: b.shortLabel, fullLabel: b.label, metrics: evaluateAirManta(next), design: next };
  });
}

export function compareDodMargins(base: AirMantaDesign) {
  const dods = [50, 60, 70, 75, 80, 85, 90, 95];
  return dods.map((dodLimitPct) => {
    const m = evaluateAirManta({
      ...base,
      alimenter: { ...base.alimenter, dodLimitPct },
    });
    return {
      dodLimitPct,
      usableWh: m.usableBatteryWh,
      runtimeMin: m.runtimeMin,
      safe: dodLimitPct <= 80,
      pressureRetention24hPct: m.pressureRetention24hPct,
    };
  });
}

export function compareDistribuerVariants(base: AirMantaDesign) {
  const ids: DistributionTopologyId[] = [
    'none_passive',
    'micro_buck_telemetry',
    'esc_foc_bec',
    'dual_esc_pdb_hall',
    'esc_30a_ldo_p1',
  ];
  return ids.map((topologyId) => {
    const d = DISTRIBUTION_CATALOG[topologyId];
    const next: AirMantaDesign = {
      ...base,
      distribuer: { ...base.distribuer, topologyId },
    };
    return { id: topologyId, label: d.shortLabel, fullLabel: d.label, description: d.description, metrics: evaluateAirManta(next), design: next };
  });
}

export function compareConvertirVariants(base: AirMantaDesign) {
  const ids: ConverterId[] = [
    'none_motor',
    'p2_micro_bl_16_1',
    'p2_dual_micro_bl',
    'brushed_coreless_n20',
    'p1_2212_direct',
  ];
  return ids.map((converterId) => {
    const c = CONVERTER_CATALOG[converterId];
    const next: AirMantaDesign = {
      ...base,
      convertir: {
        ...base.convertir,
        converterId,
        flapFreqHz: c.hasMotor ? Math.max(1.5, base.convertir.flapFreqHz || 2.0) : 0,
      },
      transmettre: {
        ...base.transmettre,
        transmissionId: c.hasMotor
          ? base.transmettre.transmissionId === 'none_passive'
            ? 'p2_crank_pom44_cfrp'
            : base.transmettre.transmissionId
          : 'none_passive',
        gearRatio: c.hasMotor ? c.recommendedRatio : 0,
      },
    };
    return { id: converterId, label: c.shortLabel, fullLabel: c.label, description: c.description, metrics: evaluateAirManta(next), design: next };
  });
}

export function compareTransmettreVariants(base: AirMantaDesign) {
  const ids: TransmissionId[] = [
    'none_passive',
    'gt2_belt_ultra',
    'p2_crank_pom44_cfrp',
    'p2_dual_crank_hall',
    'p1_steel_shaft_solid',
  ];
  return ids.map((transmissionId) => {
    const t = TRANSMISSION_CATALOG[transmissionId];
    const next: AirMantaDesign = {
      ...base,
      transmettre: {
        ...base.transmettre,
        transmissionId,
        gearRatio: t.defaultRatio,
      },
    };
    return { id: transmissionId, label: t.shortLabel, fullLabel: t.label, description: t.description, metrics: evaluateAirManta(next), design: next };
  });
}

export function compareThermalJouleScenarios(base: AirMantaDesign) {
  const p2Base: AirMantaDesign = {
    ...base,
    envelope: { ...base.envelope, filmId: 'pu_30um', sealed: true, lengthMm: 1950, widthMm: 1300, heightMm: 490 },
    structure: { ...base.structure, prototypeBase: 'p2_optimal', includeBuildProvision: true },
  };

  const scenarios: { id: string; label: string; subtitle: string; design: AirMantaDesign }[] = [
    {
      id: 'no_motor_iso',
      label: '1. Sans moteur (Isolé)',
      subtitle: 'Effet Joule ≈ 0 W · Référence conservation',
      design: {
        ...p2Base,
        convertir: { ...p2Base.convertir, converterId: 'none_motor', flapFreqHz: 0 },
        transmettre: { ...p2Base.transmettre, transmissionId: 'none_passive', gearRatio: 0 },
        distribuer: { ...p2Base.distribuer, topologyId: 'micro_buck_telemetry', thermalCouplingPct: 10, auxHeaterW: 0 },
      },
    },
    {
      id: 'p2_cabane',
      label: '2. P2-B Standard (Cabanes)',
      subtitle: 'Chaleur fatale 4 blocs · Couplage naturel 12 %',
      design: {
        ...p2Base,
        convertir: { ...p2Base.convertir, converterId: 'p2_micro_bl_16_1', flapFreqHz: 2.0 },
        transmettre: { ...p2Base.transmettre, transmissionId: 'p2_crank_pom44_cfrp', gearRatio: 50.3 },
        distribuer: { ...p2Base.distribuer, topologyId: 'esc_foc_bec', thermalCouplingPct: 12, auxHeaterW: 0 },
      },
    },
    {
      id: 'p2_recovery',
      label: '3. P2-B Récupération Chaleur',
      subtitle: 'Chaleur fatale routée (55 %) · 0 W auxiliaire',
      design: {
        ...p2Base,
        convertir: { ...p2Base.convertir, converterId: 'p2_micro_bl_16_1', flapFreqHz: 2.0 },
        transmettre: { ...p2Base.transmettre, transmissionId: 'p2_crank_pom44_cfrp', gearRatio: 50.3 },
        distribuer: { ...p2Base.distribuer, topologyId: 'esc_foc_bec', thermalCouplingPct: 55, auxHeaterW: 0 },
      },
    },
    {
      id: 'p2_heater_15w',
      label: '4. Chauffage Joule Volontaire (+15 W)',
      subtitle: 'Couplage direct 82 % + résistance 15 W',
      design: {
        ...p2Base,
        convertir: { ...p2Base.convertir, converterId: 'p2_micro_bl_16_1', flapFreqHz: 2.0 },
        transmettre: { ...p2Base.transmettre, transmissionId: 'p2_crank_pom44_cfrp', gearRatio: 50.3 },
        distribuer: { ...p2Base.distribuer, topologyId: 'esc_foc_bec', thermalCouplingPct: 82, auxHeaterW: 15 },
      },
    },
    {
      id: 'p1_stalled_joule',
      label: '5. P1 2212 (3,14:1) sur 650 L',
      subtitle: 'Moteur bloqué 3,7 % + LDO · Surchauffe Joule',
      design: {
        ...p2Base,
        alimenter: { ...p2Base.alimenter, batteryId: 'lipo_3s_1300', rIntOverrideMohm: 22 },
        convertir: { ...p2Base.convertir, converterId: 'p1_2212_direct', flapFreqHz: 2.0 },
        transmettre: { ...p2Base.transmettre, transmissionId: 'p1_steel_shaft_solid', gearRatio: 3.14 },
        distribuer: { ...p2Base.distribuer, topologyId: 'esc_30a_ldo_p1', thermalCouplingPct: 75, auxHeaterW: 0 },
      },
    },
  ];

  return scenarios.map((sc) => {
    const res = simulateMission(sc.design);
    return { ...sc, metrics: res.metrics, sim: res.sim };
  });
}
