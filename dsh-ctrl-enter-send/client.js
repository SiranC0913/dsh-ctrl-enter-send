/**
 * Browser half: keeps Ctrl + Enter as DSH's send gesture, turns a plain Enter in
 * the composer into a native line break, and adds the General Settings toggle.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-ctrl-enter-send',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const LOCALE_NAMESPACE = 'ctrl-enter-send'
    const SETTINGS_NAMESPACE = 'ctrl-enter-send'
    const FIELD = 'enabled'

    const zh = {
      title: 'Ctrl + Enter 发送提示词',
      description: 'Enter 与 Shift + Enter 换行',
      switchLabel: '启用 Ctrl + Enter 发送',
      badgeLabel: '插件新增项',
      badgeText: 'PLUGIN',
      saveFailed: '保存失败，请重试',
    }

    const en = {
      title: 'Send with Ctrl + Enter',
      description: 'Enter and Shift + Enter insert a line break',
      switchLabel: 'Enable sending with Ctrl + Enter',
      badgeLabel: 'Added by a plugin',
      badgeText: 'PLUGIN',
      saveFailed: "Couldn't save. Try again.",
    }

    const STYLE = `
.dsh-ces-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 0;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}
.dsh-ces-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 48px;
}
@media (max-width: 767px) {
  html:not([data-windows-titlebar]):not([data-platform='darwin']) .dsh-ces-copy {
    padding-right: 16px;
  }
}
.dsh-ces-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.dsh-ces-title {
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}
.dsh-ces-badge {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  flex: none;
  gap: 4px;
  height: 20px;
  padding: 0 8px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 32%, transparent);
  border-radius: 8px;
  background: var(--dsw-alias-state-business-tertiary);
  color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 82%, var(--dsw-alias-label-primary));
  font-family: var(--ds-font-family-code);
  font-size: 10px;
  font-weight: 600;
  line-height: 18px;
  letter-spacing: 0.12em;
  white-space: nowrap;
}
.dsh-ces-badge svg {
  display: block;
  flex: none;
}
.dsh-ces-description {
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-ces-error {
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 82%, var(--dsw-alias-label-primary));
}
.dsh-ces-switch {
  box-sizing: border-box;
  position: relative;
  flex: 0 0 auto;
  width: 36px;
  height: 20px;
  padding: 2px;
  border: 0;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-alias-border-l3);
  cursor: pointer;
}
.dsh-ces-switch[aria-checked='true'] {
  background: var(--dsw-alias-brand-primary);
}
.dsh-ces-switch:disabled {
  cursor: default;
  opacity: 0.5;
}
.dsh-ces-switch:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dsh-ces-thumb {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  corner-shape: round;
  background: var(--dsw-alias-switch-thumb);
  transition: transform 120ms ease;
}
.dsh-ces-switch[aria-checked='true'] .dsh-ces-thumb {
  background: var(--dsw-alias-label-primary-foreground);
  transform: translateX(16px);
}
@media (prefers-reduced-motion: reduce) {
  .dsh-ces-thumb { transition: none; }
}
`

    /**
     * A view over the Host-saved form. The default stays on while the settings
     * document is loading, so the mapping is live at first keystroke. Save
     * status is separate because the Host's accepted value may not change when
     * a write is refused.
     * @param {object} form - ConfigForm for this plugin's Host entry.
     * @returns {object} preference face.
     */
    function createPreference(form) {
      const read = () => form.getSnapshot().value?.enabled !== false
      let saveState = { pending: false, failed: false }
      const saveListeners = new Set()
      const setSaveState = (next) => {
        if (next.pending === saveState.pending && next.failed === saveState.failed) return
        saveState = next
        for (const listener of [...saveListeners]) listener()
      }
      return {
        getSnapshot: read,
        subscribe: listener => form.subscribe(listener),
        getSaveState: () => saveState,
        subscribeSaveState: (listener) => {
          saveListeners.add(listener)
          return () => { saveListeners.delete(listener) }
        },
        async toggle(next) {
          if (saveState.pending) return
          setSaveState({ pending: true, failed: false })
          try {
            const accepted = await form.set(FIELD, next)
            setSaveState({ pending: false, failed: !accepted })
          } catch (error) {
            console.error('[ctrl-enter-send] Failed to save the keyboard preference:', error)
            setSaveState({ pending: false, failed: true })
          }
        },
      }
    }

    /**
     * Whether a trigger menu is consuming Enter right now. Menus keep focus in
     * the editor, so an ordinary property check on focus is not enough.
     * @param {Element} editor - the composer contenteditable.
     * @returns {boolean} true when Enter belongs to the menu.
     */
    function hasOpenTriggerMenu(editor) {
      const card = editor.closest('[data-composer-card]')
      if (card === null) return false
      return card.querySelector(
        '[data-trigger-menu], [data-composer-overlay] [role="listbox"], [data-composer-overlay] [role="menu"]',
      ) !== null
    }

    /**
     * Intercept only a plain, non-composing Enter inside the composer. A replay
     * with Shift held takes Lexical's native Shift+Enter line-break path; the
     * original Enter never reaches the built-in send handler. Ctrl+Enter,
     * Shift+Enter, menu selection, and IME confirmation keep their native path.
     * @param {Window} win - page window.
     * @param {typeof document} doc - page document.
     * @param {{getSnapshot: () => boolean}} preference - live enabled state.
     * @returns {() => void} listener disposer.
     */
    function installKeyboardGuard(win, doc, preference) {
      const replays = new WeakSet()
      const onKeyDown = (event) => {
        if (replays.has(event) || !preference.getSnapshot()) return
        if (event.defaultPrevented || event.key !== 'Enter') return
        if (event.isComposing || event.keyCode === 229) return
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
        const target = event.target
        if (target === null || target === undefined || typeof target.closest !== 'function') return
        const editor = target.closest('[data-composer-input]')
        if (editor === null) return
        if (editor.getAttribute('contenteditable') !== 'true' || editor.getAttribute('aria-disabled') === 'true') return
        if (editor.hasAttribute('data-composer-composing')) return
        if (hasOpenTriggerMenu(editor)) return

        event.preventDefault()
        event.stopImmediatePropagation()

        const replay = new win.KeyboardEvent('keydown', {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
          composed: true,
          view: win,
          shiftKey: true,
          ctrlKey: false,
          altKey: false,
          metaKey: false,
          repeat: event.repeat,
          isComposing: false,
        })
        if (replay.keyCode !== 13) {
          try { Object.defineProperty(replay, 'keyCode', { configurable: true, get: () => 13 }) } catch {}
        }
        if (replay.which !== 13) {
          try { Object.defineProperty(replay, 'which', { configurable: true, get: () => 13 }) } catch {}
        }
        replays.add(replay)
        editor.dispatchEvent(replay)
      }
      win.addEventListener('keydown', onKeyDown, true)
      return () => { win.removeEventListener('keydown', onKeyDown, true) }
    }

    /**
     * @param {object} ctx - Client plugin context.
     */
    function apply(ctx) {
      const form = ctx.configForms.get(SETTINGS_NAMESPACE)
      const preference = createPreference(form)

      ctx.effect(() => installKeyboardGuard(window, document, preference), 'ctrl-enter-send: keyboard guard')
      ctx.effect(() => ctx.locale.register(LOCALE_NAMESPACE, 'zh', zh), 'ctrl-enter-send: zh copy')
      ctx.effect(() => ctx.locale.register(LOCALE_NAMESPACE, 'en', en), 'ctrl-enter-send: en copy')

      function HotkeyRow({ t }) {
        const enabled = React.useSyncExternalStore(preference.subscribe, preference.getSnapshot, preference.getSnapshot)
        const saveState = React.useSyncExternalStore(
          preference.subscribeSaveState,
          preference.getSaveState,
          preference.getSaveState,
        )
        const descriptionId = React.useId()
        const errorId = descriptionId + '-error'
        const onToggle = () => {
          void preference.toggle(!enabled)
        }

        return h(React.Fragment, null,
          h('style', null, STYLE),
          h('div', { className: 'dsh-ces-row' },
            h('div', { className: 'dsh-ces-copy' },
              h('div', { className: 'dsh-ces-heading' },
                h('span', { className: 'dsh-ces-title' }, t('title')),
                h('span', {
                  className: 'dsh-ces-badge',
                  role: 'img',
                  title: t('badgeLabel'),
                  'aria-label': t('badgeLabel'),
                },
                  h('svg', {
                    width: 9,
                    height: 9,
                    viewBox: '0 0 12 12',
                    fill: 'currentColor',
                    'aria-hidden': true,
                    focusable: false,
                  }, h('path', {
                    d: 'M6 0.75C6.43 3.3 8.7 5.57 11.25 6C8.7 6.43 6.43 8.7 6 11.25C5.57 8.7 3.3 6.43 0.75 6C3.3 5.57 5.57 3.3 6 0.75Z',
                  })),
                  h('span', { 'aria-hidden': true }, t('badgeText')),
                ),
              ),
              h('div', { id: descriptionId, className: 'dsh-ces-description' }, t('description')),
              saveState.failed
                ? h('div', { id: errorId, className: 'dsh-ces-error', role: 'alert' }, t('saveFailed'))
                : null,
            ),
            h('button', {
              type: 'button',
              role: 'switch',
              className: 'dsh-ces-switch',
              'aria-checked': enabled,
              'aria-label': t('switchLabel'),
              'aria-describedby': saveState.failed ? `${descriptionId} ${errorId}` : descriptionId,
              'aria-busy': saveState.pending || undefined,
              disabled: saveState.pending,
              onClick: onToggle,
            }, h('span', { className: 'dsh-ces-thumb', 'aria-hidden': true })),
          ),
        )
      }

      ctx.slots.inject('settings.general.group.interaction.item', () => ctx.slots.register({
        name: 'settings.general.group.interaction.item',
        id: 'ctrl-enter-send',
        order: -100,
        locale: LOCALE_NAMESPACE,
      }, HotkeyRow))
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply,
    }
  },
})
