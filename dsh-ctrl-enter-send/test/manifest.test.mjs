import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import test from 'node:test'

const ROOT = new URL('../', import.meta.url)
const packageJson = JSON.parse(readFileSync(new URL('package.json', ROOT), 'utf8'))

test('manifest declares the client, bundle patch, locales, icon, and compatibility range', () => {
  assert.equal(packageJson.name, '@local/dsh-ctrl-enter-send')
  assert.equal(packageJson.version, '1.0.1')
  assert.equal(packageJson.private, true)
  assert.equal(packageJson.type, 'module')
  assert.equal(packageJson.engines.dsh, '^0.4.0-rc.2')
  assert.equal(packageJson.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(packageJson.dsh.client.platform, 'web')
  assert.equal(packageJson.dsh.client.immediately, true)
  assert.ok(packageJson.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings'))
  assert.ok(packageJson.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-settings-general'))

  for (const [subpath, target] of Object.entries(packageJson.exports)) {
    if (subpath === './package.json') continue
    if (target.includes('*')) {
      assert.ok(existsSync(new URL('locale/zh.json', ROOT)))
      assert.ok(existsSync(new URL('locale/en.json', ROOT)))
    } else {
      assert.ok(existsSync(new URL(target, ROOT)), `missing export ${subpath}: ${target}`)
    }
  }
  for (const required of ['index.js', 'client.js', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json', 'icon.svg', 'README.md', 'README.zh.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md']) {
    assert.ok(packageJson.files.includes(required) || packageJson.files.includes('locale/*.json') && required.startsWith('locale/'), `files must retain ${required}`)
    assert.ok(existsSync(new URL(required, ROOT)), `missing file ${required}`)
  }

  const patch = readFileSync(new URL('cordis.patch.yml', ROOT), 'utf8')
  assert.match(patch, /- id: ctrl-enter-send/)
  assert.match(patch, /name: '@local\/dsh-ctrl-enter-send'/)
})

test('metadata locales and icon are valid packaged resources', () => {
  const zh = JSON.parse(readFileSync(new URL('locale/zh.json', ROOT), 'utf8'))
  const en = JSON.parse(readFileSync(new URL('locale/en.json', ROOT), 'utf8'))
  assert.equal(zh.meta.title, 'Ctrl + Enter 发送')
  assert.equal(en.meta.title, 'Send with Ctrl + Enter')
  assert.match(zh.meta.description, /交互与快捷键/)
  assert.match(en.meta.description, /Interaction and shortcuts/)
  assert.ok(!('detail' in zh.meta), 'no missing optional detail document is declared')

  const icon = readFileSync(new URL('icon.svg', ROOT), 'utf8')
  assert.match(icon, /^<!-- @license lucide-static v\d+\.\d+\.\d+ - ISC -->/)
  const svgTag = icon.match(/<svg\b([^>]*)>/s)?.[1] ?? ''
  assert.match(svgTag, /class="lucide lucide-corner-down-left"/)
  assert.match(svgTag, /\bwidth="36"/)
  assert.match(svgTag, /\bheight="36"/)
  assert.match(svgTag, /\bviewBox="0 0 24 24"/)
  assert.match(svgTag, /\bfill="none"/)
  assert.match(svgTag, /\bstroke="#4176E6"/)
  assert.match(svgTag, /\bstroke-linecap="round"/)
  assert.match(svgTag, /\bstroke-linejoin="round"/)
  assert.ok(icon.includes('<path d="M20 4v7a4 4 0 0 1-4 4H4" />'))
  assert.ok(icon.includes('<path d="m9 10-5 5 5 5" />'))
  assert.ok(!/<(?:script|style|foreignObject|image|text)\b/i.test(icon))
  assert.ok(statSync(new URL('icon.svg', ROOT)).size < 256 * 1024)

  const thirdParty = readFileSync(new URL('THIRD_PARTY_NOTICES.md', ROOT), 'utf8')
  assert.match(thirdParty, /Lucide `corner-down-left` icon from `lucide-static` v1\.91\.0/)
  assert.match(thirdParty, /ISC License/)
  assert.match(thirdParty, /Lucide Icons and Contributors/)
  assert.match(thirdParty, /Feather project/)
  assert.match(thirdParty, /MIT License/)
})
