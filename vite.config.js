import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    rolldownOptions: {
      input: { game: 'index.html', sounds: 'sounds.html' },
      output: {
        codeSplitting: {
          groups: [{ name: 'three-core', test: /[/\\]three\.core\.js$/ }],
        },
      },
    },
  },
})
