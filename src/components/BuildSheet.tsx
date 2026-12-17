import {
  BATTERY_CATALOG,
  BODY_SHAPES,
  CONVERTER_CATALOG,
  DISTRIBUTION_CATALOG,
  ENVELOPE_FILMS,
  LUBRICATION_MODES,
  SCENE_THEMES,
  TAIL_ACTUATORS,
  THERMAL_COUPLING_MODES,
  TRANSMISSION_CATALOG,
  WIRE_GAUGES,
} from '../physics/presets';
import type {
  AirMantaDesign,
  AirMantaMetrics,
  BatteryId,
  BodyShapeId,
  BuildSheetTab,
  ConverterId,
  DistributionTopologyId,
  EnvelopeFilmId,
  LubricationId,
  PrototypeBase,
  SceneThemeId,
  TailActuatorId,
  ThermalCouplingMode,
  TransmissionId,
  WireGaugeId,
} from '../types/airmanta';

interface BuildSheetProps {
  design: AirMantaDesign;
  metrics: AirMantaMetrics;
  activeTab: BuildSheetTab;
  onTabChange: (tab: BuildSheetTab) => void;
  onChange: (next: AirMantaDesign) => void;
  onApplyPreset: (presetId: string) => void;
  activePresetId: string | null;
}

/**
 * Clean minimalist technical SVG icons echoing Festo.com's white product category carousel
 * (Actionneurs, Moteurs, Préhenseurs, Distributeurs, Capteurs).
 */
