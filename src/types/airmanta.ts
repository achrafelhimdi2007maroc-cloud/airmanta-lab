export type AppView = 'workbench' | 'sim' | 'benchmark' | 'physics';

export type BuildSheetTab =
  | 'envelope'
  | 'alimenter'
  | 'distribuer'
  | 'convertir'
  | 'transmettre'
  | 'structure'
  | 'env';

export type PrototypeBase = 'p1_catia' | 'p2_optimal';

export type EnvelopeFilmId = 'pu_30um' | 'mylar_23um' | 'mylar_30um' | 'rigid_open_p1';

export type BodyShapeId = 'manta_catia_integrated' | 'hybrid_bionic_manta' | 'p2_lenticular_cabane';

export type SceneThemeId = 'ciel' | 'usine' | 'blueprint' | 'labo_nuit';

export type BatteryId =
  | 'none'
  | 'lipo_1s_300'
  | 'lipo_2s_300'
  | 'lipo_2s_450'
  | 'lipo_2s_850'
  | 'lipo_3s_1300'
  | 'liion_2s_18650';

export type DistributionTopologyId =
  | 'none_passive'
  | 'esc_foc_bec'
  | 'dual_esc_pdb_hall'
  | 'esc_30a_ldo_p1'
  | 'micro_buck_telemetry';

export type WireGaugeId = 'awg26' | 'awg22' | 'awg18';

export type ThermalCouplingMode =
  | 'cabane_isolated'
  | 'baffle_recovery'
  | 'direct_envelope_contact';

export type ConverterId =
  | 'none_motor'
  | 'p2_micro_bl_16_1'
  | 'p2_dual_micro_bl'
  | 'p1_2212_direct'
  | 'brushed_coreless_n20';

export type TailActuatorId = 'none' | 'single_rudder_5g' | 'dual_servo_5g';

export type TransmissionId =
  | 'none_passive'
  | 'p2_crank_pom44_cfrp'
  | 'p1_steel_shaft_solid'
  | 'p2_dual_crank_hall'
  | 'gt2_belt_ultra';

export type LubricationId = 'dry_ptfe' | 'grease_std' | 'unlubricated';

export interface EnvelopeConfig {
  bodyShape: BodyShapeId;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  filmId: EnvelopeFilmId;
  sealed: boolean;
  initialOverpressurePa: number;
  reliefValvePa: number;
  cabaneHeightMm: number; // Z_CB vertical center (mm)
}

export interface StructureConfig {
  prototypeBase: PrototypeBase;
  wingspanMm: number;
  includeBuildProvision: boolean; // +35 g welds/valve/wiring in P2, realistic masses
}

export interface AlimenterConfig {
  batteryId: BatteryId;
  dodLimitPct: number; // 50 - 95%, nominal safety margin = 80%
  cRating: number;
  rIntOverrideMohm: number; // per cell mOhm
}

export interface DistribuerConfig {
  topologyId: DistributionTopologyId;
  wireGauge: WireGaugeId;
  wireLengthCm: number;
  thermalCouplingMode: ThermalCouplingMode;
  thermalCouplingPct: number; // 0 - 95% of waste heat routed to helium envelope
  auxHeaterW: number; // 0 - 30 W voluntary resistive heating block
}

export interface ConvertirConfig {
  converterId: ConverterId;
  flapFreqHz: number; // 0 - 3.0 Hz
  tailActuators: TailActuatorId;
}

export interface TransmettreConfig {
  transmissionId: TransmissionId;
  gearRatio: number; // total ratio motor -> crank
  phaseLagDeg: number; // -60 to -15 deg
  flapAmplitudeDeg: number; // 10 to 30 deg
  lubrication: LubricationId;
}

export interface EnvironmentConfig {
  sceneTheme: SceneThemeId;
  ambientTempC: number;
  pressureHpa: number;
  humidityPct: number;
  heliumPurityPct: number;
  draftSpeedMs: number; // indoor air draft
  flightDurationMin: number; // powered flight window before cooling phase
}

export interface AirMantaDesign {
  name: string;
  envelope: EnvelopeConfig;
  structure: StructureConfig;
  alimenter: AlimenterConfig;
  distribuer: DistribuerConfig;
  convertir: ConvertirConfig;
  transmettre: TransmettreConfig;
  env: EnvironmentConfig;
}

export interface BlockPowerMetrics {
  id: 'alimenter' | 'distribuer' | 'convertir' | 'transmettre';
  label: string;
  techLabel: string;
  massG: number;
  powerInW: number;
  powerOutW: number;
  jouleLossW: number;
  efficiencyPct: number;
  currentA: number;
  temperatureRiseC: number;
  status: 'good' | 'warn' | 'bad';
  note: string;
}

