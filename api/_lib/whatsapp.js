// Utilidades para la WhatsApp Cloud API (Meta): firma del webhook, lectura del payload y envío de respuestas.
import crypto from 'node:crypto';

// Versión de la Graph API, fijada en un solo lugar
export const GRAPH_VERSION = 'v26.0';

// Valida la cabecera X-Hub-Signature-256: HMAC-SHA256 del cuerpo crudo, firmado con el App Secret.
export function verificarFirma(cuerpoCrudo, cabecera, secreto) {
  if (!cabecera || !secreto) return false;

  const esperada = 'sha256=' + crypto.createHmac('sha256', secreto).update(cuerpoCrudo).digest('hex');
  const a = Buffer.from(cabecera);
  const b = Buffer.from(esperada);

  // timingSafeEqual lanza un error si las longitudes difieren, por eso se comparan primero
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Extrae los mensajes entrantes del payload. Ignora los estados (entregado/leído), las reacciones
// y cualquier payload que no sea de nuestro número.
export function extraerMensajes(payload, phoneNumberId) {
  const mensajes = [];

  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      if (change?.field !== 'messages') continue;

      const value = change.value ?? {};
      if (phoneNumberId && value.metadata?.phone_number_id !== phoneNumberId) continue;

      for (const m of value.messages ?? []) {
        if (!m?.id || m.type === 'reaction') continue;

        // Meta identifica al usuario por teléfono (from) y por su id de usuario (BSUID).
        // El teléfono puede no venir para usuarios con nombre de usuario de WhatsApp.
        const contacto = (value.contacts ?? []).find((c) => c.wa_id === m.from) ?? value.contacts?.[0];
        const marcaTiempo = Number(m.timestamp);

        mensajes.push({
          id: m.id,
          telefono: m.from ?? null,
          bsuid: m.from_user_id ?? contacto?.user_id ?? null,
          fecha: marcaTiempo ? new Date(marcaTiempo * 1000) : new Date(),
          tipo: m.type,
          texto: m.type === 'text' ? (m.text?.body ?? '') : null,
        });
      }
    }
  }

  return mensajes;
}

// Envía un mensaje de texto. Nunca lanza: si falla, solo lo registra (el gasto ya quedó guardado).
export async function enviarTexto({ telefono, bsuid, cuerpo }) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    console.error('WhatsApp: faltan WHATSAPP_TOKEN o WHATSAPP_PHONE_NUMBER_ID');
    return;
  }

  const destino = telefono ? { to: telefono } : { recipient: bsuid };

  try {
    const respuesta = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        ...destino,
        type: 'text',
        text: { body: cuerpo, preview_url: false },
      }),
    });

    if (!respuesta.ok) {
      const detalle = await respuesta.json().catch(() => null);
      console.error('WhatsApp: no se pudo enviar la respuesta', respuesta.status, detalle?.error?.code, detalle?.error?.message);
    }
  } catch (e) {
    console.error('WhatsApp: error de red al enviar la respuesta', e.message);
  }
}
