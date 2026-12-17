import type {
  AirMantaDesign,
  BatteryId,
  BodyShapeId,
  ConverterId,
  DesignPreset,
  DistributionTopologyId,
  EnvelopeFilmId,
  LubricationId,
  SceneThemeId,
  TailActuatorId,
  ThermalCouplingMode,
  TransmissionId,
  WireGaugeId,
} from '../types/airmanta';

export const SCENE_THEMES: Record<
  SceneThemeId,
  {
    label: string;
    shortLabel: string;
    isLight: boolean;
    stageBackground: string;
    description: string;
  }
> = {
  ciel: {
    label: 'Ciel dégagé & Nuages (Extérieur)',
    shortLabel: 'Ciel',
    isLight: true,
    stageBackground: 'linear-gradient(180deg, #226bc4 0%, #64b0eb 56%, #d9eefc 100%)',
    description: 'Ciel bleu ensoleillé avec nuages 3D dérivants et éclairage naturel.',
  },
  usine: {
    label: 'Usine / Hall Industriel Festo (Intérieur)',
    shortLabel: 'Usine',
    isLight: true,
    stageBackground: 'linear-gradient(180deg, #b8c5d0 0%, #d9e1e7 50%, #a8b4be 100%)',
    description: 'Hall d’usine bionique : charpente métallique, verrières, sol époxy et allées de sécurité.',
  },
  blueprint: {
    label: 'Atelier CAO Cyan-Marine (Technique)',
    shortLabel: 'Blueprint CAO',
    isLight: false,
    stageBackground: 'radial-gradient(circle at 50% 35%, #163a5f 0%, #0d243c 58%, #081728 100%)',
    description: 'Grille d’ingénierie aéronautique bleu marine et cyan pour inspection géométrique.',
  },
  labo_nuit: {
    label: 'Chambre Thermique / Labo Nuit (Contraste Joule)',
    shortLabel: 'Labo Thermique',
    isLight: false,
    stageBackground: 'radial-gradient(circle at 50% 35%, #19283e 0%, #0f1a2b 62%, #09101a 100%)',
    description: 'Studio sombre mettant en relief la chaleur Joule des 4 blocs et le panache vers l’hélium.',
  },
};

export const BODY_SHAPES: Record<
  BodyShapeId,
  {
    label: string;
    shortLabel: string;
    cdHull: number;
    volumeFillFactor: number; // vs pure ellipsoid (pi/6)*L*W*H
    cbOffsetScale: number; // fraction of cabaneHeightMm used as Z_CB
    thermalCouplingBonusPct: number;
    description: string;
  }
> = {
  manta_catia_integrated: {
    label: 'Manta Intégrée (Forme CATIA Air_ray · image de réf.)',
    shortLabel: 'Manta CATIA',
    cdHull: 0.095,
    volumeFillFactor: 0.92,
    cbOffsetScale: 0.18,
    thermalCouplingBonusPct: 18,
    description: 'Corps raie manta caréné effilé + ailes NACA en flèche + empennage en croix (exacte silhouette CATIA).',
  },
  hybrid_bionic_manta: {
    label: 'Manta Hybride Dôme Hélium Intégré (Festo Bionique)',
    shortLabel: 'Manta Hybride',
    cdHull: 0.105,
    volumeFillFactor: 1.0,
    cbOffsetScale: 0.42,
    thermalCouplingBonusPct: 12,
    description: 'Silhouette manta CATIA avec dôme dorsal hélium fondu sans mâts cabane : meilleure finesse aérodynamique.',
  },
  p2_lenticular_cabane: {
    label: 'Enveloppe Lenticulaire Suspendue sur 4 Cabanes (P2 CATIA)',
    shortLabel: 'Lenticulaire P2',
    cdHull: 0.125,
    volumeFillFactor: 1.0,
    cbOffsetScale: 1.0,
    thermalCouplingBonusPct: 0,
    description: 'Enveloppe 650,4 L suspendue à Z=+395 mm (+58 mm garde ailes, bras pendulaire maximal et isolation thermique).',
  },
};

export const ENVELOPE_FILMS: Record<
  EnvelopeFilmId,
  {
    label: string;
    thicknessUm: number;
    densityKgM3: number;
    elasticModulusMPa: number;
    seamLimitPa: number;
    basePermPctPerDay20C200Pa: number; // baseline %/24h at 20C, 200 Pa
    activationEnergyJmol: number;
    weldProvisionG: number;
    isRigidOpen?: boolean;
  }
