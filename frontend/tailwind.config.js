/** @type {import('tailwindcss').Config} */
export default {
  // Dis à Tailwind de scanner l'index.html et TOUS les fichiers JS/JSX dans le dossier 'src'
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    // Garde le thème par défaut, on pourra l'étendre plus tard
    extend: {},
  },
  plugins: [],
}