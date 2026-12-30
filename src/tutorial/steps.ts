// @ts-nocheck
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export const STEPS = [
      {
        id: 'step-1',
        title: '先定技术路线：这个系统由哪几层组成？',
        description: `<h1>1. 技术路线</h1>
<p><strong>约束：</strong>16GB 内存 / CPU；无真实订单；需可复现评测。</p>
<ul>
<li><strong>模型：</strong>Qwen2.5-3B-Instruct；llama.cpp + GGUF Q4_K_M；7B 仅在 8GB+ 显存上作为上限对照。</li>
<li><strong>检索：</strong>条款级 chunk + metadata；BM25 + FAISS hybrid；bge-reranker-base 重排。</li>
<li><strong>对话：</strong>单次 LLM 结构化输出 intent / sentiment / slots；状态 JSON；query rewrite。</li>
<li><strong>工具：</strong>order_lookup 只读 mock API；证据不足 → 澄清 / 拒答；规则触发 handoff。</li>
<li><strong>服务：</strong>FastAPI + SQLite；SSE / WebSocket；日志记录状态、检索、时延、内存。</li>
</ul>
<p><strong>验收：</strong>intent macro-F1 ≥ 0.80；answer acc ≥ 80%；Recall@5 ≥ 0.85；多轮一致性 ≥ 85%；4-bit 相对 FP16 掉点 ≤ 5pp；SUS ≥ 70；任务完成率 ≥ 80%。</p>
<p><strong>取舍：</strong>不做 multi-agent、full fine-tune、真实用户数据；先闭环，distill/prune 只做扩展对照。</p>`,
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
<ul>
<li><strong>语料：</strong>公开商品说明 / 售后规则 / FAQ + 模拟工单与多轮对话；订单数据全部 mock。</li>
<li><strong>知识库：</strong>≥200 条条款，按 <code>product_category / business_type / effective_date</code> 切分，保留 <code>source / version</code>。</li>
<li><strong>标注：</strong>≥8 意图、4 情绪（neutral / satisfied / anxious / angry）、150 段多轮、500 轮测试；字段含 intent、gold clauses、reference answer、expected action。</li>
<li><strong>划分：</strong>按 session split，防止 paraphrase leakage；双人标注，报告 Cohen's κ。</li>
</ul>
<p><strong>指标：</strong>数据规模、类别分布、标注一致性；测试集固定版本，实验期间不改。</p>
<p><strong>风险：</strong>条款无编号 / 版本会导致 citation 与 abstention 不可复现；合成数据需人工抽检。</p>`,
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
<p><strong>问题：</strong>省略主语、指代“那”、中途改需求；单句分类会 drift。</p>
<ul>
<li><strong>State schema：</strong>product / order_id / issue / reason / delivery_status / sentiment / verified_facts / pending。</li>
<li>一次 LLM 调用输出 JSON：intent、sentiment、slots、need_clarify、need_handoff；不做多模型串行。</li>
<li>用户更正 overwrite 旧值；多商品订单歧义先 clarify；window = 4 turns。</li>
<li>Query rewrite：当前句 + state + 最近 4 轮 → 完整检索 query。</li>
</ul>
<p><strong>指标：</strong>单句 vs +history+state；intent macro-F1、slot accuracy、correction success、多轮一致性。</p>
<p><strong>风险：</strong>全量 history 拼 prompt 会拉长上下文并引入噪声；状态只保留 confirmed facts。</p>`,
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
        description: `<h1>4. RAG / Citation / Abstention</h1>
<ul>
<li>条款级 chunk；metadata filter（category / type / effective_date）；BM25 + vector hybrid；bge-reranker top 3–5。</li>
<li>Answer 强制引用 clause id；金额、时限、条件逐项对齐原文。</li>
<li>score &lt; τ、clause conflict、out-of-scope → clarify / abstain / handoff。</li>
</ul>
<p><strong>指标：</strong>RAG on/off；Recall@5、MRR、citation consistency、unfounded answer rate、abstention appropriateness。</p>
<p><strong>风险：</strong>只评 answer accuracy 无法定位是 retrieval miss 还是 generation misread；错误案例要分因。</p>`,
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
<li>function calling / JSON schema 触发 <code>order_lookup</code>；参数由后端校验。</li>
<li>只读 mock API；结果写回 state 后再生成 answer。</li>
<li>not found / timeout / invalid id → clarify 或 handoff；不得 fallback 编造。</li>
</ul>
<p><strong>指标：</strong>existence / not-found / timeout 三类用例；回答中的 status、signed_at 与接口一致率。</p>
<p><strong>风险：</strong>模型传错 order_id、越权查询；后端必须做 schema + allowlist 校验。</p>`,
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
<p><strong>约束：</strong>16GB RAM / CPU；FP16 7B 不可行；4-bit 近似误差可能影响业务条件判断。</p>
<ul>
<li>Qwen2.5-3B-Instruct；llama.cpp；FP16 / Q8_0 / Q4_K_M 同 runtime 对比。</li>
<li>指标：file size、peak RSS / VRAM、first-token latency、tokens/s、business accuracy（amount / time / condition）。</li>
<li>协议：同设备 / 同测试集 / 同上下文 / 同采样参数；warm-up 后 ≥5 runs，report median / IQR。</li>
<li>distill / prune 仅做扩展对照，不占主线。</li>
</ul>
<p><strong>风险：</strong>HF FP16 vs llama.cpp Q4 的 runtime 不同，速度差异不能全部归因于量化。</p>`,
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
        description: `<h1>7. Handoff</h1>
<ul>
<li><strong>Trigger：</strong>explicit request / repeated failure ≥2 / confidence &lt;0.5 / anger / high-risk complaint。</li>
<li><strong>Payload：</strong>user intent、verified facts、applicable clauses、pending items、dialogue summary。</li>
<li>WebSocket takeover；agent 接管后 bot 停答；记录 takeover / return。</li>
</ul>
<p><strong>指标：</strong>handoff P/R/F1、提前 / 延迟轮数、用户重复说明次数、接管处理时长、摘要完整率。</p>
<p><strong>风险：</strong>只给按钮不传状态 → 用户重复描述；摘要字段需 schema 化。</p>`,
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
        description: `<h1>8. 实验设计</h1>
<ul>
<li><strong>Matrix：</strong>no-RAG vs RAG；single-turn vs +state；FP16 / Q8 / Q4；summary vs no-summary。</li>
<li><strong>Metrics：</strong>intent macro-F1、answer accuracy（4-level）、Recall@5、MT consistency、p95 latency、peak memory、SUS、task success。</li>
<li><strong>统计：</strong>paired comparison，McNemar / bootstrap CI；用户测试 10–15 人，report mean±SD。</li>
</ul>
<p><strong>复现：</strong>固定 KB version、test set、prompt、decoding params；保存 raw log。</p>
<p><strong>风险：</strong>只报 overall accuracy 不写 test size / annotation / baseline，评审必问。</p>`,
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
        title: '后端技术栈与避坑',
        description: `<h1>9. 后端栈与避坑</h1>
<ul>
<li>FastAPI + SQLite；FAISS / Chroma；bge-small-zh-v1.5 + bge-reranker-base；llama.cpp。</li>
<li>本机单机运行；mock order API；JSONL log：state / retrieved clauses / latency / memory / handoff flag。</li>
</ul>
<p><strong>不要：</strong>multi-agent、full fine-tune、real user data、只做 demo 不做 eval。</p>`,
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
