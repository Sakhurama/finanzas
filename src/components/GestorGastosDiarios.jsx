import React, { useState } from 'react';
import { Plus, MessageCircle } from 'lucide-react';
import FilaRegistro from './FilaRegistro';

// Fecha corta en hora de Bogotá, ej. "2 dic, 9:15 a. m."
const formatoFecha = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Bogota',
});

// Gastos del día a día del mes actual (los que llegan por WhatsApp o se agregan aquí)
export default function GestorGastosDiarios({ gastosDelMes, gastadoMes, newDailyExpense, setNewDailyExpense, handleAddDailyExpense, removeDailyExpense, updateDailyExpense, formatCurrency }) {
  const [displayValue, setDisplayValue] = useState('');

  // Solo dígitos y formateo de miles en vivo (igual que los demás formularios)
  const handleChange = (e) => {
    const numericString = e.target.value.replace(/\D/g, '');
    if (numericString === '') {
      setDisplayValue('');
      setNewDailyExpense({ ...newDailyExpense, amount: '' });
      return;
    }
    setNewDailyExpense({ ...newDailyExpense, amount: numericString });
    setDisplayValue(new Intl.NumberFormat('es-CO').format(parseInt(numericString, 10)));
  };

  const handleSubmit = (e) => {
    handleAddDailyExpense(e);
    setDisplayValue('');
  };

  // Lo más reciente primero
  const ordenados = [...gastosDelMes].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
      <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-2">
        <h3 className="text-lg font-bold text-sky-600">Gastos del Día a Día</h3>
        <span className="text-sm font-semibold text-slate-500">Este mes: {formatCurrency(gastadoMes)}</span>
      </div>

      {/* Formulario Nuevo Gasto Diario */}
      <form onSubmit={handleSubmit} className="flex flex-col lg:flex-row gap-2 mb-6">
        <input
          type="text"
          placeholder="Ej. Café"
          className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          value={newDailyExpense.name}
          onChange={(e) => setNewDailyExpense({ ...newDailyExpense, name: e.target.value })}
        />
        <input
          type="text"
          inputMode="numeric"
          placeholder="$2.500"
          className="w-full lg:w-1/3 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          value={displayValue}
          onChange={handleChange}
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-2 w-full lg:w-auto bg-sky-500 hover:bg-sky-600 text-white p-2 rounded-lg transition-colors"
          disabled={!newDailyExpense.name || !newDailyExpense.amount}
        >
          <Plus className="w-auto h-5" />
          <span className="font-bold lg:hidden">Agregar</span>
        </button>
      </form>

      {/* Lista de gastos del mes */}
      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
        {ordenados.length === 0 ? (
          <p className="text-center text-slate-400 text-sm py-4">
            No hay gastos del día a día este mes. Agrégalos aquí o envíalos por WhatsApp.
          </p>
        ) : (
          ordenados.map((gasto) => {
            const deWhatsapp = gasto.origen === 'whatsapp';
            return (
              <FilaRegistro
                key={gasto.id}
                item={gasto}
                color="sky"
                onUpdate={updateDailyExpense}
                onRemove={removeDailyExpense}
                formatCurrency={formatCurrency}
                icono={deWhatsapp ? MessageCircle : undefined}
                detalle={`${formatoFecha.format(new Date(gasto.created_at))}${deWhatsapp ? ' · WhatsApp' : ''}`}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
