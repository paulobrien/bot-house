import { readFileSync } from 'node:fs'
import path from 'node:path'
import { build, defineConfig } from 'vite'
import { directions, roomDirections } from './src/room/directions.js'

const root = import.meta.dirname
const read = (file) => readFileSync(path.join(root, file), 'utf8')

/** Puts a program and all that it needs in one file, for people to download. */
async function program(source) {
  const { output } = await build({
    root,
    configFile: false,
    logLevel: 'error',
    publicDir: false,
    ssr: { noExternal: true, target: 'node' },
    build: { ssr: source, write: false, minify: true },
  })
  return output[0].code
}

/** Files made from the same code that draws the room, so that they are always right. */
const files = {
  '/directions.md': () =>
    directions({
      text: read('src/room/directions.md'),
      check:
        'If you can run code, download `check-character.mjs` from the site that these directions came from, run `node check-character.mjs your-file.json`, and fix everything under "Fix these". Read everything under "Look at these". If you cannot run code, the room says what is wrong when the file is opened.',
      compare:
        'Ask your owner to open the file in the room (**Character**, then **Open a file**) and send you the picture from **Save picture sheet**.',
    }),
  '/check-character.mjs': () => program('src/check.js'),
  '/rooms.md': () =>
    roomDirections({
      text: read('src/room/rooms.md'),
      check:
        'If you can run code, download `check-rooms.mjs` from the site that these directions came from and run `node check-rooms.mjs your-file.json`. Fix everything under "Fix these", and read everything under "Look at these". It also draws a plan of each room. If you cannot run code, the page says what is wrong when the file is opened.',
      compare:
        'Then ask your owner to open the file on the page (**Room**, **Your own rooms**, then **Open a file**) and send you the picture from **Save a picture of the rooms**.',
    }),
  '/check-rooms.mjs': () => program('src/check-rooms.js'),
  '/notices.md': () => read('THIRD_PARTY_NOTICES.md'),
}

const extraFiles = {
  name: 'extra-files',
  configureServer(server) {
    server.middlewares.use(async (request, response, next) => {
      const make = files[request.url]
      if (!make) return next()
      response.setHeader('Content-Type', 'text/plain; charset=utf-8')
      response.end(await make())
    })
  },
  async generateBundle() {
    for (const [name, make] of Object.entries(files)) {
      this.emitFile({ type: 'asset', fileName: name.slice(1), source: await make() })
    }
  },
}

export default defineConfig({
  root,
  plugins: [extraFiles],
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  worker: { format: 'es' },
  // Three.js is most of it, and nothing can be drawn without it.
  build: { chunkSizeWarningLimit: 1000 },
})
