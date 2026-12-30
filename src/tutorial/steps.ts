// @ts-nocheck
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export const STEPS = [
  {
    id: 'step-1',
    title: '只做决策层：多轮状态追踪 + 转人工',
    description: `<h1>1. 课题定位</h1>
<p><strong>为什么不做“大而全”：</strong></p>
<ul>
<li><strong>无真实用户 / 企业售后数据</strong> → 没有可靠 ground truth；更大模型只是更流畅地拟合模拟数据。</li>
<li><strong>无真实业务结果</strong> → 无法验证回答质量、转人工时机；SUS / 任务完成率也只是同学自测。</li>
<li><strong>算力不是瓶颈</strong>：租 GPU 解决不了标注、评测和数据分布问题。</li>
<li><strong>3B 做全链路会误差复合</strong>：意图 + 情感 + RAG + 回答 + 拒答 + 转人工，任何一环错都会往下传。</li>
</ul>
<p><strong>不做：</strong>全自动客服、长回复生成、多 Agent、复杂工具链。</p>
<p><strong>只做：</strong>给定对话 + 当前状态，输出 <code>state_delta</code> + <code>next_action</code> + <code>confidence</code>。</p>
<ul>
<li><code>next_action</code>：answer / clarify / refuse / handoff。</li>
<li>代码负责检索、订单接口、发送权限、转人工；模型不直接执行动作。</li>
<li>3B 只是可选组件；小模型 / 规则 / Jev-like 决策器都可以替换它。</li>
</ul>
<p><strong>为什么值得做：</strong>客服失败主要不是“回答不好”，而是状态丢失、错误承诺、转人工太早/太晚。</p>
<p><strong>指标：</strong>slot F1、correction success、handoff P/R/F1、turn error、ECE/Brier、task success、p95 latency。</p>`,
    code: `{
  "task": "dialogue_decision",
  "input": ["dialogue", "state", "policy"],
  "output": ["state_delta", "next_action", "confidence"],
  "actions": ["answer", "clarify", "refuse", "handoff"],
  "not_in_scope": ["long free-form answer", "autonomous tool chain", "order mutation"]
}`,
    render(d) {
      return `<h1>决策层边界</h1>
        <dl class="pv-kv">
          <dt>input</dt><dd>${(d.input || []).map((x) => `<span class="pv-chip">${esc(x)}</span>`).join('')}</dd>
          <dt>output</dt><dd>${(d.output || []).map((x) => `<span class="pv-chip blue">${esc(x)}</span>`).join('')}</dd>
          <dt>actions</dt><dd>${(d.actions || []).map((x) => `<span class="pv-chip green">${esc(x)}</span>`).join('')}</dd>
        </dl>
        <div class="pv-note">模型只做小决策；动作由后端代码执行。</div>`;
    },
  },
  {
    id: 'step-2',
    title: '输出 schema：typed decision，不是自由文本',
    description: `<h1>2. 输出 schema</h1>
<p>模型不返回一段话，返回固定字段。建议用 JSON Schema / constrained decoding 约束。</p>
<ul>
<li><code>state_delta</code>：只返回本轮新增或修改的槽位，不重复整个 state。</li>
<li><code>next_action</code>：单标签分类；不要把“回答 + 追问 + 转人工”混在一个字符串里。</li>
<li><code>confidence</code>：要校准；后续用 ECE / Brier 评估。</li>
<li>解析失败 / 字段缺失 / 非法动作 → 直接降级到 <code>clarify</code> 或 <code>handoff</code>。</li>
</ul>
<p><strong>建议槽位：</strong><code>product / order_id / issue / reason / delivery_status / sentiment / pending / verified_facts</code>。</p>`,
    code: `{
  "dialogue": ["我买的空调昨天送到，外包装破了，能退吗？", "那运费谁出？"],
  "state": {
    "product": "空调",
    "issue": "return_exchange",
    "reason": "运输破损",
    "pending": "运费"
  },
  "output_schema": {
    "state_delta": { "reason": "string", "pending": "string" },
    "next_action": "answer | clarify | refuse | handoff",
    "confidence": "float"
  }
}`,
    render(d) {
      return `<h1>Schema</h1>
        <p>${(d.dialogue || []).map((x) => `<span class="pv-chip">${esc(x)}</span>`).join('')}</p>
        <div class="pv-code">state_delta = 只在本轮变化的槽位
next_action = 单标签
confidence = 校准后的概率</div>
        <div class="pv-note">不要让模型输出“我觉得应该转人工，但是……”这种自由文本。</div>`;
    },
  },
  {
    id: 'step-3',
    title: '数据与标注：按决策事件标注',
    description: `<h1>3. 数据与标注</h1>
<ul>
<li><strong>数据：</strong>公开售后规则 + 模拟多轮对话；每轮标注 <code>state_delta</code>、gold slots、<code>next_action</code>、是否应转人工及合适轮次。</li>
<li><strong>覆盖：</strong>省略主语、指代“那”、用户更正、多商品歧义、重复失败、愤怒、明确要人工。</li>
<li><strong>划分：</strong>按 session split；同一模板的 paraphrase 不跨 train/test。</li>
<li><strong>一致性：</strong>双人标注，报告 Cohen's κ；测试集固定版本。</li>
</ul>
<p><strong>最低规模：</strong>150 段多轮、500 轮决策；handoff 正例要单独统计，注意类别不平衡。</p>
<p><strong>指标：</strong>slot F1、correction success、handoff P/R/F1、turn error、ECE/Brier。</p>`,
    code: `{
  "sessions": 150,
  "turns": 500,
  "labels": ["state_delta", "next_action", "handoff_turn"],
  "positive_rate": 0.18,
  "split": "session-level",
  "annotators": 2,
  "agreement": "Cohen's kappa"
}`,
    render(d) {
      return `<h1>数据规模</h1>
        <dl class="pv-kv">
          <dt>sessions</dt><dd>${esc(d.sessions)}</dd>
          <dt>turns</dt><dd>${esc(d.turns)}</dd>
          <dt>labels</dt><dd>${(d.labels || []).map((x) => `<span class="pv-chip">${esc(x)}</span>`).join('')}</dd>
          <dt>handoff rate</dt><dd>${esc(d.positive_rate)}</dd>
          <dt>split</dt><dd>${esc(d.split)}</dd>
        </dl>
        <div class="pv-note">handoff 是少数类，别只报 accuracy。</div>`;
    },
  },
  {
    id: 'step-4',
    title: '状态追踪：只更新 delta，用户更正覆盖旧值',
    description: `<h1>4. 多轮状态追踪</h1>
<p><strong>问题：</strong>“那运费谁出？”脱离上文无法解析；“不是空调，是冰箱”要覆盖旧值。</p>
<ul>
<li>输入：当前句 + 最近 4 轮 + 当前 state；输出只含变化的 <code>state_delta</code>。</li>
<li>用户更正：<code>on_correction = overwrite</code>；保留 <code>verified_facts</code> 与 <code>pending</code>。</li>
<li>多商品 / 多订单歧义：<code>next_action = clarify</code>，不要猜。</li>
<li>状态只保留 confirmed facts；不要把全量 history 拼进 prompt。</li>
</ul>
<p><strong>指标：</strong>slot F1、correction success、clarification accuracy、多轮一致性。</p>`,
    code: `{
  "use_history": true,
  "use_state": true,
  "window_turns": 4,
  "state": {
    "product": "KFR-35GW 空调",
    "issue": "return_exchange",
    "reason": "运输破损",
    "pending": "运费",
    "sentiment": "anxious"
  },
  "user_text": "那运费谁出？",
  "on_correction": "overwrite"
}`,
    render(d) {
      const useState = d.use_state !== false;
      const useHistory = d.use_history !== false;
      const resolved = useState && useHistory;
      return `<h1>状态追踪</h1>
        <p><span class="pv-chip ${useState ? 'green' : 'red'}">state ${useState ? 'on' : 'off'}</span>
        <span class="pv-chip ${useHistory ? 'green' : 'red'}">history ${useHistory ? 'on' : 'off'}</span></p>
        <div class="pv-code">${resolved
          ? '“那” → pending = 运费\nproduct = 空调 / reason = 运输破损\n→ next_action = answer'
          : '缺少 history 或 state\n→ “那”无法绑定\n→ 只能 clarify 或 handoff'}</div>
        <dl class="pv-kv">
          <dt>user_text</dt><dd>${esc(d.user_text)}</dd>
          <dt>product</dt><dd>${esc(d.state?.product)}</dd>
          <dt>pending</dt><dd>${esc(d.state?.pending)}</dd>
          <dt>correction</dt><dd>${esc(d.on_correction)}</dd>
        </dl>
        <div class="pv-note">改 use_state / use_history 看解析是否失败；改 product 看状态如何更新。</div>`;
    },
  },
  {
    id: 'step-5',
    title: '转人工决策：阈值 + 规则 + 轮次偏差',
    description: `<h1>5. 转人工决策</h1>
<p><strong>目标：</strong>每一轮输出 <code>P(handoff)</code> 与 <code>next_action</code>；不要只在最后猜一次。</p>
<ul>
<li>融合：模型概率 + 规则（明确要求 / 连续失败 ≥2 / 置信度 &lt;0.5 / anger / high-risk）。</li>
<li>阈值 τ 在 dev set 上选；测试集只看一次。</li>
<li>评价用 P/R/F1 + 轮次误差；可参考 GT-T（tolerance 内提前转接可接受）。</li>
<li>提前转接 vs 延迟转接要分开统计；延迟通常更贵。</li>
</ul>
<p><strong>指标：</strong>handoff P/R/F1、mean turn error、early/late rate、calibration。</p>`,
    code: `{
  "handoff_prob": 0.71,
  "threshold": 0.60,
  "rules": {
    "explicit_request": false,
    "low_confidence": true,
    "repeated_failures": 1,
    "anger": false,
    "high_risk": false
  },
  "current_turn": 2,
  "gold_handoff_turn": 3
}`,
    render(d) {
      const p = Number(d.handoff_prob) || 0;
      const t = Number(d.threshold) || 0.6;
      const rules = d.rules || {};
      const reasons = [];
      if (p >= t) reasons.push(`P(handoff)=${p} ≥ τ=${t}`);
      if (rules.explicit_request) reasons.push('explicit request');
      if (rules.low_confidence) reasons.push('low confidence');
      if (Number(rules.repeated_failures) >= 2) reasons.push('repeated failures');
      if (rules.anger) reasons.push('anger');
      if (rules.high_risk) reasons.push('high risk');
      const handoff = reasons.length > 0;
      const delta = Number(d.current_turn) - Number(d.gold_handoff_turn);
      return `<h1>Handoff 判定</h1>
        <p><span class="pv-chip ${handoff ? 'red' : 'green'}">${handoff ? 'handoff' : 'continue'}</span>
        <span class="pv-chip">P=${esc(p)}</span><span class="pv-chip">τ=${esc(t)}</span></p>
        ${handoff ? `<p>触发：${reasons.map((x) => `<span class="pv-chip red">${esc(x)}</span>`).join('')}</p>` : '<p>未触发，继续当前动作。</p>'}
        <div class="pv-code">current_turn = ${esc(d.current_turn)}
gold_handoff_turn = ${esc(d.gold_handoff_turn)}
turn_error = ${Number.isFinite(delta) ? delta : '—'}${delta < 0 ? '（提前）' : delta > 0 ? '（延迟）' : '（正好）'}</div>
        <div class="pv-note">改 threshold / handoff_prob 看判定；改 current_turn 看提前/延迟。</div>`;
    },
  },
  {
    id: 'step-6',
    title: '决策模型选型：rule / 小模型 / 3B / Jev',
    description: `<h1>6. 决策模型选型</h1>
<p><strong>3B 不适合做 70–500ms 的决策器。</strong> 决策层优先小模型；3B 只用于生成/解释。</p>
<ul>
<li><strong>rules</strong>：延迟最低，slot F1 低，适合做兜底。</li>
<li><strong>small encoder / 0.5B</strong>：25–100ms，slot F1 高，可训练、可校准。</li>
<li><strong>3B prompt</strong>：1s+，置信度差；适合做 baseline，不做线上门控。</li>
<li><strong>Jev-like API</strong>：70–500ms，typed + calibrated；如果允许云 API 可作为上界对照。</li>
</ul>
<p><strong>指标：</strong>slot F1、handoff F1、ECE/Brier、p95 latency；本地部署还要看内存。</p>`,
    code: `{
  "candidate": "small_encoder",
  "options": {
    "rules":         { "latency_ms": 1,    "slot_f1": 0.62, "ece": 0.00, "local": true },
    "small_encoder": { "latency_ms": 25,   "slot_f1": 0.84, "ece": 0.06, "local": true },
    "3b_prompt":     { "latency_ms": 1200, "slot_f1": 0.79, "ece": 0.18, "local": true },
    "jev_api":       { "latency_ms": 180,  "slot_f1": 0.86, "ece": 0.04, "local": false }
  },
  "constraint": { "latency_ms": 500, "local": true }
}`,
    render(d) {
      const active = d.candidate || 'small_encoder';
      const options = d.options || {};
      const rows = Object.entries(options).map(([name, o]) => {
        const x = o || {};
        return `<tr class="${name === active ? 'selected' : ''}"><td>${esc(name)}</td><td>${esc(x.latency_ms)} ms</td><td>${esc(x.slot_f1)}</td><td>${esc(x.ece)}</td><td>${x.local ? 'yes' : 'no'}</td></tr>`;
      }).join('');
      const chosen = options[active] || {};
      const c = d.constraint || {};
      const ok = Number(chosen.latency_ms) <= Number(c.latency_ms) && (!c.local || chosen.local);
      return `<h1>模型选型</h1>
        <table class="pv-table"><thead><tr><th>candidate</th><th>latency</th><th>slot F1</th><th>ECE</th><th>local</th></tr></thead><tbody>${rows}</tbody></table>
        <p><span class="pv-chip ${ok ? 'green' : 'red'}">${ok ? '满足约束' : '不满足约束'}</span></p>
        <div class="pv-note">改 candidate 看是否满足 latency / local 约束。</div>`;
    },
  },
  {
    id: 'step-7',
    title: '量化：看决策质量，不只看生成文本',
    description: `<h1>7. 量化对决策的影响</h1>
<p><strong>关注：</strong>4-bit 是否让 slot / handoff / calibration 变差；不是只看回答像不像。</p>
<ul>
<li>同 runtime（llama.cpp）、同测试集、同 prompt、同 decoding 参数。</li>
<li>比较 FP16 / Q8_0 / Q4_K_M 的 slot F1、handoff F1、ECE、内存、p95 latency。</li>
<li>重点检查低频槽位：金额、时限、订单号、适用条件。</li>
<li>3B 只作为生成组件；决策层如果换成小模型，量化影响另测。</li>
</ul>
<p><strong>协议：</strong>warm-up 后 ≥5 runs，report median / IQR；保存 raw log。</p>`,
    code: `{
  "model": "Qwen2.5-3B-Instruct",
  "quant": "Q4_K_M",
  "fp16": { "slot_f1": 0.86, "handoff_f1": 0.81, "ece": 0.05, "mem_gb": 7.2, "latency_ms": 800 },
  "q8":   { "slot_f1": 0.85, "handoff_f1": 0.80, "ece": 0.06, "mem_gb": 4.1, "latency_ms": 950 },
  "q4":   { "slot_f1": 0.82, "handoff_f1": 0.77, "ece": 0.09, "mem_gb": 3.1, "latency_ms": 1100 }
}`,
    render(d) {
      const active = d.quant || 'Q4_K_M';
      const rows = [['FP16', d.fp16, 'FP16'], ['Q8_0', d.q8, 'Q8_0'], ['Q4_K_M', d.q4, 'Q4_K_M']].map(([name, o, key]) => {
        const x = o || {};
        return `<tr class="${active === key ? 'selected' : ''}"><td>${name}</td><td>${esc(x.slot_f1)}</td><td>${esc(x.handoff_f1)}</td><td>${esc(x.ece)}</td><td>${esc(x.mem_gb)} GB</td><td>${esc(x.latency_ms)} ms</td></tr>`;
      }).join('');
      return `<h1>${esc(d.model || '模型')} · ${esc(active)}</h1>
        <table class="pv-table"><thead><tr><th>version</th><th>slot F1</th><th>handoff F1</th><th>ECE</th><th>mem</th><th>p95</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="pv-note">改 quant 看决策指标与资源 trade-off。演示数据，真实实验需自己测。</div>`;
    },
  },
  {
    id: 'step-8',
    title: '评估：按决策事件算，不按句子算',
    description: `<h1>8. 评估与实验</h1>
<ul>
<li><strong>Ablation：</strong>单句 vs +history+state；rule vs small encoder vs 3B prompt；FP16/Q8/Q4；τ sweep。</li>
<li><strong>指标：</strong>slot F1、correction success、handoff P/R/F1、turn error、ECE/Brier、risk-coverage、task success、p95 latency。</li>
<li><strong>统计：</strong>paired comparison；McNemar / bootstrap CI；用户测试 10–15 人，report mean±SD。</li>
<li><strong>复现：</strong>固定测试集、prompt、decoding params；保存 raw decision log。</li>
</ul>
<p><strong>风险：</strong>只报 accuracy 不报少数类/校准/轮次误差，评审必问。</p>`,
    code: `{
  "slot_f1": 0.84,
  "correction_success": 0.80,
  "handoff_f1": 0.78,
  "turn_error": 0.7,
  "ece": 0.06,
  "latency_ms": 25
}`,
    render(d) {
      const items = [
        ['slot F1', d.slot_f1, 0.80],
        ['correction', d.correction_success, 0.75],
        ['handoff F1', d.handoff_f1, 0.75],
        ['ECE', d.ece, 0.10, true],
        ['p95 latency', d.latency_ms, 500, true],
      ];
      return `<h1>验收指标</h1>
        <table class="pv-table"><thead><tr><th>metric</th><th>target</th><th>value</th><th>status</th></tr></thead><tbody>
        ${items.map(([name, val, target, lower]) => {
          const v = Number(val); const t = Number(target);
          const pass = lower ? v <= t : v >= t;
          return `<tr><td>${name}</td><td>${lower ? '≤ ' : '≥ '}${t}</td><td>${v}</td><td class="${pass ? 'pv-ok' : 'pv-bad'}">${pass ? 'pass' : 'fail'}</td></tr>`;
        }).join('')}
        </tbody></table>
        <div class="pv-note">改数值看 pass/fail；turn_error 单独看，不要只看平均。</div>`;
    },
  },
  {
    id: 'step-9',
    title: '工程落地：代码拥有 loop，模型只做决策',
    description: `<h1>9. 工程落地与边界</h1>
<ul>
<li><strong>服务：</strong>FastAPI + SQLite；决策接口输入 dialogue/state，输出 state_delta/next_action/confidence。</li>
<li><strong>状态机：</strong>代码校验 schema、更新 state、执行检索/订单/转人工；模型不能直接调工具。</li>
<li><strong>3B：</strong>可选，仅用于抽取/解释/组织回答；决策层默认 small encoder 或规则。</li>
<li><strong>日志：</strong>JSONL 保存每轮 state、decision、latency、confidence；用于校准与复现。</li>
</ul>
<p><strong>不要：</strong>让 LLM 自由决定 handoff、自动发送、修改订单、处理真实用户数据。</p>
<p><strong>论文边界：</strong>数据为 public + synthetic / mock；无真实企业部署；external validity 有限。这一点要在论文里明确写，不要包装成真实生产系统。</p>
<p><strong>最小闭环：</strong>dialogue → state_delta → next_action → 代码执行 → 记录 → 下一轮。</p>`,
    code: `{
  "service": "FastAPI",
  "db": "SQLite",
  "decision": "small encoder / rules",
  "llm": "optional 3B for extraction or explanation",
  "actions_owner": "backend code",
  "log": "JSONL"
}`,
    render(d) {
      return `<h1>落地边界</h1>
        <dl class="pv-kv">
          <dt>service</dt><dd>${esc(d.service)}</dd>
          <dt>decision</dt><dd>${esc(d.decision)}</dd>
          <dt>llm</dt><dd>${esc(d.llm)}</dd>
          <dt>actions owner</dt><dd>${esc(d.actions_owner)}</dd>
        </dl>
        <div class="pv-note">模型输出 decision，代码拥有 loop。</div>`;
    },
  },
];

export { esc };
