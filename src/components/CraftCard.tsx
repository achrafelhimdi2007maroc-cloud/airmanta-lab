import { CheckCircle2 } from 'lucide-react';
import type { AirMantaDesign, AirMantaMetrics, BuildSheetTab } from '../types/airmanta';

interface CraftCardProps {
  design: AirMantaDesign;
  metrics: AirMantaMetrics;
  onRunSim: () => void;
  onOpenBenchmark: () => void;
  onSelectBlockTab: (tab: BuildSheetTab) => void;
}

function ScoreGauge({ value, color }: { value: number; color: string }) {
  const radius = 22;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const dashOffset = circ * (1 - clamped / 100);
  return (
    <div className="gauge-wrap" aria-label={`Score ${clamped} sur 100`}>
      <svg width="56" height="56" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={radius} fill="none" stroke="#dde6ef" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 28 28)"
        />
      </svg>
      <div className="gauge-val">{clamped}</div>
    </div>
  );
}

const BLOCK_TITLES: Record<'alimenter' | 'distribuer' | 'convertir' | 'transmettre', { kicker: string; title: string }> = {
  alimenter: { kicker: 'Chaîne d’Énergie · 01', title: 'Alimenter · Batteries LiPo' },
  distribuer: { kicker: 'Chaîne d’Énergie · 02', title: 'Distribuer · ESC & Thermique' },
  convertir: { kicker: 'Chaîne d’Énergie · 03', title: 'Convertir · Moteurs & Servos' },
  transmettre: { kicker: 'Chaîne d’Énergie · 04', title: 'Transmettre · Cinématique' },
};

