# 售后智服 · AffectUI Demo

基于 **React 19 + Vite + AffectUI** 的轻量化 AI 智能客服交互系统前端原型。

## 运行

```bash
npm install
npm run dev
```

打开 http://127.0.0.1:5173/

## 页面

- **用户端**：多轮对话、RAG 条款引用卡片、Thinking Loader、Tool Call Card、Message Actions、转人工入口
- **人工工作台**：会话队列、会话摘要、人工接管对话、Decision Inbox、已核实信息、知识依据、订单查询、服务评价

## 使用的 AffectUI 组件

从 AffectUI 仓库复制的单文件组件位于 `src/components/ui/`：

- `message-actions.tsx`
- `thinking-loader.tsx`
- `tool-call-card.tsx`
- `decision-inbox.tsx`
- `rating.tsx`
- `card.tsx`
- `button.tsx`
- `badge.tsx`
- `avatar.tsx`
- `scroll-area.tsx`
- `text-area.tsx`
- `separator.tsx`

## 说明

- 数据为前端 mock 数据，后端接口尚未接入。
- 转人工、发送消息、满意度评分、Decision Inbox 为前端交互演示。
- 生产接入时，将 `App.tsx` 中的 mock 消息替换为 FastAPI + SSE/WebSocket 接口即可。

## 视觉设计

视觉方向参考 [ClutterCut](https://github.com/254558/cluttercut)，面板结构参考 [AffectUI Screens](https://www.affectui.com/screens)：

- 深色石墨画布 `#1d1f22`，分层表面 `#26292d` / `#2a2c2f`
- Geist / Geist Mono 字体，小字号、高信息密度
- 用户消息为右对齐深色气泡 `#25272c`，AI 回答为无气泡纯文本
- 细 hairline 边框、2–4px 小圆角、几乎无阴影
- 唯一强调色 `#6ea8ff`

## 动效

- **侧边栏选中流光**：选中会话行使用 `mask-composite: exclude` 的 1.5px conic-gradient 环形描边，白色高光 360° 连续旋转，5.2s 线性无限、无跳变；实现见 `src/styles.css` 的 `.session-arc` / `.queue-arc`。


## 布局

- 左侧会话/队列侧栏 + 主聊天区，两栏结构
- 用户端顶部一条上下文状态条：意图 / 情绪 / 订单 / 状态
- 人工工作台顶部一条会话摘要：用户诉求 / 已核实 / 待办；底部一条助手建议决策条
- 知识依据直接挂在 AI 回答下方，不再单独占用右侧面板


## 交互式技术路线教程

- 地址：http://127.0.0.1:5173/explain.html
- 参考项目：https://github.com/254558/react-interactive-tutorial
- 实现：React + Vite，`explain.html` 多入口；组件在 `src/tutorial/`
- 布局：左侧“问题 / 技术 / 验证”讲解 + 右侧可编辑 `system.json` + 下方实时输出
- 只讲后端，不讲前端
- 9 步：总体技术路线、数据与知识库、多轮意图识别、RAG/引用/拒答、订单工具调用、量化与本地部署、转人工协同、评测与实验、后端技术栈与避坑
- 每一步都按“会遇到什么问题 → 用什么技术解决 → 怎么验证”组织
- 支持步骤菜单、上一步/下一步、重置示例数据；修改 JSON 后实时重算预览
