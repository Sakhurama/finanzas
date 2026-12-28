// Webhook de la WhatsApp Cloud API (Meta). Registra gastos del día a día enviados por WhatsApp
// ("2500 café") en finanzas_personales con tipo 'gasto_diario', y responde con el saldo disponible.
//
// Usa la firma Web (GET/POST con Request) para poder leer el cuerpo crudo y validar la firma de Meta.
import { supabaseAdmin } from './_lib/supabaseAdmin.js';
import { verificarFirma, extraerMensajes, enviarTexto } from './_lib/whatsapp.js';
import { interpretarMensaje } from './_lib/parsear.js';
import { calcularResumen, separarPorTipo, inicioVentanaGastos } from '../src/utils/finanzas.js';
import { formatCurrency } from '../src/utils/format.js';

// --- Textos de respuesta (formato de WhatsApp: *negrita*) ---

const TEXTO_AYUDA = [
  '*Registra tus gastos del día a día* 💸',
  'Escribe el monto y en qué lo gastaste:',
  '• 2500 café',
  '• almuerzo 15.000',
  '• taxi 12 mil',
  '',
  'Otros comandos:',
  '• *saldo*: cuánto te queda',
  '• *deshacer*: borra el último gasto que enviaste',
].join('\n');

const TEXTO_NO_VINCULADO =
  'Este número aún no está vinculado a ninguna cuenta. Abre la app, toca *Vincular WhatsApp* y envía aquí el código que te muestre.';

const TEXTO_CODIGO_INVALIDO =
  'Ese código no es válido o ya venció (dura 15 minutos). Genera uno nuevo en la app con *Vincular WhatsApp*.';

const TEXTO_SOLO_TEXTO = 'Por ahora solo entiendo mensajes de texto. Escribe, por ejemplo: *2500 café*';

const textoSaldo = (r) => {
  // Si no se pudo calcular el saldo (el gasto ya quedó guardado), se responde sin él
  if (!r) return 'Abre la app para ver tu saldo actualizado.';
  const semana =
    r.disponibleSemana >= 0
      ? `📅 Te quedan esta semana: *${formatCurrency(r.disponibleSemana)}*`
      : `⚠️ Esta semana te pasaste por *${formatCurrency(-r.disponibleSemana)}*`;
  return `${semana}\n💰 Disponible del mes: *${formatCurrency(r.disponibleMes)}*`;
};

const textoInvalido = (accion) => {
  if (accion.motivo === 'muy_pequeno') {
    return `${formatCurrency(accion.valor)} es un monto muy pequeño. ¿Quisiste decir *${accion.valor} mil*? Escríbelo así: *${accion.valor}.000 ${accion.concepto}*`;
  }
  if (accion.motivo === 'muy_grande') {
    return 'Ese monto es demasiado alto para un gasto del día a día. Si es correcto, regístralo desde la app.';
  }
  return `No encontré el monto 🤔\n\n${TEXTO_AYUDA}`;
};

// --- Acceso a datos (con la llave de servicio: SIEMPRE filtrar por user_id) ---

const lanzarSiError = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

// Busca el usuario dueño del WhatsApp: primero por BSUID y luego por teléfono (dos consultas separadas).
async function buscarUsuario(db, msg) {
  if (msg.bsuid) {
    const fila = lanzarSiError(
      await db.from('whatsapp_vinculos').select('user_id').eq('wa_user_id', msg.bsuid).maybeSingle()
    );
    if (fila) return fila.user_id;
  }

  if (msg.telefono) {
    const fila = lanzarSiError(
      await db.from('whatsapp_vinculos').select('user_id, wa_user_id').eq('telefono', msg.telefono).maybeSingle()
    );
    if (fila) {
      // Guardamos el BSUID para reconocer al usuario aunque Meta deje de enviar el teléfono
      if (msg.bsuid && !fila.wa_user_id) {
        await db.from('whatsapp_vinculos').update({ wa_user_id: msg.bsuid }).eq('user_id', fila.user_id);
      }
      return fila.user_id;
    }
  }

  return null;
}

// Mismo cálculo que el Dashboard: registros base + gastos diarios de la ventana mes/semana.
async function obtenerResumen(db, userId) {
  const ahora = Date.now();
  const ventana = inicioVentanaGastos(ahora).toISOString();

  const [base, diarios, preferencias] = await Promise.all([
    db.from('finanzas_personales').select('tipo, monto, activo, created_at').eq('user_id', userId).neq('tipo', 'gasto_diario'),
    db.from('finanzas_personales').select('tipo, monto, activo, created_at').eq('user_id', userId).eq('tipo', 'gasto_diario').gte('created_at', ventana),
    db.from('preferencias_usuario').select('ahorro_activo').eq('user_id', userId).maybeSingle(),
  ]);

  const filas = [...lanzarSiError(base), ...lanzarSiError(diarios)];
  return calcularResumen({
    ...separarPorTipo(filas),
    ahorroActivo: preferencias.data?.ahorro_activo ?? true,
    ahora,
  });
}

// --- Procesamiento de cada mensaje ---

