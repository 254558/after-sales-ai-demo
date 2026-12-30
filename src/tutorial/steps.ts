// @ts-nocheck
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export const STEPS = [
      {
        id: 'step-1',
        title: '先定技术路线：这个系统由哪几层组成？',
        description: `<h1>1. 技术路线</h1>
<p><strong>约束：</strong>2 个月、16GB 本地、无真实数据、要可评测。</p>
<ul>
<li><strong>模型：</strong>Qwen2.5-3B-Instruct + llama.cpp GGUF Q4_K_M；7B 仅 8GB+ 显存再试。</li>
<li><strong>后端：</strong>FastAPI + SQLite；FAISS/Chroma + BM25 + bge-reranker。</li>
<li><strong>对话：</strong>一次 LLM 结构化输出意图/情感/槽位；状态 JSON；查询改写。</li>
<li><strong>业务：</strong>只读模拟订单接口；证据不足拒答；规则触发转人工。</li>
</ul>
<p><strong>验证：</strong>意图 F1、回答准确率、Recall@5、多轮一致性、首字时延/内存、SUS。</p>
<blockquote><p><strong>不要：</strong>多 Agent、全量微调、真实用户数据；先做闭环再优化。</p></blockquote>`,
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
        description: `<h1>2. 数据与评测集</h1>
<p>没有评测集，后面所有技术选择都不可验证。</p>
<ul>
<li>公开商品说明/售后规则/FAQ + 模拟工单/对话；不碰真实用户数据。</li>
<li>条款按 <code>product_category / business_type / effective_date</code> 切分，保留 <code>source / version</code>。</li>
<li>最低规模：200 条款、8 意图、4 情绪、150 段对话、500 轮测试。</li>
<li>按会话划分 train/test；双人标注，报告 Kappa。</li>
</ul>
<p><strong>验证：</strong>数据规模 + 标注一致性；测试集不泄漏。</p>
<blockquote><p><strong>坑：</strong>只写“7 天无理由”没有条款号/版本，后面引用和拒答无法复现。</p></blockquote>`,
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
        description: `<h1>3. 多轮意图与状态</h1>
<p><strong>问题：</strong>“那运费谁出？”脱离上文无法分类。</p>
<ul>
<li>状态只存已确认事实：product / order / issue / reason / status / sentiment / pending。</li>
<li>一次 LLM 调用输出 intent + sentiment + slots；不做多模型。</li>
<li>用户更正覆盖旧值；多商品指代不明先澄清。</li>
<li>当前句 + 最近 4 轮 + 状态 → 意图；追问改写成完整 query。</li>
</ul>
<p><strong>验证：</strong>单句 vs +历史+状态；意图 macro-F1、槽位准确率、多轮一致性。</p>
<blockquote><p><strong>坑：</strong>把全部历史塞 prompt；状态应精简。</p></blockquote>`,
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
        description: `<h1>4. RAG / 引用 / 拒答</h1>
<ul>
<li>条款切分 + metadata；BM25 + 向量 hybrid；bge-reranker top 3–5。</li>
<li>回答强制带条款号；金额/时限/条件与条款逐项核对。</li>
<li>检索分 &lt; threshold、条款冲突、超范围 → 追问/拒答/转人工。</li>
</ul>
<p><strong>验证：</strong>RAG on/off；Recall@5、引用一致率、无依据回答率。</p>
<blockquote><p><strong>坑：</strong>只测回答像不像；不测检索是否召回了正确条款。</p></blockquote>`,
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
        description: `<h1>5. 工具调用</h1>
<ul>
<li>function calling / JSON schema 决定是否调 <code>order_lookup</code>。</li>
<li>接口只读、模拟数据；结果写回状态，再生成回答。</li>
<li>订单不存在/超时 → 追问或转人工，不编造。</li>
</ul>
<p><strong>验证：</strong>存在/不存在/超时三类用例；回答中的状态、时间与接口一致。</p>
<blockquote><p><strong>坑：</strong>模型传错 order_id 不做后端校验。</p></blockquote>`,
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
        description: `<h1>6. 量化与本地部署</h1>
<p><strong>约束：</strong>16GB 内存/CPU；FP16 7B 跑不动；4-bit 可能损失业务精度。</p>
<ul>
<li>Qwen2.5-3B-Instruct；llama.cpp；FP16 / Q8_0 / Q4_K_M 同 runtime 对比。</li>
<li>测：文件、峰值内存、首字时延、业务准确率（金额/时限/条件）。</li>
<li>蒸馏/剪枝只做扩展；不占主线。</li>
</ul>
<p><strong>验证：</strong>同设备同测试集同参数，预热后 ≥5 次，中位数/IQR。</p>
<blockquote><p><strong>坑：</strong>HF FP16 与 llama.cpp Q4 比速度，变量不止量化。</p></blockquote>`,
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
        description: `<h1>7. 转人工</h1>
<ul>
<li>触发：用户要求 / 连续失败 ≥2 / 置信度 &lt;0.5 / angry / 高风险投诉。</li>
<li>转接传摘要：诉求、已确认事实、适用条款、待办。</li>
<li>WebSocket 接管；接管后机器人停答。</li>
</ul>
<p><strong>验证：</strong>转人工 P/R/F1、提前/延迟轮数、重复说明次数、接管时长。</p>
<blockquote><p><strong>坑：</strong>只有按钮，不传状态，用户从头再说。</p></blockquote>`,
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
        description: `<h1>8. 评测与实验</h1>
<ul>
<li>对照：无 RAG vs RAG；单句 vs +状态；FP16/Q8/Q4；有/无摘要。</li>
<li>指标：意图 F1、回答准确率、Recall@5、多轮一致性、首字时延/内存、SUS、任务完成率。</li>
<li>用户测试 10–15 人；mean±SD；配对比较用 McNemar / bootstrap。</li>
</ul>
<p><strong>验证：</strong>测试集独立、参数固定、结果可复现。</p>
<blockquote><p><strong>坑：</strong>只报一个总准确率，不写测试集规模/标注/基线。</p></blockquote>`,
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
        description: `<h1>9. 后端技术栈与排期</h1>
<ul>
<li>FastAPI + SQLite；FAISS/Chroma；bge-small-zh + bge-reranker；llama.cpp。</li>
<li>单机本地运行；订单接口 mock；日志 JSONL 记录每轮状态/检索/时延/内存。</li>
<li>9 周：数据 1、基线 2、RAG/状态 3–4、转人工 5、联调 6、量化 7、用户测试 8、论文 9。</li>
</ul>
<blockquote><p><strong>不要：</strong>多 Agent、全量微调、真实用户数据、只做演示不做评测。</p></blockquote>`,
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
