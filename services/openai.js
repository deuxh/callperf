const OpenAI = require('openai');
const { toFile } = require('openai');
const path = require('path');

// Client créé au premier usage : sans clé, le serveur démarre quand même
let client = null;
const openai = new Proxy({}, {
  get(_, prop) {
    if (!client) {
      if (!process.env.OPENAI_API_KEY) throw new Error('Clé OPENAI_API_KEY non configurée sur le serveur');
      client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    }
    return client[prop];
  }
});

// Transcription : gpt-4o-mini-transcribe (moitié prix de Whisper), Whisper en secours
const TRANSCRIBE_MODEL = process.env.TRANSCRIBE_MODEL || 'gpt-4o-mini-transcribe';

async function transcribeAudio(audioBuffer, filename = 'call.mp3') {
  // Envoi direct depuis la mémoire : pas de fichier temporaire à nettoyer
  const ext = (path.extname(filename) || '.mp3').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.mp3';
  const run = async (model) => openai.audio.transcriptions.create({
    file: await toFile(audioBuffer, 'appel' + ext),
    model,
    language: 'fr'
  });

  try {
    return (await run(TRANSCRIBE_MODEL)).text;
  } catch (e) {
    // Modèle indisponible ou format refusé (ex. .ogg) : on retombe sur Whisper
    if (TRANSCRIBE_MODEL === 'whisper-1' || e.status === 401 || e.status === 429) throw e;
    console.warn(`[OPENAI] ${TRANSCRIBE_MODEL} a échoué (${e.message}), essai avec whisper-1`);
    return (await run('whisper-1')).text;
  }
}

// Noter l'appel et analyser le RDV avec GPT-4o-mini (un seul appel au modèle)
async function scoreCall(transcription, agentName) {
  const prompt = `Tu es un expert en quality assurance pour un centre d'appels francophone qui prend des rendez-vous (RDV) pour des conseillers en assurance (vie, maladie grave, hypothèque…).

Analyse cette transcription d'appel de l'agent "${agentName}" : note l'appel, puis analyse le rendez-vous.

TRANSCRIPTION:
${transcription}

Réponds UNIQUEMENT avec un JSON valide dans ce format exact:
{
  "score_total": <0-100>,
  "intro": <0-20>,
  "script": <0-20>,
  "objection": <0-20>,
  "clarte": <0-20>,
  "closing": <0-20>,
  "rdv_pris": <true/false>,
  "erreurs": ["erreur 1", "erreur 2"],
  "recommandations": ["recommandation 1", "recommandation 2"],
  "resume": "résumé de l'appel en 1 phrase",
  "rdv": {
    "statut": "valide" | "a_risque" | "aucun",
    "date": "<jour et date du RDV tels que dits, ou null>",
    "heure": "<heure du RDV, ou null>",
    "client": "<nom du client, ou null>",
    "produit": "<produit visé : assurance vie, maladie grave, hypothèque…, ou null>",
    "mode": "<téléphone, visio, domicile, bureau…, ou null>",
    "decideurs_presents": <true si le ou les décideurs (conjoint compris) seront présents, false si non, null si inconnu>,
    "confirme": <true si l'agent a récapitulé date et heure et que le client a dit oui clairement>,
    "risques": ["raison concrète pour laquelle le RDV pourrait tomber"]
  }
}

Critères de notation:
- intro (0-20): Présentation, ton, mise en confiance
- script (0-20): Respect du script, qualification, découverte besoins
- objection (0-20): Gestion des objections, réponses adaptées
- clarte (0-20): Clarté du discours, vocabulaire adapté, écoute active
- closing (0-20): Technique de closing, proposition de RDV, prise de congé

Analyse du RDV:
- "aucun" : pas de RDV fixé avec une date (un simple « rappelez-moi » n'est pas un RDV).
- "valide" : date et heure fixées, client intéressé, accord clair, rien d'inquiétant.
- "a_risque" : RDV fixé mais fragile (client hésitant ou forcé, date vague, décideur absent, besoin non qualifié, coordonnées non confirmées…).
- N'invente rien : mets null pour toute information absente de la transcription.
- Si statut = "aucun", mets les autres champs à null et "risques" à [].`;

  const response = await openai.chat.completions.create({
    model:       'gpt-4o-mini',
    messages:    [{ role: 'user', content: prompt }],
    temperature: 0.3,
    max_tokens:  1000,
    response_format: { type: 'json_object' }
  });

  try {
    const text = response.choices[0].message.content;
    const r = JSON.parse(text);
    const n = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
    const parts = { intro: n(r.intro, 20), script: n(r.script, 20), objection: n(r.objection, 20),
                    clarte: n(r.clarte, 20), closing: n(r.closing, 20) };
    const rdv = normalizeRdv(r.rdv, r.rdv_pris);
    return {
      ...parts,
      score_total: Object.values(parts).reduce((a, b) => a + b, 0),
      rdv_pris: rdv.statut !== 'aucun',
      erreurs: Array.isArray(r.erreurs) ? r.erreurs : [],
      recommandations: Array.isArray(r.recommandations) ? r.recommandations : [],
      resume: r.resume || '',
      rdv
    };
  } catch {
    return {
      score_total: 50, intro: 10, script: 10, objection: 10, clarte: 10, closing: 10,
      rdv_pris: false, erreurs: ['Analyse impossible'], recommandations: ['Réessayer'], resume: 'N/A',
      rdv: normalizeRdv(null, false)
    };
  }
}

// Fiche RDV toujours complète et cohérente, quoi que le modèle renvoie
function normalizeRdv(raw, rdvPris) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const txt = (v) => (typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'null') ? v.trim() : null;
  const bool = (v) => (v === true || v === false) ? v : null;
  let statut = ['valide', 'a_risque', 'aucun'].includes(r.statut) ? r.statut : (rdvPris === true ? 'a_risque' : 'aucun');
  if (statut === 'aucun') {
    return { statut, date: null, heure: null, client: null, produit: null, mode: null,
             decideurs_presents: null, confirme: false, risques: [] };
  }
  const risques = Array.isArray(r.risques) ? r.risques.filter(x => typeof x === 'string' && x.trim()) : [];
  if (statut === 'valide' && risques.length) statut = 'a_risque';
  return {
    statut,
    date: txt(r.date), heure: txt(r.heure), client: txt(r.client),
    produit: txt(r.produit), mode: txt(r.mode),
    decideurs_presents: bool(r.decideurs_presents),
    confirme: r.confirme === true,
    risques
  };
}

module.exports = { transcribeAudio, scoreCall };
