import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Genera los íconos de la PWA a partir de public/logo.svg.
// Se ejecuta a mano con `npm run generar-iconos`; los PNG resultantes se commitean.
// Usamos padding 0 porque logo.svg ya trae el fondo indigo a sangre completa
// y el glifo centrado dentro de la zona segura del recorte circular de Android.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    transparent: {
      sizes: [64, 192, 512],
      favicons: [[48, 'favicon.ico']],
      padding: 0,
    },
    maskable: {
      sizes: [512],
      padding: 0,
      resizeOptions: { background: '#4f46e5' },
    },
    apple: {
      sizes: [180],
      padding: 0,
      resizeOptions: { background: '#4f46e5' },
    },
  },
  images: ['public/logo.svg'],
})