> = {
  pu_30um: {
    label: 'Film PU 30 µm thermosoudé (P2 CATIA)',
    thicknessUm: 30,
    densityKgM3: 1180,
    elasticModulusMPa: 32,
    seamLimitPa: 950,
    basePermPctPerDay20C200Pa: 1.65,
    activationEnergyJmol: 27500,
    weldProvisionG: 19.0,
  },
  mylar_23um: {
    label: 'Mylar métallisé 23 µm (ultra-étanche)',
    thicknessUm: 23,
    densityKgM3: 1380,
    elasticModulusMPa: 3800,
    seamLimitPa: 1100,
    basePermPctPerDay20C200Pa: 0.55,
    activationEnergyJmol: 24000,
    weldProvisionG: 17.5,
  },
  mylar_30um: {
    label: 'Mylar renforcé 30 µm',
    thicknessUm: 30,
    densityKgM3: 1380,
    elasticModulusMPa: 3800,
    seamLimitPa: 1350,
    basePermPctPerDay20C200Pa: 0.42,
    activationEnergyJmol: 24000,
    weldProvisionG: 20.5,
  },
  rigid_open_p1: {
    label: 'Coque rigide 2,4 mm ouverte (P1 CATIA)',
    thicknessUm: 2400,
    densityKgM3: 1000,
    elasticModulusMPa: 2400,
    seamLimitPa: 5000,
    basePermPctPerDay20C200Pa: 100,
    activationEnergyJmol: 0,
    weldProvisionG: 0,
    isRigidOpen: true,
  },
};

export const BATTERY_CATALOG: Record<
  BatteryId,
  {
    label: string;
    shortLabel: string;
    cells: 0 | 1 | 2 | 3;
    nominalV: number;
    capacityMah: number;
    defaultRIntPerCellMohm: number;
    defaultCRating: number;
    massCatiaG: number;
    massProvisionG: number;
    chemistry: string;
  }
> = {
  none: {
    label: 'Aucune batterie (0 énergie · vol passif pur)',
    shortLabel: 'Sans batterie',
    cells: 0,
    nominalV: 0,
    capacityMah: 0,
    defaultRIntPerCellMohm: 0,
    defaultCRating: 0,
    massCatiaG: 0,
    massProvisionG: 0,
    chemistry: 'Passif',
  },
  lipo_1s_300: {
    label: 'LiPo 1S 300 mAh (3,7 V · micro-vol)',
    shortLabel: '1S 300 mAh',
    cells: 1,
    nominalV: 3.7,
    capacityMah: 300,
    defaultRIntPerCellMohm: 95,
    defaultCRating: 25,
    massCatiaG: 11.5,
    massProvisionG: 1.5,
    chemistry: 'LiPo 1S',
  },
  lipo_2s_300: {
    label: 'LiPo 2S 300 mAh (7,4 V · ultra-sobre)',
    shortLabel: '2S 300 mAh',
    cells: 2,
    nominalV: 7.4,
    capacityMah: 300,
    defaultRIntPerCellMohm: 85,
    defaultCRating: 30,
    massCatiaG: 19.5,
    massProvisionG: 1.8,
    chemistry: 'LiPo 2S',
  },
  lipo_2s_450: {
    label: 'LiPo 2S 450 mAh (7,4 V · P2-B CATIA)',
    shortLabel: '2S 450 mAh (P2)',
    cells: 2,
    nominalV: 7.4,
    capacityMah: 450,
    defaultRIntPerCellMohm: 62,
    defaultCRating: 30,
    massCatiaG: 26.5,
    massProvisionG: 2.0,
    chemistry: 'LiPo 2S',
  },
  lipo_2s_850: {
    label: 'LiPo 2S 850 mAh (7,4 V · longue endurance)',
    shortLabel: '2S 850 mAh',
    cells: 2,
    nominalV: 7.4,
    capacityMah: 850,
    defaultRIntPerCellMohm: 38,
    defaultCRating: 35,
    massCatiaG: 48.0,
    massProvisionG: 2.5,
    chemistry: 'LiPo 2S',
  },
  lipo_3s_1300: {
    label: 'LiPo 3S 1300 mAh (11,1 V · P1 BOM/CATIA)',
    shortLabel: '3S 1300 mAh (P1)',
    cells: 3,
    nominalV: 11.1,
    capacityMah: 1300,
    defaultRIntPerCellMohm: 22,
    defaultCRating: 45,
    massCatiaG: 89.78,
    massProvisionG: 75.22, // real 165 g pack vs CAD placeholder
    chemistry: 'LiPo 3S',
  },
  liion_2s_18650: {
    label: 'Li-Ion 2S 2600 mAh (7,2 V · haute densité / lourd)',
    shortLabel: 'Li-Ion 2S 2600',
    cells: 2,
    nominalV: 7.2,
    capacityMah: 2600,
    defaultRIntPerCellMohm: 45,
    defaultCRating: 5,
    massCatiaG: 96.0,
    massProvisionG: 6.0,
    chemistry: 'Li-Ion 18650',
  },
};

