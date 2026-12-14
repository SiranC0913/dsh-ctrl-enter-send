/**
 * Host half: declares the persisted preference and keeps its settings page
 * custom. The Client half owns the keyboard mapping and the settings row.
 */
import { createRequire } from 'node:module'
import { dirname, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/**
 * Use the Host's schemastery instance. A linked local bundle can resolve to a
 * different copy through ordinary Node resolution, which would produce a
 * schema dialect that does not match the running Host.
 * @param {string} from - absolute file used as the resolution anchor.
 * @param {string} own - this package's directory prefix.
 * @returns {string | null} the resolved entry file, or null.
 */
function resolveSchemastery(from, own) {
  try {
    const resolved = createRequire(from).resolve('@deepseek-ai/schemastery')
    if (typeof resolved !== 'string' || resolved === '') return null
    if (own !== '' && resolved.startsWith(own)) return null
    return resolved
  } catch {
    return null
  }
}

/** @returns {Promise<object>} the schemastery export. */
async function loadSchemastery() {
  const own = dirname(dirname(fileURLToPath(import.meta.url))) + sep
  const candidates = [
    resolveSchemastery(process.argv[1], own),
    resolveSchemastery(fileURLToPath(import.meta.url), own),
    resolveSchemastery(import.meta.url, ''),
  ]
  for (const resolved of candidates) {
    if (resolved === null) continue
    const loaded = await import(pathToFileURL(resolved).href)
    return loaded.default ?? loaded
  }
  throw new Error('ctrl-enter-send: unable to resolve @deepseek-ai/schemastery from the DSH Host')
}

const z = await loadSchemastery()

/** Durable preference: true installs the Ctrl + Enter send / Enter newline map. */
export const Config = z.object({
  enabled: z.boolean().default(true).volatile().description('Use Ctrl + Enter to send and Enter to insert a line break'),
})

/**
 * Keep the auto-generated configuration page off; the Client contributes the
 * proper General Settings row for this field.
 * @param {object} ctx - Host plugin context.
 */
export function apply(ctx) {
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber), 'ctrl-enter-send: settings presentation')
  })
}
