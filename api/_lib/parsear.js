// Interpreta los mensajes de WhatsApp: comandos (vincular, ayuda, saldo, deshacer) o un gasto ("2500 café").

const MONTO_MINIMO = 50;
const MONTO_MAXIMO = 20_000_000;

// Multiplicadores coloquiales: "12 mil", "2,5k", "20 lucas", "1 palo", "2 millones"
const MULTIPLICADORES = {
  k: 1_000,
  mil: 1_000,
  luca: 1_000,
  lucas: 1_000,
  palo: 1_000_000,
  palos: 1_000_000,
  millon: 1_000_000,
  'millón': 1_000_000,
  millones: 1_000_000,
};

// Montos: "2500", "2.500", "2,500", "1'200.000", "$8.000", "2,5" (+ multiplicador opcional).
// No puede ir pegado a una letra o dígito por delante (así "2x1" no cuenta el 1).
const RE_MONTO =
  /(?<![\p{L}\d])\$?\s?(\d{1,3}(?:['.,]\d{3})+|\d+(?:[.,]\d+)?)(?:\s*(k|mil|lucas?|palos?|millones|millón|millon)(?![\p{L}\d]))?/giu;

// Separadores de miles: uno o más grupos de 3 dígitos ("2.500", "1'200.000")
const RE_MILES = /^\d{1,3}(?:['.,]\d{3})+$/;

// Palabras de relleno que se quitan SOLO en los extremos del concepto ("pan de bono" queda intacto)
const RELLENO_INICIO = new Set([
  'me', 'gaste', 'pague', 'compre', 'gasto', 'pago', 'compra',
  'en', 'de', 'del', 'por', 'para', 'un', 'una', 'unos', 'unas', 'el', 'la', 'los', 'las',
]);
const RELLENO_FINAL = new Set(['en', 'de', 'del', 'por', 'para', 'y']);

// Minúsculas, sin tildes y con espacios simples (para comparar comandos y palabras de relleno)
const normalizar = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const PUNTUACION_BORDES = /^[\s.,;:!¡?¿\-–—$*_~"'()]+|[\s.,;:!¡?¿\-–—$*_~"'()]+$/g;

// Convierte el texto de un monto (+ multiplicador) a número
const valorDelMonto = (numero, sufijo) => {
  const multiplicador = sufijo ? MULTIPLICADORES[sufijo.toLowerCase()] : 1;

  // Con separadores de miles ("2.500", "1'200.000") se quitan los separadores
  if (RE_MILES.test(numero)) {
    return Number(numero.replace(/['.,]/g, '')) * multiplicador;
  }

  // Si no, la coma o el punto son decimales ("2,5k" = 2.500)
  return Number(numero.replace(',', '.')) * multiplicador;
};

// Limpia el concepto: quita puntuación y palabras de relleno en los extremos, y pone mayúscula inicial
const limpiarConcepto = (texto) => {
  let palabras = texto.replace(/\s+/g, ' ').replace(PUNTUACION_BORDES, '').split(' ').filter(Boolean);

  while (palabras.length && RELLENO_INICIO.has(normalizar(palabras[0]))) palabras = palabras.slice(1);
  while (palabras.length && RELLENO_FINAL.has(normalizar(palabras[palabras.length - 1]))) palabras = palabras.slice(0, -1);

  const concepto = palabras.join(' ').replace(PUNTUACION_BORDES, '').slice(0, 80);
  if (!concepto) return 'Gasto';
  return concepto.charAt(0).toUpperCase() + concepto.slice(1);
};

// Extrae { monto, concepto } de un texto como "gasté 2.500 en pan".
// Si hay varios números, el monto es el mayor ("2 empanadas 5000" → 5.000, "2 empanadas").
export function parsearGasto(texto) {
  const candidatos = [...texto.matchAll(RE_MONTO)].map((m) => ({
    valor: valorDelMonto(m[1], m[2]),
    inicio: m.index,
    fin: m.index + m[0].length,
  }));

  if (candidatos.length === 0) return { ok: false, motivo: 'sin_monto' };

  const elegido = candidatos.reduce((mayor, c) => (c.valor > mayor.valor ? c : mayor));
  const monto = Math.round(elegido.valor);
  const concepto = limpiarConcepto(texto.slice(0, elegido.inicio) + ' ' + texto.slice(elegido.fin));

  if (monto < MONTO_MINIMO) return { ok: false, motivo: 'muy_pequeno', valor: monto, concepto };
  if (monto > MONTO_MAXIMO) return { ok: false, motivo: 'muy_grande', valor: monto, concepto };

  return { ok: true, monto, concepto };
}

// Decide qué hacer con un mensaje de texto
export function interpretarMensaje(texto) {
  const original = (texto || '').trim();
  const norm = normalizar(original).replace(/[.!?¡¿]+$/, '');

  const vincular = norm.match(/^vincular\b(.*)$/);
  if (vincular) {
    return { accion: 'vincular', codigo: vincular[1].replace(/[^a-z0-9]/g, '').toUpperCase() };
  }

  if (/^(ayuda|help|menu|hola|buenas|\?)$/.test(norm)) return { accion: 'ayuda' };
  if (/^(saldo|disponible|cuanto me queda|cuanto tengo|resumen)$/.test(norm)) return { accion: 'saldo' };
  if (/^(deshacer|borrar|eliminar|borrar ultimo|deshacer ultimo|eliminar ultimo)$/.test(norm)) return { accion: 'deshacer' };

  const gasto = parsearGasto(original);
  if (gasto.ok) return { accion: 'gasto', monto: gasto.monto, concepto: gasto.concepto };
  return { accion: 'invalido', motivo: gasto.motivo, valor: gasto.valor, concepto: gasto.concepto };
}