function ComponentSvg({ id }: { id: BuildSheetTab }) {
  switch (id) {
    case 'envelope':
      return (
        <svg width="52" height="36" viewBox="0 0 52 36" fill="none">
          <ellipse cx="26" cy="18" rx="22" ry="11" fill="#e6f4fc" stroke="#0091dc" strokeWidth="1.8" />
          <line x1="6" y1="18" x2="46" y2="18" stroke="#0091dc" strokeWidth="1" strokeDasharray="3 2" />
          <text x="26" y="21" textAnchor="middle" fontSize="9" fontWeight="700" fill="#07223b">He</text>
        </svg>
      );
    case 'alimenter':
      return (
        <svg width="52" height="36" viewBox="0 0 52 36" fill="none">
          <rect x="8" y="9" width="32" height="18" rx="2" fill="#e8eef3" stroke="#3c4854" strokeWidth="1.6" />
          <rect x="40" y="14" width="4" height="8" fill="#3c4854" />
          <rect x="12" y="13" width="18" height="10" fill="#0091dc" />
          <line x1="33" y1="13" x2="33" y2="23" stroke="#3c4854" strokeWidth="1" strokeDasharray="2 2" />
        </svg>
      );
    case 'distribuer':
      return (
        <svg width="52" height="36" viewBox="0 0 52 36" fill="none">
          <rect x="9" y="11" width="34" height="16" rx="1.5" fill="#dfe6ed" stroke="#3c4854" strokeWidth="1.5" />
          <rect x="14" y="6" width="5" height="5" fill="#0091dc" />
          <rect x="23.5" y="6" width="5" height="5" fill="#0091dc" />
          <rect x="33" y="6" width="5" height="5" fill="#0091dc" />
          <rect x="14" y="16" width="24" height="6" fill="#07223b" />
        </svg>
      );
    case 'convertir':
      return (
        <svg width="52" height="36" viewBox="0 0 52 36" fill="none">
          <rect x="10" y="10" width="24" height="16" rx="2" fill="#cfd8e0" stroke="#3c4854" strokeWidth="1.5" />
          <rect x="34" y="14" width="10" height="8" fill="#0091dc" />
          <line x1="15" y1="10" x2="15" y2="26" stroke="#64748b" strokeWidth="1.2" />
          <line x1="20" y1="10" x2="20" y2="26" stroke="#64748b" strokeWidth="1.2" />
          <line x1="25" y1="10" x2="25" y2="26" stroke="#64748b" strokeWidth="1.2" />
        </svg>
      );
    case 'transmettre':
      return (
        <svg width="52" height="36" viewBox="0 0 52 36" fill="none">
          <circle cx="19" cy="18" r="9" fill="#e6edf3" stroke="#3c4854" strokeWidth="1.8" />
          <circle cx="19" cy="18" r="3" fill="#0091dc" />
          <circle cx="34" cy="18" r="6" fill="#d5e5f2" stroke="#0091dc" strokeWidth="1.8" />
          <circle cx="34" cy="18" r="2" fill="#07223b" />
        </svg>
      );
    case 'structure':
      return (
        <svg width="52" height="36" viewBox="0 0 52 36" fill="none">
          <path d="M26 7 L46 19 L34 22 L26 29 L18 22 L6 19 Z" fill="#e6f0f7" stroke="#3c4854" strokeWidth="1.6" />
          <line x1="26" y1="7" x2="26" y2="29" stroke="#0091dc" strokeWidth="1.4" />
        </svg>
      );
    case 'env':
      return (
        <svg width="52" height="36" viewBox="0 0 52 36" fill="none">
          <circle cx="20" cy="15" r="6" fill="#e6f4fc" stroke="#0091dc" strokeWidth="1.5" />
          <path d="M12 24 H38" stroke="#3c4854" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M28 13 C33 13 36 16 40 16" stroke="#0091dc" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M28 18 C32 18 35 20 39 20" stroke="#64748b" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
}

const COMPONENT_TABS: { id: BuildSheetTab; label: string; sub: string }[] = [
  { id: 'envelope', label: 'Enveloppe & Forme', sub: 'Hélium & 3D' },
  { id: 'alimenter', label: '1. Alimenter', sub: 'LiPo · DoD 80%' },
  { id: 'distribuer', label: '2. Distribuer', sub: 'ESC · Thermique' },
  { id: 'convertir', label: '3. Convertir', sub: 'Moteurs · Servos' },
  { id: 'transmettre', label: '4. Transmettre', sub: 'Cinématique' },
  { id: 'structure', label: 'Cellule & Ailes', sub: 'CATIA P1 / P2' },
  { id: 'env', label: 'Environnement', sub: 'Décor & Air' },
];

export function BuildSheet({
  design,
  metrics,
  activeTab,
  onTabChange,
  onChange,
}: BuildSheetProps) {
  const updateEnvelope = (patch: Partial<AirMantaDesign['envelope']>) =>
    onChange({ ...design, envelope: { ...design.envelope, ...patch } });
  const updateStructure = (patch: Partial<AirMantaDesign['structure']>) =>
    onChange({ ...design, structure: { ...design.structure, ...patch } });
  const updateAlimenter = (patch: Partial<AirMantaDesign['alimenter']>) =>
    onChange({ ...design, alimenter: { ...design.alimenter, ...patch } });
  const updateDistribuer = (patch: Partial<AirMantaDesign['distribuer']>) =>
    onChange({ ...design, distribuer: { ...design.distribuer, ...patch } });
  const updateConvertir = (patch: Partial<AirMantaDesign['convertir']>) =>
    onChange({ ...design, convertir: { ...design.convertir, ...patch } });
  const updateTransmettre = (patch: Partial<AirMantaDesign['transmettre']>) =>
    onChange({ ...design, transmettre: { ...design.transmettre, ...patch } });
  const updateEnv = (patch: Partial<AirMantaDesign['env']>) =>
    onChange({ ...design, env: { ...design.env, ...patch } });

  const currentBatt = BATTERY_CATALOG[design.alimenter.batteryId];
  const currentDist = DISTRIBUTION_CATALOG[design.distribuer.topologyId];
  const currentConv = CONVERTER_CATALOG[design.convertir.converterId];
  const currentTrans = TRANSMISSION_CATALOG[design.transmettre.transmissionId];
  const activeTabMeta = COMPONENT_TABS.find((t) => t.id === activeTab)!;

  return (
    <section aria-label="Sélecteur de composants et paramètres Air Manta">
      {/* Signature Festo White Horizontal Component Icon Strip */}
      <div className="festo-component-strip" role="tablist" aria-label="Sous-systèmes et 4 blocs">
        {COMPONENT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            className={`festo-comp-item ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => onTabChange(t.id)}
          >
            <div className="festo-comp-icon">
              <ComponentSvg id={t.id} />
            </div>
            <span className="festo-comp-label">{t.label}</span>
            <span className="festo-comp-tag">{t.sub}</span>
          </button>
        ))}
      </div>

      {/* Expanded Horizontal Precision Parameter Drawer */}
      <div className="festo-config-drawer">
        <div className="festo-config-head">
          <h2>
            Paramètres — {activeTabMeta.label}{' '}
            <span style={{ fontWeight: 500, fontSize: 13, color: 'var(--ink-muted)' }}>
              ({activeTabMeta.sub})
            </span>
          </h2>
          <span style={{ fontSize: 12, fontFamily: 'JetBrains Mono, monospace', color: 'var(--ink-muted)' }}>
            CATIA V5 R21 · Unités : mm, g, Pa, W
          </span>
        </div>

        {activeTab === 'envelope' && (
          <div>
            <div className="festo-config-grid">
              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Forme 3D / Silhouette de l’engin</span>
                </div>
                <select
                  className="select-input"
                  value={design.envelope.bodyShape}
                  onChange={(e) => updateEnvelope({ bodyShape: e.target.value as BodyShapeId })}
                >
                  {(Object.keys(BODY_SHAPES) as BodyShapeId[]).map((id) => (
                    <option key={id} value={id}>
                      {BODY_SHAPES[id].label}
                    </option>
                  ))}
                </select>
                <div className="control-hint">{BODY_SHAPES[design.envelope.bodyShape].description}</div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Matériau d’enveloppe / carénage</span>
                </div>
                <select
                  className="select-input"
                  value={design.envelope.filmId}
                  onChange={(e) => {
                    const filmId = e.target.value as EnvelopeFilmId;
                    const isP1Rigid = filmId === 'rigid_open_p1';
                    updateEnvelope({
                      filmId,
                      sealed: !isP1Rigid,
                      lengthMm: isP1Rigid ? 620 : Math.max(1500, design.envelope.lengthMm),
                      widthMm: isP1Rigid ? 276 : Math.max(1050, design.envelope.widthMm),
                      heightMm: isP1Rigid ? 176 : Math.max(360, design.envelope.heightMm),
                      cabaneHeightMm: isP1Rigid ? 0 : Math.max(180, design.envelope.cabaneHeightMm || 395),
                      initialOverpressurePa: isP1Rigid ? 0 : Math.max(150, design.envelope.initialOverpressurePa || 200),
                    });
                  }}
                >
                  {(Object.keys(ENVELOPE_FILMS) as EnvelopeFilmId[]).map((id) => (
                    <option key={id} value={id}>
                      {ENVELOPE_FILMS[id].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Étanchéité gaz Hélium</span>
                </div>
                <div className="toggle-row">
                  <span>Enveloppe hermétique (scellée He)</span>
                  <input
                    type="checkbox"
                    checked={design.envelope.sealed && design.envelope.filmId !== 'rigid_open_p1'}
                    disabled={design.envelope.filmId === 'rigid_open_p1'}
                    onChange={(e) => updateEnvelope({ sealed: e.target.checked })}
                  />
                </div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Longueur enveloppe L</span>
                  <span className="control-value">{design.envelope.lengthMm} mm</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={600}
                  max={2400}
                  step={25}
                  value={design.envelope.lengthMm}
                  onChange={(e) => updateEnvelope({ lengthMm: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Largeur lenticulaire W</span>
                  <span className="control-value">{design.envelope.widthMm} mm</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={270}
                  max={1650}
                  step={20}
                  value={design.envelope.widthMm}
                  onChange={(e) => updateEnvelope({ widthMm: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Épaisseur verticale H</span>
                  <span className="control-value">{design.envelope.heightMm} mm</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={170}
                  max={700}
                  step={10}
                  value={design.envelope.heightMm}
                  onChange={(e) => updateEnvelope({ heightMm: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Hauteur suspension CB (Z_CB)</span>
                  <span className="control-value">+{design.envelope.cabaneHeightMm} mm</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={0}
                  max={500}
                  step={5}
                  value={design.envelope.cabaneHeightMm}
                  onChange={(e) => updateEnvelope({ cabaneHeightMm: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Surpression initiale ΔP₀</span>
                  <span className="control-value">+{design.envelope.initialOverpressurePa} Pa</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={50}
                  max={500}
                  step={10}
                  value={design.envelope.initialOverpressurePa}
                  onChange={(e) => updateEnvelope({ initialOverpressurePa: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Seuil soupape sécurité soudures</span>
                  <span className="control-value">{design.envelope.reliefValvePa} Pa</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={400}
                  max={1400}
                  step={50}
                  value={design.envelope.reliefValvePa}
                  onChange={(e) => updateEnvelope({ reliefValvePa: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="info-callout">
              Volume : <strong>{metrics.volumeL.toFixed(1)} L</strong> (étanche :{' '}
              <strong>{metrics.effectiveSealedVolumeL.toFixed(1)} L</strong>) · Surface :{' '}
              <strong>{metrics.envelopeSurfaceM2.toFixed(2)} m²</strong> · Garde aile PMH :{' '}
              <strong>{metrics.wingEnvelopeClearanceMm.toFixed(1)} mm</strong>.
            </div>
          </div>
        )}

        {activeTab === 'alimenter' && (
          <div>
            <div className="festo-config-grid">
              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Source d’énergie (LiPo 1S / 2S / 3S / Li-Ion)</span>
                </div>
                <select
                  className="select-input"
                  value={design.alimenter.batteryId}
                  onChange={(e) => {
                    const batteryId = e.target.value as BatteryId;
                    const b = BATTERY_CATALOG[batteryId];
                    updateAlimenter({
                      batteryId,
                      rIntOverrideMohm: b.defaultRIntPerCellMohm,
                      cRating: b.defaultCRating,
                    });
                  }}
                >
                  {(Object.keys(BATTERY_CATALOG) as BatteryId[]).map((id) => (
                    <option key={id} value={id}>
                      {BATTERY_CATALOG[id].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Marge de décharge DoD (règle ≤ 80 %)</span>
                  <span
                    className="control-value"
                    style={{ color: design.alimenter.dodLimitPct > 80 ? 'var(--bad)' : 'var(--good)' }}
                  >
                    {design.alimenter.dodLimitPct} % (réserve {100 - design.alimenter.dodLimitPct} %)
                  </span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={50}
                  max={95}
                  step={5}
                  value={design.alimenter.dodLimitPct}
                  onChange={(e) => updateAlimenter({ dodLimitPct: Number(e.target.value) })}
                />
                <div className="control-hint">
                  Respecter <strong>80 % DoD max</strong> (20 % de réserve) protège la LiPo contre la décharge profonde.
                </div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Résistance interne R_int / cellule</span>
                  <span className="control-value">{design.alimenter.rIntOverrideMohm} mΩ</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={10}
                  max={160}
                  step={2}
                  disabled={currentBatt.cells === 0}
                  value={design.alimenter.rIntOverrideMohm}
                  onChange={(e) => updateAlimenter({ rIntOverrideMohm: Number(e.target.value) })}
                />
                <div className="control-hint">
                  Fixe les pertes Joule internes <code>P_J1 = I² · N·R_int</code> et le voltage sag.
                </div>
              </div>
            </div>

            <div className={`info-callout ${metrics.dodViolation ? 'bad' : 'good'}`}>
              Pack <strong>{currentBatt.shortLabel}</strong> ({metrics.blocks[0].massG.toFixed(1)} g) :{' '}
              <strong>{metrics.usableBatteryWh.toFixed(2)} Wh</strong> utiles sur{' '}
              <strong>{metrics.totalBatteryWh.toFixed(2)} Wh</strong> · Courant{' '}
              <strong>{metrics.batteryCurrentA.toFixed(2)} A</strong> ({metrics.cRateActual.toFixed(1)} C) ·{' '}
              Pertes Joule internes : <strong>{metrics.blocks[0].jouleLossW.toFixed(3)} W</strong>.
            </div>
          </div>
        )}

        {activeTab === 'distribuer' && (
          <div>
            <div className="festo-config-grid">
              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Architecture de distribution d’énergie</span>
                </div>
                <select
                  className="select-input"
                  value={design.distribuer.topologyId}
                  onChange={(e) => updateDistribuer({ topologyId: e.target.value as DistributionTopologyId })}
                >
                  {(Object.keys(DISTRIBUTION_CATALOG) as DistributionTopologyId[]).map((id) => (
                    <option key={id} value={id}>
                      {DISTRIBUTION_CATALOG[id].label}
                    </option>
                  ))}
                </select>
                <div className="control-hint">{currentDist.description}</div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Section câblage (R cuivre vs masse)</span>
                </div>
                <select
                  className="select-input"
                  value={design.distribuer.wireGauge}
                  onChange={(e) => updateDistribuer({ wireGauge: e.target.value as WireGaugeId })}
                >
                  {(Object.keys(WIRE_GAUGES) as WireGaugeId[]).map((id) => (
                    <option key={id} value={id}>
                      {WIRE_GAUGES[id].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Longueur faisceau aller-retour</span>
                  <span className="control-value">{design.distribuer.wireLengthCm} cm</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={15}
                  max={120}
                  step={5}
                  value={design.distribuer.wireLengthCm}
                  onChange={(e) => updateDistribuer({ wireLengthCm: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Routage thermique vers l’enveloppe Hélium</span>
                </div>
                <select
                  className="select-input"
                  value={design.distribuer.thermalCouplingMode}
                  onChange={(e) => {
                    const mode = e.target.value as ThermalCouplingMode;
                    updateDistribuer({
                      thermalCouplingMode: mode,
                      thermalCouplingPct: THERMAL_COUPLING_MODES[mode].defaultPct,
                    });
                  }}
                >
                  {(Object.keys(THERMAL_COUPLING_MODES) as ThermalCouplingMode[]).map((id) => (
                    <option key={id} value={id}>
                      {THERMAL_COUPLING_MODES[id].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Fraction de chaleur couplée η_th</span>
                  <span className="control-value">{design.distribuer.thermalCouplingPct} %</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={0}
                  max={95}
                  step={1}
                  value={design.distribuer.thermalCouplingPct}
                  onChange={(e) => updateDistribuer({ thermalCouplingPct: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Chauffage Joule volontaire (test)</span>
                  <span
                    className="control-value"
                    style={{ color: design.distribuer.auxHeaterW > 0 ? 'var(--bad)' : 'var(--festo-navy)' }}
                  >
                    +{design.distribuer.auxHeaterW} W
                  </span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={design.distribuer.auxHeaterW}
                  onChange={(e) => updateDistribuer({ auxHeaterW: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className={`info-callout ${design.distribuer.auxHeaterW > 0 ? 'bad' : ''}`}>
              Pertes distribution : <strong>{metrics.blocks[1].jouleLossW.toFixed(2)} W</strong> · Chaleur totale reçue
              par l’hélium : <strong>{metrics.heatToEnvelopeW.toFixed(2)} W</strong> → ΔT ={' '}
              <strong>+{metrics.steadyDeltaTK.toFixed(2)} °C</strong>, ΔP ={' '}
              <strong>{metrics.steadyOverpressurePa.toFixed(0)} Pa</strong>.
            </div>
          </div>
        )}

        {activeTab === 'convertir' && (
          <div>
            <div className="festo-config-grid">
              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Convertisseur électromécanique (moteur ou non)</span>
                </div>
                <select
                  className="select-input"
                  value={design.convertir.converterId}
                  onChange={(e) => {
                    const converterId = e.target.value as ConverterId;
                    const c = CONVERTER_CATALOG[converterId];
                    onChange({
                      ...design,
                      convertir: {
                        ...design.convertir,
                        converterId,
                        flapFreqHz: c.hasMotor ? Math.max(1.5, design.convertir.flapFreqHz || 2.0) : 0,
                      },
                      transmettre: {
                        ...design.transmettre,
                        transmissionId: c.hasMotor
                          ? design.transmettre.transmissionId === 'none_passive'
                            ? 'p2_crank_pom44_cfrp'
                            : design.transmettre.transmissionId
                          : 'none_passive',
                        gearRatio: c.hasMotor ? c.recommendedRatio : 0,
                      },
                    });
                  }}
                >
                  {(Object.keys(CONVERTER_CATALOG) as ConverterId[]).map((id) => (
                    <option key={id} value={id}>
                      {CONVERTER_CATALOG[id].label}
                    </option>
                  ))}
                </select>
                <div className="control-hint">{currentConv.description}</div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Fréquence de battement alaire f</span>
                  <span className="control-value">{design.convertir.flapFreqHz.toFixed(1)} Hz</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={0}
                  max={3.0}
                  step={0.1}
                  disabled={!currentConv.hasMotor}
                  value={design.convertir.flapFreqHz}
                  onChange={(e) => updateConvertir({ flapFreqHz: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Actionneurs d’empennage (sans hélice)</span>
                </div>
                <select
                  className="select-input"
                  value={design.convertir.tailActuators}
                  onChange={(e) => updateConvertir({ tailActuators: e.target.value as TailActuatorId })}
                >
                  {(Object.keys(TAIL_ACTUATORS) as TailActuatorId[]).map((id) => (
                    <option key={id} value={id}>
                      {TAIL_ACTUATORS[id].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={`info-callout ${!metrics.hasMotor ? 'warn' : metrics.motorSpeedRatioPct < 15 ? 'bad' : 'good'}`}>
              {metrics.hasMotor ? (
                <>
                  Régime moteur : <strong>{Math.round(metrics.motorRpm)} tr/min</strong> (
                  <strong>{metrics.motorSpeedRatioPct.toFixed(1)} %</strong> du régime à vide) · Pertes Joule
                  convertisseur : <strong>{metrics.blocks[2].jouleLossW.toFixed(2)} W</strong> · Rendement :{' '}
                  <strong>{metrics.blocks[2].efficiencyPct.toFixed(1)} %</strong>.
                </>
              ) : (
                <>
                  <strong>Mode sans moteur :</strong> 0 W de propulsion et 0 perte Joule moteur, mais vitesse propre nulle
                  (dérive de −{design.env.draftSpeedMs.toFixed(2)} m/s avec le courant d’air).
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'transmettre' && (
          <div>
            <div className="festo-config-grid">
              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Chaîne mécanique de transmission</span>
                </div>
                <select
                  className="select-input"
                  value={design.transmettre.transmissionId}
                  onChange={(e) => {
                    const transmissionId = e.target.value as TransmissionId;
                    const t = TRANSMISSION_CATALOG[transmissionId];
                    updateTransmettre({
                      transmissionId,
                      gearRatio: t.defaultRatio,
                    });
                  }}
                >
                  {(Object.keys(TRANSMISSION_CATALOG) as TransmissionId[]).map((id) => (
                    <option key={id} value={id}>
                      {TRANSMISSION_CATALOG[id].label}
                    </option>
                  ))}
                </select>
                <div className="control-hint">{currentTrans.description}</div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Rapport de réduction total</span>
                  <span className="control-value">{design.transmettre.gearRatio.toFixed(1)} : 1</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={3}
                  max={90}
                  step={0.5}
                  disabled={!currentTrans.hasTransmission}
                  value={Math.max(3, design.transmettre.gearRatio)}
                  onChange={(e) => updateTransmettre({ gearRatio: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Déphasage ondulant longeron AR</span>
                  <span className="control-value">{design.transmettre.phaseLagDeg}°</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={-60}
                  max={-15}
                  step={5}
                  disabled={!currentTrans.hasTransmission}
                  value={design.transmettre.phaseLagDeg}
                  onChange={(e) => updateTransmettre({ phaseLagDeg: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Amplitude de battement ±θ</span>
                  <span className="control-value">±{design.transmettre.flapAmplitudeDeg.toFixed(1)}°</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={10}
                  max={28}
                  step={0.4}
                  disabled={!currentTrans.hasTransmission}
                  value={design.transmettre.flapAmplitudeDeg}
                  onChange={(e) => updateTransmettre({ flapAmplitudeDeg: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Lubrification engrenages &amp; bagues</span>
                </div>
                <select
                  className="select-input"
                  value={design.transmettre.lubrication}
                  onChange={(e) => updateTransmettre({ lubrication: e.target.value as LubricationId })}
                >
                  {(Object.keys(LUBRICATION_MODES) as LubricationId[]).map((id) => (
                    <option key={id} value={id}>
                      {LUBRICATION_MODES[id].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="info-callout">
              Masse transmission : <strong>{metrics.blocks[3].massG.toFixed(1)} g</strong> · Frottements :{' '}
              <strong>{metrics.blocks[3].jouleLossW.toFixed(2)} W</strong> · Effort bielle (2×) :{' '}
              <strong>{metrics.conrodForceN.toFixed(1)} N</strong> (SF = <strong>{metrics.sfConrod.toFixed(1)}</strong>).
            </div>
          </div>
        )}

        {activeTab === 'structure' && (
          <div>
            <div className="festo-config-grid">
              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Base structurale CATIA (Cellule &amp; Ailes)</span>
                </div>
                <select
                  className="select-input"
                  value={design.structure.prototypeBase}
                  onChange={(e) => updateStructure({ prototypeBase: e.target.value as PrototypeBase })}
                >
                  <option value="p2_optimal">Prototype 2 — Treillis CFRP 1,5 mm + Tubes creux + NACA 0011 2 mm</option>
                  <option value="p1_catia">Prototype 1 — Plaques Alu 4–8 mm + Barres pleines Ø10 + Peau 0,8 mm</option>
                </select>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Envergure alaire</span>
                  <span className="control-value">{design.structure.wingspanMm} mm</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={1100}
                  max={2000}
                  step={50}
                  value={design.structure.wingspanMm}
                  onChange={(e) => updateStructure({ wingspanMm: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Provision fabrication réelle</span>
                </div>
                <div className="toggle-row">
                  <span>Inclure +35 g soudures/câbles</span>
                  <input
                    type="checkbox"
                    checked={design.structure.includeBuildProvision}
                    onChange={(e) => updateStructure({ includeBuildProvision: e.target.checked })}
                  />
                </div>
              </div>
            </div>

            <div className="info-callout">
              Cellule hors enveloppe : <strong>{metrics.airframeMassG.toFixed(1)} g</strong> (objectif P2{' '}
              <code>&lt; 450 g</code> :{' '}
              <strong>{metrics.airframeMassG < 450 ? 'VALIDÉ' : 'DÉPASSÉ'}</strong>) · Inertie par aile :{' '}
              <strong>{(metrics.wingInertiaKgM2 * 1000).toFixed(2)} g·m²</strong> · SF longeron :{' '}
              <strong>{metrics.sfSpar.toFixed(1)}</strong>.
            </div>
          </div>
        )}

        {activeTab === 'env' && (
          <div>
            <div className="festo-config-grid">
              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Décor / Arrière-plan 3D &amp; Simulation</span>
                </div>
                <select
                  className="select-input"
                  value={design.env.sceneTheme ?? 'ciel'}
                  onChange={(e) => updateEnv({ sceneTheme: e.target.value as SceneThemeId })}
                >
                  {(Object.keys(SCENE_THEMES) as SceneThemeId[]).map((id) => (
                    <option key={id} value={id}>
                      {SCENE_THEMES[id].label}
                    </option>
                  ))}
                </select>
                <div className="control-hint">{SCENE_THEMES[design.env.sceneTheme ?? 'ciel'].description}</div>
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Température salle T_amb</span>
                  <span className="control-value">{design.env.ambientTempC} °C</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={10}
                  max={35}
                  step={1}
                  value={design.env.ambientTempC}
                  onChange={(e) => updateEnv({ ambientTempC: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Pureté de l’Hélium</span>
                  <span className="control-value">{design.env.heliumPurityPct} %</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={88}
                  max={100}
                  step={1}
                  value={design.env.heliumPurityPct}
                  onChange={(e) => updateEnv({ heliumPurityPct: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Pression atmosphérique</span>
                  <span className="control-value">{design.env.pressureHpa.toFixed(0)} hPa</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={970}
                  max={1030}
                  step={1}
                  value={design.env.pressureHpa}
                  onChange={(e) => updateEnv({ pressureHpa: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Courant d’air intérieur</span>
                  <span className="control-value">{design.env.draftSpeedMs.toFixed(2)} m/s</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={0}
                  max={1.2}
                  step={0.05}
                  value={design.env.draftSpeedMs}
                  onChange={(e) => updateEnv({ draftSpeedMs: Number(e.target.value) })}
                />
              </div>

              <div className="control-group">
                <div className="control-label-row">
                  <span className="control-label">Durée phase alimentée</span>
                  <span className="control-value">{design.env.flightDurationMin} min</span>
                </div>
                <input
                  className="range-slider"
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={design.env.flightDurationMin}
                  onChange={(e) => updateEnv({ flightDurationMin: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="info-callout">
              Portance spécifique : <strong>{metrics.specificLiftGL.toFixed(4)} g/L</strong> (ρ_air ={' '}
              {metrics.rhoAir.toFixed(4)}, ρ_He = {metrics.rhoHe.toFixed(4)} kg/m³).
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
