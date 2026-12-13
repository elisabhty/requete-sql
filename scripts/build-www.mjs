// Copie les fichiers de l’app web dans www/, le dossier que Capacitor
// embarque dans l’app iOS. Les tests, notes et fichiers de travail restent dehors.
import {cpSync, rmSync, mkdirSync, readdirSync, statSync} from 'node:fs';
import {join, extname} from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'www');
rmSync(out, {recursive: true, force: true});
mkdirSync(out);

const keepExt = new Set(['.html', '.css', '.js', '.webmanifest']);
// 13 décembre : connexion-retour.html (le retour de la connexion Google dans le navigateur) ne sert que sur le site.
const skip = new Set(['perf-probe.js', 'connexion-retour.html']);
for (const name of readdirSync(root)) {
  const p = join(root, name);
  // Le fichier de Google Search Console (google….html, 25 novembre, pour valider le site dans la Play Console) reste sur le site seulement.
  if (/^google[0-9a-f]+\.html$/.test(name)) continue;
  if (statSync(p).isFile() && keepExt.has(extname(name)) && !skip.has(name)) cpSync(p, join(out, name));
}
// La vidéo mascotte-requete.mp4 (4,5 Mo) n’est utilisée nulle part : on ne l’embarque pas. Depuis le 30 octobre, la
// mascotte de l’appli est l’autocollant assets/mascotte-autocollant.webp : l’ancienne vidéo du coucou (fond gris), son
// affiche et l’avatar rond de l’onboarding (555 Ko) ne servent plus non plus.
const unused = new Set(['mascotte-requete.mp4', 'mascotte-coucou.mp4', 'mascotte-coucou.jpg', 'mascotte-onboarding.png']);
// 13 décembre : le moteur de paiement par carte de RevenueCat (vendor/revenuecat, 1 Mo) ne sert que dans le navigateur (achat-web.js).
const webSeulement = src => /[\\/]vendor[\\/]revenuecat([\\/]|$)/.test(src);
for (const dir of ['assets', 'vendor']) cpSync(join(root, dir), join(out, dir), {recursive: true, filter: src => !unused.has(src.split('/').pop()) && !webSeulement(src)});
// La vidéo « Le métier de data analyst » de la vitrine, montrée aussi avant l’accueil de l’onboarding (Elisa, 4 novembre, 3 h 37) :
// la page, sa mascotte, sa voix et sa musique (le reste de decouvrir/, le site, n’est pas dans l’app). 14 h 08 : les avis audio du
// héros de la vitrine (photos et voix, decouvrir/avis), repris dans l’étape « Ils apprécient Requête » de l’onboarding.
for (const f of ['decouvrir/video.html', 'decouvrir/mascotte.webp', 'decouvrir/voix', 'decouvrir/avis', 'decouvrir/mesure.js']) cpSync(join(root, f), join(out, f), {recursive: true});
console.log('www/ prêt pour Capacitor');
