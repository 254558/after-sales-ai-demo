// @ts-nocheck
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export const STEPS = [
  {
    id: 'step-1',
    title: '为什么做这个',
    description: `<h1>为什么做这个</h1>
<p><strong>核心判断：</strong>3B + 无真实数据做不了全自动客服；把问题收缩到决策层。</p>
<p><strong>价值：</strong>客服失败集中在状态丢失、错误承诺、转人工太早/太晚；决策层直接对应这些，而且可评测、可替换模型。</p>
<p><strong>为什么别的方案不行：</strong></p>
<ul>
<li><strong>全自动客服：</strong>3B 全链路误差复合；无真实数据没有 ground truth。</li>
<li><strong>纯 RAG QA：</strong>只是检索/prompt demo，不解决状态、转人工、决策。</li>
<li><strong>3B 当 decision model：</strong>1s+，置信度不校准，不适合 70–500ms 门控。</li>
<li><strong>大模型 + 云算力：</strong>算力不解决数据与评测；无真实业务结果，只是更流畅地拟合模拟数据。</li>
<li><strong>多 Agent / 微调：</strong>复杂度和数据量不匹配；评测成本高。</li>
</ul>
<p><strong>我们做什么：</strong>输入 dialogue + state，输出 <code>state_delta</code> + <code>next_action</code> + <code>confidence</code>；代码负责检索、工具、转人工。</p>
<p><strong>边界：</strong>public + synthetic；不声称生产级效果；3B 只是可选组件。</p>`,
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
    title: '核心思路：typed decision',
    description: `<h1>核心思路：typed decision</h1>
<p>把客服建模成 typed decision 问题，不做端到端生成。</p>
<ul>
<li>输入：<code>dialogue</code> + <code>state</code> + <code>policy</code>。</li>
<li>输出：<code>state_delta</code>（只含本轮变化）+ <code>next_action</code>（answer / clarify / refuse / handoff）+ <code>confidence</code>。</li>
<li>代码拥有 loop：schema 校验、状态合并、检索/订单/转人工；模型不直接执行动作。</li>
<li>解析失败 / 非法 action → 降级 <code>clarify</code> 或 <code>handoff</code>；模型可替换（rules / small encoder / 3B / Jev）。</li>
</ul>
<p><strong>槽位：</strong><code>product / order_id / issue / reason / delivery_status / sentiment / pending / verified_facts</code>。</p>`,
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
    title: '数据与标注',
    description: `<h1>数据与标注</h1>
<ul>
<li>公开售后规则/FAQ + 模拟多轮对话；覆盖省略、指代、更正、歧义、重复失败、愤怒、明确要人工。</li>
<li>每轮标：<code>state_delta</code>、gold slots、<code>next_action</code>、是否应转人工及合适轮次。</li>
<li>按 session split；双人标注；报告 Cohen's κ；测试集冻结。</li>
<li>最低规模：150 段多轮、500 轮决策；handoff 少数类单独统计。</li>
</ul>
<p><strong>为什么可行：</strong>数据可控、可复现、无隐私问题；后续可接少量企业脱敏数据做 external validation，但不是前提。</p>`,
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
    title: '多轮状态追踪',
    description: `<h1>多轮状态追踪</h1>
<ul>
<li>输入当前句 + 最近 4 轮 + 当前 state；输出只含变化的 <code>state_delta</code>。</li>
<li>用户更正：<code>on_correction = overwrite</code>；保留 <code>verified_facts</code> / <code>pending</code>。</li>
<li>多商品 / 多订单歧义：<code>next_action = clarify</code>，不要猜。</li>
<li>状态只保留 confirmed facts；不把全量 history 拼进 prompt。</li>
</ul>
<p><strong>技术：</strong>rules / small encoder / 3B JSON prompt 均可；小模型优先。</p>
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
    title: '转人工决策',
    description: `<h1>转人工决策</h1>
<ul>
<li>每轮输出 <code>P(handoff)</code> 与 <code>next_action</code>，不要只在最后猜一次。</li>
<li>融合：模型概率 + 规则（明确要求 / 连续失败 ≥2 / 置信度 &lt;0.5 / anger / high-risk）。</li>
<li>阈值 τ 在 dev set 选；测试集只看一次；提前/延迟分开统计。</li>
<li>指标：handoff P/R/F1、mean turn error、early/late rate、calibration；正例少，别只报 accuracy。</li>
</ul>
<p><strong>参考：</strong>GT-T（tolerance 内提前转接可接受）；baseline 用规则，模型用 small encoder / 3B prompt，Jev API 可做上界。</p>`,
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
    title: '决策模型选型',
    description: `<h1>决策模型选型</h1>
<ul>
<li>决策层要 70–500ms 级响应；3B 生成模型不适合做高频门控。</li>
<li>候选：rules、small encoder / 0.5B、3B JSON prompt、Jev-like API。</li>
<li>约束：p95 latency、local 部署、内存、ECE/Brier。</li>
<li>选择：本地优先 small encoder；Jev API 作为上界/baseline，不作为本地依赖；3B 只做抽取/解释/生成。</li>
</ul>
<p><strong>评测：</strong>slot F1、handoff F1、ECE、p95 latency；同测试集比较。</p>`,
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
    title: '量化与本地部署',
    description: `<h1>量化与本地部署</h1>
<ul>
<li>Qwen2.5-3B-Instruct；llama.cpp；FP16 / Q8_0 / Q4_K_M 同 runtime 对比。</li>
<li>指标：slot F1、handoff F1、ECE、file size、peak RSS/VRAM、p95 latency。</li>
<li>协议：同设备 / 测试集 / prompt / decoding；warm-up 后 ≥5 runs，median/IQR。</li>
<li>16GB CPU 可跑 3B Q4；7B Q4 仅 8GB+ 显存作为上限对照。</li>
</ul>
<p><strong>重点：</strong>看量化是否让低频槽位（金额、时限、订单号、适用条件）与转人工决策变差。</p>`,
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
    title: '评估与实验',
    description: `<h1>评估与实验</h1>
<ul>
<li>Ablation：单句 vs +history+state；rule vs small encoder vs 3B prompt；FP16/Q8/Q4；τ sweep。</li>
<li>指标：slot F1、correction success、handoff P/R/F1、turn error、ECE/Brier、risk-coverage、task success、p95 latency。</li>
<li>统计：paired comparison；McNemar / bootstrap CI；用户测试 10–15 人，mean±SD。</li>
<li>固定 KB version、test set、prompt、decoding；保存 raw decision log。</li>
</ul>
<p><strong>主要风险：</strong>标签歧义、handoff 类别不平衡；用双人标注 + 分类型报告缓解。</p>`,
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
    title: '工程落地',
    description: `<h1>工程落地</h1>
<ul>
<li>FastAPI + SQLite；决策接口输入 dialogue/state，输出 state_delta/next_action/confidence。</li>
<li>状态机：schema 校验、状态合并、检索/订单/转人工、动作白名单。</li>
<li>日志：JSONL 记录 state、decision、latency、confidence；用于校准与复现。</li>
<li>单机本地运行；mock order API；无需真实企业系统。</li>
</ul>
<p><strong>边界：</strong>public + synthetic/mock；无真实企业部署；external validity 有限；论文里明确写。</p>`,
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

  {
    id: 'step-10',
    title: '答辩速查',
    description: `<h1>答辩速查</h1>
<p><strong>30 秒：</strong>3B + 无真实数据做不了全自动客服；收缩到售后对话决策层：输入 dialogue + state，输出 state_delta + next_action + confidence；代码负责检索、工具和转人工。核心是多轮状态追踪与转人工时机。</p>
<p><strong>3 分钟：</strong></p>
<ul>
<li><strong>价值：</strong>客服失败在高成本环节是状态丢失、错误承诺、转人工时机；决策层直接对应，可评测、可替换模型。</li>
<li><strong>思路：</strong>typed decision；state delta 只含变化；next_action 单标签；confidence 校准；代码拥有 loop。</li>
<li><strong>可行性：</strong>public + synthetic + 双人标注；rules / small encoder 为主，3B 可选；单机 16GB；评测闭环可复现。</li>
<li><strong>实验：</strong>rules vs small encoder vs 3B prompt vs Jev-like；FP16/Q8/Q4；threshold sweep；slot F1 / handoff F1 / turn error / ECE。</li>
<li><strong>边界：</strong>synthetic/mock；无真实企业部署；UI 是展示层，不作为研究变量。</li>
</ul>
<p><strong>导师可能追问：</strong></p>
<ul>
<li><strong>为什么不做全自动客服？</strong>3B 全链路不可靠；无真实数据无法验证；决策层可闭环、可替换模型。</li>
<li><strong>没有真实数据怎么证明有效？</strong>不声称生产效果；在定义清楚的合成 benchmark 上验证；external validity 有限，论文明确写。</li>
<li><strong>原开题四问还成立吗？</strong>Q1 状态/意图；Q2 回答/追问/拒答决策；Q3 量化对决策质量影响；Q4 转人工与状态移交。</li>
<li><strong>3B 不行怎么办？</strong>决策层默认 rules / small encoder；3B 只做抽取/解释/生成；3B 差就换，系统不崩。</li>
<li><strong>为什么不做微调/租 GPU？</strong>数据量不足、收益不确定；先做规则/小模型 baseline；大模型只作 upper bound / teacher。</li>
<li><strong>转人工标签怎么定义？</strong>显式要求 / 连续失败 / 低置信度 / anger / 高风险；人工标 gold turn；报告提前/延迟；参考 GT-T。</li>
<li><strong>状态 schema 怎么来？</strong>从业务 slot 和错误分析迭代；测试集冻结；未见 slot 走 clarify。</li>
<li><strong>量化怎么比？</strong>同 runtime / 测试集 / prompt / decoding；FP16/Q8/Q4；看 slot F1、handoff F1、ECE、内存、p95；≥5 runs。</li>
<li><strong>创新点？</strong>typed decision 建模；状态追踪与转人工联合评估；量化对决策质量影响；Jev-like vs 3B prompt。</li>
<li><strong>交互界面呢？</strong>展示层；后端输出 state/decision 可被任意 UI 消费；如果要求，保留最小 demo，但不作为核心贡献。</li>
<li><strong>与 Jev 区别？</strong>Jev 是通用 typed decision model；本课题是领域 state schema + handoff policy + 本地小模型/规则；Jev API 只作上界/baseline。</li>
<li><strong>交付什么？</strong>state/action schema、合成数据集、决策服务 API、评测 harness、对照实验、论文；不承诺生产系统。</li>
</ul>
<p><strong>不要说：</strong>“全自动”“生产级”“真实企业验证”“3B 能解决所有问题”。</p>`,
    code: `{
  "scope": "dialogue_decision",
  "core": ["state_tracking", "handoff_decision"],
  "data": "public + synthetic",
  "decision_model": "rules / small encoder / 3B baseline",
  "claim": "benchmark performance, not production deployment"
}`,
    render(d) {
      return `<h1>答辩边界</h1>
        <dl class="pv-kv">
          <dt>scope</dt><dd>${esc(d.scope)}</dd>
          <dt>core</dt><dd>${(d.core || []).map((x) => `<span class="pv-chip blue">${esc(x)}</span>`).join('')}</dd>
          <dt>data</dt><dd>${esc(d.data)}</dd>
          <dt>claim</dt><dd>${esc(d.claim)}</dd>
        </dl>`;
    },
  },
];

export { esc };
