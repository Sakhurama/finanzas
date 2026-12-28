import React from 'react';
import { Wallet } from 'lucide-react';

// Muestra lo que queda disponible en el mes: el dinero libre planeado menos los gastos del día a día.
export default function TarjetaDineroLibre({ disponible, plan, gastado, formatCurrency }) {
  return (
    <div className="bg-indigo-600 p-6 rounded-2xl shadow-md text-white flex flex-col justify-center relative overflow-hidden">
      <div className="absolute top-0 right-0 -mt-4 -mr-4 opacity-10">
        <Wallet className="w-32 h-32" />
      </div>
      <h3 className="font-medium text-indigo-100 mb-1 z-10">Dinero Libre (Después de deudas)</h3>
      <p className={`text-4xl font-bold mb-2 z-10 ${disponible < 0 ? 'text-rose-200' : ''}`}>{formatCurrency(disponible)}</p>
      <p className="text-sm text-indigo-200 z-10">
        {gastado > 0
          ? `Plan del mes ${formatCurrency(plan)} · Gastado en el día a día ${formatCurrency(gastado)}`
          : 'Este es el dinero disponible para gastos variables y ahorro.'}
      </p>
    </div>
  );
}
