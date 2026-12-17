import type { AirMantaDesign, AirMantaMetrics } from '../types/airmanta';

interface PhysicsViewProps {
  design: AirMantaDesign;
  metrics: AirMantaMetrics;
}

export function PhysicsView({ design, metrics }: PhysicsViewProps) {
  return (
    <div>
      <div className="physics-header">
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--festo-blue)', letterSpacing: '0.06em' }}>
          MODÈLE ANALYTIQUE PREMIERS PRINCIPES · ENSAM FESTO AIR_RAY
        </span>
        <h1>La Physique derrière chaque chiffre</h1>
        <p>
          Chaque indicateur affiché dans l’Atelier 3D, la Simulation temporelle et le Comparateur des 4 Blocs est
          calculé en direct à partir des lois physiques ci-dessous, avec les valeurs exactes de ta configuration
          courante (<strong>{design.name}</strong>).
        </p>
      </div>

      <div className="physics-grid">
        <article className="physics-card">
          <h3>1. Aérostatique &amp; Poussée d’Archimède (Hélium commercial)</h3>
          <p className="phys-desc">
            La masse volumique de l’air humide (pression de vapeur saturante Tetens) et celle du mélange Hélium/air
            (pureté y_He, surpression interne ΔP₀) fixent la portance nette par litre.
          </p>
          <div className="formula-box">
{`V = (π / 6) · L · W · H
L_brute = (ρ_air(T, P, HR) − ρ_gaz(T, P + ΔP₀, y_He)) · V
Marge nette = L_brute − (M_cellule + M_enveloppe)`}
          </div>
          <div className="phys-live-values">
            <span>V_étanche = {metrics.effectiveSealedVolumeL.toFixed(1)} L</span>
            <span>ρ_air = {metrics.rhoAir.toFixed(4)} kg/m³</span>
            <span>ρ_He = {metrics.rhoHe.toFixed(4)} kg/m³</span>
            <span>L_spéc = {metrics.specificLiftGL.toFixed(4)} g/L</span>
            <span>Marge = {metrics.netBuoyancyG >= 0 ? '+' : ''}{metrics.netBuoyancyG.toFixed(1)} g</span>
          </div>
        </article>

        <article className="physics-card">
          <h3>2. Stabilité Statique Pendulaire (CB / CG)</h3>
          <p className="phys-desc">
            Placer le Centre de Poussée (CB) verticalement au-dessus du Centre de Gravité global (CG) sur 4 mâts cabane
            crée un couple de rappel passif stabilisant le roulis et le tangage.
          </p>
          <div className="formula-box">
{`Bras pendulaire : h_stab = Z_CB − Z_CG_tot
Couple de rappel : M_stab(θ) = m_tot · g · h_stab · sin(θ)
Décalage longitudinal : ΔX = X_CG_tot − X_CB`}
          </div>
          <div className="phys-live-values">
            <span>CB = ({metrics.cbXMm.toFixed(0)}, {metrics.cbZMm.toFixed(0)}) mm</span>
            <span>CG = ({metrics.cgXMm.toFixed(1)}, {metrics.cgZMm.toFixed(1)}) mm</span>
            <span>h_stab = {metrics.pendulumArmMm.toFixed(1)} mm</span>
            <span>M_stab = {metrics.restoringMomentNmPerRad.toFixed(2)} N·m/rad</span>
          </div>
        </article>

        <article className="physics-card">
          <h3>3. Bloc 1 · ALIMENTER — LiPo &amp; Marge DoD 80 %</h3>
          <p className="phys-desc">
            La résistance interne totale du pack provoque une chute de tension (voltage sag) et un échauffement interne
            par effet Joule. La marge DoD (recommandée ≤ 80 %) borne l’énergie réellement exploitable.
          </p>
          <div className="formula-box">
{`E_utile = V_nom · (C_mAh / 1000) · (DoD% / 100)
ΔV_sag = I_bat · (N_cell · R_int)    |    P_J1 = I_bat² · R_int,pack
Autonomie = (E_utile / P_élec,tot) · 60`}
          </div>
          <div className="phys-live-values">
            <span>V_nom = {metrics.batteryVoltageNomV.toFixed(1)} V</span>
            <span>Sag = −{metrics.voltageSagV.toFixed(2)} V</span>
            <span>E_utile = {metrics.usableBatteryWh.toFixed(2)} Wh ({metrics.dodLimitPct}%)</span>
            <span>P_J1 = {metrics.blocks[0].jouleLossW.toFixed(3)} W</span>
            <span>t = {metrics.runtimeMin >= 500 ? '>8h' : `${metrics.runtimeMin.toFixed(1)} min`}</span>
          </div>
        </article>

        <article className="physics-card">
          <h3>4. Bloc 2 · DISTRIBUER — ESC, Régulateur (Buck vs LDO) &amp; Câbles</h3>
          <p className="phys-desc">
            Compare les pertes de conduction MOSFET, de commutation, la résistance cuivre du faisceau AWG et la
            dissipation linéaire LDO ((V_bat − 5 V)·I) face à un Buck synchrone.
          </p>
          <div className="formula-box">
{`P_J2 = I_mot²·R_DS(on) + k_sw·P_mot + I_bus²·R_fils + P_reg + P_aux
Si LDO linéaire : P_reg = (V_bat − 5,0 V) · I_5V
Si Buck synchrone : P_reg = P_5V · (1 / η_buck − 1)`}
          </div>
          <div className="phys-live-values">
            <span>P_J2 = {metrics.blocks[1].jouleLossW.toFixed(2)} W</span>
            <span>η_dist = {metrics.blocks[1].efficiencyPct.toFixed(1)} %</span>
            <span>Aux = {metrics.auxHeaterW.toFixed(1)} W</span>
            <span>η_th → He = {design.distribuer.thermalCouplingPct} %</span>
          </div>
        </article>

        <article className="physics-card">
          <h3>5. Bloc 3 · CONVERTIR — Effet Joule Moteur &amp; Régime (Cogging)</h3>
          <p className="phys-desc">
            Un moteur tournant très loin de sa vitesse à vide (3,7 % sur P1 2212) a une f.é.m. quasi nulle et subit un
            fort appel de courant + cogging qui multiplie ses pertes Joule cuivre I²R.
          </p>
          <div className="formula-box">
{`N_mot = 60 · f · r_red    |    N_vide = K_V · V_nom
I_mot = I_0 + T_mot / K_t
P_J3 = N_m · I_phase² · R_phase · f_cogging + P_fer + P_J,servos`}
          </div>
          <div className="phys-live-values">
            <span>N_mot = {Math.round(metrics.motorRpm)} tr/min</span>
            <span>Ratio = {metrics.motorSpeedRatioPct.toFixed(1)} %</span>
            <span>P_J3 = {metrics.blocks[2].jouleLossW.toFixed(2)} W</span>
            <span>η_conv = {metrics.blocks[2].efficiencyPct.toFixed(1)} %</span>
          </div>
        </article>

        <article className="physics-card">
          <h3>6. Bloc 4 · TRANSMETTRE — Ondulation, Strouhal &amp; Structure</h3>
          <p className="phys-desc">
            La poussée biomimétique de l’onde progressive (déphasage φ entre longerons AV/AR) s’équilibre face à la
            traînée frontale lenticulaire. L’allègement des ailes réduit le couple inertiel par 3×.
          </p>
          <div className="formula-box">
{`St = f · A_tip / U    |    D_carène = ½ · ρ_air · C_D · A_front · U²
T_aile = I_aile · θ_max · (2πf)² + T_aéro
P_J4,frott = P_trans,in · (1 − η_trans)`}
          </div>
          <div className="phys-live-values">
            <span>U_crois = {metrics.cruiseSpeedMs.toFixed(2)} m/s</span>
            <span>St = {metrics.strouhalNumber.toFixed(2)}</span>
            <span>T_aile = {metrics.wingTorqueNm.toFixed(3)} N·m</span>
            <span>SF_bielle = {metrics.sfConrod >= 90 ? '∞' : metrics.sfConrod.toFixed(1)}</span>
            <span>P_J4 = {metrics.blocks[3].jouleLossW.toFixed(2)} W</span>
          </div>
        </article>

        <article className="physics-card">
          <h3>7. Bilan Thermique Couplé (Effet Joule 4 Blocs → Gaz Hélium)</h3>
          <p className="phys-desc">
            La fraction η_th de la chaleur Joule totale chauffe l’hélium, mais la grande surface de l’enveloppe (4,77 m²)
            évacue ~12–16 W par degré K via les résistances convectives interne/externe en série et le rayonnement.
          </p>
          <div className="formula-box">
{`1 / U_glob = 1 / h_in,He + 1 / (h_out,air + h_rad)
C_th · (dT_He / dt) = η_th · Σ P_J,i − U_glob · S_env · (T_He − T_amb)
ΔT_∞ = (η_th · P_J,tot) / (U_glob · S_env)`}
          </div>
          <div className="phys-live-values">
            <span>Q_He = {metrics.heatToEnvelopeW.toFixed(2)} W</span>
            <span>h_tot = {metrics.heatTransferCoeffWm2K.toFixed(2)} W/(m²·K)</span>
            <span>U·S = {metrics.envelopeHeatLossWK.toFixed(1)} W/K</span>
            <span>ΔT_∞ = +{metrics.steadyDeltaTK.toFixed(2)} °C</span>
          </div>
        </article>

        <article className="physics-card">
          <h3>8. Conservation de Pression ΔP(t), Élasticité PU &amp; Perméation</h3>
          <p className="phys-desc">
            L’échauffement dilate le gaz (loi des gaz parfaits couplée à la compliance du film PU 30 µm), augmente la
            contrainte des soudures et accélère la fuite Fick–Arrhenius. Au refroidissement, toute molécule perdue ou
            purgée crée un déficit durable de pression.
          </p>
          <div className="formula-box">
{`(P_atm + ΔP)(1 + c_mem·ΔP) / [(P_atm + ΔP₀)(1 + c_mem·ΔP₀)] = (n/n₀)·(T_He/T₀)
J_perm(T, ΔP) = J₀ · exp(−E_a/R_u · (1/T − 1/T_ref)) · (ΔP / 200)`}
          </div>
          <div className="phys-live-values">
            <span>ΔP_pic = {metrics.peakOverpressurePa.toFixed(0)} Pa</span>
            <span>ΔP_post = {metrics.postCoolingOverpressurePa.toFixed(0)} Pa</span>
            <span>Fuite = {metrics.permeationRatePctPerDay.toFixed(2)} %/24h</span>
            <span>ΔP_2h = {metrics.pressureRetention2hPct.toFixed(0)} %</span>
            <span>Gaz_24h = {metrics.pressureRetention24hPct.toFixed(1)} %</span>
            <span>σ_film = {metrics.filmHoopStressMPa.toFixed(2)} MPa</span>
          </div>
        </article>
      </div>
    </div>
  );
}
