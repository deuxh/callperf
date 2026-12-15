// Réglages du site Nextcomedia. Fichier lu par le navigateur ET par build.js.
(function (root) {
  var config = {
    // Adresse publique du site (sert aux balises hreflang, canonical et au sitemap).
    siteUrl: 'https://www.nextcomedia.com',

    email: 'hamza@nextcomedia.com',
    phoneMain: { label: '1 888 907 6276', tel: '+18889076276' },
    phoneBusiness: { label: '1 263 255 8888', tel: '+12632558888' },

    // Formulaire de devis.
    // Laissez vide : le bouton ouvre le logiciel de courriel du visiteur avec la demande remplie.
    // Ou collez l'URL d'un service de formulaires qui accepte un POST JSON
    // (ex. https://formspree.io/f/xxxxxxx) pour recevoir les demandes sans quitter la page.
    formEndpoint: '',

    // Prix des forfaits, HORS TAXES, par devise. Mettez un nombre, ex. 1500.
    // null = le site affiche « Prix à venir ». Le forfait « team » est toujours « Sur devis ».
    prices: {
      pilot:  { CAD: null, USD: null, EUR: null },
      growth: { CAD: null, USD: null, EUR: null },
    },
    currencies: ['CAD', 'USD', 'EUR'],
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = config;
  else root.NC_CONFIG = config;
})(this);
