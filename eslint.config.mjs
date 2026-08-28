/**
 * ESLint flat config.
 *
 * eslint-config-next 16 sudah mengekspor flat config secara langsung, jadi
 * FlatCompat tidak dipakai lagi — membungkusnya justru membuat plugin React
 * ternormalisasi dua kali dan gagal dimuat.
 */
import coreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

const config = [
  {
    ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'reports/**'],
  },
  ...coreWebVitals,
  ...nextTypescript,
]

export default config