export const DISTRIBUTION_CATALOG: Record<
  DistributionTopologyId,
  {
    label: string;
    shortLabel: string;
    massCatiaG: number;
    massProvisionG: number;
    rdsOnOhm: number;
    switchingLossFrac: number;
    regulatorType: 'none' | 'buck_sync' | 'ldo_linear';
    regulatorEff: number;
    quiescentLogicW: number;
    supportsDualMotor: boolean;
    supportsMotor: boolean;
    description: string;
  }
> = {
  none_passive: {
    label: 'Aucune distribution (système 100 % passif)',
    shortLabel: 'Passif (0 W)',
    massCatiaG: 0,
    massProvisionG: 0,
    rdsOnOhm: 0,
    switchingLossFrac: 0,
    regulatorType: 'none',
    regulatorEff: 1.0,
    quiescentLogicW: 0,
    supportsDualMotor: false,
    supportsMotor: false,
    description: 'Aucune carte ESC ni régulateur : zéro perte Joule de distribution.',
  },
  esc_foc_bec: {
    label: 'Micro-ESC FOC + Buck BEC synchrone + FC/IMU (P2-B)',
    shortLabel: 'ESC FOC + Buck (P2-B)',
    massCatiaG: 9.97,
    massProvisionG: 2.0,
    rdsOnOhm: 0.045,
    switchingLossFrac: 0.025,
    regulatorType: 'buck_sync',
    regulatorEff: 0.92,
    quiescentLogicW: 0.24,
    supportsDualMotor: false,
    supportsMotor: true,
    description: 'Distribution sobre à haut rendement (~95 %), BEC à découpage 5 V et câblage court.',
  },
  dual_esc_pdb_hall: {
    label: 'Double ESC + Carte PDB + 2 Capteurs Hall (P2-A)',
    shortLabel: 'Double ESC + PDB + Hall',
    massCatiaG: 22.5,
    massProvisionG: 5.5,
    rdsOnOhm: 0.065,
    switchingLossFrac: 0.038,
    regulatorType: 'buck_sync',
    regulatorEff: 0.90,
    quiescentLogicW: 0.42,
    supportsDualMotor: true,
    supportsMotor: true,
    description: 'Bus distribué sur 2 voies indépendantes + boucle de phase Hall (surpoids & pertes doublées).',
  },
  esc_30a_ldo_p1: {
    label: 'ESC 30A surdimensionné + Régulateur Linéaire LDO (P1)',
    shortLabel: 'ESC 30A + LDO (P1)',
    massCatiaG: 20.0,
    massProvisionG: 14.0,
    rdsOnOhm: 0.095,
    switchingLossFrac: 0.065,
    regulatorType: 'ldo_linear',
    regulatorEff: 0.45,
    quiescentLogicW: 0.45,
    supportsDualMotor: false,
    supportsMotor: true,
    description: 'BEC linéaire dissipant (V_bat − 5 V)·I en chaleur pure + câblage surdimensionné.',
  },
  micro_buck_telemetry: {
    label: 'Micro-Buck 5 V seul (Gouvernes & Télémétrie sans ESC)',
    shortLabel: 'Micro-Buck Télémétrie',
    massCatiaG: 5.2,
    massProvisionG: 1.2,
    rdsOnOhm: 0.03,
    switchingLossFrac: 0.015,
    regulatorType: 'buck_sync',
    regulatorEff: 0.93,
    quiescentLogicW: 0.16,
    supportsDualMotor: false,
    supportsMotor: false,
    description: 'Alimente uniquement le récepteur/IMU et les micro-servos sans étage de puissance moteur.',
  },
};

export const WIRE_GAUGES: Record<
  WireGaugeId,
  { label: string; ohmPerMeter: number; gPerMeterPair: number }
