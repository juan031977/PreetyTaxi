// Click & Go Taxi - Cloud Function que MANDA el push
// GUARDAR COMO: functions/index.js  |  Luego: firebase deploy --only functions
const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();
exports.mandarPushViaje = functions.database.ref('/cola_push/{viajeId}').onCreate(async (snap, context) => {
  const data = snap.val();
  if (!data || data.enviado) return null;
  const viajeId = context.params.viajeId;
  const condSnap = await admin.database().ref('conductores').once('value');
  const tokens = [];
  condSnap.forEach((c) => { const v = c.val(); if (v && v.fcmToken) tokens.push(v.fcmToken); });
  if (!tokens.length) return snap.ref.update({ enviado: true, sin_tokens: true });
  const message = {
    notification: { title: data.title || '🚕 ¡Nuevo viaje disponible!', body: data.body || 'Un pasajero está esperando' },
    data: { viajeId: viajeId, url: '/PreetyTaxi/panel_trabajo.html', title: data.title || '', body: data.body || '' },
    tokens: tokens
  };
  try {
    const resp = await admin.messaging().sendEachForMulticast(message);
    return snap.ref.update({ enviado: true, enviados: resp.successCount });
  } catch (e) { return snap.ref.update({ enviado: true, error: String(e) }); }
});
