import React, { useState } from 'react';
import { MessageCircle, Link2, Unlink, RefreshCw, Send } from 'lucide-react';

const formatoHora = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });

// Enmascara el teléfono: 573001234567 → +57 ••• ••• 4567
const enmascarar = (telefono) => `+${telefono.slice(0, 2)} ••• ••• ${telefono.slice(-4)}`;

// Vincula el WhatsApp del usuario con su cuenta para registrar gastos enviando mensajes.
// Estados: sin vincular → con código pendiente → vinculado.
export default function TarjetaWhatsapp({ vinculo, numeroBot, ahora, onGenerarCodigo, onDesvincular, onRefrescar }) {
  const [ocupado, setOcupado] = useState(false);

  const vinculado = Boolean(vinculo?.telefono || vinculo?.wa_user_id);
  const codigoVigente = vinculo?.codigo && new Date(vinculo.codigo_expira).getTime() > ahora ? vinculo.codigo : null;

  const ejecutar = async (accion) => {
    setOcupado(true);
    await accion();
    setOcupado(false);
  };

  const enlaceChat = (texto) =>
    numeroBot ? `https://wa.me/${numeroBot}${texto ? `?text=${encodeURIComponent(texto)}` : ''}` : null;

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
      <h3 className="text-lg font-bold text-emerald-600 mb-4 border-b border-slate-100 pb-2 flex items-center gap-2">
        <MessageCircle className="w-5 h-5" />
        Gastos por WhatsApp
      </h3>

      {vinculado ? (
        <div className="space-y-4">
          <div className="flex justify-between items-center gap-3 p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
            <div>
              <p className="font-medium text-emerald-900">WhatsApp vinculado</p>
              <p className="text-xs text-emerald-700">
                {vinculo.telefono ? enmascarar(vinculo.telefono) : 'Usuario de WhatsApp'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('¿Desvincular tu WhatsApp? Ya no podrás registrar gastos desde allí.')) {
                  ejecutar(onDesvincular);
                }
              }}
              disabled={ocupado}
              className="flex items-center gap-1 text-sm text-slate-400 hover:text-rose-500 transition-colors"
              title="Desvincular"
            >
              <Unlink className="w-4 h-4" />
              Desvincular
            </button>
          </div>

          <div className="text-sm text-slate-600">
            <p className="font-medium text-slate-700 mb-1">Envía el monto y en qué lo gastaste:</p>
            <ul className="space-y-1 text-slate-500">
              <li><code className="bg-slate-100 px-1.5 py-0.5 rounded">2500 café</code></li>
              <li><code className="bg-slate-100 px-1.5 py-0.5 rounded">almuerzo 15.000</code></li>
              <li><code className="bg-slate-100 px-1.5 py-0.5 rounded">taxi 12 mil</code></li>
            </ul>
            <p className="text-xs text-slate-400 mt-2">
              También: <strong>saldo</strong> (cuánto te queda) y <strong>deshacer</strong> (borra el último gasto enviado).
            </p>
          </div>

          {enlaceChat() && (
            <a
              href={enlaceChat()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold p-2 rounded-lg transition-colors"
            >
              <Send className="w-4 h-4" />
              Abrir chat
            </a>
          )}
        </div>
      ) : codigoVigente ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Envía este mensaje por WhatsApp{numeroBot ? '' : ' al número de la app'} para vincular tu cuenta:
          </p>
          <p className="text-center text-2xl font-bold tracking-widest text-slate-800 bg-slate-50 border border-slate-200 rounded-xl py-3">
            VINCULAR {codigoVigente}
          </p>
          <p className="text-xs text-slate-400 text-center">
            Vence a las {formatoHora.format(new Date(vinculo.codigo_expira))}
          </p>

          {enlaceChat(`VINCULAR ${codigoVigente}`) && (
            <a
              href={enlaceChat(`VINCULAR ${codigoVigente}`)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold p-2 rounded-lg transition-colors"
            >
              <Send className="w-4 h-4" />
              Enviar por WhatsApp
            </a>
          )}

          <button
            type="button"
            onClick={() => ejecutar(onRefrescar)}
            disabled={ocupado}
            className="flex items-center justify-center gap-2 w-full text-sm text-slate-500 hover:text-slate-700 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${ocupado ? 'animate-spin' : ''}`} />
            Ya lo envié
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Registra tus gastos del día a día enviando un WhatsApp, por ejemplo <strong>2500 café</strong>. El gasto se descuenta
            al instante de tu dinero disponible.
          </p>
          <button
            type="button"
            onClick={() => ejecutar(onGenerarCodigo)}
            disabled={ocupado}
            className="flex items-center justify-center gap-2 w-full bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-300 text-white font-bold p-2 rounded-lg transition-colors"
          >
            <Link2 className="w-4 h-4" />
            {ocupado ? 'Generando código…' : 'Vincular WhatsApp'}
          </button>
        </div>
      )}
    </div>
  );
}
