# Ctrl + Enter 发送

一个 DeepSeek Harness 插件：在发送框用 `Ctrl + Enter` 发送提示词，用 `Enter` 或 `Shift + Enter` 换行。

## 使用

打开 **设置 → 通用设置 → 交互与快捷键**。新增的第一行 **Ctrl + Enter 发送提示词** 带有 `PLUGIN` 小标签和开关，安装插件后默认开启；关闭开关即可恢复 DSH 默认的 Enter 键位。

- `Ctrl + Enter`：发送提示词。
- `Enter`：换行。
- `Shift + Enter`：换行。

候选菜单打开或输入法正在组词时，`Enter` 仍优先用于选择候选项和确认输入。开关保存失败时，该行会显示“保存失败，请重试”，并保留之前已保存的状态。

## 设置保存

开关保存在 DSH Host 的用户设置文档中，会跟随当前配置，并在多个窗口之间同步。键位改写由插件页面代码负责，停用或卸载插件后会从页面移除。

## 兼容版本

DeepSeek Harness `^0.4.0-rc.2`（已在 `0.4.0-rc.2` 验证）。

## 图标

插件图标使用 Lucide 的 `corner-down-left`，遵循 ISC 许可；完整声明见 `THIRD_PARTY_NOTICES.md`。