export function CraftCard({ design, metrics, onSelectBlockTab }: CraftCardProps) {
  const buoyTone =
    metrics.netBuoyancyG >= 15 ? 'good' : metrics.netBuoyancyG >= -20 ? 'warn' : 'bad';
  const jouleTone =
    metrics.totalJouleLossW <= 2.2 ? 'good' : metrics.totalJouleLossW <= 8 ? 'warn' : 'bad';
  const dpTone =
    metrics.effectiveSealedVolumeL <= 0
      ? 'bad'
      : metrics.reliefValveOpened || metrics.peakOverpressurePa > 750
        ? 'bad'
        : metrics.pressureRetention24hPct >= 95
          ? 'good'
          : 'warn';
  const speedTone = !metrics.hasMotor ? 'warn' : metrics.netGroundSpeedMs > 0.2 ? 'good' : 'bad';
  const runtimeTone =
    metrics.dodViolation
      ? 'bad'
      : !metrics.hasMotor
        ? 'good'
        : metrics.runtimeMin >= 25
          ? 'good'
          : metrics.runtimeMin >= 12
            ? 'warn'
            : 'bad';

  return (
    <section aria-label="Les 4 Blocs de la Chaîne d'Énergie et Conclusion">
      {/* SIGNATURE FESTO 4 DARK-BLUE TECHNICAL CARDS (Screenshot 1 bottom row!) */}
      <div className="festo-section-title-row">
        <h2>Les 4 Blocs Alimentés — Chaîne d’Énergie &amp; Effet Joule</h2>
        <span style={{ fontSize: 12, fontFamily: 'JetBrains Mono, monospace', color: 'var(--ink-muted)' }}>
          P_élec {metrics.totalElectricalPowerW.toFixed(2)} W ⟶ P_Joule {metrics.totalJouleLossW.toFixed(2)} W ⟶ P_ailes{' '}
          {metrics.blocks[3].powerOutW.toFixed(2)} W (cliquer une carte pour configurer)
        </span>
      </div>

      <div className="festo-dark-cards-grid">
        {metrics.blocks.map((blk, idx) => {
          const meta = BLOCK_TITLES[blk.id];
          return (
            <div
              key={blk.id}
              className={`festo-dark-card card-${idx + 1} status-${blk.status}`}
              onClick={() => onSelectBlockTab(blk.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectBlockTab(blk.id);
              }}
            >
              <div>
                <div className="festo-dark-card-kicker">{meta.kicker}</div>
                <div className="festo-dark-card-title">{meta.title}</div>
                <div className="festo-dark-card-tech">{blk.techLabel}</div>
              </div>

              <div>
                <div className="festo-dark-card-metrics">
                  <span>
                    Masse <strong>{blk.massG.toFixed(1)} g</strong>
                  </span>
                  <span>
                    Rend. <strong>{blk.efficiencyPct.toFixed(0)} %</strong>
                  </span>
                  <span>
                    Joule{' '}
                    <strong style={{ color: blk.jouleLossW > 2 ? '#ff8b78' : '#7dd3fc' }}>
                      {blk.jouleLossW.toFixed(2)} W
                    </strong>
                  </span>
                  <span>
                    ΔT_bloc <strong>+{blk.temperatureRiseC.toFixed(0)} °C</strong>
                  </span>
                </div>
                <div className="festo-dark-card-note">{blk.note}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Crisp Architectural 8-Cell Telemetry Strip */}
      <div className="festo-section-title-row">
        <h3>Indicateurs Techniques Vérifiés — {design.name}</h3>
      </div>

      <div className="metrics-grid">
        <div className="metric-cell">
          <div className="metric-label">Marge aérostatique He</div>
          <div className={`metric-val ${buoyTone}`}>
            {metrics.netBuoyancyG >= 0 ? '+' : ''}
            {metrics.netBuoyancyG.toFixed(1)} g
          </div>
          <div className="metric-sub">
            Portance {metrics.grossLiftG.toFixed(1)} g vs {metrics.totalMassG.toFixed(1)} g
          </div>
        </div>

        <div className="metric-cell">
          <div className="metric-label">Masse totale / Cellule</div>
          <div className={`metric-val ${metrics.airframeMassG < 450 ? 'good' : 'bad'}`}>
            {metrics.totalMassG.toFixed(1)} g
          </div>
          <div className="metric-sub">
            Cellule {metrics.airframeMassG.toFixed(1)} g (&lt;450 g) · Env {metrics.envelopeMassG.toFixed(1)} g
          </div>
        </div>

        <div className="metric-cell">
          <div className="metric-label">Effet Joule (4 blocs)</div>
          <div className={`metric-val ${jouleTone}`}>{metrics.totalJouleLossW.toFixed(2)} W</div>
          <div className="metric-sub">
            Reçu par He : {metrics.heatToEnvelopeW.toFixed(2)} W ({design.distribuer.thermalCouplingPct} %)
          </div>
        </div>

        <div className="metric-cell">
          <div className="metric-label">Pression He &amp; ΔT</div>
          <div className={`metric-val ${dpTone}`}>
            {metrics.effectiveSealedVolumeL > 0 ? `${metrics.peakOverpressurePa.toFixed(0)} Pa` : '0 Pa'}
          </div>
          <div className="metric-sub">
            ΔT +{metrics.steadyDeltaTK.toFixed(2)} °C · ΔP(2h) {metrics.pressureRetention2hPct.toFixed(0)} % · Gaz(24h){' '}
            {metrics.pressureRetention24hPct.toFixed(1)} %
          </div>
        </div>

        <div className="metric-cell">
          <div className="metric-label">Autonomie (DoD {metrics.dodLimitPct} %)</div>
          <div className={`metric-val ${runtimeTone}`}>
            {metrics.batteryVoltageNomV === 0
              ? 'Passif'
              : metrics.runtimeMin >= 500
                ? '> 8 h'
                : `${metrics.runtimeMin.toFixed(1)} min`}
          </div>
          <div className="metric-sub">
            {metrics.totalElectricalPowerW.toFixed(2)} W tot · {metrics.usableBatteryWh.toFixed(2)} Wh utiles
          </div>
        </div>

        <div className="metric-cell">
          <div className="metric-label">Croisière vs Courant d’air</div>
          <div className={`metric-val ${speedTone}`}>
            {metrics.hasMotor ? `${metrics.cruiseSpeedMs.toFixed(2)} m/s` : '0 m/s'}
          </div>
          <div className="metric-sub">
            Sol : {metrics.netGroundSpeedMs >= 0 ? '+' : ''}
            {metrics.netGroundSpeedMs.toFixed(2)} m/s (air {design.env.draftSpeedMs.toFixed(2)} m/s)
          </div>
        </div>

        <div className="metric-cell">
          <div className="metric-label">Stabilité pendulaire CB–CG</div>
          <div className={`metric-val ${metrics.pendulumArmMm >= 220 ? 'good' : 'warn'}`}>
            {metrics.pendulumArmMm.toFixed(0)} mm
          </div>
          <div className="metric-sub">
            ΔX = {metrics.longitudinalOffsetMm >= 0 ? '+' : ''}
            {metrics.longitudinalOffsetMm.toFixed(1)} mm · {metrics.restoringMomentNmPerRad.toFixed(2)} N·m/rad
          </div>
        </div>

        <div className="metric-cell">
          <div className="metric-label">Score Global (E·S·O·He)</div>
          <div className={`metric-val ${metrics.scores.global >= 75 ? 'good' : metrics.scores.global >= 50 ? 'warn' : 'bad'}`}>
            {metrics.scores.global}/100
          </div>
          <div className="metric-sub">
            Eff {metrics.scores.efficacite} · Sob {metrics.scores.sobriete} · Opt {metrics.scores.optimisation} · He{' '}
            {metrics.scores.conservationHe}
          </div>
        </div>
      </div>

      {/* Bloc Conclusion Dynamique : Optimisation · Efficacité · Sobriété */}
      <div className="conclusion-box" aria-label="Bloc Conclusion Optimisation, Efficacité et Sobriété">
        <div className="conclusion-head">
          <h3>
            <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 7, color: 'var(--festo-blue)' }} />
            Conclusion d’Ingénierie — Efficacité · Sobriété · Optimisation
          </h3>
          <span className={`tag-pill ${metrics.scores.global >= 78 ? 'good' : metrics.scores.global >= 52 ? 'warn' : 'bad'}`}>
            Indice global : {metrics.scores.global} / 100
          </span>
        </div>

        <div className="conclusion-grid">
          <div className="conclusion-pillar">
            <ScoreGauge value={metrics.scores.efficacite} color="#0091dc" />
            <div className="conclusion-pillar-body">
              <strong>Efficacité</strong>
              <p>
                {!metrics.hasMotor
                  ? `Sans propulsion active (0 W) : aucune capacité à vaincre le courant d’air (${design.env.draftSpeedMs.toFixed(2)} m/s) → dérive libre.`
                  : metrics.motorSpeedRatioPct < 15
                    ? `Rendement effondré (η = ${metrics.chainEfficiencyPct.toFixed(1)} %) : moteur à ${metrics.motorSpeedRatioPct.toFixed(1)} % du régime à vide (cogging & Joule ${metrics.blocks[2].jouleLossW.toFixed(1)} W).`
                    : `Chaîne bien accordée (η = ${metrics.chainEfficiencyPct.toFixed(1)} %, moteur à ${metrics.motorSpeedRatioPct.toFixed(0)} % du régime à vide) : croisière ${metrics.cruiseSpeedMs.toFixed(2)} m/s (${metrics.has3AxisControl ? 'contrôle 3 axes actif' : 'contrôle partiel'}).`}
              </p>
            </div>
          </div>

          <div className="conclusion-pillar">
            <ScoreGauge value={metrics.scores.sobriete} color="#0d824d" />
            <div className="conclusion-pillar-body">
              <strong>Sobriété</strong>
              <p>
                Cellule <strong>{metrics.airframeMassG.toFixed(1)} g</strong> ({metrics.airframeMassG < 450 ? '< 450 g validé' : 'surpoids vs cible 450 g'}), puissance{' '}
                <strong>{metrics.totalElectricalPowerW.toFixed(2)} W</strong> et effet Joule{' '}
                <strong>{metrics.totalJouleLossW.toFixed(2)} W</strong>.{' '}
                {metrics.auxHeaterW > 0
                  ? `Le chauffage Joule volontaire (+${metrics.auxHeaterW} W) est anti-sobre et dégrade la conservation d’hélium.`
                  : metrics.dodViolation
                    ? `Marge DoD ${metrics.dodLimitPct} % (> 80 %) non sobre pour la durée de vie LiPo.`
                    : `Marge LiPo ${metrics.dodLimitPct} % respectée et conservation gaz 24h à ${metrics.pressureRetention24hPct.toFixed(1)} %.`}
              </p>
            </div>
          </div>

          <div className="conclusion-pillar">
            <ScoreGauge value={metrics.scores.optimisation} color="#07223b" />
            <div className="conclusion-pillar-body">
              <strong>Optimisation</strong>
              <p>
                {metrics.effectiveSealedVolumeL <= 0
                  ? `Volume étanche nul : impossible de sustenter ${metrics.totalMassG.toFixed(0)} g (il faudrait +${metrics.missingHeliumL.toFixed(0)} L d’hélium).`
                  : `Marge aérostatique ${metrics.netBuoyancyG >= 0 ? '+' : ''}${metrics.netBuoyancyG.toFixed(1)} g sous ${metrics.effectiveSealedVolumeL.toFixed(1)} L, bras pendulaire ${metrics.pendulumArmMm.toFixed(0)} mm, SF bielle ${metrics.sfConrod >= 90 ? '∞' : metrics.sfConrod.toFixed(1)} et autonomie ${metrics.runtimeMin >= 500 ? '> 8 h' : `${metrics.runtimeMin.toFixed(0)} min`}.`}
              </p>
            </div>
          </div>
        </div>

        <div className="conclusion-reco">
          <strong>Action d’optimisation prioritaire : </strong>
          {metrics.effectiveSealedVolumeL <= 0 || metrics.netBuoyancyG < -50
            ? 'Passer sur la structure treillis CFRP Prototype 2 (< 450 g) avec enveloppe PU 30 µm scellée de 650 L et motoréducteur 50,3:1.'
            : metrics.auxHeaterW > 0
              ? `Couper le module chauffage Joule (+${metrics.auxHeaterW} W) et conserver une isolation thermique naturelle : l’enveloppe perd ${metrics.envelopeHeatLossWK.toFixed(1)} W/K, chauffer le gaz détruit l’autonomie et accélère la chute de pression post-vol.`
              : metrics.dodViolation
                ? 'Ramener la marge de décharge LiPo à ≤ 80 % DoD (réserve ≥ 20 %) pour protéger les cellules contre la chute sous 3,5 V et la surchauffe interne.'
                : !metrics.hasMotor
                  ? 'Configuration optimale uniquement pour démonstrateur statique sans courant d’air. Pour un vol guidé en salle, ajouter le micro-motoréducteur unique P2-B (50,3:1, 31 g) qui préserve +21,6 g de marge nette.'
                  : metrics.netBuoyancyG < 0
                    ? `Réduire la masse (passer de bi-moteur/pack lourd à P2-B mono-moteur + LiPo 2S 450 mAh ou film Mylar 23 µm) pour retrouver une flottabilité statique positive (+${Math.abs(metrics.netBuoyancyG).toFixed(0)} g à gagner).`
                    : 'Architecture équilibrée et validée : P2-B (LiPo 2S 450 mAh à 80 % DoD · ESC FOC+Buck · Micro-BL 16:1 · Al7075/POM ou courroie GT2) offre le meilleur compromis global efficacité / sobriété / conservation de pression d’hélium.'}
        </div>

        <div className="mass-strip">
          {metrics.massBreakdown.map((item) => (
            <span key={item.label}>
              {item.label} : <strong>{item.massG.toFixed(1)} g</strong>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