> = {
  awg26: { label: 'AWG 26 (ultra-léger, R plus élevée)', ohmPerMeter: 0.134, gPerMeterPair: 4.4 },
  awg22: { label: 'AWG 22 (optimal P2-B)', ohmPerMeter: 0.053, gPerMeterPair: 9.2 },
  awg18: { label: 'AWG 18 (faible R, lourd P1)', ohmPerMeter: 0.021, gPerMeterPair: 21.0 },
};

export const THERMAL_COUPLING_MODES: Record<
  ThermalCouplingMode,
  { label: string; defaultPct: number; description: string }
> = {
  cabane_isolated: {
    label: 'Suspendu sur cabanes (400 mm sous enveloppe · P2)',
    defaultPct: 12,
    description: 'Convection naturelle libre : ~10–15 % seulement de la chaleur fatale atteint le ventre PU.',
  },
  baffle_recovery: {
    label: 'Conduit / récupération chaleur fatale vers enveloppe',
    defaultPct: 52,
    description: 'Déflecteur léger guidant le panache chaud des 4 blocs vers la paroi inférieure.',
  },
  direct_envelope_contact: {
    label: 'Couplage thermique direct / module interne enveloppe',
    defaultPct: 82,
    description: 'Transfert quasi intégral de l’effet Joule dans le gaz hélium (risque surpression).',
  },
};

export const CONVERTER_CATALOG: Record<
  ConverterId,
  {
    label: string;
    shortLabel: string;
    hasMotor: boolean;
    motorCount: number;
    massCatiaG: number;
    massProvisionG: number;
    kv: number;
    phaseResistanceOhm: number;
    noLoadCurrentA: number;
    ktNmPerA: number;
    nominalPeakEff: number;
    recommendedRatio: number;
    description: string;
  }
> = {
  none_motor: {
    label: 'Sans moteur (0 convertisseur propulsif · passif)',
    shortLabel: 'Sans moteur (0)',
    hasMotor: false,
    motorCount: 0,
    massCatiaG: 0,
    massProvisionG: 0,
    kv: 0,
    phaseResistanceOhm: 0,
    noLoadCurrentA: 0,
    ktNmPerA: 0,
    nominalPeakEff: 0,
    recommendedRatio: 0,
    description: 'Aucune motorisation : gain de masse maximal et effet Joule moteur nul, mais dérive libre.',
  },
  p2_micro_bl_16_1: {
    label: 'Micro-Brushless + Planétaire 16:1 (P2-B CATIA · 50,3:1)',
    shortLabel: 'Micro-BL 16:1 (P2-B)',
    hasMotor: true,
    motorCount: 1,
    massCatiaG: 31.22,
    massProvisionG: 0.0,
    kv: 1200,
    phaseResistanceOhm: 0.42,
    noLoadCurrentA: 0.09,
    ktNmPerA: 0.00796,
    nominalPeakEff: 0.81,
    recommendedRatio: 50.3,
    description: 'Régime optimal (~6035 tr/min à 2 Hz), couple adapté sans cogging et faible effet Joule.',
  },
  p2_dual_micro_bl: {
    label: 'Bi-Moteur Micro-Brushless indépendant (P2-A)',
    shortLabel: 'Bi-Moteur (P2-A)',
    hasMotor: true,
    motorCount: 2,
    massCatiaG: 56.0,
    massProvisionG: 2.0,
    kv: 1250,
    phaseResistanceOhm: 0.52,
    noLoadCurrentA: 0.16,
    ktNmPerA: 0.00764,
    nominalPeakEff: 0.77,
    recommendedRatio: 50.3,
    description: '2 motoréducteurs indépendants (lacet différentiel), +25 g et pertes Joule majorées.',
  },
  p1_2212_direct: {
    label: 'Brushless 2212 (920 KV) sans planétaire (P1 · 3,14:1)',
    shortLabel: '2212 Direct (P1)',
    hasMotor: true,
    motorCount: 1,
    massCatiaG: 20.21,
    massProvisionG: 61.79, // real 82 g motor vs CAD cylinder
    kv: 920,
    phaseResistanceOhm: 0.34,
    noLoadCurrentA: 0.55,
    ktNmPerA: 0.01038,
    nominalPeakEff: 0.76,
    recommendedRatio: 3.14,
    description: 'Sous-réduit (3,7 % de la vitesse à vide) : fort courant d’appel, cogging et effet Joule extrême.',
  },
  brushed_coreless_n20: {
    label: 'Moteur Brushed Coreless réducté N20 (low-cost)',
    shortLabel: 'Brushed N20',
    hasMotor: true,
    motorCount: 1,
    massCatiaG: 18.5,
    massProvisionG: 1.5,
    kv: 2100,
    phaseResistanceOhm: 1.85,
    noLoadCurrentA: 0.11,
    ktNmPerA: 0.00455,
    nominalPeakEff: 0.61,
    recommendedRatio: 65.0,
    description: 'Léger et peu coûteux, mais résistance bobinage élevée (1,85 Ω) et usure balais/échauffement.',
  },
};

