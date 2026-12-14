import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const SOURCE = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const PACKAGE = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const SLOT = 'settings.general.group.interaction.item'
const ENTRY = 'ctrl-enter-send'
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

class FakeKeyboardEvent {
  constructor(type, init = {}) {
    Object.assign(this, {
      type,
      key: '',
      code: '',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      repeat: false,
      isComposing: false,
      keyCode: 0,
      which: 0,
      defaultPrevented: false,
      _stoppedImmediate: false,
      _nativeReached: false,
      _lexicalReached: false,
    }, init)
  }
  preventDefault() { this.defaultPrevented = true }
  stopImmediatePropagation() { this._stoppedImmediate = true }
}

class FakeForm {
  constructor(enabled = true, autoAccept = true) {
    this.autoAccept = autoAccept
    this.result = true
    this.failWith = null
    this.calls = []
    this.subscribers = new Set()
    this.snapshot = {
      status: 'ready',
      value: { enabled },
      base: undefined,
      user: { enabled },
      revision: 1,
      writable: true,
    }
  }
  getSnapshot() { return this.snapshot }
  subscribe(listener) {
    this.subscribers.add(listener)
    return () => { this.subscribers.delete(listener) }
  }
  accept(enabled) {
    this.snapshot = {
      ...this.snapshot,
      value: { enabled },
      user: { enabled },
      revision: this.snapshot.revision + 1,
    }
    for (const listener of [...this.subscribers]) listener()
  }
  async set(field, value) {
    this.calls.push([field, value])
    if (this.failWith !== null) throw this.failWith
    if (!this.result) return false
    if (this.autoAccept) this.accept(value)
    return true
  }
}

function loadFactory(window) {
  let definition
  window.__ModuleLoader__ = { load(value) { definition = value } }
  vm.runInNewContext(SOURCE, { window, console, document: {} })
  assert.equal(definition.id, PACKAGE.name)
  assert.equal(typeof definition.factory, 'function')
  const react = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      return { type, props: { ...props, children: children.length <= 1 ? children[0] ?? null : children } }
    },
    useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot() },
    useId() { return ':r0:' },
  }
  const plugin = definition.factory((id) => {
    assert.equal(id, 'react')
    return react
  })
  return plugin
}

function traverse(node, visit) {
  if (node === null || node === undefined || typeof node === 'boolean') return
  if (Array.isArray(node)) {
    for (const child of node) traverse(child, visit)
    return
  }
  if (typeof node === 'object') {
    visit(node)
    traverse(node.props?.children, visit)
  }
}

function makeHarness({ enabled = true, autoAccept = true } = {}) {
  const form = new FakeForm(enabled, autoAccept)
  const windowListeners = new Set()
  const window = {
    KeyboardEvent: FakeKeyboardEvent,
    addEventListener(type, listener, capture) {
      assert.equal(type, 'keydown')
      assert.equal(capture, true)
      windowListeners.add(listener)
    },
    removeEventListener(type, listener, capture) {
      assert.equal(type, 'keydown')
      assert.equal(capture, true)
      windowListeners.delete(listener)
    },
  }
  const plugin = loadFactory(window)
  const effects = []
  const locales = {}
  let registration
  const ctx = {
    configForms: {
      get(id) {
        assert.equal(id, ENTRY)
        return form
      },
    },
    locale: {
      register(namespace, locale, dictionary) {
        assert.equal(namespace, 'ctrl-enter-send')
        locales[locale] = dictionary
        return () => { delete locales[locale] }
      },
    },
    slots: {
      inject(slot, callback) {
        assert.equal(slot, SLOT)
        return callback()
      },
      register(options, Component) {
        registration = { options, Component }
        return () => {}
      },
    },
    effect(effect) {
      const dispose = effect()
      if (typeof dispose === 'function') effects.push(dispose)
      return dispose
    },
  }
  plugin.apply(ctx)

  const dispatchToWindow = (event) => {
    for (const listener of [...windowListeners]) {
      if (event._stoppedImmediate) break
      listener(event)
    }
    if (!event._stoppedImmediate) event._nativeReached = true
  }

  const makeEditor = ({ attributes = {}, menuOpen = false } = {}) => {
    const dispatched = []
    const card = {
      querySelector(selector) {
        return menuOpen && selector.includes('[data-trigger-menu]') ? {} : null
      },
    }
    const editor = {
      dispatched,
      closest(selector) {
        if (selector === '[data-composer-input]') return editor
        if (selector === '[data-composer-card]') return card
        return null
      },
      getAttribute(name) {
        if (name === 'contenteditable') return attributes.contenteditable ?? 'true'
        return attributes[name] ?? null
      },
      hasAttribute(name) { return Object.hasOwn(attributes, name) },
      dispatchEvent(event) {
        dispatched.push(event)
        dispatchToWindow(event)
        if (!event._stoppedImmediate && !event.defaultPrevented) event._lexicalReached = true
        return !event.defaultPrevented
      },
    }
    return editor
  }

  const keydown = (editor, init = {}) => {
    const event = new FakeKeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, target: editor, ...init })
    dispatchToWindow(event)
    return event
  }

  const render = (locale = 'zh') => registration.Component({ t: key => locales[locale][key] })

  return { form, windowListeners, effects, locales, registration, makeEditor, keydown, render }
}

