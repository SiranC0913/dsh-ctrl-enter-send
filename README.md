# Ctrl + Enter 发送 / Send with Ctrl + Enter

一个 DeepSeek Harness 插件：在发送框用 `Ctrl + Enter` 发送提示词，用 `Enter` 或 `Shift + Enter` 换行。

## 功能

- 在“设置 → 通用设置 → 交互与快捷键”第一行加入 **Ctrl + Enter 发送提示词** 设置项。
- 设置项带有蓝色 `PLUGIN` 小标签和开关；安装后默认开启，关闭后恢复 DSH 默认键位。
- 输入法组词或候选菜单打开时，`Enter` 仍优先用于确认或选择候选项。
- 图标使用 Lucide 的 `corner-down-left`，许可声明见 [THIRD_PARTY_NOTICES.md](./dsh-ctrl-enter-send/THIRD_PARTY_NOTICES.md)。

## 安装

需要 DeepSeek Harness `^0.4.0-rc.2`（已在 `0.4.0-rc.2` 验证）。

克隆本仓库后，在 DSH 的“插件 → 添加插件”中选择 [`dsh-ctrl-enter-send`](./dsh-ctrl-enter-send) 目录。详细说明见该目录下的 [中文说明](./dsh-ctrl-enter-send/README.zh.md) 与 [English README](./dsh-ctrl-enter-send/README.md)。

## 版本

当前版本：`1.0.0`（Git 标签 `v1.0.0`）。

## English

A DeepSeek Harness plugin that sends prompts with `Ctrl + Enter` and inserts line breaks with `Enter` or `Shift + Enter`. It adds a dedicated first-row toggle with a small `PLUGIN` badge under **Settings → General → Interaction and shortcuts**.

Clone this repository, then select the [`dsh-ctrl-enter-send`](./dsh-ctrl-enter-send) directory in DSH's Plugins → Add plugin flow. See the [plugin README](./dsh-ctrl-enter-send/README.md) for details.
