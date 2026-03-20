const db = require('./database');
const rc = require('./ringcentral');
const ai = require('./openai');
const axios = require('axios');

async function syncCalls(hoursBack = 2) {
  console.log(`[SYNC] Récupération appels RingCentral (${hoursBack}h)...`);
  const calls = await rc.getCallLog(hoursBack);
  console.log(`[SYNC] ${calls.length} appels trouvés`);

  let newCalls = 0, newScores = 0;

  for (const call of calls) {
    // Ignorer les appels très courts (< 10s) = non décrochés
    if (call.duration < 10) continue;

    // Trouver ou créer l'agent
    const agent = await findOrCreateAgent(call.agent_ext, call.agent_name);

    // Vérifier si l'appel existe déjà
    const exists = await db.query(
      'SELECT id FROM calls WHERE rc_call_id = $1', [call.rc_call_id]
    );
    if (exists.rows.length > 0) continue;

    // Sauvegarder l'appel
    const callResult = await db.query(
      `INSERT INTO calls (agent_id, rc_call_id, date, duration, answered, recording_url)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [agent.id, call.rc_call_id, call.date, call.duration, call.answered, call.recording_url]
    );
    const callId = callResult.rows[0].id;
    newCalls++;

    // Si l'appel a un enregistrement → transcrire + scorer
    if (call.recording_url && call.answered) {
      try {
        console.log(`[SYNC] Transcription appel #${callId}...`);
        const token = await rc.getToken();
        const audioRes = await axios.get(call.recording_url, {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'arraybuffer'
        });

        const transcription = await ai.transcribeAudio(
          Buffer.from(audioRes.data), `call_${callId}.mp3`
        );

        const scoring = await ai.scoreCall(transcription, call.agent_name);

        await db.query(
          `INSERT INTO scoring (call_id, score, intro, script, objection, clarte, closing,
                                erreurs, recommandations, transcription, resume)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            callId, scoring.score_total, scoring.intro, scoring.script,
            scoring.objection, scoring.clarte, scoring.closing,
            JSON.stringify(scoring.erreurs), JSON.stringify(scoring.recommandations),
            transcription, scoring.resume
          ]
        );

        // Mettre à jour le flag RDV si détecté
        if (scoring.rdv_pris) {
          await db.query('UPDATE calls SET rdv = true WHERE id = $1', [callId]);
        }

        newScores++;
      } catch (err) {
        console.error(`[SYNC] Erreur scoring appel #${callId}:`, err.message);
      }
    }
  }

  // Mettre à jour les stats de performance par agent
  await updatePerformanceStats();

  console.log(`[SYNC] ✔ +${newCalls} appels, +${newScores} scores`);
  return { newCalls, newScores };
}

async function findOrCreateAgent(extension, name) {
  let res = await db.query('SELECT * FROM agents WHERE extension = $1', [extension]);
  if (res.rows.length > 0) return res.rows[0];

  // Détecter l'équipe selon l'extension (à personnaliser)
  let equipe = 'assurance';
  const ext = parseInt(extension);
  if (ext >= 200 && ext < 300) equipe = 'financement';
  if (ext >= 300 && ext < 400) equipe = 'isolation';

  const insert = await db.query(
    'INSERT INTO agents (nom, extension, equipe) VALUES ($1,$2,$3) RETURNING *',
    [name, extension, equipe]
  );
  console.log(`[SYNC] Nouvel agent créé: ${name} (${extension})`);
  return insert.rows[0];
}

async function updatePerformanceStats() {
  const today = new Date().toISOString().slice(0, 10);
  const agents = await db.query('SELECT id FROM agents');

  for (const ag of agents.rows) {
    const stats = await db.query(
      `SELECT COUNT(*) as total_appels,
              SUM(CASE WHEN answered THEN 1 ELSE 0 END) as repondus,
              SUM(CASE WHEN rdv THEN 1 ELSE 0 END) as rdv_pris
       FROM calls WHERE agent_id=$1 AND DATE(date)=$2`,
      [ag.id, today]
    );
    const s = stats.rows[0];
    if (parseInt(s.total_appels) === 0) continue;

    await db.query(
      `INSERT INTO performance (agent_id, date, rdv_pris, appels, repondus)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (agent_id, date) DO UPDATE
       SET rdv_pris=$3, appels=$4, repondus=$5`,
      [ag.id, today, s.rdv_pris || 0, s.total_appels, s.repondus || 0]
    );
  }
}

module.exports = { syncCalls, updatePerformanceStats };
