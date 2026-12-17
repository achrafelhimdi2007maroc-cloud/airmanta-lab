import { useState } from 'react';
import { decodeDesign, encodeDesign } from '../utils/shareCodec';
import type { AirMantaDesign } from '../types/airmanta';

interface ShareModalProps {
  design: AirMantaDesign;
  onLoadDesign: (loaded: AirMantaDesign) => void;
  onClose: () => void;
}

export function ShareModal({ design, onLoadDesign, onClose }: ShareModalProps) {
  const currentCode = encodeDesign(design);
  const [text, setText] = useState(currentCode);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setFeedback('Code de configuration copié dans le presse-papiers !');
    } catch {
      setFeedback('Sélectionne le texte ci-dessus et copie avec Ctrl+C.');
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setFeedback('Lien complet (avec paramètres ?craft=...) copié !');
    } catch {
      setFeedback('Impossible de copier automatiquement l’URL.');
    }
  };

  const handleLoad = () => {
    const decoded = decodeDesign(text);
    if (!decoded) {
      setFeedback('Code invalide — colle un code AirMantaLab généré par Partager.');
      return;
    }
    onLoadDesign(decoded);
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Partager la configuration">
      <div className="modal-card">
        <h2>Partager / Charger une configuration Air Manta</h2>
        <p>
          L’URL est synchronisée en direct (<code>?craft=...</code>). Copie le lien ou ce code Base64 pour partager
          ton étude des 4 blocs avec ton équipe ENSAM ou le jury.
        </p>

        <textarea
          className="code-textarea"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFeedback(null);
          }}
          aria-label="Code de configuration AirMantaLab"
        />

        {feedback && <div className="info-callout" style={{ marginTop: 10 }}>{feedback}</div>}

        <div className="modal-actions">
          <button type="button" className="btn-outline-action" onClick={handleCopyUrl}>
            Copier le lien
          </button>
          <button type="button" className="btn-outline-action" onClick={handleCopyCode}>
            Copier le code
          </button>
          <button type="button" className="btn-primary-action" onClick={handleLoad}>
            Charger ce code
          </button>
          <button type="button" className="btn-dark" onClick={onClose}>
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
