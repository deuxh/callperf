const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
const os = require('os');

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

// Transcrire un fichier audio avec Whisper
async function transcribeAudio(audioBuffer, filename = 'call.mp3') {
  // Nom temporaire unique (deux envois simultanés ne s'écrasent pas) en gardant l'extension
  const ext = (path.extname(filename) || '.mp3').toLowerCase().replace(/[^a-z0-9.]/g, '');
  const tmpPath = path.join(os.tmpdir(), `callperf_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
  fs.writeFileSync(tmpPath, audioBuffer);

  try {
    const transcription = await openai.audio.transcriptions.create({
      file:  fs.createReadStream(tmpPath),
      model: 'whisper-1',
      language: 'fr'
    });
    return transcription.text;
  } finally {
    fs.unlinkSync(tmpPath);
  }
}

// Analyser et scorer un appel avec GPT-4
async function scoreCall(transcription, agentName) {
  const prompt = `Tu es un expert en quality assurance pour un centre d'appels commercial francophone.

Analyse cette transcription d'appel de l'agent "${agentName}" et donne un score détaillé.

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
  "resume": "résumé de l'appel en 1 phrase"
}

Critères de notation:
- intro (0-20): Présentation, ton, mise en confiance
- script (0-20): Respect du script, qualification, découverte besoins
- objection (0-20): Gestion des objections, réponses adaptées
- clarte (0-20): Clarté du discours, vocabulaire adapté, écoute active
- closing (0-20): Technique de closing, proposition de RDV, prise de congé`;

  const response = await openai.chat.completions.create({
    model:       'gpt-4o-mini',
    messages:    [{ role: 'user', content: prompt }],
    temperature: 0.3,
    max_tokens:  800,
    response_format: { type: 'json_object' }
  });

  try {
    const text = response.choices[0].message.content;
    const r = JSON.parse(text);
    const n = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
    const parts = { intro: n(r.intro, 20), script: n(r.script, 20), objection: n(r.objection, 20),
                    clarte: n(r.clarte, 20), closing: n(r.closing, 20) };
    return {
      ...parts,
      score_total: Object.values(parts).reduce((a, b) => a + b, 0),
      rdv_pris: r.rdv_pris === true,
      erreurs: Array.isArray(r.erreurs) ? r.erreurs : [],
      recommandations: Array.isArray(r.recommandations) ? r.recommandations : [],
      resume: r.resume || ''
    };
  } catch {
    return {
      score_total: 50, intro: 10, script: 10, objection: 10, clarte: 10, closing: 10,
      rdv_pris: false, erreurs: ['Analyse impossible'], recommandations: ['Réessayer'], resume: 'N/A'
    };
  }
}

module.exports = { transcribeAudio, scoreCall };
