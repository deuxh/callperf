const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');
const os = require('os');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Transcrire un fichier audio avec Whisper
async function transcribeAudio(audioBuffer, filename = 'call.mp3') {
  const tmpPath = path.join(os.tmpdir(), filename);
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
    max_tokens:  600
  });

  try {
    const text = response.choices[0].message.content;
    return JSON.parse(text);
  } catch {
    return {
      score_total: 50, intro: 10, script: 10, objection: 10, clarte: 10, closing: 10,
      rdv_pris: false, erreurs: ['Analyse impossible'], recommandations: ['Réessayer'], resume: 'N/A'
    };
  }
}

module.exports = { transcribeAudio, scoreCall };
