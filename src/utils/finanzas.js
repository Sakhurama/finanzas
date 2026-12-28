// Cálculos financieros compartidos entre el Dashboard (navegador) y el webhook de WhatsApp (Node en Vercel).
// Debe ser JS puro: sin imports, sin JSX y sin import.meta.env, para que Node lo pueda cargar tal cual.

// Colombia usa UTC−5 todo el año (no tiene horario de verano), así que basta un desfase fijo.
const DESFASE_BOGOTA_MS = 5 * 60 * 60 * 1000;

// Inicio del mes actual (día 1, 00:00 hora de Bogotá) como Date.
export const inicioMesBogota = (ms) => {
  const local = new Date(ms - DESFASE_BOGOTA_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) + DESFASE_BOGOTA_MS);
};

// Inicio de la semana actual (lunes, 00:00 hora de Bogotá) como Date.
export const inicioSemanaBogota = (ms) => {
  const local = new Date(ms - DESFASE_BOGOTA_MS);
  const diasDesdeLunes = (local.getUTCDay() + 6) % 7;
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - diasDesdeLunes) + DESFASE_BOGOTA_MS
  );
};

// Desde cuándo hay que cargar gastos diarios: lo que empiece antes entre el mes y la semana.
// Ej.: el martes 1 de diciembre la semana empezó el lunes 30 de noviembre.
export const inicioVentanaGastos = (ms) =>
  new Date(Math.min(inicioMesBogota(ms).getTime(), inicioSemanaBogota(ms).getTime()));

const estaActivo = (item) => item.activo !== false;
const sumar = (items) => items.reduce((acc, curr) => acc + Number(curr.monto), 0);
const desde = (items, fecha) => items.filter((g) => new Date(g.created_at).getTime() >= fecha.getTime());

// Resumen completo de las finanzas del usuario.
// - freeMoney es lo PLANEADO (ingresos − fijos − variables − deudas). El presupuesto semanal y el ahorro
//   salen de aquí, para que cada gasto diario no encoja también el presupuesto.
// - disponibleMes / disponibleSemana restan los gastos diarios del mes / de la semana.
export function calcularResumen({
  incomes = [],
  debts = [],
  variableExpenses = [],
  realDebts = [],
  dailyExpenses = [],
  ahorroActivo = true,
  ahora,
}) {
  const totalIncome = sumar(incomes.filter(estaActivo));
  const totalDebts = sumar(debts.filter(estaActivo));
  const totalVariableExpenses = sumar(variableExpenses);
  const totalRealDebts = sumar(realDebts.filter(estaActivo));
  const freeMoney = totalIncome - totalDebts - totalVariableExpenses - totalRealDebts;

  // Porcentaje de endeudamiento: solo deudas reales sobre ingresos
  const debtPercentage = totalIncome > 0 ? ((totalRealDebts / totalIncome) * 100).toFixed(1) : 0;

  // Ahorro sugerido: 20% del dinero libre (si está activo). Gasto semanal: lo que queda, en 4 semanas.
  const suggestedSavings = ahorroActivo && freeMoney > 0 ? freeMoney * 0.2 : 0;
  const weeklyBudget = freeMoney > 0 ? (freeMoney - suggestedSavings) / 4 : 0;

  // Gastos del día a día (los que llegan por WhatsApp o se agregan desde la web)
  const gastosDelMes = desde(dailyExpenses, inicioMesBogota(ahora));
  const gastosDeLaSemana = desde(dailyExpenses, inicioSemanaBogota(ahora));
  const gastadoMes = sumar(gastosDelMes);
  const gastadoSemana = sumar(gastosDeLaSemana);

  return {
    totalIncome,
    totalDebts,
    totalVariableExpenses,
    totalRealDebts,
    freeMoney,
    debtPercentage,
    suggestedSavings,
    weeklyBudget,
    gastosDelMes,
    gastadoMes,
    gastadoSemana,
    disponibleMes: freeMoney - gastadoMes,
    disponibleSemana: weeklyBudget - gastadoSemana,
  };
}

// Separa las filas de finanzas_personales por tipo (mismo criterio que el Dashboard).
export const separarPorTipo = (filas) => ({
  incomes: filas.filter((r) => r.tipo === 'ingreso'),
  debts: filas.filter((r) => r.tipo === 'deuda'),
  variableExpenses: filas.filter((r) => r.tipo === 'gasto_variable'),
  realDebts: filas.filter((r) => r.tipo === 'deuda_real'),
  dailyExpenses: filas.filter((r) => r.tipo === 'gasto_diario'),
});