export interface MassItem {
  label: string;
  massG: number;
  category: 'envelope' | 'structure' | 'alimenter' | 'distribuer' | 'convertir' | 'transmettre';
}

export interface EngineeringScores {
  efficacite: number; // 0 - 100
  sobriete: number; // 0 - 100
  optimisation: number; // 0 - 100
  conservationHe: number; // 0 - 100
  global: number; // 0 - 100
}

export interface DiagnosticStatus {
  level: 'good' | 'warn' | 'bad';
  title: string;
  subtitle: string;
  reasons: string[];
}

export interface AirMantaMetrics {
  // Aerostatic & Geometry
  volumeL: number;
  effectiveSealedVolumeL: number;
  envelopeSurfaceM2: number;
  frontalAreaM2: number;
  rhoAir: number;
  rhoHe: number;
  specificLiftGL: number;
  grossLiftG: number;
  airframeMassG: number;
  envelopeMassG: number;
  totalMassG: number;
  netBuoyancyG: number;
  missingHeliumL: number;

  // Stability CG / CB
  cgXMm: number;
  cgZMm: number;
  cbXMm: number;
  cbZMm: number;
  pendulumArmMm: number;
  longitudinalOffsetMm: number;
  restoringMomentNmPerRad: number;
  wingEnvelopeClearanceMm: number;

  // Propulsion & Flight Kinematics
  hasMotor: boolean;
  flapFreqHz: number;
  motorRpm: number;
  motorSpeedRatioPct: number;
  wingInertiaKgM2: number;
  wingTorqueNm: number;
  conrodForceN: number;
  sfSpar: number;
  sfConrod: number;
  thrustN: number;
  hullDragAtCruiseN: number;
  cruiseSpeedMs: number;
  netGroundSpeedMs: number; // cruiseSpeedMs - draftSpeedMs
  strouhalNumber: number;
  has3AxisControl: boolean;

  // 4-Block Energy Chain
  blocks: [BlockPowerMetrics, BlockPowerMetrics, BlockPowerMetrics, BlockPowerMetrics];
  chainEfficiencyPct: number;
  totalElectricalPowerW: number;
  totalJouleLossW: number;
  auxHeaterW: number;
  totalThermalHeatW: number;
  heatToEnvelopeW: number;
  batteryVoltageNomV: number;
  batteryVoltageLoadV: number;
  voltageSagV: number;
  batteryCurrentA: number;
  cRateActual: number;
  totalBatteryWh: number;
  usableBatteryWh: number;
  dodLimitPct: number;
  dodViolation: boolean;
  runtimeMin: number;

  // Thermal & Helium Pressure Conservation (Steady + 2h + 24h)
  heatTransferCoeffWm2K: number;
  envelopeHeatLossWK: number; // h*S + rad linearized
  steadyDeltaTK: number;
  steadyHeliumTempC: number;
  steadyOverpressurePa: number;
  peakOverpressurePa: number;
  filmHoopStressMPa: number;
  seamSafetyFactor: number;
  reliefValveOpened: boolean;
  permeationRatePctPerDay: number;
  heliumLostFlightPct: number;
  postCoolingOverpressurePa: number;
  pressureRetention2hPct: number;
  pressureRetention24hPct: number;
  thermalBuoyancyShiftG: number;

  // Scoring & Diagnosis
  scores: EngineeringScores;
  status: DiagnosticStatus;
  massBreakdown: MassItem[];
}

export interface MissionSample {
  tMin: number;
  phase: 'powered' | 'cooling';
  socPct: number;
  heliumTempC: number;
  overpressurePa: number;
  heliumMassRetainedPct: number;
  netBuoyancyG: number;
  xPosM: number;
  zAltM: number;
  speedMs: number;
  totalPowerW: number;
  jouleTotalW: number;
  heatToEnvelopeW: number;
  ventedCumulativePct: number;
}

export interface MissionSimResult {
  samples: MissionSample[];
  cutoffTimeMin: number;
  peakTempC: number;
  peakOverpressurePa: number;
  postCoolingOverpressurePa: number;
  finalHeliumRetainedPct: number;
  pressureDropPostCoolPa: number;
  distanceCoveredM: number;
  driftedBackwards: boolean;
  valveTriggered: boolean;
  dodCutoffReached: boolean;
}

export interface MissionWhatIf {
  disableMotor: boolean;
  disableAuxHeater: boolean;
  thermalCouplingPct: number;
  dodLimitPct: number;
  ambientTempC: number;
  heliumPurityPct: number;
  draftSpeedMs: number;
}

export interface DesignPreset {
  id: string;
  shortLabel: string;
  title: string;
  tagline: string;
  design: AirMantaDesign;
}
