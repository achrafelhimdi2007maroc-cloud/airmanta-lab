# AirMantaLab — Simulateur 3D & Étude Chaîne d'Énergie (Festo Air_ray)

**Site en ligne (GitHub Pages) :** https://achrafelhimdi2007maroc-cloud.github.io/airmanta-lab/

Application web interactive de conception, simulation physique 3D et étude comparative pour le projet biomimétique **Festo Air_ray (Air Manta — ENSAM)**, confrontant les **Prototypes 1 & 2** mesurés sous CATIA V5 R21 et analysant en profondeur les **4 blocs de la chaîne d'énergie** :

1. **ALIMENTER** — Batteries LiPo 1S / 2S / 3S, Li-Ion ou passif sans batterie, avec contrôle de la **marge de décharge DoD 80 %** et résistance interne ($P_J = I^2 R_{\text{int}}$).
2. **DISTRIBUER** — Comparaison des topologies de distribution (ESC FOC + BEC, Double ESC + PDB + Hall, ESC 30A + LDO, Micro-Buck), section AWG et routage thermique vers l'enveloppe hélium.
3. **CONVERTIR** — Choix des convertisseurs électromécaniques (**Sans moteur**, Micro-Brushless planétaire `16:1`, Bi-Moteur différentiel, Brushless `2212` direct, Coreless N20) et étude *« faut-il un moteur ou non ? »*.
4. **TRANSMETTRE** — Choix de la transmission mécanique (vilebrequin creux Al 7075 + roue POM `44T` `50,3:1`, arbre acier plein P1, bi-vilebrequin, courroie GT2, sans transmission) et impact sur l'inertie alaire, le rendement et l'effet Joule.
5. **Étude Thermodynamique & Hélium** — Couplage de l'effet Joule des 4 blocs avec l'enveloppe lenticulaire PU `30 µm` (`650,4 L`) : température $T_{\text{He}}(t)$, surpression $\Delta P(t)$, contrainte de soudure, perméation Fick–Arrhenius et conservation de pression post-vol (`2 h` et `24 h`).

## Lancer en local

```cmd
npm.cmd install
npm.cmd run dev
```

Ouvrir ensuite http://localhost:5173/

## Tests & Build de production

```cmd
npm.cmd test
npm.cmd run build
```