export const TAIL_ACTUATORS: Record<
  TailActuatorId,
  { label: string; massCatiaG: number; massProvisionG: number; avgPowerW: number; rCoilOhm: number; has3Axis: boolean }
> = {
  none: {
    label: 'Empennage fixe (0 servo · P1)',
    massCatiaG: 0,
    massProvisionG: 0,
    avgPowerW: 0,
    rCoilOhm: 0,
    has3Axis: false,
  },
  single_rudder_5g: {
    label: '1 × Micro-servo 5 g (lacet seul)',
    massCatiaG: 2.97,
    massProvisionG: 1.5,
    avgPowerW: 0.16,
    rCoilOhm: 4.5,
    has3Axis: false,
  },
  dual_servo_5g: {
    label: '2 × Micro-servos 5 g Dépron (Tangage + Lacet · P2-B)',
    massCatiaG: 5.94,
    massProvisionG: 3.0,
    avgPowerW: 0.32,
    rCoilOhm: 4.5,
    has3Axis: true,
  },
};

export const TRANSMISSION_CATALOG: Record<
  TransmissionId,
  {
    label: string;
    shortLabel: string;
    hasTransmission: boolean;
    massCatiaG: number;
    massProvisionG: number;
    baseEfficiency: number;
    defaultRatio: number;
    symmetryErrorDeg: number;
    sfConrodBase: number;
    description: string;
  }
> = {
  none_passive: {
    label: 'Sans transmission battante (ailes fixes / passif)',
    shortLabel: 'Sans transmission',
    hasTransmission: false,
    massCatiaG: 0,
    massProvisionG: 0,
    baseEfficiency: 1.0,
    defaultRatio: 0,
    symmetryErrorDeg: 0,
    sfConrodBase: 99,
    description: 'Élimine vilebrequin, crosses, engrenages et frottements mécaniques (~60 g économisés).',
  },
  p2_crank_pom44_cfrp: {
    label: 'Vilebrequin creux Al7075 + Roue 44T POM + Crosses PA12 (P2-B)',
    shortLabel: 'Al7075 + POM 44T (P2-B)',
    hasTransmission: true,
    massCatiaG: 60.81, // AR_06 49.06 + AR_07 5.22 + AR_08 6.53
    massProvisionG: 2.0,
    baseEfficiency: 0.87,
    defaultRatio: 50.3,
    symmetryErrorDeg: 0.0,
    sfConrodBase: 38.6,
    description: '1 DDL Kutzbach, 0 clash CATIA sur 72 pas, symétrie absolue 0,000° et haut rendement.',
  },
  p1_steel_shaft_solid: {
    label: 'Arbre Inox plein Ø10 + 44T Acier plein + Bielles 7075 (P1)',
    shortLabel: 'Arbre Inox Plein (P1)',
    hasTransmission: true,
    massCatiaG: 65.75, // CATIA raw default density; real steel is +267 g
    massProvisionG: 266.66,
    baseEfficiency: 0.74,
    defaultRatio: 3.14,
    symmetryErrorDeg: 0.0,
    sfConrodBase: 22.0,
    description: 'Très lourd en densités réelles (~332 g) et réduction insuffisante (3,14:1) induisant de fortes pertes.',
  },
  p2_dual_crank_hall: {
    label: 'Bi-Vilebrequin indépendant + Indexation Hall (P2-A)',
    shortLabel: 'Bi-Vilebrequin (P2-A)',
    hasTransmission: true,
    massCatiaG: 74.5,
    massProvisionG: 3.5,
    baseEfficiency: 0.84,
    defaultRatio: 50.3,
    symmetryErrorDeg: 2.4,
    sfConrodBase: 34.0,
    description: 'Double mécanique gauche/droite : dérive de phase possible en roulis sans boucle Hall.',
  },
  gt2_belt_ultra: {
    label: 'Courroie crantée GT2 + Poulies PA12 ultra-légères',
    shortLabel: 'Courroie GT2',
    hasTransmission: true,
    massCatiaG: 48.5,
    massProvisionG: 2.0,
    baseEfficiency: 0.90,
    defaultRatio: 48.0,
    symmetryErrorDeg: 0.0,
    sfConrodBase: 32.0,
    description: 'Silencieuse, rendement élevé (90 %) et masse réduite (-12 g), mais sensible à la tension.',
  },
};

