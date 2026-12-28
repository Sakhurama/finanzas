import React from 'react';

// Mismo acento que la cabecera de cada gestor (clases completas para que Tailwind las detecte)
const COLORES = {
  emerald: { caja: 'bg-emerald-50 border-emerald-100', texto: 'text-emerald-700' },
  rose: { caja: 'bg-rose-50 border-rose-100', texto: 'text-rose-700' },
  violet: { caja: 'bg-violet-50 border-violet-100', texto: 'text-violet-700' },
  amber: { caja: 'bg-amber-50 border-amber-100', texto: 'text-amber-700' },
};

// Recuadro con la suma total de una lista (ingresos, gastos fijos, deudas o gastos variables).
// `total` viene del Dashboard: solo suma los registros activos, igual que el plan del mes.
// Si hay registros desactivados, indica cuántos quedaron fuera y cuánto suman.
export default function SumaTotal({ total, items, color = 'emerald', formatCurrency }) {
  if (items.length === 0) return null;

  const c = COLORES[color] || COLORES.emerald;
  const inactivos = items.filter((item) => item.activo === false);
  const montoInactivo = inactivos.reduce((acc, item) => acc + Number(item.monto), 0);

  return (
    // mt-auto lo deja al fondo de la tarjeta, alineado con el de la tarjeta vecina
    <div className="mt-auto pt-4">
      <div className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 ${c.caja}`}>
        <div>
          <span className="text-sm font-semibold text-slate-600">Suma total</span>
          {inactivos.length > 0 && (
            <p className="text-xs text-slate-400 mt-0.5">
              Sin contar {inactivos.length} inactivo{inactivos.length === 1 ? '' : 's'} ({formatCurrency(montoInactivo)})
            </p>
          )}
        </div>
        <span className={`text-lg font-bold ${c.texto}`}>{formatCurrency(total)}</span>
      </div>
    </div>
  );
}
