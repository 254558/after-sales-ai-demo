# 售后智服 · 后端技术路线交互式教程

基于 React + Vite 的交互式教程，主题是「风险可控的选择性转人工」：三动作 auto/review/handoff + group-conditional conformal；本地 3B 是验证载体，decision-aware 混合精度分配是支撑实验。

## 运行

```bash
npm install
npm run dev
```

打开 http://127.0.0.1:5173/explain.html

## 内容

- 左侧：每一步按「你会遇到什么问题 → 用什么技术解决 → 怎么验证 → 常见坑」组织
- 右侧：可编辑 `system.json`，下方实时输出
- 第 0 步：一分钟速览；第 1–10 步：课题定位、为什么别的方案不行、核心思路、多轮状态追踪、转人工与校准、分组风险控制、决策感知的混合精度分配、数据与评估、工程落地、答辩速查
- 整体回答三件事：价值、思路、具体可行性；并在第一步说明其他方案为什么不行
- 只讲后端，不讲前端

## 结构

```
explain.html                 教程入口
src/tutorial-main.tsx        React 挂载
src/tutorial/TutorialApp.tsx 教程组件
src/tutorial/steps.ts        9 步内容与渲染逻辑
src/tutorial/tutorial.css    样式
public/fonts/                Geist 字体
```

## 部署

GitHub 仓库：https://github.com/254558/after-sales-ai-demo

Vercel：https://after-sales-ai-demo.vercel.app/explain.html