export const LUBRICATION_MODES: Record<
  LubricationId,
  { label: string; effDelta: number }
> = {
  dry_ptfe: { label: 'PTFE sec (optimal POM/PA12)', effDelta: 0.02 },
  grease_std: { label: 'Graisse silicone standard', effDelta: 0.0 },
  unlubricated: { label: 'À sec sans lubrifiant (+frottement)', effDelta: -0.09 },
};

export const DESIGN_PRESETS: DesignPreset[] = [
  {
    id: 'p2_optimal',
    shortLabel: 'P2-B Optimal (CATIA)',
    title: 'Prototype 2-B — Optimal, Efficace & Sobre',
    tagline: 'Enveloppe 650,4 L PU 30 µm · 580,8 g CAO (616 g réel) · 1 moteur 50,3:1 + 2 servos 5 g',
    design: {
      name: 'Festo Air_ray — Prototype 2-B (Optimal & Sobre)',
      envelope: {
        bodyShape: 'p2_lenticular_cabane',
        lengthMm: 1950,
        widthMm: 1300,
        heightMm: 490,
        filmId: 'pu_30um',
        sealed: true,
        initialOverpressurePa: 200,
        reliefValvePa: 900,
        cabaneHeightMm: 395,
      },
      structure: {
        prototypeBase: 'p2_optimal',
        wingspanMm: 1500,
        includeBuildProvision: true,
      },
      alimenter: {
        batteryId: 'lipo_2s_450',
        dodLimitPct: 80,
        cRating: 30,
        rIntOverrideMohm: 62,
      },
      distribuer: {
        topologyId: 'esc_foc_bec',
        wireGauge: 'awg22',
        wireLengthCm: 35,
        thermalCouplingMode: 'cabane_isolated',
        thermalCouplingPct: 12,
        auxHeaterW: 0,
      },
      convertir: {
        converterId: 'p2_micro_bl_16_1',
        flapFreqHz: 2.0,
        tailActuators: 'dual_servo_5g',
      },
      transmettre: {
        transmissionId: 'p2_crank_pom44_cfrp',
        gearRatio: 50.3,
        phaseLagDeg: -30,
        flapAmplitudeDeg: 21.6,
        lubrication: 'dry_ptfe',
      },
      env: {
        sceneTheme: 'usine',
        ambientTempC: 20,
        pressureHpa: 1013.25,
        humidityPct: 50,
        heliumPurityPct: 95,
        draftSpeedMs: 0.25,
        flightDurationMin: 30,
      },
    },
  },
  {
    id: 'p1_catia',
    shortLabel: 'P1 CATIA (Réf.)',
    title: 'Prototype 1 — CATIA V5 Réel (Non-Volant)',
    tagline: 'Coque ouverte 2,4 mm (0 L étanche) · 3980,4 g CATIA · 2212 (3,14:1) · Fort effet Joule',
    design: {
      name: 'Festo Air_ray — Prototype 1 (CATIA Réel)',
      envelope: {
        bodyShape: 'manta_catia_integrated',
        lengthMm: 620,
        widthMm: 276,
        heightMm: 176,
        filmId: 'rigid_open_p1',
        sealed: false,
        initialOverpressurePa: 0,
        reliefValvePa: 900,
        cabaneHeightMm: 0,
      },
      structure: {
        prototypeBase: 'p1_catia',
        wingspanMm: 1500,
        includeBuildProvision: false,
      },
      alimenter: {
        batteryId: 'lipo_3s_1300',
        dodLimitPct: 80,
        cRating: 45,
        rIntOverrideMohm: 22,
      },
      distribuer: {
        topologyId: 'esc_30a_ldo_p1',
        wireGauge: 'awg18',
        wireLengthCm: 60,
        thermalCouplingMode: 'direct_envelope_contact',
        thermalCouplingPct: 75,
        auxHeaterW: 0,
      },
      convertir: {
        converterId: 'p1_2212_direct',
        flapFreqHz: 2.0,
        tailActuators: 'none',
      },
      transmettre: {
        transmissionId: 'p1_steel_shaft_solid',
        gearRatio: 3.14,
        phaseLagDeg: -60,
        flapAmplitudeDeg: 24.9,
        lubrication: 'grease_std',
      },
      env: {
        sceneTheme: 'usine',
        ambientTempC: 20,
        pressureHpa: 1013.25,
        humidityPct: 50,
        heliumPurityPct: 95,
        draftSpeedMs: 0.25,
        flightDurationMin: 30,
      },
    },
  },
  {
    id: 'p2_dual_motor',
    shortLabel: 'P2-A Bi-Moteur',
    title: 'Prototype 2-A — Bi-Moteur Différentiel + Hall',
    tagline: '2 moteurs + 2 ESC + PDB · Marge critique sous 650 L · Pertes Joule doublées',
    design: {
      name: 'Festo Air_ray — Prototype 2-A (Bi-Moteur)',
      envelope: {
        bodyShape: 'p2_lenticular_cabane',
        lengthMm: 1950,
        widthMm: 1300,
        heightMm: 490,
        filmId: 'pu_30um',
        sealed: true,
        initialOverpressurePa: 200,
        reliefValvePa: 900,
        cabaneHeightMm: 395,
      },
      structure: {
        prototypeBase: 'p2_optimal',
        wingspanMm: 1500,
        includeBuildProvision: true,
      },
      alimenter: {
        batteryId: 'lipo_2s_450',
        dodLimitPct: 80,
        cRating: 30,
        rIntOverrideMohm: 62,
      },
      distribuer: {
        topologyId: 'dual_esc_pdb_hall',
        wireGauge: 'awg22',
        wireLengthCm: 55,
        thermalCouplingMode: 'cabane_isolated',
        thermalCouplingPct: 14,
        auxHeaterW: 0,
      },
      convertir: {
        converterId: 'p2_dual_micro_bl',
        flapFreqHz: 2.0,
        tailActuators: 'single_rudder_5g',
      },
      transmettre: {
        transmissionId: 'p2_dual_crank_hall',
        gearRatio: 50.3,
        phaseLagDeg: -30,
        flapAmplitudeDeg: 21.6,
        lubrication: 'dry_ptfe',
      },
      env: {
        sceneTheme: 'usine',
        ambientTempC: 20,
        pressureHpa: 1013.25,
        humidityPct: 50,
        heliumPurityPct: 95,
        draftSpeedMs: 0.25,
        flightDurationMin: 30,
      },
    },
  },
  {
    id: 'p2_no_motor',
    shortLabel: 'P2 Sans Moteur',
    title: 'Prototype 2-0 — Sans Moteur (Aérostatique Pur)',
    tagline: '0 moteur · 0 transmission · Sobriété & conservation He maximales · Dérive libre',
    design: {
      name: 'Festo Air_ray — P2 Sans Moteur (Passif)',
      envelope: {
        bodyShape: 'p2_lenticular_cabane',
        lengthMm: 1950,
        widthMm: 1300,
        heightMm: 490,
        filmId: 'pu_30um',
        sealed: true,
        initialOverpressurePa: 200,
        reliefValvePa: 900,
        cabaneHeightMm: 395,
      },
      structure: {
        prototypeBase: 'p2_optimal',
        wingspanMm: 1500,
        includeBuildProvision: true,
      },
      alimenter: {
        batteryId: 'lipo_2s_300',
        dodLimitPct: 80,
        cRating: 30,
        rIntOverrideMohm: 85,
      },
      distribuer: {
        topologyId: 'micro_buck_telemetry',
        wireGauge: 'awg26',
        wireLengthCm: 25,
        thermalCouplingMode: 'cabane_isolated',
        thermalCouplingPct: 10,
        auxHeaterW: 0,
      },
      convertir: {
        converterId: 'none_motor',
        flapFreqHz: 0,
        tailActuators: 'dual_servo_5g',
      },
      transmettre: {
        transmissionId: 'none_passive',
        gearRatio: 0,
        phaseLagDeg: -30,
        flapAmplitudeDeg: 0,
        lubrication: 'dry_ptfe',
      },
      env: {
        sceneTheme: 'usine',
        ambientTempC: 20,
        pressureHpa: 1013.25,
        humidityPct: 50,
        heliumPurityPct: 95,
        draftSpeedMs: 0.25,
        flightDurationMin: 30,
      },
    },
  },
  {
    id: 'p2_joule_heater',
    shortLabel: 'P2 + Chaleur Joule',
    title: 'Prototype 2-B + Effet Chaleur Volontaire (+15 W)',
    tagline: 'Couplage thermique direct (82 %) + résistance 15 W · Test conservation pression He',
    design: {
      name: 'Festo Air_ray — P2-B + Chauffage Joule (15 W)',
      envelope: {
        bodyShape: 'p2_lenticular_cabane',
        lengthMm: 1950,
        widthMm: 1300,
        heightMm: 490,
        filmId: 'pu_30um',
        sealed: true,
        initialOverpressurePa: 200,
        reliefValvePa: 900,
        cabaneHeightMm: 395,
      },
      structure: {
        prototypeBase: 'p2_optimal',
        wingspanMm: 1500,
        includeBuildProvision: true,
      },
      alimenter: {
        batteryId: 'lipo_2s_450',
        dodLimitPct: 80,
        cRating: 30,
        rIntOverrideMohm: 62,
      },
      distribuer: {
        topologyId: 'esc_foc_bec',
        wireGauge: 'awg22',
        wireLengthCm: 35,
        thermalCouplingMode: 'direct_envelope_contact',
        thermalCouplingPct: 82,
        auxHeaterW: 15,
      },
      convertir: {
        converterId: 'p2_micro_bl_16_1',
        flapFreqHz: 2.0,
        tailActuators: 'dual_servo_5g',
      },
      transmettre: {
        transmissionId: 'p2_crank_pom44_cfrp',
        gearRatio: 50.3,
        phaseLagDeg: -30,
        flapAmplitudeDeg: 21.6,
        lubrication: 'dry_ptfe',
      },
      env: {
        sceneTheme: 'usine',
        ambientTempC: 20,
        pressureHpa: 1013.25,
        humidityPct: 50,
        heliumPurityPct: 95,
        draftSpeedMs: 0.25,
        flightDurationMin: 30,
      },
    },
  },
  {
    id: 'p2_manta_catia',
    shortLabel: 'P2 Manta (Forme CATIA)',
    title: 'Prototype 2 — Forme Manta Intégrée (Silhouette CATIA)',
    tagline: 'Silhouette exacte Air_ray CATIA · Corps hélium intégré 650 L PU 30 µm · Traînée réduite (-24 %)',
    design: {
      name: 'Festo Air_ray — P2 Manta Intégrée (Forme CATIA)',
      envelope: {
        bodyShape: 'manta_catia_integrated',
        lengthMm: 2000,
        widthMm: 1340,
        heightMm: 505,
        filmId: 'pu_30um',
        sealed: true,
        initialOverpressurePa: 200,
        reliefValvePa: 900,
        cabaneHeightMm: 180,
      },
      structure: {
        prototypeBase: 'p2_optimal',
        wingspanMm: 1500,
        includeBuildProvision: true,
      },
      alimenter: {
        batteryId: 'lipo_2s_450',
        dodLimitPct: 80,
        cRating: 30,
        rIntOverrideMohm: 62,
      },
      distribuer: {
        topologyId: 'esc_foc_bec',
        wireGauge: 'awg22',
        wireLengthCm: 35,
        thermalCouplingMode: 'baffle_recovery',
        thermalCouplingPct: 30,
        auxHeaterW: 0,
      },
      convertir: {
        converterId: 'p2_micro_bl_16_1',
        flapFreqHz: 2.0,
        tailActuators: 'dual_servo_5g',
      },
      transmettre: {
        transmissionId: 'p2_crank_pom44_cfrp',
        gearRatio: 50.3,
        phaseLagDeg: -30,
        flapAmplitudeDeg: 21.6,
        lubrication: 'dry_ptfe',
      },
      env: {
        sceneTheme: 'ciel',
        ambientTempC: 20,
        pressureHpa: 1013.25,
        humidityPct: 50,
        heliumPurityPct: 95,
        draftSpeedMs: 0.25,
        flightDurationMin: 30,
      },
    },
  },
];

export const DEFAULT_DESIGN: AirMantaDesign = DESIGN_PRESETS[DESIGN_PRESETS.length - 1].design;
