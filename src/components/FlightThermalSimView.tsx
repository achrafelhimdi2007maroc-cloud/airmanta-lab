import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { simulateMission } from '../physics/airMantaPhysics';
import type { AirMantaDesign, MissionSample, MissionWhatIf } from '../types/airmanta';

interface FlightThermalSimViewProps {
  design: AirMantaDesign;
  autoPlaySignal: number;
}

function buildPolyline(
  samples: MissionSample[],
  getX: (s: MissionSample) => number,
  getY: (s: MissionSample) => number
): string {
  return samples.map((s) => `${getX(s).toFixed(1)},${getY(s).toFixed(1)}`).join(' ');
}

export function FlightThermalSimView({ design, autoPlaySignal }: FlightThermalSimViewProps) {
  const [whatIf, setWhatIf] = useState<MissionWhatIf>({
    disableMotor: !design.convertir.converterId || design.convertir.converterId === 'none_motor',
    disableAuxHeater: false,
    thermalCouplingPct: design.distribuer.thermalCouplingPct,
    dodLimitPct: design.alimenter.dodLimitPct,
    ambientTempC: design.env.ambientTempC,
    heliumPurityPct: design.env.heliumPurityPct,
    draftSpeedMs: design.env.draftSpeedMs,
  });

  // Sync what-if defaults when user changes main design
  useEffect(() => {
    setWhatIf({
      disableMotor: design.convertir.converterId === 'none_motor',
      disableAuxHeater: false,
      thermalCouplingPct: design.distribuer.thermalCouplingPct,
      dodLimitPct: design.alimenter.dodLimitPct,
      ambientTempC: design.env.ambientTempC,
      heliumPurityPct: design.env.heliumPurityPct,
      draftSpeedMs: design.env.draftSpeedMs,
    });
  }, [design]);

  const { designUsed, metrics, sim } = useMemo(() => simulateMission(design, whatIf), [design, whatIf]);
  const totalMin = sim.samples[sim.samples.length - 1]?.tMin ?? 75;

  const [simTimeMin, setSimTimeMin] = useState(0);
  const [playing, setPlaying] = useState(autoPlaySignal > 0);
  const [speedMult, setSpeedMult] = useState<1 | 5 | 20>(5);

  useEffect(() => {
    if (autoPlaySignal > 0) {
      setSimTimeMin(0);
      setPlaying(true);
    }
  }, [autoPlaySignal]);

  useEffect(() => {
    if (!playing) return;
    let lastTs = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      setSimTimeMin((prev) => {
        const next = prev + dtSec * speedMult * 0.65;
        if (next >= totalMin) {
          setPlaying(false);
          return totalMin;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speedMult, totalMin]);

  const currentSample = useMemo(() => {
    const idx = Math.min(
      sim.samples.length - 1,
      Math.max(0, Math.round((simTimeMin / Math.max(1, totalMin)) * (sim.samples.length - 1)))
    );
    return sim.samples[idx] ?? sim.samples[0];
  }, [sim.samples, simTimeMin, totalMin]);

  // Live 2D Indoor Hall Elevation Canvas
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const floorY = H - 36;
    const theme = designUsed.env.sceneTheme ?? 'ciel';

    // Theme-matched backdrop (Ciel, Usine Festo, Blueprint, Labo Nuit)
    if (theme === 'ciel') {
      const sky = ctx.createLinearGradient(0, 0, 0, floorY);
      sky.addColorStop(0, '#226bc4');
      sky.addColorStop(0.65, '#6cb7ee');
      sky.addColorStop(1, '#dcf0fd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, floorY);

      // Soft drifting clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      const cShift = (simTimeMin * 12) % (W + 220);
      for (const [cx, cy, r] of [
        [180, 62, 26],
        [520, 48, 32],
        [860, 74, 24],
        [1080, 52, 28],
      ]) {
        const x = ((cx - cShift + W + 220) % (W + 220)) - 110;
        ctx.beginPath();
        ctx.arc(x, cy, r, 0, Math.PI * 2);
        ctx.arc(x + r * 0.9, cy + 4, r * 0.75, 0, Math.PI * 2);
        ctx.arc(x - r * 0.85, cy + 6, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sunlit ground strip
      ctx.fillStyle = '#4c7c48';
      ctx.fillRect(0, floorY, W, 36);
      ctx.strokeStyle = '#79ae6d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(W, floorY);
      ctx.stroke();
    } else if (theme === 'usine') {
      // Bright modern industrial robotics hall
      const wall = ctx.createLinearGradient(0, 0, 0, floorY);
      wall.addColorStop(0, '#c6d1da');
      wall.addColorStop(1, '#dfe6ec');
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, W, floorY);

      // Overhead steel roof truss & skylights
      ctx.fillStyle = '#4a5864';
      ctx.fillRect(0, 0, W, 16);
      ctx.fillStyle = '#f8fcff';
      for (let sx = 90; sx < W; sx += 220) {
        ctx.fillRect(sx, 16, 130, 7);
      }
      // Factory steel columns & bay windows
      for (let px = 140; px < W; px += 260) {
        ctx.fillStyle = '#667582';
        ctx.fillRect(px, 16, 18, floorY - 16);
        ctx.fillStyle = '#bdddf4';
        ctx.fillRect(px + 54, 46, 150, 58);
        ctx.strokeStyle = '#7b8c9a';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 54, 46, 150, 58);
      }

      // Epoxy floor with yellow safety stripe
      ctx.fillStyle = '#8b96a0';
      ctx.fillRect(0, floorY, W, 36);
      ctx.fillStyle = '#e5b624';
      ctx.fillRect(0, floorY, W, 4);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      if (theme === 'labo_nuit') {
        grad.addColorStop(0, '#0d1726');
        grad.addColorStop(0.78, '#142236');
        grad.addColorStop(1, '#0a111c');
      } else {
        grad.addColorStop(0, '#123327');
        grad.addColorStop(0.78, '#174131');
        grad.addColorStop(1, '#0e261d');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = theme === 'labo_nuit' ? 'rgba(110, 175, 240, 0.12)' : 'rgba(130, 200, 170, 0.10)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, floorY);
        ctx.stroke();
      }
      for (let y = 30; y < floorY; y += 44) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      ctx.fillStyle = theme === 'labo_nuit' ? '#09101a' : '#0d221a';
      ctx.fillRect(0, floorY, W, 36);
      ctx.strokeStyle = theme === 'labo_nuit' ? '#4f8dc9' : '#53a584';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(W, floorY);
      ctx.stroke();
    }

    // Indoor draft wind arrows (right -> left)
    if (whatIf.draftSpeedMs > 0.02) {
      ctx.strokeStyle = 'rgba(120, 215, 245, 0.35)';
      ctx.fillStyle = 'rgba(120, 215, 245, 0.45)';
      ctx.lineWidth = 1.5;
      const offset = (simTimeMin * 60) % 140;
      for (let row = 0; row < 3; row++) {
        const wy = 56 + row * 68;
        for (let col = 0; col < 7; col++) {
          const wx = W - ((col * 150 + offset) % (W + 100));
          ctx.beginPath();
          ctx.moveTo(wx + 32, wy);
          ctx.lineTo(wx, wy);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 7, wy - 4);
          ctx.lineTo(wx + 7, wy + 4);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Craft position mapped cleanly onto screen
    const craftScreenX = W * 0.5 + Math.max(-W * 0.36, Math.min(W * 0.36, currentSample.xPosM * 0.25));
    const craftScreenY =
      currentSample.zAltM <= 0.05
        ? floorY - 22
        : floorY - 36 - Math.min(155, currentSample.zAltM * 36);

    const isP1Rigid = designUsed.envelope.filmId === 'rigid_open_p1';
    const isCabaneBlimp = designUsed.envelope.bodyShape === 'p2_lenticular_cabane' && !isP1Rigid;

    // Thermal aura around envelope when ΔT > 0.05
    const deltaT = Math.max(0, currentSample.heliumTempC - whatIf.ambientTempC);
    if (!isP1Rigid && deltaT > 0.03) {
      const auraY = isCabaneBlimp ? craftScreenY - 28 : craftScreenY - 6;
      const aura = ctx.createRadialGradient(craftScreenX, auraY, 12, craftScreenX, auraY, 86);
      const alpha = Math.min(0.65, 0.12 + deltaT * 0.32);
      aura.addColorStop(0, `rgba(255, 110, 40, ${alpha.toFixed(2)})`);
      aura.addColorStop(1, 'rgba(255, 110, 40, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(craftScreenX, auraY, 86, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Envelope (P2 Cabane) OR Sleek Sculpted Manta Body (CATIA Air_ray)
    if (isCabaneBlimp) {
      // Cabane struts
      ctx.strokeStyle = '#9ec4b6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(craftScreenX - 24, craftScreenY + 2);
      ctx.lineTo(craftScreenX - 24, craftScreenY - 24);
      ctx.moveTo(craftScreenX + 24, craftScreenY + 2);
      ctx.lineTo(craftScreenX + 24, craftScreenY - 24);
      ctx.stroke();

      // Lenticular PU Envelope
      ctx.fillStyle = deltaT > 0.4 ? 'rgba(255, 200, 170, 0.85)' : 'rgba(235, 246, 242, 0.82)';
      ctx.strokeStyle = currentSample.overpressurePa >= designUsed.envelope.reliefValvePa - 5 ? '#ff4929' : '#7fd8c2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(craftScreenX, craftScreenY - 38, 72, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pressure readout inside envelope
      ctx.fillStyle = '#103226';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`He ${currentSample.overpressurePa.toFixed(0)} Pa · ${currentSample.heliumTempC.toFixed(2)}°C`, craftScreenX, craftScreenY - 34);
    } else {
      // Sculpted CATIA Manta Body (blunt snout right -> arched back -> tapered tail cone left)
      ctx.fillStyle = isP1Rigid ? '#8e9bb0' : deltaT > 0.4 ? 'rgba(255, 200, 170, 0.9)' : '#d6e3f0';
      ctx.strokeStyle = '#14222b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(craftScreenX + 54, craftScreenY - 2);
      ctx.quadraticCurveTo(craftScreenX + 12, craftScreenY - (designUsed.envelope.bodyShape === 'hybrid_bionic_manta' ? 32 : 21), craftScreenX - 42, craftScreenY - 3);
      ctx.lineTo(craftScreenX - 42, craftScreenY + 5);
      ctx.quadraticCurveTo(craftScreenX + 4, craftScreenY + 20, craftScreenX + 54, craftScreenY + 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!isP1Rigid) {
        ctx.fillStyle = '#103226';
        ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`He ${currentSample.overpressurePa.toFixed(0)} Pa`, craftScreenX + 6, craftScreenY + 3);
      }
    }

    // Core frame + animated wing stroke
    ctx.fillStyle = '#ea5b15';
    ctx.fillRect(craftScreenX - 28, craftScreenY - 4, 56, 10);

    const wingLift =
      currentSample.phase === 'powered' && metrics.hasMotor
        ? Math.sin(simTimeMin * 18) * 16
        : 0;
    ctx.strokeStyle = '#f5f1e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(craftScreenX - 18, craftScreenY + 1);
    ctx.quadraticCurveTo(craftScreenX + 4, craftScreenY + 1 - wingLift, craftScreenX + 34, craftScreenY + 2 - wingLift * 0.7);
    ctx.stroke();

    // Active tail
    ctx.strokeStyle = '#ea5b15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(craftScreenX - 28, craftScreenY + 1);
    ctx.lineTo(craftScreenX - 66, craftScreenY + 1);
    ctx.stroke();
    ctx.fillStyle = '#ea5b15';
    ctx.fillRect(craftScreenX - 74, craftScreenY - 10, 12, 14);

    // Top-left Telemetry HUD
    ctx.fillStyle = 'rgba(12, 32, 24, 0.82)';
    ctx.fillRect(14, 12, 355, 62);
    ctx.strokeStyle = 'rgba(130, 200, 170, 0.25)';
    ctx.strokeRect(14, 12, 355, 62);

    ctx.fillStyle = '#f8f5ec';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `PHASE: ${currentSample.phase === 'powered' ? 'VOL ALIMENTÉ' : 'REFROIDISSEMENT POST-VOL'}  |  t = ${currentSample.tMin.toFixed(1)} min`,
      24,
      32
    );
    ctx.fillStyle = '#b9e3d2';
    ctx.font = '11.5px "JetBrains Mono", monospace';
    ctx.fillText(
      `v_sol: ${currentSample.speedMs >= 0 ? '+' : ''}${currentSample.speedMs.toFixed(2)} m/s | x: ${currentSample.xPosM.toFixed(0)} m | L_net: ${currentSample.netBuoyancyG >= 0 ? '+' : ''}${currentSample.netBuoyancyG.toFixed(1)} g`,
      24,
      50
    );
    ctx.fillText(
      `SoC: ${currentSample.socPct.toFixed(1)}% (seuil ${100 - whatIf.dodLimitPct}%) | Joule: ${currentSample.jouleTotalW.toFixed(2)} W`,
      24,
      66
    );
  }, [currentSample, designUsed, metrics.hasMotor, simTimeMin, whatIf.ambientTempC, whatIf.dodLimitPct, whatIf.draftSpeedMs]);

  // Chart geometry helpers
  const cW = 540;
  const cH = 215;
  const padL = 48;
  const padR = 46;
  const padT = 18;
  const padB = 28;
  const plotW = cW - padL - padR;
  const plotH = cH - padT - padB;

  const maxDpScale = Math.max(designUsed.envelope.reliefValvePa + 80, sim.peakOverpressurePa + 60, 400);
  const minTempScale = Math.floor(whatIf.ambientTempC - 0.5);
  const maxTempScale = Math.max(whatIf.ambientTempC + 2.5, sim.peakTempC + 0.5);

  const mapX = (tMin: number) => padL + (tMin / Math.max(1, totalMin)) * plotW;
  const mapDpY = (dp: number) => padT + plotH - (Math.max(0, dp) / maxDpScale) * plotH;
  const mapTempY = (t: number) =>
    padT + plotH - ((t - minTempScale) / Math.max(0.5, maxTempScale - minTempScale)) * plotH;
  const mapSocY = (soc: number) => padT + plotH - (Math.max(0, Math.min(100, soc)) / 100) * plotH;
  const minHeScale = Math.min(98.5, Math.floor(sim.finalHeliumRetainedPct - 0.3));
  const mapHeY = (he: number) =>
    padT + plotH - ((he - minHeScale) / Math.max(0.5, 100.1 - minHeScale)) * plotH;

  const dpPoints = buildPolyline(sim.samples, (s) => mapX(s.tMin), (s) => mapDpY(s.overpressurePa));
  const tempPoints = buildPolyline(sim.samples, (s) => mapX(s.tMin), (s) => mapTempY(s.heliumTempC));
  const socPoints = buildPolyline(sim.samples, (s) => mapX(s.tMin), (s) => mapSocY(s.socPct));
  const hePoints = buildPolyline(sim.samples, (s) => mapX(s.tMin), (s) => mapHeY(s.heliumMassRetainedPct));

  const cursorX = mapX(currentSample.tMin);
  const valveY = mapDpY(designUsed.envelope.reliefValvePa);
  const dp0Y = mapDpY(designUsed.envelope.initialOverpressurePa);
  const dodLineY = mapSocY(100 - whatIf.dodLimitPct);

  return (
    <div>
      {/* Top Animated Elevation & Playback Bar */}
      <div className="sim-stage-card">
        <canvas ref={canvasRef} width={1180} height={275} style={{ width: '100%', height: 'auto', display: 'block' }} />

        <div className="playback-bar">
          <button
            type="button"
            className="play-btn"
            onClick={() => {
              if (simTimeMin >= totalMin) setSimTimeMin(0);
              setPlaying((p) => !p);
            }}
            aria-label={playing ? 'Pause' : 'Lecture'}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setPlaying(false);
              setSimTimeMin(0);
            }}
            aria-label="Réinitialiser"
          >
            <RotateCcw size={15} />
          </button>

          <input
            type="range"
            className="sim-scrubber"
            min={0}
            max={totalMin}
            step={0.5}
            value={simTimeMin}
            onChange={(e) => {
              setPlaying(false);
              setSimTimeMin(Number(e.target.value));
            }}
          />

          <span className="sim-time-readout">
            {currentSample.tMin.toFixed(1)} / {totalMin.toFixed(0)} m
          </span>

          {([1, 5, 20] as const).map((spd) => (
            <button
              key={spd}
              type="button"
              className={`sim-dark-toggle ${speedMult === spd ? 'active' : ''}`}
              onClick={() => setSpeedMult(spd)}
            >
              {spd}×
            </button>
          ))}
        </div>
      </div>

      {/* Quick What-If Strip */}
      <div className="panel-card" style={{ padding: '14px 18px', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <strong style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 15 }}>
            Expériences rapides « What-If » (Effet Moteur, DoD 80 % &amp; Effet Joule)
          </strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className={`preset-chip ${whatIf.disableMotor ? 'active' : ''}`}
              onClick={() => setWhatIf((w) => ({ ...w, disableMotor: !w.disableMotor }))}
            >
              {whatIf.disableMotor ? 'Moteur COUPÉ (Passif)' : 'Couper le moteur (Test passif)'}
            </button>
            <button
              type="button"
              className={`preset-chip ${whatIf.dodLimitPct === 80 ? 'active' : ''}`}
              onClick={() => setWhatIf((w) => ({ ...w, dodLimitPct: w.dodLimitPct === 80 ? 95 : 80 }))}
            >
              Marge DoD : {whatIf.dodLimitPct} %
            </button>
            <button
              type="button"
              className={`preset-chip ${whatIf.thermalCouplingPct >= 75 ? 'active' : ''}`}
              onClick={() =>
                setWhatIf((w) => ({ ...w, thermalCouplingPct: w.thermalCouplingPct >= 75 ? 12 : 82 }))
              }
            >
              Couplage thermique He : {whatIf.thermalCouplingPct} %
            </button>
            <button
              type="button"
              className={`preset-chip ${whatIf.ambientTempC >= 25 ? 'active' : ''}`}
              onClick={() => setWhatIf((w) => ({ ...w, ambientTempC: w.ambientTempC >= 25 ? 20 : 26 }))}
            >
              Salle : {whatIf.ambientTempC} °C
            </button>
            <button
              type="button"
              className={`preset-chip ${whatIf.draftSpeedMs >= 0.5 ? 'active' : ''}`}
              onClick={() => setWhatIf((w) => ({ ...w, draftSpeedMs: w.draftSpeedMs >= 0.5 ? 0.25 : 0.65 }))}
            >
              Courant d’air : {whatIf.draftSpeedMs.toFixed(2)} m/s
            </button>
          </div>
        </div>
      </div>

      {/* Synchronized Scientific Charts */}
      <div className="charts-two-col">
        <div className="chart-card">
          <h3>Conservation de Pression Hélium ΔP(t) &amp; Température T_He(t)</h3>
          <p className="chart-sub">
            Phase 1 : vol alimenté (0–{sim.cutoffTimeMin} min) · Phase 2 : refroidissement post-vol (contraction thermique)
          </p>
          <svg viewBox={`0 0 ${cW} ${cH}`} style={{ width: '100%', height: 'auto' }}>
            <rect x={padL} y={padT} width={plotW} height={plotH} fill="#faf8f3" stroke="#d8d0c0" />
            {/* Initial baseline ΔP0 */}
            <line x1={padL} y1={dp0Y} x2={padL + plotW} y2={dp0Y} stroke="#187a45" strokeDasharray="4 4" strokeWidth={1.2} />
            <text x={padL + 6} y={dp0Y - 4} fontSize={10} fill="#187a45" fontFamily="JetBrains Mono">
              ΔP₀ = {designUsed.envelope.initialOverpressurePa} Pa
            </text>
            {/* Relief valve / PU seam threshold */}
            <line x1={padL} y1={valveY} x2={padL + plotW} y2={valveY} stroke="#c43622" strokeDasharray="5 3" strokeWidth={1.4} />
            <text x={padL + plotW - 118} y={valveY - 4} fontSize={10} fill="#c43622" fontFamily="JetBrains Mono">
              Soupape {designUsed.envelope.reliefValvePa} Pa
            </text>

            {/* Curves */}
            <polyline fill="none" stroke="#ea5b15" strokeWidth={2.5} points={dpPoints} />
            <polyline fill="none" stroke="#0b7ea8" strokeWidth={2} strokeDasharray="5 3" points={tempPoints} />

            {/* Time cursor */}
            <line x1={cursorX} y1={padT} x2={cursorX} y2={padT + plotH} stroke="#1b1b18" strokeWidth={1.2} strokeDasharray="2 2" />

            {/* Axis labels */}
            <text x={6} y={padT + 10} fontSize={10} fill="#ea5b15" fontFamily="JetBrains Mono">
              {maxDpScale.toFixed(0)}Pa
            </text>
            <text x={6} y={padT + plotH} fontSize={10} fill="#ea5b15" fontFamily="JetBrains Mono">
              0 Pa
            </text>
            <text x={padL + plotW + 4} y={padT + 10} fontSize={10} fill="#0b7ea8" fontFamily="JetBrains Mono">
              {maxTempScale.toFixed(1)}°
            </text>
            <text x={padL + plotW + 4} y={padT + plotH} fontSize={10} fill="#0b7ea8" fontFamily="JetBrains Mono">
              {minTempScale.toFixed(1)}°
            </text>
            <text x={padL} y={cH - 8} fontSize={10} fill="#6c665a" fontFamily="JetBrains Mono">
              0 min
            </text>
            <text x={padL + plotW - 38} y={cH - 8} fontSize={10} fill="#6c665a" fontFamily="JetBrains Mono">
              {totalMin.toFixed(0)} min
            </text>
          </svg>
          <div style={{ display: 'flex', gap: 16, fontSize: 11.5, marginTop: 4 }}>
            <span style={{ color: '#ea5b15', fontWeight: 700 }}>━━ Surpression ΔP (Pa)</span>
            <span style={{ color: '#0b7ea8', fontWeight: 700 }}>┄┄ Température T_He (°C)</span>
          </div>
        </div>

        <div className="chart-card">
          <h3>Décharge Batterie LiPo (SoC %) &amp; Masse d’Hélium Conservée (%)</h3>
          <p className="chart-sub">
            Respect de la marge DoD {whatIf.dodLimitPct} % (réserve minimale {100 - whatIf.dodLimitPct} %) &amp; fuite Fick–Arrhenius
          </p>
          <svg viewBox={`0 0 ${cW} ${cH}`} style={{ width: '100%', height: 'auto' }}>
            <rect x={padL} y={padT} width={plotW} height={plotH} fill="#faf8f3" stroke="#d8d0c0" />
            {/* DoD cutoff reserve line */}
            <line x1={padL} y1={dodLineY} x2={padL + plotW} y2={dodLineY} stroke="#c43622" strokeDasharray="4 4" strokeWidth={1.3} />
            <text x={padL + 6} y={dodLineY - 4} fontSize={10} fill="#c43622" fontFamily="JetBrains Mono">
              Réserve LiPo min ({100 - whatIf.dodLimitPct}% = DoD {whatIf.dodLimitPct}%)
            </text>

            <polyline fill="none" stroke="#187a45" strokeWidth={2.5} points={socPoints} />
            <polyline fill="none" stroke="#6c40b8" strokeWidth={2.2} points={hePoints} />
            <line x1={cursorX} y1={padT} x2={cursorX} y2={padT + plotH} stroke="#1b1b18" strokeWidth={1.2} strokeDasharray="2 2" />

            <text x={6} y={padT + 10} fontSize={10} fill="#187a45" fontFamily="JetBrains Mono">
              100%
            </text>
            <text x={6} y={padT + plotH} fontSize={10} fill="#187a45" fontFamily="JetBrains Mono">
              0%
            </text>
            <text x={padL + plotW + 4} y={padT + 10} fontSize={10} fill="#6c40b8" fontFamily="JetBrains Mono">
              100%
            </text>
            <text x={padL + plotW + 4} y={padT + plotH} fontSize={10} fill="#6c40b8" fontFamily="JetBrains Mono">
              {minHeScale.toFixed(1)}%
            </text>
            <text x={padL} y={cH - 8} fontSize={10} fill="#6c665a" fontFamily="JetBrains Mono">
              0 min
            </text>
            <text x={padL + plotW - 38} y={cH - 8} fontSize={10} fill="#6c665a" fontFamily="JetBrains Mono">
              {totalMin.toFixed(0)} min
            </text>
          </svg>
          <div style={{ display: 'flex', gap: 16, fontSize: 11.5, marginTop: 4 }}>
            <span style={{ color: '#187a45', fontWeight: 700 }}>━━ État de charge LiPo SoC (%)</span>
            <span style={{ color: '#6c40b8', fontWeight: 700 }}>━━ Hélium conservé (%)</span>
          </div>
        </div>
      </div>

      {/* Mission Run Report */}
      <div className="bench-section">
        <h2>Rapport de Mission — Bilan Thermique, Énergétique &amp; Pression Hélium</h2>
        <div className="metrics-grid" style={{ paddingTop: 10 }}>
          <div className="metric-cell">
            <div className="metric-label">Pic Température / ΔP Hélium</div>
            <div className={`metric-val ${sim.valveTriggered ? 'bad' : 'good'}`}>
              {sim.peakTempC.toFixed(2)} °C · {sim.peakOverpressurePa.toFixed(0)} Pa
            </div>
            <div className="metric-sub">
              {sim.valveTriggered ? 'Soupape déclenchée (purge irréversible !)' : 'Sous la limite des soudures PU'}
            </div>
          </div>
          <div className="metric-cell">
            <div className="metric-label">Pression post-refroidissement</div>
            <div className={`metric-val ${sim.pressureDropPostCoolPa > 25 ? 'bad' : 'good'}`}>
              {sim.postCoolingOverpressurePa.toFixed(1)} Pa
            </div>
            <div className="metric-sub">
              Chute résiduelle : −{sim.pressureDropPostCoolPa.toFixed(1)} Pa (He gardé {sim.finalHeliumRetainedPct.toFixed(2)} %)
            </div>
          </div>
          <div className="metric-cell">
            <div className="metric-label">Temps alimenté (coupure DoD)</div>
            <div className={`metric-val ${sim.dodCutoffReached ? 'warn' : 'good'}`}>
              {sim.cutoffTimeMin.toFixed(1)} min
            </div>
            <div className="metric-sub">
              {sim.dodCutoffReached ? `Coupure protection LiPo à ${whatIf.dodLimitPct}% DoD` : 'Mission complète sous limite DoD'}
            </div>
          </div>
          <div className="metric-cell">
            <div className="metric-label">Trajectoire contre courant d’air</div>
            <div className={`metric-val ${sim.driftedBackwards ? 'bad' : 'good'}`}>
              {sim.distanceCoveredM >= 0 ? '+' : ''}
              {sim.distanceCoveredM.toFixed(0)} m
            </div>
            <div className="metric-sub">
              {sim.driftedBackwards ? 'Dérive arrière (poussée insuffisante / sans moteur)' : 'Progression contrôlée face au flux'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
