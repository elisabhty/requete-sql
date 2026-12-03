/* 2 décembre, 16 h 58 (Elisa : « On peut intégrer le nombre de visiteurs dans supa ? »).
   Le site compte ses visites lui-même, dans Supabase (public.site_noter ; le tableau : public.site_tableau). Sans cookie, sans rien
   garder sur l’appareil, sans adresse IP ni identifiant : à chaque page affichée, la page, sa langue, si c’est l’arrivée sur le site
   (venu d’un autre site ou en direct, pas d’une autre page du site), le site d’où l’on arrive (son nom seulement), ou la source
   « utm_source » d’un lien de campagne (?utm_source=tiktok), et le type d’appareil. Rien depuis l’appli (?depuis=appli), ni pour
   les robots, ni hors de requeteapp.com (mise au point, tests). Voir confidentialite.html, « Cookies et traceurs ». */
(function () {
  try {
    var h = location.hostname;
    if (h !== 'requeteapp.com' && h !== 'www.requeteapp.com') return;
    if (window.top !== window) return;   // 3 décembre : la vidéo intégrée à l’accueil (video.html?site) n’est pas une page vue de plus
    if (navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|embedly|pingdom/i.test(navigator.userAgent)) return;
    if (document.documentElement.classList.contains('depuis-appli')) return;
    var nom = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '');
    var page = nom === 'index' ? 'accueil' : nom;
    if (['accueil', 'module', 'video', 'conditions', 'confidentialite', 'mentions-legales'].indexOf(page) < 0) return;
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch (e) {}
    /* 3 décembre : après le renvoi vers la page de la langue du navigateur (/decouvrir/ → /decouvrir/en/), le site d’origine
       devient requeteapp.com ; la page de départ a laissé le vrai (rq-mesure-ref, « - » si l’on arrivait en direct), effacé ici. */
    var avant = null;
    try { avant = sessionStorage.getItem('rq-mesure-ref'); sessionStorage.removeItem('rq-mesure-ref'); } catch (e) {}
    if (avant !== null && ref === 'requeteapp.com') ref = avant === '-' ? '' : avant;
    var interne = ref === 'requeteapp.com';
    var utm = '';
    try { utm = (new URLSearchParams(location.search).get('utm_source') || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 60); } catch (e) {}
    var corps = JSON.stringify({p: {
      page: page,
      langue: /\/decouvrir\/en\//.test(location.pathname) ? 'en' : 'fr',
      entree: !interne,
      source: utm || (interne ? null : ref || null),
      appareil: (window.matchMedia && matchMedia('(pointer:coarse)').matches) || innerWidth < 760 ? 'mobile' : 'ordinateur'
    }});
    fetch('https://ynuenrxozcpkrjdbeftc.supabase.co/rest/v1/rpc/site_noter', {
      method: 'POST', keepalive: true,
      headers: {apikey: 'sb_publishable_xhqZIRNKel3gXW_rH_GajQ_8Jb7iNhv', 'Content-Type': 'application/json'},
      body: corps
    }).catch(function () {});
  } catch (e) {}
})();
