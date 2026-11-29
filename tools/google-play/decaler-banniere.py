"""Décale le bloc de texte des bannières Google Play de 32 px (une case de la grille) vers la droite,
pour qu'il reste entier quand Google recadre la bannière en 16:9 (≈ 68 px coupés de chaque côté).
Usage : python3 decaler-banniere.py <dossier des bannières d'origine> (écrit banniere-fr.png et banniere-en.png ici).
Déjà appliqué le 29 novembre 2026 : ne pas le relancer sur les bannières de google-play/, il les décalerait une 2e fois.
Les bannières d'origine sont dans l'historique git (commit 802ce5633)."""
import sys
import numpy as np
from PIL import Image

DX = 32                      # période de la grille : le quadrillage reste aligné
X0, X1, Y0, Y1 = 40, 478, 40, 392   # bloc de texte (icône, « Requête », titre, sous-titre), sans l'étoile vers x 490

def fond_modele(im, masque_propre):
    """Fond = dégradé lisse (polynôme de degré 2 par canal) + quadrillage (résidu périodique pris à gauche, colonnes 0-31)."""
    h, w, _ = im.shape
    yy, xx = np.mgrid[0:h, 0:w]
    X = np.stack([np.ones(h*w), xx.ravel()/w, yy.ravel()/h, (xx.ravel()/w)**2, (yy.ravel()/h)**2, xx.ravel()*yy.ravel()/(w*h)], 1)
    m = masque_propre.ravel()
    G = np.zeros_like(im)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(X[m], im[..., c].ravel()[m], rcond=None)
        G[..., c] = (X @ coef).reshape(h, w)
    res = im - G
    periode = res[:, 0:32]                     # colonnes sans texte
    tuile = np.tile(periode, (1, w // 32 + 1, 1))[:, :w]
    return G + tuile

def traiter(src, dst):
    im = np.asarray(Image.open(src).convert('RGB')).astype(float)
    h, w, _ = im.shape
    # pixels de fond sûrs pour le dégradé : hors bloc de texte, hors téléphone et mascotte (x < 560), hors traits de grille
    propre = np.zeros((h, w), bool)
    propre[:, :560] = True
    propre[Y0:Y1, X0:X1] = False
    propre[45:80, 470:510] = False            # l'étoile
    grille = np.zeros((h, w), bool)
    for k in range(0, w, 32): grille[:, max(k-2, 0):k+3] = True
    for k in range(0, h, 32): grille[max(k-2, 0):k+3, :] = True
    fond = fond_modele(im, propre & ~grille)
    # contrôle : écart du fond reconstruit là où il n'y a que du fond
    zone = propre.copy(); zone[:, :32] = False
    print(src, 'écart moyen du fond reconstruit :', round(float(np.abs(im - fond)[zone].mean()), 2))
    D = im - fond
    D[np.abs(D).max(axis=2) < 4] = 0          # pas de bruit : seulement le texte et l'icône
    out = im.copy()
    out[Y0:Y1, X0:X1 + DX] = fond[Y0:Y1, X0:X1 + DX]          # le bloc effacé
    out[Y0:Y1, X0 + DX:X1 + DX] += D[Y0:Y1, X0:X1]             # puis reposé 32 px plus à droite
    # l'étoile d'origine reste où elle est
    out[45:80, 470:510] = im[45:80, 470:510]
    # raccord doux sur le bord droit de la zone (le fond d'origine continue au-delà)
    for i, x in enumerate(range(X1 + DX - 6, X1 + DX)):
        t = (i + 1) / 7
        out[Y0:Y1, x] = out[Y0:Y1, x] * (1 - t) + im[Y0:Y1, x] * t
    Image.fromarray(np.clip(out, 0, 255).round().astype(np.uint8)).save(dst, optimize=True)

for lang in sys.argv[2:]:
    traiter(f'{sys.argv[1]}/banniere-{lang}.png', f'banniere-{lang}.png')