test('registers a first-row setting with localized copy and a plugin badge', () => {
  const { registration, locales, render } = makeHarness()
  assert.deepEqual({ ...registration.options }, {
    name: SLOT,
    id: 'ctrl-enter-send',
    order: -100,
    locale: 'ctrl-enter-send',
  })
  assert.ok(registration.options.order < 0, 'must sort before the built-in composer-enter row at order 0')
  assert.deepEqual(Object.keys(locales).sort(), ['en', 'zh'])
  assert.equal(locales.en.title, 'Send with Ctrl + Enter')
  assert.equal(locales.en.badgeText, 'PLUGIN')
  assert.equal(locales.zh.title, 'Ctrl + Enter 发送提示词')

  const nodes = []
  traverse(render('zh'), node => nodes.push(node))
  assert.ok(nodes.some(node => node.type === 'style' && String(node.props.children).includes('.dsh-ces-row')))
  const text = nodes.flatMap(node => typeof node.props?.children === 'string' ? [node.props.children] : [])
  assert.ok(text.includes('Ctrl + Enter 发送提示词'))
  assert.ok(text.includes('Enter 与 Shift + Enter 换行'))
  assert.ok(text.includes('PLUGIN'))
  const badge = nodes.find(node => node.props?.className === 'dsh-ces-badge')
  assert.equal(badge.props.role, 'img')
  assert.equal(badge.props['aria-label'], '插件新增项')
  const toggle = nodes.find(node => node.type === 'button')
  assert.equal(toggle.props.role, 'switch')
  assert.equal(toggle.props['aria-checked'], true)
  assert.equal(toggle.props['aria-label'], '启用 Ctrl + Enter 发送')
  const style = nodes.find(node => node.type === 'style').props.children
  assert.ok(style.includes('var(--dsw-alias-state-business-primary)'))
  assert.ok(style.includes('color: var(--dsw-alias-label-secondary)'))
  assert.ok(style.includes('.dsh-ces-error'))
  assert.ok(!/#[0-9a-f]{3,8}\b/i.test(style), 'the row must use theme tokens rather than literal colors')
})

test('switches the preference through the Host-saved form', async () => {
  const harness = makeHarness()
  let nodes = []
  traverse(harness.render('zh'), node => nodes.push(node))
  let toggle = nodes.find(node => node.type === 'button')
  toggle.props.onClick()
  await flush()
  assert.deepEqual(harness.form.calls, [['enabled', false]])
  assert.equal(harness.form.getSnapshot().value.enabled, false)

  nodes = []
  traverse(harness.render('zh'), node => nodes.push(node))
  toggle = nodes.find(node => node.type === 'button')
  assert.equal(toggle.props['aria-checked'], false)

  toggle.props.onClick()
  await flush()
  assert.deepEqual(harness.form.calls, [['enabled', false], ['enabled', true]])
})

test('locks the switch while a save is pending and ignores duplicate clicks', async () => {
  const harness = makeHarness()
  let nodes = []
  traverse(harness.render('zh'), node => nodes.push(node))
  const toggle = nodes.find(node => node.type === 'button')
  toggle.props.onClick()
  toggle.props.onClick()
  assert.equal(harness.form.calls.length, 1)

  nodes = []
  traverse(harness.render('zh'), node => nodes.push(node))
  const pendingToggle = nodes.find(node => node.type === 'button')
  assert.equal(pendingToggle.props.disabled, true)
  assert.equal(pendingToggle.props['aria-busy'], true)
  await flush()
  nodes = []
  traverse(harness.render('zh'), node => nodes.push(node))
  const settledToggle = nodes.find(node => node.type === 'button')
  assert.equal(settledToggle.props.disabled, false)
  assert.equal(settledToggle.props['aria-busy'], undefined)
})

test('shows a visible alert when the Host refuses or rejects a save', async () => {
  const harness = makeHarness()
  harness.form.result = false
  let nodes = []
  traverse(harness.render('zh'), node => nodes.push(node))
  nodes.find(node => node.type === 'button').props.onClick()
  await flush()

  nodes = []
  traverse(harness.render('zh'), node => nodes.push(node))
  let alert = nodes.find(node => node.props?.role === 'alert')
  assert.ok(alert)
  assert.equal(alert.props.children, '保存失败，请重试')
  assert.equal(harness.form.getSnapshot().value.enabled, true, 'a refused save leaves the accepted value intact')
  let toggle = nodes.find(node => node.type === 'button')
  assert.match(toggle.props['aria-describedby'], /-error$/)

  harness.form.result = true
  harness.form.failWith = new Error('offline')
  const originalError = console.error
  let logged
  console.error = (...args) => { logged = args }
  try {
    toggle.props.onClick()
    await flush()
  } finally {
    console.error = originalError
  }
  assert.equal(logged?.[0], '[ctrl-enter-send] Failed to save the keyboard preference:')
  nodes = []
  traverse(harness.render('en'), node => nodes.push(node))
  alert = nodes.find(node => node.props?.role === 'alert')
  assert.equal(alert.props.children, "Couldn't save. Try again.")
  toggle = nodes.find(node => node.type === 'button')

  harness.form.failWith = null
  toggle.props.onClick()
  await flush()
  nodes = []
  traverse(harness.render('zh'), node => nodes.push(node))
  assert.equal(nodes.find(node => node.props?.role === 'alert'), undefined)
})

test('turns plain Enter into a Shift+Enter replay only inside the composer', () => {
  const { makeEditor, keydown } = makeHarness()
  const editor = makeEditor()
  const original = keydown(editor)
  assert.equal(original.defaultPrevented, true)
  assert.equal(original._stoppedImmediate, true)
  assert.equal(original._nativeReached, false)
  assert.equal(editor.dispatched.length, 1)
  const replay = editor.dispatched[0]
  assert.equal(replay.type, 'keydown')
  assert.equal(replay.key, 'Enter')
  assert.equal(replay.code, 'Enter')
  assert.equal(replay.keyCode, 13)
  assert.equal(replay.shiftKey, true)
  assert.equal(replay.ctrlKey, false)
  assert.equal(replay.metaKey, false)
  assert.equal(replay.altKey, false)
  assert.equal(replay.bubbles, true)
  assert.equal(replay.cancelable, true)
  assert.equal(replay._lexicalReached, true)
  assert.equal(replay._nativeReached, true)
})

test('preserves repeated Enter, while Ctrl+Enter and Shift+Enter stay native', () => {
  const { makeEditor, keydown } = makeHarness()
  const editor = makeEditor()
  const repeated = keydown(editor, { repeat: true })
  assert.equal(repeated.defaultPrevented, true)
  assert.equal(editor.dispatched[0].repeat, true)

  const ctrl = keydown(makeEditor(), { ctrlKey: true })
  assert.equal(ctrl.defaultPrevented, false)
  assert.equal(ctrl._nativeReached, true)
  const shift = keydown(makeEditor(), { shiftKey: true })
  assert.equal(shift.defaultPrevented, false)
  assert.equal(shift._nativeReached, true)
  const meta = keydown(makeEditor(), { metaKey: true })
  assert.equal(meta._nativeReached, true)
})

test('leaves IME, open trigger menus, disabled editors, and other targets alone', () => {
  const { makeEditor, keydown } = makeHarness()

  const composing = keydown(makeEditor(), { isComposing: true })
  assert.equal(composing._nativeReached, true)
  assert.equal(composing.defaultPrevented, false)
  const legacyIme = keydown(makeEditor(), { keyCode: 229 })
  assert.equal(legacyIme._nativeReached, true)

  const editorComposing = makeEditor({ attributes: { 'data-composer-composing': '' } })
  const composingEndWindow = keydown(editorComposing)
  assert.equal(composingEndWindow._nativeReached, true)
  assert.equal(editorComposing.dispatched.length, 0)

  const menu = keydown(makeEditor({ menuOpen: true }))
  assert.equal(menu._nativeReached, true)
  assert.equal(menu.defaultPrevented, false)

  const disabledEditor = keydown(makeEditor({ attributes: { contenteditable: 'false' } }))
  assert.equal(disabledEditor._nativeReached, true)
  const ariaDisabledEditor = keydown(makeEditor({ attributes: { 'aria-disabled': 'true' } }))
  assert.equal(ariaDisabledEditor._nativeReached, true)

  const outside = { closest() { return null } }
  const outsideEvent = keydown(outside)
  assert.equal(outsideEvent._nativeReached, true)
  assert.equal(outsideEvent.defaultPrevented, false)
})

test('stops intercepting after switching off and after plugin disposal', async () => {
  const harness = makeHarness()
  harness.form.accept(false)
  const offEvent = harness.keydown(harness.makeEditor())
  assert.equal(offEvent._nativeReached, true)

  harness.form.accept(true)
  const onEvent = harness.keydown(harness.makeEditor())
  assert.equal(onEvent.defaultPrevented, true)

  for (const dispose of harness.effects) dispose()
  assert.equal(harness.windowListeners.size, 0)
  const disposedEvent = harness.keydown(harness.makeEditor())
  assert.equal(disposedEvent._nativeReached, true)
})
