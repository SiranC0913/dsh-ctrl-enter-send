# Ctrl + Enter 发送 / Send with Ctrl + Enter

## 中文

一个 DeepSeek Harness 插件：在发送框用 `Ctrl + Enter` 发送提示词，用 `Enter` 或 `Shift + Enter` 换行。

### 使用

打开 **设置 → 通用设置 → 交互与快捷键**。新增的第一行 **Ctrl + Enter 发送提示词** 带有 `PLUGIN` 小标签和开关，安装插件后默认开启；关闭开关即可恢复 DSH 默认的 Enter 键位。

- `Ctrl + Enter`：发送提示词。
- `Enter`：换行。
- `Shift + Enter`：换行。

候选菜单打开或输入法正在组词时，`Enter` 仍优先用于选择候选项和确认输入。开关保存失败时，该行会显示“保存失败，请重试”，并保留之前已保存的状态。

### 设置保存

开关保存在 DSH Host 的用户设置层中，会跟随当前配置，并在多个窗口之间同步。键位改写由插件页面代码负责，停用或卸载插件后会从页面移除。

### 兼容版本

DeepSeek Harness `0.3.0-rc.2`。

### 图标

插件图标使用 Lucide 的 `corner-down-left`，遵循 ISC 许可；完整声明见 `THIRD_PARTY_NOTICES.md`。

## English

A DeepSeek Harness plugin that makes the composer send with `Ctrl + Enter` and insert a line break with `Enter` or `Shift + Enter`.

### Usage

Open **Settings → General → Interaction and shortcuts**. The new first row, **Send with Ctrl + Enter**, has a small `PLUGIN` badge and a switch. It is enabled when the plugin is installed. Turn the switch off to restore DSH's default Enter mapping.

- `Ctrl + Enter` sends the prompt.
- `Enter` inserts a line break.
- `Shift + Enter` inserts a line break.

The existing menu-selection and input-method behaviors stay intact: Enter still selects a candidate while the slash / mention list is open or while an IME composition is active. If the Host refuses a save, the row shows a short error and keeps the previously saved state.

### Persistence

The switch lives in DSH's Host user-settings layer, so it follows the profile and stays in sync between connected windows. The keyboard remap lives only in this plugin and is removed from the page when the plugin is disabled or uninstalled.

### Compatibility

DeepSeek Harness `^0.4.0-rc.2` (verified with `0.4.0-rc.2`).

## Files

- `client.js` — the settings row and keyboard guard.
- `index.js` — the persisted Host preference.
- `icon.svg` — Lucide `corner-down-left`, licensed under ISC and Feather MIT terms; see `THIRD_PARTY_NOTICES.md`.
