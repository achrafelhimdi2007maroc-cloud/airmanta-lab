import { useMemo, useState } from 'react';
import {
  compareAlimenterVariants,
  compareConvertirVariants,
  compareDistribuerVariants,
  compareDodMargins,
  compareThermalJouleScenarios,
  compareTransmettreVariants,
  evaluateAirManta,
} from '../physics/airMantaPhysics';
import { DESIGN_PRESETS } from '../physics/presets';
import type { AirMantaDesign } from '../types/airmanta';

interface BenchmarkViewProps {
  currentDesign: AirMantaDesign;
  onLoadDesign: (design: AirMantaDesign, presetId: string | null) => void;
}

type BlockStudyTab = 'alimenter' | 'distribuer' | 'convertir' | 'transmettre';

const SCENARIO_COLORS = ['#187a45', '#0b7ea8', '#b36808', '#ea5b15', '#c43622'];

export function BenchmarkView({ currentDesign, onLoadDesign }: BenchmarkViewProps) {
  const [blockTab, setBlockTab] = useState<BlockStudyTab>('alimenter');

  const presetComparisons = useMemo(
    () => DESIGN_PRESETS.map((p) => ({ preset: p, metrics: evaluateAirManta(p.design) })),
    []
  );

  // Per-block sweeps anchored on currentDesign (or P2-B if user is currently on P1 rigid open shell, so all blocks can be compared fairly on helium flight!)
  const sweepBase: AirMantaDesign = useMemo(() => {
    if (currentDesign.envelope.filmId === 'rigid_open_p1') {
      return DESIGN_PRESETS[0].design;
    }
    return currentDesign;
  }, [currentDesign]);

  const alimRows = useMemo(() => compareAlimenterVariants(sweepBase), [sweepBase]);
  const dodRows = useMemo(() => compareDodMargins(sweepBase), [sweepBase]);
  const distRows = useMemo(() => compareDistribuerVariants(sweepBase), [sweepBase]);
  const convRows = useMemo(() => compareConvertirVariants(sweepBase), [sweepBase]);
  const transRows = useMemo(() => compareTransmettreVariants(sweepBase), [sweepBase]);
  const thermalScenarios = useMemo(() => compareThermalJouleScenarios(sweepBase), [sweepBase]);

  // Multi-curve SVG overlay for Thermal Joule -> ΔP(t)
  const tW = 620;
  const tH = 225;
  const padL = 50;
  const padR = 20;
  const padT = 18;
  const padB = 28;
  const pW = tW - padL - padR;
  const pH = tH - padT - padB;
  const maxTMin = thermalScenarios[0]?.sim.samples.at(-1)?.tMin ?? 75;
  const maxDp = Math.max(
    960,
    ...thermalScenarios.map((sc) => sc.sim.peakOverpressurePa + 50)
  );

  return (
    <div>
      {/* SECTION 1: Global Preset Benchmark (P1 vs P2-B vs P2-A vs Sans Moteur vs Chaleur Joule) */}
      <section className="bench-section">
        <h2>1. Comparateur Global — Prototype 1 vs Prototype 2 (Efficacité · Sobriété · Optimisation · Hélium)</h2>
        <p className="bench-lead">
          Synthèse directe sur données vérifiées CATIA V5 R21. Clique sur n’importe quelle ligne pour charger la
          configuration dans l’Atelier 3D.
        </p>

        <div className="table-scroll">
          <table className="eng-table">
            <thead>
              <tr>
                <th>Configuration</th>
                <th>Masse tot.</th>
                <th>Vol. He étanche</th>
                <th>Marge He</th>
                <th>P_élec / Joule</th>
                <th>Autonomie</th>
                <th>Cons. ΔP 24h</th>
                <th>Efficacité</th>
                <th>Sobriété</th>
                <th>Optim.</th>
                <th>Global</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {presetComparisons.map(({ preset, metrics }) => (
                <tr
                  key={preset.id}
                  className={currentDesign.name === preset.design.name ? 'selected-row' : ''}
                >
                  <td>
                    <strong>{preset.shortLabel}</strong>
                    <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{preset.tagline}</div>
                  </td>
                  <td>{metrics.totalMassG.toFixed(1)} g</td>
                  <td>{metrics.effectiveSealedVolumeL.toFixed(1)} L</td>
                  <td>
                    <span className={`tag-pill ${metrics.netBuoyancyG >= 10 ? 'good' : metrics.netBuoyancyG >= -15 ? 'warn' : 'bad'}`}>
                      {metrics.netBuoyancyG >= 0 ? '+' : ''}
                      {metrics.netBuoyancyG.toFixed(1)} g
                    </span>
                  </td>
                  <td>
                    {metrics.totalElectricalPowerW.toFixed(1)} W / <strong>{metrics.totalJouleLossW.toFixed(2)} W</strong>
                  </td>
                  <td>
                    {metrics.runtimeMin >= 500 ? '> 8 h' : `${metrics.runtimeMin.toFixed(1)} min`}
                  </td>
                  <td>{metrics.pressureRetention24hPct.toFixed(1)} %</td>
                  <td>{metrics.scores.efficacite}</td>
                  <td>{metrics.scores.sobriete}</td>
                  <td>{metrics.scores.optimisation}</td>
                  <td>
                    <strong>{metrics.scores.global}/100</strong>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="preset-chip"
                      onClick={() => onLoadDesign(preset.design, preset.id)}
                    >
                      Charger
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 4-Axis Score Visual Bars */}
        <div className="verdict-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          {presetComparisons.map(({ preset, metrics }) => (
            <div key={preset.id} className="verdict-card">
              <h4>
                {preset.shortLabel} — <span style={{ color: 'var(--festo-blue)' }}>{metrics.scores.global}/100</span>
              </h4>
              {[
                { lbl: 'Efficacité', val: metrics.scores.efficacite, col: '#0b7ea8' },
                { lbl: 'Sobriété', val: metrics.scores.sobriete, col: '#187a45' },
                { lbl: 'Optimisation', val: metrics.scores.optimisation, col: '#ea5b15' },
                { lbl: 'Conservation He', val: metrics.scores.conservationHe, col: '#6c40b8' },
              ].map((s) => (
                <div key={s.lbl} style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                    <span>{s.lbl}</span>
                    <strong>{s.val}</strong>
                  </div>
                  <div className="score-bar-track">
                    <div className="score-bar-fill" style={{ width: `${s.val}%`, background: s.col }} />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 2: Dedicated Per-Block Comparative Study for EACH of the 4 Chaîne d'Énergie Blocks */}
      <section className="bench-section">
        <h2>2. Étude Comparative Dédiée par Bloc de la Chaîne d’Énergie (4 Blocs)</h2>
        <p className="bench-lead">
          Pour isoler l’influence exacte de chaque choix technologique, les 3 autres blocs restent fixés sur la base{' '}
          <strong>{sweepBase.name}</strong> ({sweepBase.envelope.lengthMm}×{sweepBase.envelope.widthMm} mm,{' '}
          {evaluateAirManta(sweepBase).effectiveSealedVolumeL.toFixed(1)} L He) et seul le bloc sélectionné varie.
        </p>

        <div className="pill-tabs" role="tablist" aria-label="Étude par bloc">
          <button
            type="button"
            className={`part-pill block-pill ${blockTab === 'alimenter' ? 'active' : ''}`}
            onClick={() => setBlockTab('alimenter')}
          >
            Bloc 1 · ALIMENTER (LiPo 1S/2S/3S &amp; DoD 80 %)
          </button>
          <button
            type="button"
            className={`part-pill block-pill ${blockTab === 'distribuer' ? 'active' : ''}`}
            onClick={() => setBlockTab('distribuer')}
          >
            Bloc 2 · DISTRIBUER (ESC / LDO / PDB / Routage)
          </button>
          <button
            type="button"
            className={`part-pill block-pill ${blockTab === 'convertir' ? 'active' : ''}`}
            onClick={() => setBlockTab('convertir')}
          >
            Bloc 3 · CONVERTIR (Moteur ou Sans Moteur ?)
          </button>
          <button
            type="button"
            className={`part-pill block-pill ${blockTab === 'transmettre' ? 'active' : ''}`}
            onClick={() => setBlockTab('transmettre')}
          >
            Bloc 4 · TRANSMETTRE (Engrenages / Courroie / Passif)
          </button>
        </div>

        {blockTab === 'alimenter' && (
          <div>
            <div className="table-scroll">
              <table className="eng-table">
                <thead>
                  <tr>
                    <th>Source d’énergie (Bloc 1)</th>
                    <th>Masse pack</th>
                    <th>Marge He nette</th>
                    <th>Énergie utile ({sweepBase.alimenter.dodLimitPct}% DoD)</th>
                    <th>Courant / Sag</th>
                    <th>Joule interne P_J1</th>
                    <th>Autonomie</th>
                    <th>Cons. He 24h</th>
                    <th>Appliquer</th>
                  </tr>
                </thead>
                <tbody>
                  {alimRows.map((row) => (
                    <tr key={row.id} className={sweepBase.alimenter.batteryId === row.id ? 'selected-row' : ''}>
                      <td><strong>{row.fullLabel}</strong></td>
                      <td>{row.metrics.blocks[0].massG.toFixed(1)} g</td>
                      <td>
                        <span className={`tag-pill ${row.metrics.netBuoyancyG >= 10 ? 'good' : row.metrics.netBuoyancyG >= 0 ? 'warn' : 'bad'}`}>
                          {row.metrics.netBuoyancyG >= 0 ? '+' : ''}
                          {row.metrics.netBuoyancyG.toFixed(1)} g
                        </span>
                      </td>
                      <td>{row.metrics.usableBatteryWh.toFixed(2)} Wh</td>
                      <td>
                        {row.metrics.batteryCurrentA.toFixed(2)} A / −{row.metrics.voltageSagV.toFixed(2)} V
                      </td>
                      <td>{row.metrics.blocks[0].jouleLossW.toFixed(3)} W</td>
                      <td>
                        {row.metrics.batteryVoltageNomV === 0
                          ? 'Passif'
                          : row.metrics.runtimeMin >= 500
                            ? '> 8 h'
                            : `${row.metrics.runtimeMin.toFixed(1)} min`}
                      </td>
                      <td>{row.metrics.pressureRetention24hPct.toFixed(1)} %</td>
                      <td>
                        <button
                          type="button"
                          className="preset-chip"
                          onClick={() => onLoadDesign(row.design, null)}
                        >
                          Choisir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* DoD 80% Margin Study Sub-table */}
            <div className="info-callout" style={{ marginTop: 14 }}>
              <strong>Étude de la marge de décharge LiPo (DoD 50 % → 95 %, règle stricte des 80 %) :</strong> sur{' '}
              <code>{sweepBase.alimenter.batteryId}</code>, dépasser 80 % DoD augmente faiblement l’autonomie mais fait
              chuter la tension sous 3,5 V/cellule, augmente R_int et l’échauffement interne :
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {dodRows.map((d) => (
                  <span
                    key={d.dodLimitPct}
                    className={`tag-pill ${d.dodLimitPct === 80 ? 'good' : d.safe ? 'warn' : 'bad'}`}
                    style={{ padding: '4px 9px' }}
                  >
                    DoD {d.dodLimitPct}% : {d.usableWh.toFixed(2)} Wh ({d.runtimeMin >= 500 ? '>8h' : `${d.runtimeMin.toFixed(1)} min`})
                    {d.dodLimitPct === 80 ? ' ★ Cible' : !d.safe ? ' ⚠ Risque' : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {blockTab === 'distribuer' && (
          <div>
            <div className="table-scroll">
              <table className="eng-table">
                <thead>
                  <tr>
                    <th>Topologie de distribution (Bloc 2)</th>
                    <th>Masse</th>
                    <th>Marge He</th>
                    <th>Pertes Joule P_J2</th>
                    <th>Rendement dist.</th>
                    <th>ΔT Hélium</th>
                    <th>Cons. He 24h</th>
                    <th>Impact qualité vol He</th>
                    <th>Appliquer</th>
                  </tr>
                </thead>
                <tbody>
                  {distRows.map((row) => (
                    <tr key={row.id} className={sweepBase.distribuer.topologyId === row.id ? 'selected-row' : ''}>
                      <td>
                        <strong>{row.label}</strong>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{row.description}</div>
                      </td>
                      <td>{row.metrics.blocks[1].massG.toFixed(1)} g</td>
                      <td>
                        <span className={`tag-pill ${row.metrics.netBuoyancyG >= 10 ? 'good' : row.metrics.netBuoyancyG >= 0 ? 'warn' : 'bad'}`}>
                          {row.metrics.netBuoyancyG >= 0 ? '+' : ''}
                          {row.metrics.netBuoyancyG.toFixed(1)} g
                        </span>
                      </td>
                      <td><strong>{row.metrics.blocks[1].jouleLossW.toFixed(2)} W</strong></td>
                      <td>{row.metrics.blocks[1].efficiencyPct.toFixed(1)} %</td>
                      <td>+{row.metrics.steadyDeltaTK.toFixed(2)} °C</td>
                      <td>{row.metrics.pressureRetention24hPct.toFixed(1)} %</td>
                      <td>
                        {row.id === 'esc_foc_bec'
                          ? 'Optimal (sobre & léger)'
                          : row.id === 'esc_30a_ldo_p1'
                            ? 'LDO brûle >50% en chaleur'
                            : row.id === 'dual_esc_pdb_hall'
                              ? 'Surpoids +18 g critique He'
                              : 'Passif / télémétrie seule'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="preset-chip"
                          onClick={() => onLoadDesign(row.design, null)}
                        >
                          Choisir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {blockTab === 'convertir' && (
          <div>
            <div className="table-scroll">
              <table className="eng-table">
                <thead>
                  <tr>
                    <th>Convertisseur (Bloc 3 — Moteur ou non ?)</th>
                    <th>Masse</th>
                    <th>Marge He</th>
                    <th>Régime (% vide)</th>
                    <th>Joule moteur P_J3</th>
                    <th>Vitesse vs air</th>
                    <th>Autonomie</th>
                    <th>Score Global</th>
                    <th>Appliquer</th>
                  </tr>
                </thead>
                <tbody>
                  {convRows.map((row) => (
                    <tr key={row.id} className={sweepBase.convertir.converterId === row.id ? 'selected-row' : ''}>
                      <td>
                        <strong>{row.label}</strong>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{row.description}</div>
                      </td>
                      <td>{row.metrics.blocks[2].massG.toFixed(1)} g</td>
                      <td>
                        <span className={`tag-pill ${row.metrics.netBuoyancyG >= 10 ? 'good' : row.metrics.netBuoyancyG >= 0 ? 'warn' : 'bad'}`}>
                          {row.metrics.netBuoyancyG >= 0 ? '+' : ''}
                          {row.metrics.netBuoyancyG.toFixed(1)} g
                        </span>
                      </td>
                      <td>{row.metrics.hasMotor ? `${row.metrics.motorSpeedRatioPct.toFixed(1)} %` : '0 %'}</td>
                      <td><strong>{row.metrics.blocks[2].jouleLossW.toFixed(2)} W</strong></td>
                      <td>
                        <span className={`tag-pill ${row.metrics.netGroundSpeedMs > 0.2 ? 'good' : 'bad'}`}>
                          {row.metrics.netGroundSpeedMs >= 0 ? '+' : ''}
                          {row.metrics.netGroundSpeedMs.toFixed(2)} m/s
                        </span>
                      </td>
                      <td>
                        {row.metrics.runtimeMin >= 500 ? '> 8 h' : `${row.metrics.runtimeMin.toFixed(1)} min`}
                      </td>
                      <td><strong>{row.metrics.scores.global}/100</strong></td>
                      <td>
                        <button
                          type="button"
                          className="preset-chip"
                          onClick={() => onLoadDesign(row.design, null)}
                        >
                          Choisir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {blockTab === 'transmettre' && (
          <div>
            <div className="table-scroll">
              <table className="eng-table">
                <thead>
                  <tr>
                    <th>Transmission mécanique (Bloc 4)</th>
                    <th>Masse</th>
                    <th>Rapport</th>
                    <th>Rendement η_4</th>
                    <th>Frottements P_J4</th>
                    <th>Marge He</th>
                    <th>SF Bielle</th>
                    <th>Score Global</th>
                    <th>Appliquer</th>
                  </tr>
                </thead>
                <tbody>
                  {transRows.map((row) => (
                    <tr key={row.id} className={sweepBase.transmettre.transmissionId === row.id ? 'selected-row' : ''}>
                      <td>
                        <strong>{row.label}</strong>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{row.description}</div>
                      </td>
                      <td>{row.metrics.blocks[3].massG.toFixed(1)} g</td>
                      <td>{row.design.transmettre.gearRatio.toFixed(1)} : 1</td>
                      <td>{row.metrics.blocks[3].efficiencyPct.toFixed(1)} %</td>
                      <td>{row.metrics.blocks[3].jouleLossW.toFixed(2)} W</td>
                      <td>
                        <span className={`tag-pill ${row.metrics.netBuoyancyG >= 10 ? 'good' : row.metrics.netBuoyancyG >= 0 ? 'warn' : 'bad'}`}>
                          {row.metrics.netBuoyancyG >= 0 ? '+' : ''}
                          {row.metrics.netBuoyancyG.toFixed(1)} g
                        </span>
                      </td>
                      <td>{row.metrics.sfConrod >= 90 ? '∞' : row.metrics.sfConrod.toFixed(1)}</td>
                      <td><strong>{row.metrics.scores.global}/100</strong></td>
                      <td>
                        <button
                          type="button"
                          className="preset-chip"
                          onClick={() => onLoadDesign(row.design, null)}
                        >
                          Choisir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 3: Comparative Study of Joule Effect on Helium Pressure Conservation */}
      <section className="bench-section">
        <h2>3. Étude Comparative de l’Effet Joule sur la Conservation de Pression d’Hélium (650,4 L PU 30 µm)</h2>
        <p className="bench-lead">
          Superposition temporelle (vol alimenté + refroidissement post-vol) de 5 scénarios thermiques : montre pourquoi
          l’enveloppe dissipe <code>U·S ≈ 12–15 W/K</code> (convection interne/externe + rayonnement) et comment un excès
          d’effet Joule dégrade la conservation de pression (perméation Arrhenius + ouverture soupape + contraction au refroidissement).
        </p>

        <div className="charts-two-col">
          <div className="chart-card" style={{ padding: 14 }}>
            <h3>Évolution comparée de ΔP_He(t) — 5 Scénarios Joule</h3>
            <svg viewBox={`0 0 ${tW} ${tH}`} style={{ width: '100%', height: 'auto' }}>
              <rect x={padL} y={padT} width={pW} height={pH} fill="#faf8f3" stroke="#d8d0c0" />
              {/* Baseline 200 Pa & Seam Limit 900 Pa */}
              <line
                x1={padL}
                y1={padT + pH - (200 / maxDp) * pH}
                x2={padL + pW}
                y2={padT + pH - (200 / maxDp) * pH}
                stroke="#187a45"
                strokeDasharray="4 4"
              />
              <line
                x1={padL}
                y1={padT + pH - (900 / maxDp) * pH}
                x2={padL + pW}
                y2={padT + pH - (900 / maxDp) * pH}
                stroke="#c43622"
                strokeDasharray="5 3"
              />
              <text x={padL + 6} y={padT + pH - (900 / maxDp) * pH - 4} fontSize={10} fill="#c43622" fontFamily="JetBrains Mono">
                Limite soudures / soupape 900 Pa
              </text>

              {thermalScenarios.map((sc, idx) => {
                const pts = sc.sim.samples
                  .map(
                    (s) =>
                      `${(padL + (s.tMin / maxTMin) * pW).toFixed(1)},${(
                        padT +
                        pH -
                        (Math.min(maxDp, s.overpressurePa) / maxDp) * pH
                      ).toFixed(1)}`
                  )
                  .join(' ');
                return (
                  <polyline
                    key={sc.id}
                    fill="none"
                    stroke={SCENARIO_COLORS[idx % SCENARIO_COLORS.length]}
                    strokeWidth={2.3}
                    points={pts}
                  />
                );
              })}

              <text x={6} y={padT + 10} fontSize={10} fill="#6c665a" fontFamily="JetBrains Mono">
                {maxDp.toFixed(0)}Pa
              </text>
              <text x={6} y={padT + pH} fontSize={10} fill="#6c665a" fontFamily="JetBrains Mono">
                0 Pa
              </text>
              <text x={padL} y={tH - 8} fontSize={10} fill="#6c665a" fontFamily="JetBrains Mono">
                0 min
              </text>
              <text x={padL + pW - 42} y={tH - 8} fontSize={10} fill="#6c665a" fontFamily="JetBrains Mono">
                {maxTMin.toFixed(0)} min
              </text>
            </svg>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', fontSize: 11.5, marginTop: 6 }}>
              {thermalScenarios.map((sc, idx) => (
                <span key={sc.id} style={{ color: SCENARIO_COLORS[idx % SCENARIO_COLORS.length], fontWeight: 700 }}>
                  ━ {sc.label}
                </span>
              ))}
            </div>
          </div>

          <div className="table-scroll">
            <table className="eng-table">
              <thead>
                <tr>
                  <th>Scénario Thermique</th>
                  <th>Q_He reçu</th>
                  <th>ΔT pic</th>
                  <th>ΔP pic</th>
                  <th>ΔP post-refr.</th>
                  <th>Fuite / 24h</th>
                  <th>Autonomie</th>
                </tr>
              </thead>
              <tbody>
                {thermalScenarios.map((sc) => (
                  <tr key={sc.id}>
                    <td>
                      <strong>{sc.label}</strong>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{sc.subtitle}</div>
                    </td>
                    <td>{sc.metrics.heatToEnvelopeW.toFixed(2)} W</td>
                    <td>+{(sc.sim.peakTempC - sc.design.env.ambientTempC).toFixed(2)} °C</td>
                    <td>{sc.sim.peakOverpressurePa.toFixed(0)} Pa</td>
                    <td>{sc.sim.postCoolingOverpressurePa.toFixed(0)} Pa</td>
                    <td>{sc.metrics.permeationRatePctPerDay.toFixed(2)} %</td>
                    <td>{sc.metrics.runtimeMin >= 500 ? '>8 h' : `${sc.metrics.runtimeMin.toFixed(1)} m`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Engineering Verdicts */}
        <div className="verdict-grid">
          <div className="verdict-card">
            <h4>1. Verdict : Mettre un moteur ou non ?</h4>
            <p>
              <strong>Sans moteur (P2-0)</strong> maximise la marge aérostatique (+100 g) et la conservation d’hélium,
              mais l’appareil dérive au moindre courant d’air (&gt; 0,1 m/s). La configuration{' '}
              <strong>P2-B (1 moteur planétaire 50,3:1 + 2 servos 5 g)</strong> est l’optimum d’ingénierie : elle garde
              une flottabilité positive (+21,6 g réels), 0° d’erreur de symétrie et ~39 min d’autonomie tout en vainquant
              les courants d’air intérieurs.
            </p>
          </div>
          <div className="verdict-card">
            <h4>2. Verdict : Ajouter un effet chaleur Joule ?</h4>
            <p>
              <strong>Non pour le chauffage volontaire :</strong> avec une surface mouillée de <code>4,77 m²</code>,
              l’enveloppe dissipe <code>~12–15 W/K</code>. Ajouter 15 W de chauffage Joule divise l’autonomie par 4 tout
              en augmentant la perméation Arrhenius et en créant une chute de pression après coupure. En revanche,{' '}
              <strong>l’isolation naturelle sur cabanes P2 (η_th ≈ 12 %)</strong> maintient ΔT &lt; 0,05 °C et garantit
              la meilleure conservation de pression.
            </p>
          </div>
          <div className="verdict-card">
            <h4>3. Verdict : Chaîne d’Énergie optimale (4 Blocs)</h4>
            <p>
              <strong>Alimenter :</strong> LiPo 2S 450 mAh à <strong>80 % DoD max</strong> (2,66 Wh utiles).{' '}
              <strong>Distribuer :</strong> Micro-ESC FOC + Buck synchrone (rejeter le LDO P1).{' '}
              <strong>Convertir :</strong> Micro-BL 16:1 (68 % vitesse à vide vs 3,7 % sur P1 2212).{' '}
              <strong>Transmettre :</strong> Al7075 creux + POM 44T (ou courroie GT2, −12 g) lubrifié PTFE sec.
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 4: Executive Conclusion Block on Optimisation, Efficacité & Sobriété */}
      <section className="bench-section" style={{ background: 'linear-gradient(135deg, #f3f8fd 0%, #eaf3fb 100%)', borderColor: '#bdd6ee' }}>
        <h2>4. Bloc Conclusion — Synthèse Optimisation · Efficacité · Sobriété (Projet ENSAM Air Manta)</h2>
        <p className="bench-lead">
          Synthèse finale croisant les mesures CATIA V5 R21 (Prototype 1 vs Prototype 2), les 4 blocs de la chaîne
          d’énergie et l’étude thermodynamique de l’effet Joule sur la conservation de pression d’hélium.
        </p>

        <div className="conclusion-grid">
          <div className="conclusion-pillar" style={{ flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
              <strong style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 14, color: 'var(--festo-navy)' }}>
                Efficacité (Performance &amp; Pilotage)
              </strong>
              <span className="tag-pill good">P2-B / P2 Manta</span>
            </div>
            <p style={{ margin: 0, fontSize: 12.2, lineHeight: 1.48, color: 'var(--ink-muted)' }}>
              Le passage du réducteur <code>3,14:1</code> (P1, moteur 2212 à 3,7 % du régime à vide, rendement &lt; 12 %)
              au motoréducteur planétaire <strong>50,3:1</strong> (P2-B, 68 % du régime à vide) multiplie le rendement
              global de la chaîne par plus de <strong>5×</strong> (~60 %) et permet une croisière de{' '}
              <strong>1,8 à 2,1 m/s</strong> sans hélice, avec contrôle 3 axes par 2 micro-servos 5 g.
            </p>
          </div>

          <div className="conclusion-pillar" style={{ flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
              <strong style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 14, color: 'var(--festo-navy)' }}>
                Sobriété (Masse, Énergie &amp; Hélium)
              </strong>
              <span className="tag-pill good">−85,4 % masse · ~1,1 W</span>
            </div>
            <p style={{ margin: 0, fontSize: 12.2, lineHeight: 1.48, color: 'var(--ink-muted)' }}>
              L’allègement structural fait chuter la masse assemblée de <code>3980,4 g</code> (P1) à{' '}
              <strong>580,9 g CAO / 615,9 g prêt vol</strong> (cellule <code>411,6 g &lt; 450 g</code>). La distribution{' '}
              <strong>ESC FOC + Buck</strong> alimentée par une simple <strong>LiPo 2S 450 mAh (marge DoD 80 %)</strong>{' '}
              limite les pertes Joule totales à <code>~1,13 W</code> : sans chauffage volontaire, la pression d’hélium
              reste stable (<code>ΔT ≈ +0,01–0,03 °C</code>, <strong>98,6 % de gaz conservé sur 24 h</strong>).
            </p>
          </div>

          <div className="conclusion-pillar" style={{ flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
              <strong style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 14, color: 'var(--festo-navy)' }}>
                Optimisation (Compromis Global Validé)
              </strong>
              <span className="tag-pill good">P2-B retenue</span>
            </div>
            <p style={{ margin: 0, fontSize: 12.2, lineHeight: 1.48, color: 'var(--ink-muted)' }}>
              Face aux deux extrêmes — <em>Sans Moteur</em> (sobre mais incapable de tenir un cap contre 0,25 m/s de
              courant d’air) et <em>Bi-Moteur P2-A / Chauffage Joule</em> (surpoids critique sous 650 L, autonomie
              divisée par 4 et dérive de pression post-refroidissement) — l’architecture <strong>mono-moteur central P2-B</strong>{' '}
              (en silhouette <em>Manta CATIA</em> pour la finesse ou <em>Lenticulaire sur cabanes</em> pour le bras
              pendulaire maximal de 281 mm) constitue l’optimum technique démontré.
            </p>
          </div>
        </div>

        <div className="conclusion-reco">
          <strong>Verdict final jury ENSAM : </strong>
          Conserver <strong>1 moteur central planétaire 50,3:1</strong> (rejet du sans-moteur en vol guidé et du
          bi-moteur sous 650 L), respecter strictement la <strong>marge LiPo DoD ≤ 80 %</strong>, privilégier une
          distribution <strong>Buck synchrone à faible R_DS(on)</strong> et <strong>ne PAS ajouter de chauffage par effet Joule</strong> :
          l’isolation thermique naturelle protège mieux la pression et la durée de vie de la charge d’hélium que tout
          apport calorifique embarqué.
        </div>
      </section>
    </div>
  );
}
