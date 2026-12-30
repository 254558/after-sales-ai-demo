// @ts-nocheck
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export const STEPS = [
      {
        id: 'step-1',
        title: '先定技术路线：这个系统由哪几层组成？',
        description: `
          <h1>第 1 步：先定技术路线</h1>
          <h2>你会遇到什么问题</h2>
          <p>很容易把它想成“接一个模型 API，做个聊天框”。但开题报告要的是：<strong>本地部署、多轮对话、知识检索、转人工、可评测</strong>。这些不是一个大模型能自动完成的。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li><strong>模型层</strong>：开源指令模型 + 量化，本地 llama.cpp 推理</li>
            <li><strong>知识层</strong>：售后条款知识库 + RAG 检索 + 引用</li>
            <li><strong>对话层</strong>：意图识别、情感分析、对话状态、查询改写</li>
            <li><strong>业务层</strong>：只读订单接口、拒答、转人工</li>
            <li><strong>接口层</strong>：FastAPI 提供 REST / SSE / WebSocket，供客户端调用</li>
          </ul>
          <h2>怎么验证</h2>
          <p>每一层都要有对应指标：意图 F1、回答准确率、Recall@5、多轮一致性、首字时延/内存、SUS/任务完成率。</p>
          <blockquote><p><strong>常见坑：</strong>先做外围功能，最后才发现没有评测数据、没有知识库、没有状态管理，做不完。</p></blockquote>
        `,
        code: `{
  "deploy": "本地/边缘设备",
  "model": "Qwen2.5-3B-Instruct",
  "runtime": "llama.cpp + GGUF Q4_K_M",
  "retrieval": "BM25 + FAISS + rerank",
  "dialogue": "状态机 + LLM 结构化输出",
  "tools": ["order_lookup"],
  "handoff": true
}`,
        render(d) {
          return `
            <h1>推荐技术路线</h1>
            <dl class="pv-kv">
              <dt>部署</dt><dd>${esc(d.deploy)}</dd>
              <dt>模型</dt><dd>${esc(d.model)}</dd>
              <dt>推理</dt><dd>${esc(d.runtime)}</dd>
              <dt>检索</dt><dd>${esc(d.retrieval)}</dd>
              <dt>对话</dt><dd>${esc(d.dialogue)}</dd>
              <dt>工具</dt><dd>${(d.tools || []).map((x) => `<span class="pv-chip blue">${esc(x)}</span>`).join('')}</dd>
            </dl>
            <div class="pv-code">REST / SSE / WebSocket
        │
        ▼
     FastAPI 编排层
  ├─ 意图 / 情感 / 状态
  ├─ 查询改写
  ├─ RAG 检索 + 重排
  ├─ 订单只读接口
  ├─ 回答生成 + 依据校验
  └─ 拒答 / 转人工
        │
        ▼
  llama.cpp + 知识库 + SQLite</div>
            <div class="pv-note">先定这条主线，再逐层填技术。不要一开始就堆多 Agent、微调、向量数据库集群。</div>
          `;
        },
      },
      {
        id: 'step-2',
        title: '数据与知识库：没有评测集，后面都测不了',
        description: `
          <h1>第 2 步：数据与知识库</h1>
          <h2>你会遇到什么问题</h2>
          <p>模型选好了，但你拿什么测？知识库里的条款怎么保证可追溯？如果只有几十条随手写的问答，评测结果没有说服力。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li>公开商品说明、售后规则、FAQ + 参照业务流程编写模拟工单/多轮对话</li>
            <li>条款按<strong>商品类别、业务类型、生效日期</strong>切分，保留来源和版本</li>
            <li>对话按会话划分开发集/测试集，避免同一段对话的改写泄漏到两边</li>
            <li>双人标注意图、情感、适用条款、参考答案；分歧讨论后定稿</li>
          </ul>
          <h2>怎么验证</h2>
          <p>看数据规模和标注一致性。本科毕设建议至少：知识库 200 条、意图 8 类、对话 150 段、测试 500 轮。</p>
          <blockquote><p><strong>常见坑：</strong>知识库只写“大概规定”，没有条款编号和版本，后面回答引用、拒答、复现实验都会很难。</p></blockquote>
        `,
        code: `{
  "kb_clauses": 200,
  "intent_classes": 8,
  "sentiment_classes": 4,
  "dialogues": 150,
  "test_turns": 500,
  "chunk": "按条款切分",
  "metadata": ["product_category", "business_type", "effective_date", "source", "version"]
}`,
        render(d) {
          const ok = (Number(d.kb_clauses) >= 200) && (Number(d.dialogues) >= 150) && (Number(d.test_turns) >= 500);
          return `
            <h1>数据规模检查</h1>
            <dl class="pv-kv">
              <dt>知识库条款</dt><dd>${esc(d.kb_clauses)} 条</dd>
              <dt>意图类别</dt><dd>${esc(d.intent_classes)} 类</dd>
              <dt>情感类别</dt><dd>${esc(d.sentiment_classes)} 类</dd>
              <dt>多轮对话</dt><dd>${esc(d.dialogues)} 段</dd>
              <dt>测试轮次</dt><dd>${esc(d.test_turns)} 轮</dd>
              <dt>切分方式</dt><dd>${esc(d.chunk)}</dd>
              <dt>条款元数据</dt><dd>${(d.metadata || []).map((x) => `<span class="pv-chip">${esc(x)}</span>`).join('')}</dd>
            </dl>
            <p><span class="pv-chip ${ok ? 'green' : 'amber'}">${ok ? '规模达到最小可用要求' : '规模偏小，建议补数据'}</span></p>
            <div class="pv-note">评测集不是为了“跑个分”，而是为了回答：改了什么技术，效果到底变好还是变坏。</div>
          `;
        },
      },
      {
        id: 'step-3',
        title: '多轮意图识别：用户说“那运费呢”怎么办？',
        description: `
          <h1>第 3 步：多轮意图识别</h1>
          <h2>你会遇到什么问题</h2>
          <p>用户第一轮说“空调外包装破了能退吗”，第二轮只说“那运费谁出？”。如果只拿第二句话做意图识别，系统不知道“那”指什么，也不知道是退货运费。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li>维护一个 JSON <strong>对话状态</strong>：商品、订单、业务类型、原因、物流状态、情绪</li>
            <li>把“当前问句 + 最近 N 轮 + 状态”一起送进 LLM，输出结构化意图</li>
            <li>用户更正时<strong>覆盖旧值</strong>；多商品订单指代不明时先追问确认</li>
            <li>把简短的追问改写成完整查询，再去做检索</li>
          </ul>
          <h2>怎么验证</h2>
          <p>对比“只用当前问句”和“当前问句 + 历史 + 状态”的意图准确率、宏平均 F1、槽位准确率、多轮一致性。</p>
          <blockquote><p><strong>常见坑：</strong>把全部聊天记录原样拼进 prompt，越聊越长、越聊越慢；状态应该只保留已确认事实。</p></blockquote>
        `,
        code: `{
  "use_state": true,
  "window_turns": 4,
  "intent": "return_exchange",
  "state": {
    "product": "KFR-35GW 空调",
    "reason": "运输破损",
    "pending_topic": "运费"
  },
  "on_correction": "overwrite"
}`,
        render(d) {
          const useState = d.use_state !== false;
          return `
            <h1>多轮意图识别</h1>
            <p><span class="pv-chip ${useState ? 'green' : 'red'}">${useState ? '启用对话状态' : '未启用对话状态'}</span></p>
            <div class="pv-code">用户第二轮：“那运费谁出？”

${useState ? '当前问句 + 最近 ' + esc(d.window_turns ?? 4) + ' 轮 + 状态\n→ 意图：return_exchange / 运费咨询\n→ 系统知道“那”= 退货运费' : '只拿当前问句\n→ 意图：unknown\n→ 系统不知道“那”指什么\n→ 只能反问用户'}</div>
            <dl class="pv-kv">
              <dt>当前意图</dt><dd>${esc(d.intent)}</dd>
              <dt>状态</dt><dd>${esc(d.state?.product)} · ${esc(d.state?.reason)}</dd>
              <dt>用户更正</dt><dd>${d.on_correction === 'overwrite' ? '覆盖旧值（推荐）' : '追加（会造成冲突）'}</dd>
            </dl>
            <div class="pv-note">把 use_state 改成 false 试试：预览会变成“系统接不住‘那’”。</div>
          `;
        },
      },
      {
        id: 'step-4',
        title: '回答准确性：RAG、引用和拒答',
        description: `
          <h1>第 4 步：回答准确性</h1>
          <h2>你会遇到什么问题</h2>
          <p>模型不知道你公司的售后条款。直接问它，它可能编一个“7 天无理由”“运费商家出”。把整本手册塞进 prompt，又会超上下文、变慢、抓不住重点。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li>知识库按条款切分，带商品类别/业务类型/生效日期元数据</li>
            <li><strong>BM25 + 向量</strong>混合召回，再用 reranker 重排，取 top 3–5</li>
            <li>回答必须带条款编号；回答里的金额、时限、条件要和条款一致</li>
            <li>检索不到、条款冲突或超出范围时：追问、拒答或转人工</li>
          </ul>
          <h2>怎么验证</h2>
          <p>对比“关闭 RAG vs 开启 RAG”的回答准确率；统计 Recall@5、引用一致率、无依据回答率。</p>
          <blockquote><p><strong>常见坑：</strong>只测“回答像不像”；不测检索是否召回了正确条款。回答错了，可能不是模型问题，而是检索没找到。</p></blockquote>
        `,
        code: `{
  "retrieval": "hybrid",
  "top_k": 3,
  "rerank": true,
  "threshold": 0.55,
  "citation_required": true
}`,
        render(d) {
          const k = Math.max(1, Math.min(5, Number(d.top_k) || 3));
          const threshold = Number(d.threshold) || 0.55;
          const risk = threshold > 0.75 ? '阈值过高：容易过度拒答' : threshold < 0.35 ? '阈值过低：容易把无关条款放进来' : '阈值合理：相关条款能进来，噪声被挡住';
          return `
            <h1>检索策略</h1>
            <dl class="pv-kv">
              <dt>检索方式</dt><dd>${esc(d.retrieval)}</dd>
              <dt>top_k</dt><dd>${k} 条</dd>
              <dt>重排</dt><dd>${d.rerank ? '开启' : '关闭'}</dd>
              <dt>采用阈值</dt><dd>${esc(d.threshold)}</dd>
              <dt>强制引用</dt><dd>${d.citation_required ? '是' : '否'}</dd>
            </dl>
            <table class="pv-table">
              <thead><tr><th>条款</th><th>标题</th><th>重排分数</th></tr></thead>
              <tbody>
                <tr><td>3.2.1</td><td>运输破损处理规则</td><td>0.91</td></tr>
                <tr><td>3.4.5</td><td>退货申请时限</td><td>0.84</td></tr>
                <tr><td>3.6.2</td><td>退货运费承担</td><td>0.79</td></tr>
              </tbody>
            </table>
            <p><span class="pv-chip ${threshold > 0.75 || threshold < 0.35 ? 'red' : 'green'}">${risk}</span></p>
            <div class="pv-note">回答生成后还要做“依据校验”：无引用或与条款冲突 → 追问/拒答/转人工。</div>
          `;
        },
      },
      {
        id: 'step-5',
        title: '业务事实：订单信息必须查接口，不能编',
        description: `
          <h1>第 5 步：工具调用</h1>
          <h2>你会遇到什么问题</h2>
          <p>“这单签收了吗？”“物流到哪了？”这些是实时事实，模型训练数据里没有，也不能猜。让模型“根据订单号编一个签收时间”是事故。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li>用 function calling / 结构化输出让模型决定调用 <code>order_lookup</code></li>
            <li>接口只读，返回模拟订单数据；真实项目里做脱敏和权限控制</li>
            <li>接口结果写回对话状态，再交给模型组织回答</li>
            <li>接口失败或订单不存在：追问订单号或转人工，不编造</li>
          </ul>
          <h2>怎么验证</h2>
          <p>构造订单存在/不存在/接口超时三类测试；检查回答中的状态、时间是否与接口一致。</p>
          <blockquote><p><strong>常见坑：</strong>把订单接口做成“模型自己填参数但后端不校验”。模型可能传错订单号或把别的用户订单查出来。</p></blockquote>
        `,
        code: `{
  "tool": "order_lookup",
  "mode": "function_calling",
  "read_only": true,
  "order_id": "OD20261208-8842",
  "timeout_ms": 800
}`,
        render(d) {
          const found = d.order_id === 'OD20261208-8842';
          if (!found) {
            return `
              <h1>工具调用结果</h1>
              <p><span class="pv-chip red">订单不存在</span></p>
              <div class="pv-note">系统不应编造结果，应追问用户核对订单号，或转人工。</div>
            `;
          }
          return `
            <h1>工具调用结果</h1>
            <p><span class="pv-chip green">order_lookup success</span> <span class="pv-chip">read_only</span></p>
            <dl class="pv-kv">
              <dt>商品</dt><dd>KFR-35GW 空调</dd>
              <dt>状态</dt><dd>已签收</dd>
              <dt>签收时间</dt><dd>2026-12-29 16:40</dd>
              <dt>物流</dt><dd>顺丰速运 SF1420****</dd>
              <dt>破损标记</dt><dd><span class="pv-chip amber">true</span></dd>
            </dl>
            <div class="pv-note">试试把 order_id 改成不存在的订单号，看系统如何拒答/追问。</div>
          `;
        },
      },
      {
        id: 'step-6',
        title: '本地部署：模型太大跑不动，怎么压缩？',
        description: `
          <h1>第 6 步：轻量化与量化</h1>
          <h2>你会遇到什么问题</h2>
          <p>7B 模型 FP16 约十几 GB，普通 16GB 内存笔记本或边缘设备跑不动、首字要等很久。但压缩太狠，模型又会把金额、时限、退货条件答错。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li>优先选 <strong>Qwen2.5-3B-Instruct</strong>；有 8GB 显存再试 7B</li>
            <li>用 <strong>llama.cpp + GGUF</strong>，比较 FP16 / Q8_0 / Q4_K_M</li>
            <li>同一设备、同一测试集、同一参数下测：文件大小、峰值内存、首字时延、业务准确率</li>
            <li>蒸馏/剪枝作为扩展对比，不要 2 个月里全做</li>
          </ul>
          <h2>怎么验证</h2>
          <p>重点不是“通用准确率”，而是金额、时限、办理条件这些业务条件是否被量化误差破坏。</p>
          <blockquote><p><strong>常见坑：</strong>用 HuggingFace FP16 和 llama.cpp Q4 比速度——runtime 不同，快慢不完全是量化造成的。</p></blockquote>
        `,
        code: `{
  "model": "Qwen2.5-3B-Instruct",
  "runtime": "llama.cpp",
  "quant": "Q4_K_M",
  "fp16": { "file_gb": 6.0, "mem_gb": 7.2, "first_token_s": 0.8, "accuracy": 0.91 },
  "q8":   { "file_gb": 3.2, "mem_gb": 4.1, "first_token_s": 1.0, "accuracy": 0.90 },
  "q4":   { "file_gb": 2.1, "mem_gb": 3.1, "first_token_s": 1.2, "accuracy": 0.87 }
}`,
        render(d) {
          const active = d.quant || 'Q4_K_M';
          const rows = [
            ['FP16', d.fp16, 'FP16'],
            ['Q8_0', d.q8, 'Q8_0'],
            ['Q4_K_M', d.q4, 'Q4_K_M'],
          ].map(([name, o, key]) => {
            const x = o || {};
            return `<tr class="${active === key ? 'selected' : ''}"><td>${name}</td><td>${esc(x.file_gb ?? '—')} GB</td><td>${esc(x.mem_gb ?? '—')} GB</td><td>${esc(x.first_token_s ?? '—')} s</td><td>${x.accuracy != null ? Math.round(x.accuracy * 100) + '%' : '—'}</td></tr>`;
          }).join('');
          return `
            <h1>${esc(d.model || '模型')} · ${esc(active)}</h1>
            <table class="pv-table">
              <thead><tr><th>版本</th><th>文件</th><th>内存</th><th>首字时延</th><th>业务准确率</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="pv-note">把 quant 改成 FP16 / Q8_0 / Q4_K_M 看差异。演示数据；真实实验必须自己测。</div>
          `;
        },
      },
      {
        id: 'step-7',
        title: '人机协同：什么时候转人工，怎么交接？',
        description: `
          <h1>第 7 步：转人工与协同</h1>
          <h2>你会遇到什么问题</h2>
          <p>机器人不可能解决所有问题。更麻烦的是：转人工时用户要把前面说过的话再说一遍，人工客服也不知道机器人查到了什么。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li>转人工触发规则：用户明确要求、连续失败、低置信度、负面情绪、高风险投诉</li>
            <li>转接时生成<strong>会话摘要</strong>：用户诉求、已确认事实、适用条款、待办事项</li>
            <li>WebSocket 建会话；人工接管后机器人停止自动回复</li>
            <li>后端在接管时返回摘要、原始消息、已核实信息和知识依据，供人工接管流程使用</li>
          </ul>
          <h2>怎么验证</h2>
          <p>统计转人工精确率/召回率、提前/延迟轮数、用户重复说明次数、接管处理时长。</p>
          <blockquote><p><strong>常见坑：</strong>只做一个“转人工”按钮，却没把状态传过去。用户还是得从头说一遍，等于没协同。</p></blockquote>
        `,
        code: `{
  "user_requested_human": true,
  "confidence": 0.93,
  "sentiment": "anxious",
  "repeated_failures": 0,
  "high_risk": false
}`,
        render(d) {
          const reasons = [];
          if (d.user_requested_human) reasons.push('用户明确要求人工');
          if (Number(d.confidence) < 0.5) reasons.push('模型置信度低于 0.5');
          if (d.sentiment === 'angry') reasons.push('用户情绪为愤怒');
          if (Number(d.repeated_failures) >= 2) reasons.push('同一问题连续失败 2 次以上');
          if (d.high_risk) reasons.push('高风险投诉');
          const handoff = reasons.length > 0;
          return `
            <h1>转人工判定</h1>
            <p><span class="pv-chip ${handoff ? 'red' : 'green'}">${handoff ? '转人工' : '机器人继续处理'}</span></p>
            ${handoff ? `<p>触发原因：${reasons.map((x) => `<span class="pv-chip red">${esc(x)}</span>`).join('')}</p>` : '<p>当前没有触发条件。</p>'}
            <div class="pv-code">接管时携带：
用户诉求 / 已确认事实 / 适用条款 / 待办事项 / 对话摘要</div>
            <div class="pv-note">试试把 user_requested_human 改成 false、confidence 改成 0.4。</div>
          `;
        },
      },
      {
        id: 'step-8',
        title: '评测与实验：怎么证明你的系统有效？',
        description: `
          <h1>第 8 步：评测与实验设计</h1>
          <h2>你会遇到什么问题</h2>
          <p>答辩时不能只说“我跑通了、感觉还行”。需要可复现的测试集、对照实验和明确指标，才能证明每个技术选择是有用的。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li>独立测试集，按会话划分，避免改写泄漏</li>
            <li>对照实验：无 RAG vs RAG；单句 vs 状态+历史；FP16 vs Q8 vs Q4；有摘要 vs 无摘要</li>
            <li>指标：意图 F1、回答准确率、Recall@5、多轮一致性、首字时延/内存</li>
            <li>用户测试 10–15 人：任务完成率、SUS、满意度</li>
          </ul>
          <h2>怎么验证</h2>
          <p>把每个指标写进实验表，标明测试集、参数、重复次数；没有达到目标就分析原因。</p>
          <blockquote><p><strong>常见坑：</strong>只报一个“准确率 90%”，不说测试集多大、怎么标注、和谁对比。评审一定会问。</p></blockquote>
        `,
        code: `{
  "intent_f1": 0.80,
  "answer_accuracy": 0.80,
  "recall_at_5": 0.85,
  "multi_turn_consistency": 0.85,
  "first_token_s": 3.0,
  "peak_mem_gb": 3.5,
  "sus": 70,
  "task_success": 0.80
}`,
        render(d) {
          const items = [
            ['意图宏平均 F1', d.intent_f1, 0.80],
            ['回答准确率', d.answer_accuracy, 0.80],
            ['Recall@5', d.recall_at_5, 0.85],
            ['多轮一致性', d.multi_turn_consistency, 0.85],
            ['SUS', d.sus, 70, true],
            ['关键任务完成率', d.task_success, 0.80],
          ];
          return `
            <h1>验收指标</h1>
            <table class="pv-table">
              <thead><tr><th>指标</th><th>目标</th><th>你的值</th><th>判断</th></tr></thead>
              <tbody>
                ${items.map(([name, val, target, isScore]) => {
                  const v = Number(val);
                  const t = Number(target);
                  const pass = isScore ? v >= t : v >= t;
                  return `<tr><td>${name}</td><td>${isScore ? t : Math.round(t * 100) + '%'}</td><td>${isScore ? v : Math.round(v * 100) + '%'}</td><td class="${pass ? 'pv-ok' : 'pv-bad'}">${pass ? '达标' : '未达标'}</td></tr>`;
                }).join('')}
              </tbody>
            </table>
            <div class="pv-note">改小数值看判定变化。真实目标可按你的开发集基线调整，但要在中期检查前固定。</div>
          `;
        },
      },
      {
        id: 'step-9',
        title: '后端技术栈与避坑：2 个月到底做什么',
        description: `
          <h1>第 9 步：后端技术栈与避坑</h1>
          <h2>你会遇到什么问题</h2>
          <p>技术栈选太多、框架太重、上来就微调 7B 或做多 Agent，2 个月根本做不完。最后只能交一个漂亮壳子，没有实验。</p>
          <h2>用什么技术解决</h2>
          <ul>
            <li>接口：<strong>FastAPI</strong> 提供 REST / SSE / WebSocket；本地单机部署</li>
            <li>存储：<strong>SQLite</strong> 存会话/状态；<strong>FAISS/Chroma</strong> 存向量；检索 BM25 + 向量 + 重排</li>
            <li>模型：<strong>Qwen2.5-3B-Instruct + llama.cpp + GGUF Q4_K_M</strong></li>
            <li>先跑通闭环，再补量化对比和用户测试；蒸馏/剪枝只做扩展</li>
          </ul>
          <h2>怎么验证</h2>
          <p>按周交付：第 1 周数据/评测集，第 2 周模型基线，第 3–4 周 RAG/状态，第 5 周转人工，第 6 周接口联调，第 7 周量化实验，第 8 周用户测试，第 9 周论文。</p>
          <blockquote><p><strong>不要做：</strong>多 Agent 框架、从零预训练、全量微调 7B、真实用户数据、只做演示不做评测。</p></blockquote>
        `,
        code: `{
  "api": "FastAPI REST / SSE / WebSocket",
  "backend": "Python 3.11",
  "db": "SQLite",
  "vector": "FAISS / Chroma",
  "runtime": "llama.cpp",
  "model": "Qwen2.5-3B-Instruct",
  "avoid": ["multi-agent", "full fine-tune", "real customer data"]
}`,
        render(d) {
          return `
            <h1>推荐技术栈</h1>
            <dl class="pv-kv">
              <dt>接口</dt><dd>${esc(d.api)}</dd>
              <dt>后端</dt><dd>${esc(d.backend)}</dd>
              <dt>数据库</dt><dd>${esc(d.db)}</dd>
              <dt>向量库</dt><dd>${esc(d.vector)}</dd>
              <dt>推理</dt><dd>${esc(d.runtime)}</dd>
              <dt>模型</dt><dd>${esc(d.model)}</dd>
            </dl>
            <p>不要做：</p>
            <p>${(d.avoid || []).map((x) => `<span class="pv-chip red">${esc(x)}</span>`).join('')}</p>
            <div class="pv-note">毕设的加分项不是“技术堆料”，而是把一条主线做完整、测清楚、讲明白。</div>
          `;
        },
      },
    ];
export { esc }