async function procesarMensaje(db, msg) {
  // 1. Reclamamos el id del mensaje. Si ya existe, es un reintento de Meta y no se repite nada.
  const { error: errorReclamo } = await db.from('whatsapp_mensajes').insert({ id: msg.id });
  if (errorReclamo) {
    if (errorReclamo.code === '23505') return;
    throw new Error(errorReclamo.message);
  }

  const responder = (cuerpo) => enviarTexto({ telefono: msg.telefono, bsuid: msg.bsuid, cuerpo });

  if (msg.tipo !== 'text') return responder(TEXTO_SOLO_TEXTO);

  const accion = interpretarMensaje(msg.texto);

  // 2. Vincular no requiere estar vinculado
  if (accion.accion === 'vincular') {
    if (!accion.codigo) return responder(TEXTO_CODIGO_INVALIDO);
    const userId = lanzarSiError(
      await db.rpc('vincular_whatsapp', {
        p_codigo: accion.codigo,
        p_wa_user_id: msg.bsuid,
        p_telefono: msg.telefono,
      })
    );
    return responder(userId ? `✅ ¡Listo! Tu WhatsApp quedó vinculado a tu cuenta.\n\n${TEXTO_AYUDA}` : TEXTO_CODIGO_INVALIDO);
  }

  // 3. El resto de acciones necesitan un usuario vinculado
  const userId = await buscarUsuario(db, msg);
  if (!userId) return responder(TEXTO_NO_VINCULADO);

  switch (accion.accion) {
    case 'ayuda':
      return responder(TEXTO_AYUDA);

    case 'invalido':
      return responder(textoInvalido(accion));

    case 'saldo': {
      const resumen = await obtenerResumen(db, userId);
      return responder(textoSaldo(resumen));
    }

    case 'gasto': {
      lanzarSiError(
        await db.from('finanzas_personales').insert({
          user_id: userId,
          concepto: accion.concepto,
          monto: accion.monto,
          tipo: 'gasto_diario',
          origen: 'whatsapp',
          // Hora en que se envió el mensaje (un reintento tardío no cambia de semana o de mes)
          created_at: msg.fecha.toISOString(),
        })
      );
      // Desde aquí el gasto ya está guardado: un error no debe provocar un reintento (lo duplicaría)
      const resumen = await obtenerResumen(db, userId).catch(() => null);
      return responder(`✅ ${accion.concepto}: ${formatCurrency(accion.monto)}\n\n${textoSaldo(resumen)}`);
    }

    case 'deshacer': {
      // Solo gastos de WhatsApp del periodo visible en la app (no se tocan meses viejos)
      const ultimo = lanzarSiError(
        await db
          .from('finanzas_personales')
          .select('id, concepto, monto')
          .eq('user_id', userId)
          .eq('tipo', 'gasto_diario')
          .eq('origen', 'whatsapp')
          .gte('created_at', inicioVentanaGastos(Date.now()).toISOString())
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
      );
      if (!ultimo) return responder('No hay gastos recientes enviados por WhatsApp para deshacer.');

      lanzarSiError(await db.from('finanzas_personales').delete().eq('id', ultimo.id).eq('user_id', userId));
      const resumen = await obtenerResumen(db, userId).catch(() => null);
      return responder(`↩️ Borré: ${ultimo.concepto} (${formatCurrency(ultimo.monto)})\n\n${textoSaldo(resumen)}`);
    }

    default:
      return responder(TEXTO_AYUDA);
  }
}

// --- Handlers HTTP ---

// Verificación del webhook al configurarlo en Meta
export function GET(request) {
  const params = new URL(request.url).searchParams;
  const tokenEsperado = process.env.WHATSAPP_VERIFY_TOKEN;

  if (tokenEsperado && params.get('hub.mode') === 'subscribe' && params.get('hub.verify_token') === tokenEsperado) {
    return new Response(params.get('hub.challenge') ?? '', { status: 200, headers: { 'Content-Type': 'text/plain' } });
  }
  return new Response('Forbidden', { status: 403 });
}

// Mensajes entrantes
export async function POST(request) {
  const cuerpoCrudo = Buffer.from(await request.arrayBuffer());

  if (!verificarFirma(cuerpoCrudo, request.headers.get('x-hub-signature-256'), process.env.WHATSAPP_APP_SECRET)) {
    return new Response('Firma inválida', { status: 401 });
  }

  let payload;
  try {
    payload = JSON.parse(cuerpoCrudo.toString('utf8'));
  } catch {
    return new Response('JSON inválido', { status: 400 });
  }

  const mensajes = extraerMensajes(payload, process.env.WHATSAPP_PHONE_NUMBER_ID);
  if (mensajes.length === 0) return new Response('OK', { status: 200 });

  const db = supabaseAdmin();
  let huboError = false;

  for (const msg of mensajes) {
    try {
      await procesarMensaje(db, msg);
    } catch (e) {
      // Sin registrar el payload: trae teléfonos y textos de los usuarios
      console.error('WhatsApp: error procesando un mensaje:', e.message);
      huboError = true;
      // Liberamos el reclamo para que el reintento de Meta lo vuelva a procesar
      await db.from('whatsapp_mensajes').delete().eq('id', msg.id);
    }
  }

  // 500 → Meta reintenta; los mensajes ya procesados se saltan gracias a whatsapp_mensajes
  return new Response(huboError ? 'Error' : 'OK', { status: huboError ? 500 : 200 });
}
