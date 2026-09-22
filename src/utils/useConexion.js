import { useEffect, useState } from 'react'

// Indica si el navegador tiene conexión a internet.
// Lo usamos para avisarle al usuario que sus cambios no se van a guardar.
export function useConexion() {
  const [enLinea, setEnLinea] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  )

  useEffect(() => {
    const marcarEnLinea = () => setEnLinea(true)
    const marcarSinConexion = () => setEnLinea(false)

    window.addEventListener('online', marcarEnLinea)
    window.addEventListener('offline', marcarSinConexion)

    return () => {
      window.removeEventListener('online', marcarEnLinea)
      window.removeEventListener('offline', marcarSinConexion)
    }
  }, [])

  return enLinea
}
