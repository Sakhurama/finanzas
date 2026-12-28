import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

// Mismo acento que la cabecera de cada gestor (clases completas para que Tailwind las detecte)
const COLORES = {
  emerald: 'bg-emerald-50 hover:bg-emerald-100 disabled:hover:bg-emerald-50 text-emerald-600',
  rose: 'bg-rose-50 hover:bg-rose-100 disabled:hover:bg-rose-50 text-rose-600',
  violet: 'bg-violet-50 hover:bg-violet-100 disabled:hover:bg-violet-50 text-violet-600',
  amber: 'bg-amber-50 hover:bg-amber-100 disabled:hover:bg-amber-50 text-amber-600',
};

// Botón pequeño para copiar al portapapeles los registros activos de una tarjeta.
// `onCopiar` devuelve true si se copió, para mostrar "¡Copiado!" un par de segundos.
export default function BotonCopiar({ onCopiar, disabled, color = 'emerald' }) {
  const [copiado, setCopiado] = useState(false);

  const handleClick = async () => {
    const ok = await onCopiar();
    if (ok) {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    }
  };

  const titulo = disabled ? 'No hay registros activos para copiar' : 'Copiar los registros activos';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      title={titulo}
      aria-label={titulo}
      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${COLORES[color] || COLORES.emerald}`}
    >
      {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      <span className="hidden sm:inline">{copiado ? '¡Copiado!' : 'Copiar'}</span>
    </button>
  );
}
