const axios = require('axios');

let accessToken = null;
let tokenExpiry = null;

// Obtenir un token d'accès RingCentral
async function getToken() {
  if (accessToken && tokenExpiry && Date.now() < tokenExpiry) return accessToken;

  const credentials = Buffer.from(
    `${process.env.RC_CLIENT_ID}:${process.env.RC_CLIENT_SECRET}`
  ).toString('base64');

  const params = new URLSearchParams({
    grant_type: 'password',
    username:   process.env.RC_USERNAME,
    password:   process.env.RC_PASSWORD,
    extension:  process.env.RC_EXTENSION || ''
  });

  const res = await axios.post(
    `${process.env.RC_SERVER_URL}/restapi/oauth/token`,
    params.toString(),
    { headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
    }}
  );

  accessToken = res.data.access_token;
  tokenExpiry = Date.now() + (res.data.expires_in - 60) * 1000;
  console.log('[RC] Token obtenu ✔');
  return accessToken;
}

// Récupérer les appels des dernières X heures
async function getCallLog(hoursBack = 24) {
  const token = await getToken();
  const dateFrom = new Date(Date.now() - hoursBack * 3600 * 1000).toISOString();

  let allCalls = [];
  let page = 1;
  let hasMore = true;

  while (hasMore) {
    const res = await axios.get(
      `${process.env.RC_SERVER_URL}/restapi/v1.0/account/~/call-log`,
      {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          direction:    'Outbound',
          type:         'Voice',
          dateFrom,
          perPage:      100,
          page,
          withRecording: true
        }
      }
    );

    const records = res.data.records || [];
    allCalls = allCalls.concat(records);

    hasMore = res.data.navigation?.nextPage ? true : false;
    page++;
    if (records.length < 100) hasMore = false;
  }

  return allCalls.map(c => ({
    rc_call_id:    c.id,
    agent_ext:     c.from?.extensionNumber || c.from?.phoneNumber,
    agent_name:    c.from?.name || 'Inconnu',
    duration:      c.duration || 0,
    answered:      c.result === 'Call connected',
    date:          c.startTime,
    recording_url: c.recording?.contentUri || null
  }));
}

// Récupérer l'URL de l'enregistrement audio
async function getRecordingUrl(recordingId) {
  const token = await getToken();
  const res = await axios.get(
    `${process.env.RC_SERVER_URL}/restapi/v1.0/account/~/recording/${recordingId}/content`,
    { headers: { Authorization: `Bearer ${token}` }, responseType: 'arraybuffer' }
  );
  return res.data;
}

module.exports = { getCallLog, getRecordingUrl, getToken };
