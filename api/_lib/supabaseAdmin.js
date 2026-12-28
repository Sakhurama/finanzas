// Cliente de Supabase con la llave de servicio (ignora RLS). SOLO para el servidor:
// cada consulta debe filtrar explícitamente por el user_id del vínculo.
import { createClient } from '@supabase/supabase-js';

let cliente = null;

export function supabaseAdmin() {
  if (cliente) return cliente;

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const llave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !llave) {
    throw new Error('Faltan SUPABASE_URL (o VITE_SUPABASE_URL) y/o SUPABASE_SERVICE_ROLE_KEY en el servidor');
  }

  cliente = createClient(url, llave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cliente;
}
