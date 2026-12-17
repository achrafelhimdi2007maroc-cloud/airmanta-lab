import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Globe, Play, Plus, Search, Share2 } from 'lucide-react';
import { DEFAULT_DESIGN, DESIGN_PRESETS } from './physics/presets';
import { evaluateAirManta } from './physics/airMantaPhysics';
import { decodeDesign, encodeDesign } from './utils/shareCodec';
import { AirManta3DStage } from './components/AirManta3DStage';
import { BuildSheet } from './components/BuildSheet';
import { CraftCard } from './components/CraftCard';
import { FlightThermalSimView } from './components/FlightThermalSimView';
import { BenchmarkView } from './components/BenchmarkView';
import { PhysicsView } from './components/PhysicsView';
import { ShareModal } from './components/ShareModal';
import type { AirMantaDesign, AppView, BuildSheetTab } from './types/airmanta';

export function App() {
  const [design, setDesign] = useState<AirMantaDesign>(() => {
    const params = new URLSearchParams(window.location.search);
    const craftCode = params.get('craft');
    if (craftCode) {
      const decoded = decodeDesign(craftCode);
      if (decoded) return decoded;
    }
    return DEFAULT_DESIGN;
  });

  const [activeView, setActiveView] = useState<AppView>('workbench');
  const [activeTab, setActiveTab] = useState<BuildSheetTab>('envelope');
  const [activePresetId, setActivePresetId] = useState<string | null>('p2_manta_catia');
  const [searchQuery, setSearchQuery] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);

  const metrics = useMemo(() => evaluateAirManta(design), [design]);

  useEffect(() => {
    const code = encodeDesign(design);
    if (!code) return;
    const url = new URL(window.location.href);
    url.searchParams.set('craft', code);
    window.history.replaceState(null, '', url.toString());
  }, [design]);

  const handleDesignChange = (next: AirMantaDesign) => {
    setActivePresetId(null);
    setDesign(next);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = DESIGN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setDesign(preset.design);
  };

  const handleLoadFromBenchmark = (nextDesign: AirMantaDesign, presetId: string | null) => {
    setActivePresetId(presetId);
    setDesign(nextDesign);
    setActiveView('workbench');
  };

  const handleRunSimFromCard = () => {
    setActiveView('sim');
    setAutoPlaySignal((n) => n + 1);
  };

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DESIGN_PRESETS;
    return DESIGN_PRESETS.filter(
      (p) => p.shortLabel.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  return (
    <div>
      {/* Authentic Festo.com 2-Tier Architectural Header */}
      <header className="festo-header-wrap">
        <div className="festo-header-inner">
          <nav className="festo-nav-groups" aria-label="Navigation Festo AirMantaLab">
            <div className="festo-nav-group">
              <div className="festo-group-eyebrow">Ingénierie</div>
              <div className="festo-nav-links">
                <button
                  type="button"
                  className={`festo-nav-link ${activeView === 'workbench' ? 'active' : ''}`}
                  onClick={() => setActiveView('workbench')}
                >
                  Atelier 3D
                </button>
                <button
                  type="button"
                  className={`festo-nav-link ${activeView === 'sim' ? 'active' : ''}`}
                  onClick={() => setActiveView('sim')}
                >
                  Sim Vol &amp; Thermique
                </button>
                <button
                  type="button"
                  className={`festo-nav-link ${activeView === 'benchmark' ? 'active' : ''}`}
                  onClick={() => setActiveView('benchmark')}
                >
                  Comparateur &amp; 4 Blocs
                </button>
                <button
                  type="button"
                  className={`festo-nav-link ${activeView === 'physics' ? 'active' : ''}`}
                  onClick={() => setActiveView('physics')}
                >
                  La Physique
                </button>
              </div>
            </div>

            <div className="festo-nav-group">
              <div className="festo-group-eyebrow">Didactic · Chaîne d’Énergie</div>
              <div className="festo-nav-links">
                <button
                  type="button"
                  className="festo-nav-link"
                  onClick={() => {
                    setActiveView('workbench');
                    setActiveTab('alimenter');
                  }}
                >
                  Alimenter
                </button>
                <button
                  type="button"
                  className="festo-nav-link"
                  onClick={() => {
                    setActiveView('workbench');
                    setActiveTab('distribuer');
                  }}
                >
                  Distribuer
                </button>
                <button
                  type="button"
                  className="festo-nav-link"
                  onClick={() => {
                    setActiveView('workbench');
                    setActiveTab('convertir');
                  }}
                >
                  Convertir
                </button>
                <button
                  type="button"
                  className="festo-nav-link"
                  onClick={() => {
                    setActiveView('workbench');
                    setActiveTab('transmettre');
                  }}
                >
                  Transmettre
                </button>
              </div>
            </div>
          </nav>

          <div className="festo-header-right">
            <button type="button" className="festo-util-btn" onClick={() => setShareOpen(true)}>
              <Share2 size={14} /> Partager
            </button>
            <span className="festo-util-btn" style={{ cursor: 'default', color: 'var(--ink-muted)' }}>
              <Globe size={14} /> ENSAM · FR
            </span>

            {/* Signature Festo-Inspired Bold Blue Right Wordmark */}
            <div className="festo-wordmark">
              <span className="festo-wordmark-main">AIRMANTA</span>
              <span className="festo-wordmark-sub">FESTO AIR_RAY LAB</span>
            </div>
          </div>
        </div>

        {/* Row 2: Festo Signature Grey-Framed Quick Search & Preset Bar */}
        <div className="festo-search-strip">
          <div className="festo-search-inner">
            <Search size={15} color="#5c6670" />
            <input
              type="text"
              className="festo-search-input"
              placeholder="Filtrer une configuration (Prototype 1, Prototype 2, Bi-Moteur, Sans Moteur, Chaleur Joule)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div className="festo-quick-presets" aria-label="Configurations rapides">
              {filteredPresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`festo-quick-chip ${activePresetId === p.id ? 'active' : ''}`}
                  onClick={() => {
                    handleApplyPreset(p.id);
                    setActiveView('workbench');
                  }}
                  title={p.tagline}
                >
                  {p.shortLabel}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="festo-util-btn"
              title="Réinitialiser sur P2 Manta (Forme CATIA)"
              onClick={() => {
                setSearchQuery('');
                handleApplyPreset('p2_manta_catia');
              }}
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      </header>

      <div className="app-shell">
        {activeView === 'workbench' && (
          <main>
            {/* FEST0 BENTO HERO: 68% Left Interactive 3D Stage + 32% Right Stacked Summary Tiles */}
            <div className="festo-bento-hero">
              <AirManta3DStage
                design={design}
                metrics={metrics}
                onChangeBodyShape={(bodyShape) =>
                  handleDesignChange({
                    ...design,
                    envelope: { ...design.envelope, bodyShape },
                  })
                }
                onChangeSceneTheme={(sceneTheme) =>
                  handleDesignChange({
                    ...design,
                    env: { ...design.env, sceneTheme },
                  })
                }
              />

              <aside className="festo-hero-right" aria-label="Synthèse rapide Air Manta">
                {/* Top Right Tile (VTUX style) */}
                <div className="festo-hero-tile circuit-bg">
                  <div>
                    <div className="festo-tile-eyebrow">Bionic Learning · Diagnostic en direct</div>
                    <h2 className="festo-tile-title">{metrics.status.title}</h2>
                    <p className="festo-tile-desc">
                      {design.name} — {metrics.status.subtitle}. Rendement chaîne{' '}
                      <strong>η = {metrics.chainEfficiencyPct.toFixed(1)} %</strong>.
                    </p>
                  </div>

                  <div className="festo-tile-kpi-row">
                    <div className="festo-mini-stat">
                      <span>Marge Hélium</span>
                      <strong style={{ color: metrics.netBuoyancyG >= 0 ? 'var(--good)' : 'var(--bad)' }}>
                        {metrics.netBuoyancyG >= 0 ? '+' : ''}
                        {metrics.netBuoyancyG.toFixed(1)} g
                      </strong>
                    </div>
                    <div className="festo-mini-stat">
                      <span>Effet Joule (4 blocs)</span>
                      <strong style={{ color: metrics.totalJouleLossW > 5 ? 'var(--bad)' : 'var(--ink)' }}>
                        {metrics.totalJouleLossW.toFixed(2)} W
                      </strong>
                    </div>
                  </div>

                  <button type="button" className="festo-btn-primary" onClick={handleRunSimFromCard}>
                    <Play size={14} /> Simuler Vol &amp; Pression Hélium
                  </button>
                </div>

                {/* Bottom Right Tile (Festo Academy style) */}
                <div className="festo-hero-tile">
                  <div>
                    <div className="festo-tile-eyebrow">Étude ENSAM · Efficacité · Sobriété · Optimisation</div>
                    <h2 className="festo-tile-title">Score global : {metrics.scores.global} / 100</h2>
                    <p className="festo-tile-desc">
                      Compare Prototype 1 vs Prototype 2, les variantes des <strong>4 blocs alimentés</strong> (marge
                      DoD 80 %) et l’effet Joule sur la conservation de pression d’hélium.
                    </p>
                  </div>

                  <div className="festo-tile-kpi-row">
                    <div className="festo-mini-stat">
                      <span>Autonomie (DoD {metrics.dodLimitPct}%)</span>
                      <strong>{metrics.runtimeMin >= 500 ? '> 8 h' : `${metrics.runtimeMin.toFixed(1)} min`}</strong>
                    </div>
                    <div className="festo-mini-stat">
                      <span>Conservation 24h</span>
                      <strong style={{ color: 'var(--festo-blue)' }}>
                        {metrics.pressureRetention24hPct.toFixed(1)} %
                      </strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="festo-btn-outline"
                    onClick={() => setActiveView('benchmark')}
                  >
                    <BarChart3 size={14} /> Ouvrir le Comparateur P1/P2 &amp; 4 Blocs
                  </button>
                </div>
              </aside>
            </div>

            {/* SIGNATURE FESTO WHITE COMPONENT ICON STRIP + EXPANDED PARAMETER DRAWER */}
            <BuildSheet
              design={design}
              metrics={metrics}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              onChange={handleDesignChange}
              onApplyPreset={handleApplyPreset}
              activePresetId={activePresetId}
            />

            {/* SIGNATURE FESTO 4 DARK-BLUE TECH CARDS + KPI BAR + CONCLUSION BLOCK */}
            <CraftCard
              design={design}
              metrics={metrics}
              onRunSim={handleRunSimFromCard}
              onOpenBenchmark={() => setActiveView('benchmark')}
              onSelectBlockTab={(tab) => setActiveTab(tab)}
            />
          </main>
        )}

        {activeView === 'sim' && (
          <main>
            <FlightThermalSimView design={design} autoPlaySignal={autoPlaySignal} />
          </main>
        )}

        {activeView === 'benchmark' && (
          <main>
            <BenchmarkView currentDesign={design} onLoadDesign={handleLoadFromBenchmark} />
          </main>
        )}

        {activeView === 'physics' && (
          <main>
            <PhysicsView design={design} metrics={metrics} />
          </main>
        )}
      </div>

      {/* Signature Festo Floating Blue Action Circles on Right Edge */}
      <div className="festo-floating-rail" aria-label="Raccourcis rapides">
        <button
          type="button"
          className="festo-fab"
          title="Ouvrir le Comparateur & 4 Blocs"
          onClick={() => setActiveView('benchmark')}
        >
          <BarChart3 size={19} />
        </button>
        <button
          type="button"
          className="festo-fab"
          title="Partager la configuration (?craft=...)"
          onClick={() => setShareOpen(true)}
        >
          <Share2 size={18} />
        </button>
      </div>

      {shareOpen && (
        <ShareModal
          design={design}
          onLoadDesign={(loaded) => {
            setActivePresetId(null);
            setDesign(loaded);
          }}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
