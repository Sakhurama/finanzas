import React from 'react'
import { WifiOff } from 'lucide-react'

export default function AvisoSinConexion({ enLinea }) {
  if (enLinea) return null

  return (
    <div
      role="status"
      className="fixed bottom-0 inset-x-0 z-50 bg-amber-500 text-white shadow-lg pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-center gap-2 text-center">
        <WifiOff className="w-5 h-5 shrink-0" />
        <p className="text-sm font-medium">
          Sin conexión — tus cambios no se guardarán hasta que vuelvas a tener internet.
        </p>
      </div>
    </div>
  )
}
