# 售后智服 · 后端技术路线交互式教程

基于 React + Vite 的交互式教程，用来给大学生讲清楚：做一个轻量化 AI 售后客服系统，后端会遇到什么问题、用什么技术解决、怎么验证。

## 运行

```bash
npm install
npm run dev
```

打开 http://127.0.0.1:5173/explain.html

## 内容

- 左侧：每一步按「你会遇到什么问题 → 用什么技术解决 → 怎么验证 → 常见坑」组织
- 右侧：可编辑 `system.json`，下方实时输出
- 9 步：总体技术路线、数据与知识库、多轮意图识别、RAG/引用/拒答、订单工具调用、量化与本地部署、转人工协同、评测与实验、后端技术栈与避坑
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
