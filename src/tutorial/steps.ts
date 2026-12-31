// @ts-nocheck
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export const STEPS = [
  {
    id: 'step-0',
    title: '第 0 步：一分钟先看这里',
    description: `<h1>第 0 步：先看这一页</h1>
<p><strong>我们在做什么？</strong>做一个售后客服的“该不该转人工”的判断器。</p>
<p>现在很多客服 AI 有两种极端：要么什么都不敢答，全转人工；要么不管会不会，先自动答。前者浪费人，后者容易乱承诺。</p>
<p><strong>我们想做的是：</strong>先判断这句话能不能放心自动答。能放心就自动答；拿不准就让人工看一眼；风险高就直接转人工。</p>
<p><strong>它好在哪：</strong></p>
<ul>
<li>不是“全自动”或“全人工”，而是三档：自动答 / 人工看一眼 / 转人工。</li>
<li>不是看整体平均，而是按退换货、物流、投诉分开控制“自动答错比例”。</li>
<li>用校准和统计方法给风险一个可检验的上限，不是拍脑袋阈值。</li>
<li>决策和生成分开：生成模型可替换，决策可审计；本地 3B 只是验证载体。</li>
</ul>
<p><strong>它还差在哪：</strong></p>
<ul>
<li>创新是增量：状态追踪、分组风险控制都是已有方法，更多是组合应用。</li>
<li>现在没有真实数据，页面里的数字是模拟的；真实业务是否成立还不知道。</li>
<li>“什么算答错”还没定死；少数业务组样本少时，错误率波动大。</li>
<li>还没把人工复核成本算进去；自动答得多不等于整体更省。</li>
</ul>
<p><strong>可以改进的地方：</strong></p>
<ul>
<li>先定清楚错误标注规范，再做小规模 pilot，看分组风险是否真的降低最差组错误率。</li>
<li>尽量拿少量真实脱敏数据做外部验证；把人工复核成本纳入评价。</li>
<li>如果实验不支持，就退回全局阈值或换更合适的风险控制方法，不硬吹。</li>
</ul>
<p><strong>后面 10 步是细节；赶时间只看这一页，答辩前再看第 10 步。</strong></p>`,
    code: `{
  "read_first": "step-0",
  "summary": "risk-controlled selective handoff, not full-auto customer service",
  "next": "step-1 value and alternatives"
}`,
    render(d) {
      return `<h1>读法</h1><div class="pv-code">${esc(d.summary)}
${esc(d.next)}</div>`;
    },
  },
  {
    id: 'step-1',
    title: '课题：风险可控的选择性转人工',
    description: `<h1>课题：风险可控的选择性转人工</h1>
<p><strong>价值：</strong>用对话状态和校准风险决定 auto / review / handoff，并保证每个业务组的自动回复错误率 ≤ α。本地 3B 只是验证载体，不是价值本身。</p>
<ul>
<li><strong>问题：</strong>3B + 无真实数据做全自动不可靠；转人工没有风险控制；全局阈值会掩盖 high-risk subgroup。</li>
<li><strong>目标：</strong>state-aware 三动作决策；group-conditional risk control；本地量化部署。</li>
<li><strong>前人：</strong>handoff 二分类 / selective classification 全局风险 / 量化评估多关注生成质量与困惑度。</li>
<li><strong>主贡献：</strong>① 状态感知三动作；② group-conditional conformal（worst-group risk ≤ α）。</li>
<li><strong>支撑贡献：</strong>③ decision-aware 混合精度分配，用于本地部署验证。</li>
</ul>
<p><strong>边界：</strong>开题阶段先用 public + synthetic 打通 pipeline；后续尽量拿少量真实脱敏数据做 external validation；拿不到就在论文里明确 external validity 限制。不声称生产级。</p>`,
    code: `{
  "task": "selective_handoff",
  "constraint": { "max_auto_error_rate": 0.05 },
  "objective": "maximize auto coverage under risk constraint",
  "layers": ["decision", "generation"],
  "quant_policy": { "decision": "FP16 / small model", "generation": "Q4_K_M" },
  "local_role": "validation backbone, not the contribution"
}`,
    render(d) {
      return `<h1>选择性转人工</h1>
        <dl class="pv-kv">
          <dt>task</dt><dd>${esc(d.task)}</dd>
          <dt>constraint</dt><dd>auto error ≤ ${esc(d.constraint?.max_auto_error_rate)}</dd>
          <dt>objective</dt><dd>${esc(d.objective)}</dd>
          <dt>layers</dt><dd>${(d.layers || []).map((x) => `<span class="pv-chip">${esc(x)}</span>`).join('')}</dd>
          <dt>quant</dt><dd>decision=${esc(d.quant_policy?.decision)} / generation=${esc(d.quant_policy?.generation)}</dd>
          <dt>local role</dt><dd>${esc(d.local_role)}</dd>
        </dl>
        <div class="pv-note">核心不是“全自动”，而是“在风险预算内尽量自动”。</div>`;
    },
  },
  {
    id: 'step-2',
    title: '为什么别的方案不行',
    description: `<h1>为什么别的方案不行</h1>
<ul>
<li><strong>全自动客服：</strong>3B 全链路误差复合；无真实数据没有 ground truth；错误承诺成本高。</li>
<li><strong>纯 RAG QA：</strong>只是检索/prompt demo，不解决状态、转人工、风险控制。</li>
<li><strong>3B 当 decision model：</strong>1s+，置信度不校准，不适合实时门控。</li>
<li><strong>大模型 + 云算力：</strong>算力不解决数据与评测；没有真实业务结果，只是更流畅地拟合模拟数据。</li>
<li><strong>只做规则：</strong>可解释但覆盖差，语言变化一来就崩；适合做 baseline，不是最终方案。</li>
</ul>
<p><strong>前人缺口：</strong>handoff 多为 turn-level 二分类；selective classification 多为单轮 i.i.d. 全局风险；量化评估不区分决策/生成。</p>
<p><strong>主流做法：</strong>LLM/RAG 生成回答 + 全局 confidence threshold 转人工；优化平均准确率。</p>
<p><strong>和主流比，具体好在哪：</strong></p>
<ul>
<li><strong>二分类转人工 → 三动作：</strong>auto / review / handoff，拿不准的走人工复核，不再被迫二选一。</li>
<li><strong>全局阈值 → 分组风险控制：</strong>每个业务组 auto error ≤ α，避免全局平均掩盖投诉/物流等 high-risk subgroup。</li>
<li><strong>经验阈值 → 统计保证：</strong>calibration set + conformal，阈值不是拍脑袋，风险上界可检验。</li>
<li><strong>单体 LLM → 决策/生成解耦：</strong>生成模型可替换；量化生成层不影响决策校准；可做 decision-aware 混合精度。</li>
</ul>
<p><strong>不声称：</strong>回答更准、更会聊天、真实业务一定更好；优势只在“业务在意 worst-group risk、需要风险预算与审计”时成立。</p>
<p><strong>结论：</strong>做“状态感知的三动作选择性自动化 + 分组风险控制”。</p>`,
    code: `{
  "candidates": [
    { "name": "full_auto", "why_not": "error compounding; no real ground truth" },
    { "name": "pure_rag_qa", "why_not": "no state / handoff / risk control" },
    { "name": "3b_decision", "why_not": "1s+ latency; uncalibrated confidence" },
    { "name": "big_model_cloud", "why_not": "compute does not create ground truth" },
    { "name": "rules_only", "why_not": "low coverage under language variation" }
  ],
  "chosen": "selective_handoff"
}`,
    render(d) {
      const rows = (d.candidates || []).map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.why_not)}</td></tr>`).join('');
      return `<h1>方案对比</h1>
        <table class="pv-table"><thead><tr><th>candidate</th><th>why not</th></tr></thead><tbody>${rows}</tbody></table>
        <p><span class="pv-chip green">chosen: ${esc(d.chosen)}</span></p>`;
    },
  },
  {
    id: 'step-3',
    title: '核心思路：decision / generation / policy',
    description: `<h1>核心思路</h1>
<p>把系统拆成三层，模型不拥有完整 loop：</p>
<ul>
<li><strong>决策层：</strong>small encoder / rules；输出 <code>state_delta</code>、<code>handoff_prob</code>、<code>risk</code>；按业务组校准。</li>
<li><strong>两个概率别混：</strong><code>handoff_prob</code> 是“这轮该不该转人工”；<code>risk</code> 是“自动回答出错的概率”；选择性策略用 risk，handoff 决策用 handoff_prob + 规则。</li>
<li><strong>生成层：</strong>3B Q4；只根据检索条款组织回答，输出 <code>answer</code> + <code>citations</code>。</li>
<li><strong>选择性策略：</strong>auto / review / handoff；在每组 risk ≤ α 下最大化 coverage；代码执行动作。</li>
</ul>
<p><strong>不做：</strong>端到端生成、让 3B 决定 handoff、让模型直接调工具或发送。</p>`,
    code: `{
  "decision_layer": { "model": "small_encoder", "outputs": ["state_delta", "handoff_prob", "risk"], "calibrated": true },
  "generation_layer": { "model": "Qwen2.5-3B-Instruct", "quant": "Q4_K_M", "outputs": ["answer", "citations"] },
  "policy": { "auto": "risk <= alpha", "review": "borderline", "handoff": "high risk" },
  "risk_control": "group_conditional_conformal",
  "owner": "backend code"
}`,
    render(d) {
      return `<h1>三层架构</h1>
        <dl class="pv-kv">
          <dt>decision</dt><dd>${esc(d.decision_layer?.model)} · ${(d.decision_layer?.outputs || []).map((x) => `<span class="pv-chip">${esc(x)}</span>`).join('')}</dd>
          <dt>generation</dt><dd>${esc(d.generation_layer?.model)} · ${esc(d.generation_layer?.quant)}</dd>
          <dt>policy</dt><dd>auto: ${esc(d.policy?.auto)} / review: ${esc(d.policy?.review)} / handoff: ${esc(d.policy?.handoff)}</dd>
          <dt>risk control</dt><dd>${esc(d.risk_control)}</dd>
          <dt>owner</dt><dd>${esc(d.owner)}</dd>
        </dl>
        <div class="pv-note">模型输出 decision，代码拥有 loop。</div>`;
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
<li>状态只保留 confirmed facts 和必要元数据；不把全量 history 拼进 prompt。</li>
<li>显式建模 correction / ambiguity / stale state，避免旧状态污染后续轮。</li>
</ul>
<p><strong>技术：</strong>rules / small encoder 为主；3B JSON prompt 仅作可选 baseline，不做线上决策。</p>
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
    title: '转人工决策与校准',
    description: `<h1>转人工决策与校准</h1>
<ul>
<li>状态感知：<code>P(handoff)</code> 依赖 state / correction / ambiguity，不只依赖当前句。</li>
<li>每轮输出 <code>P(handoff)</code> 与 <code>next_action</code>，不要只在最后猜一次；<code>P(handoff)</code> 是“该不该转人工”，不是“自动回答会不会错”。</li>
<li>融合：模型概率 + 规则（明确要求 / 连续失败 ≥2 / 置信度 &lt;0.5 / anger / high-risk）。</li>
<li>阈值 τ 在 dev set 选；测试集只看一次；提前/延迟分开统计。</li>
<li>指标：handoff P/R/F1、mean turn error、early/late rate、calibration（ECE/Brier）。</li>
</ul>
<p><strong>参考：</strong>GT-T（tolerance 内提前转接可接受）；baseline 用规则，模型用 small encoder。</p>`,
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
  "state": { "reason": "运输破损", "pending": "运费", "correction": false },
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
        <div class="pv-code">state = ${esc(d.state?.reason)} / pending=${esc(d.state?.pending)}
current_turn = ${esc(d.current_turn)}
gold_handoff_turn = ${esc(d.gold_handoff_turn)}
turn_error = ${Number.isFinite(delta) ? delta : '—'}${delta < 0 ? '（提前）' : delta > 0 ? '（延迟）' : '（正好）'}</div>
        <div class="pv-note">改 threshold / handoff_prob 看判定；改 current_turn 看提前/延迟。</div>`;
    },
  },
  {
    id: 'step-6',
    title: '选择性自动化：分组风险控制',
    description: `<h1>选择性自动化：分组风险控制</h1>
<p><strong>创新点：</strong>不是全局 threshold，而是 group-conditional conformal：每个业务组 auto error ≤ α，避免 high-risk group 被平均掉。</p>
<ul>
<li>组：return / logistics / complaint（可按业务继续细分）。</li>
<li>全局 τ vs 分组 τ：比较 coverage、auto error、worst-group error。</li>
<li>方法：Mondrian / group-conditional conformal；calibration set 分组选阈值。</li>
<li>指标：coverage@α、worst-group auto error、review rate、handoff recall、AURC。</li>
<li>注意：每组要有最小样本量 + bootstrap CI；conformal 假设 calibration/test exchangeable，分布漂移需重新校准。</li>
</ul>`,
    code: `{
  "alpha": 0.05,
  "method": "group_conditional_conformal",
  "groups": {
    "return": {
      "global_coverage": 0.72, "global_error": 0.048,
      "group_coverage": 0.62, "group_error": 0.041
    },
    "logistics": {
      "global_coverage": 0.66, "global_error": 0.080,
      "group_coverage": 0.60, "group_error": 0.046
    },
    "complaint": {
      "global_coverage": 0.48, "global_error": 0.120,
      "group_coverage": 0.38, "group_error": 0.038
    }
  },
  "summary": { "global_worst_group": 0.120, "group_worst_group": 0.046 }
}`,
    render(d) {
      const alpha = Number(d.alpha) || 0.05;
      const groups = d.groups || {};
      const rows = Object.entries(groups).map(([name, g]) => {
        const x = g || {};
        const gOk = Number(x.group_error) <= alpha;
        const globalOk = Number(x.global_error) <= alpha;
        return `<tr><td>${esc(name)}</td><td>${esc(x.global_coverage)}</td><td class="${globalOk ? 'pv-ok' : 'pv-bad'}">${esc(x.global_error)}</td><td>${esc(x.group_coverage)}</td><td class="${gOk ? 'pv-ok' : 'pv-bad'}">${esc(x.group_error)}</td></tr>`;
      }).join('');
      return `<h1>Group-conditional Risk</h1>
        <p><span class="pv-chip">α = ${esc(alpha)}</span><span class="pv-chip blue">method = ${esc(d.method)}</span></p>
        <table class="pv-table"><thead><tr><th>group</th><th>global cov</th><th>global err</th><th>group cov</th><th>group err</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="pv-code">global worst-group = ${esc(Math.max(0, ...Object.values(groups).map((g) => Number(g?.global_error) || 0)).toFixed(3))}
group worst-group  = ${esc(Math.max(0, ...Object.values(groups).map((g) => Number(g?.group_error) || 0)).toFixed(3))}</div>
        <div class="pv-note">比较 global 与 group 两列是否 ≤ α；改 alpha 看每组判定变化。分组通常 coverage 略降，但 worst-group 回到 α 内。</div>`;
    },
  },
  {
    id: 'step-7',
    title: '决策感知的混合精度分配',
    description: `<h1>决策感知的混合精度分配</h1>
<p><strong>支撑贡献（不是主创新）：</strong>先测每个模块的量化敏感度，再在内存预算下分配精度；假设决策层敏感、生成层不敏感。</p>
<ul>
<li>敏感度：<code>Δslot F1 / Δhandoff F1 / ΔECE per GB saved</code>。</li>
<li>对比：all FP16 / all Q4 / decision FP16 + generation Q4。</li>
<li>指标：slot F1、handoff F1、ECE、coverage@α、auto error、内存、p95。</li>
<li>协议：同设备 / 测试集 / prompt / decoding；warm-up 后 ≥5 runs。</li>
</ul>`,
    code: `{
  "model": "Qwen2.5-3B-Instruct",
  "selected": "decision_fp16_gen_q4",
  "sensitivity": { "decision": 0.18, "generation": 0.06 },
  "variants": {
    "all_fp16": {
      "slot_f1": 0.86, "handoff_f1": 0.81,
      "ece": 0.05, "coverage": 0.61,
      "auto_error": 0.048, "mem_gb": 7.2,
      "p95_ms": 800
    },
    "all_q4": {
      "slot_f1": 0.82, "handoff_f1": 0.77,
      "ece": 0.09, "coverage": 0.54,
      "auto_error": 0.068, "mem_gb": 3.1,
      "p95_ms": 1100
    },
    "decision_fp16_gen_q4": {
      "slot_f1": 0.86, "handoff_f1": 0.81,
      "ece": 0.05, "coverage": 0.60,
      "auto_error": 0.049, "mem_gb": 3.4,
      "p95_ms": 850
    }
  }
}`,
    render(d) {
      const selected = d.selected || 'decision_fp16_gen_q4';
      const variants = d.variants || {};
      const rows = Object.entries(variants).map(([name, o]) => {
        const x = o || {};
        return `<tr class="${name === selected ? 'selected' : ''}"><td>${esc(name)}</td><td>${esc(x.slot_f1)}</td><td>${esc(x.handoff_f1)}</td><td>${esc(x.ece)}</td><td>${esc(x.coverage)}</td><td>${esc(x.auto_error)}</td><td>${esc(x.mem_gb)} GB</td><td>${esc(x.p95_ms)} ms</td></tr>`;
      }).join('');
      return `<h1>${esc(d.model || '模型')} · ${esc(selected)}</h1>
        <table class="pv-table"><thead><tr><th>variant</th><th>slot F1</th><th>handoff F1</th><th>ECE</th><th>coverage</th><th>auto err</th><th>mem</th><th>p95</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="pv-note">sensitivity: decision=${esc(d.sensitivity?.decision)} / generation=${esc(d.sensitivity?.generation)}；重点比较 all_q4 与 decision_fp16_gen_q4。</div>`;
    },
  },
  {
    id: 'step-8',
    title: '数据与评估',
    description: `<h1>数据与评估</h1>
<ul>
<li><strong>数据：</strong>public 售后规则/FAQ + 模拟多轮；覆盖省略、指代、更正、歧义、重复失败、愤怒、明确要人工。</li>
<li><strong>标注：</strong>每轮标 state_delta、gold slots、next_action、handoff turn；双人标注，报告 κ；按 session split。</li>
<li><strong>规模：</strong>≥150 段多轮、500 轮决策；handoff 少数类单独统计。</li>
<li><strong>实验：</strong>单句 vs +history+state；rule vs small encoder；FP16/Q8/Q4；τ / α sweep。</li>
<li><strong>指标：</strong>slot F1、correction success、handoff P/R/F1、turn error、ECE/Brier、risk-coverage、coverage@α、worst-group auto error。</li>
</ul>
<p><strong>统计：</strong>paired comparison；McNemar / bootstrap CI；人工评估 10–15 人（客服/业务），mean±SD。</p>
<p><strong>边界：</strong>synthetic / mock；无真实企业部署；external validity 有限。</p>`,
    code: `{
  "slot_f1": 0.84,
  "correction_success": 0.80,
  "handoff_f1": 0.78,
  "turn_error": 0.7,
  "ece": 0.06,
  "coverage": 0.61,
  "auto_error": 0.048,
  "latency_ms": 25
}`,
    render(d) {
      const items = [
        ['slot F1', d.slot_f1, 0.80],
        ['correction', d.correction_success, 0.75],
        ['handoff F1', d.handoff_f1, 0.75],
        ['ECE', d.ece, 0.10, true],
        ['auto error', d.auto_error, 0.05, true],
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
        <div class="pv-note">改数值看 pass/fail；coverage 单独看，不要只看平均。</div>`;
    },
  },
  {
    id: 'step-9',
    title: '工程落地与边界',
    description: `<h1>工程落地与边界</h1>
<ul>
<li><strong>服务：</strong>FastAPI + SQLite；决策接口输入 dialogue/state，输出 state_delta/handoff_prob/risk/next_action。</li>
<li><strong>策略引擎：</strong>risk ≤ α → auto；borderline → human review；high risk → handoff；动作由代码执行。</li>
<li><strong>生成：</strong>3B Q4 只负责 answer + citations；决策层 FP16/small encoder；可替换模板/检索。</li>
<li><strong>日志：</strong>JSONL 记录 state、decision、risk、latency、confidence；用于校准与复现。</li>
</ul>
<p><strong>边界：</strong>single machine；mock order API；无真实企业数据；不做生产级部署；论文明确写 external validity 有限。</p>`,
    code: `{
  "service": "FastAPI",
  "db": "SQLite",
  "policy": "risk-controlled selective automation",
  "decision": "small encoder / rules (FP16)",
  "generation": "Qwen2.5-3B-Instruct Q4_K_M",
  "log": "JSONL"
}`,
    render(d) {
      return `<h1>系统边界</h1>
        <dl class="pv-kv">
          <dt>service</dt><dd>${esc(d.service)}</dd>
          <dt>policy</dt><dd>${esc(d.policy)}</dd>
          <dt>decision</dt><dd>${esc(d.decision)}</dd>
          <dt>generation</dt><dd>${esc(d.generation)}</dd>
        </dl>
        <div class="pv-note">模型输出 decision，代码拥有 loop。</div>`;
    },
  },
  {
    id: 'step-10',
    title: '答辩速查',
    description: `<h1>答辩速查</h1>
<p><strong>30 秒：</strong>价值放在风险可控的选择性转人工，本地 3B 只是验证载体：决策层输出 state_delta、handoff_prob、risk；三动作 auto / review / handoff；用 group-conditional conformal 保证每个业务组 auto error ≤ α；量化只量化生成层，不量化决策层。</p>
<p><strong>3 分钟：</strong></p>
<ul>
<li><strong>价值：</strong>在风险预算内决定哪些自动答、哪些给人；避免全局阈值掩盖 high-risk subgroup。</li>
<li><strong>前人缺口：</strong>handoff 多为 turn-level 二分类；selective classification 多假设单轮 i.i.d. 全局风险；量化评估不区分决策/生成。</li>
<li><strong>主贡献：</strong>① 状态感知三动作；② group-conditional conformal（worst-group risk ≤ α）。</li>
<li><strong>支撑贡献：</strong>③ decision-aware 混合精度分配，用于本地部署验证。</li>
<li><strong>可行性：</strong>public + synthetic + 双人标注；small encoder / rules 做决策；3B Q4 可选生成；单机 16GB。</li>
<li><strong>边界：</strong>synthetic/mock；无真实企业部署；external validity 有限。</li>
</ul>
<p><strong>导师可能追问：</strong></p>
<ul>
<li><strong>导师问“有没有创新性”怎么答？</strong>开题阶段先不声称生产验证：方法上的改进是 state-aware 三动作 + group-conditional risk control；开题后尽量拿少量真实脱敏数据做 external validation，预期看到 worst-group risk 明显下降、coverage 损失可接受；如果拿不到，就退回 public + synthetic benchmark，并在论文里明确 external validity 限制。</li>
<li><strong>到底改良了什么？</strong>不是发明新分类器；是把 handoff 从二分类改成 state-aware 三动作，并用分组 conformal 保证 worst-group risk，而不是全局平均。</li>
<li><strong>和主流比好在哪？</strong>主流是生成回答 + 全局阈值；我们做三动作、分组风险控制、conformal 保证、决策/生成解耦。回答不一定更准，但风险分配更可控。</li>
<li><strong>为什么分组？</strong>全局阈值会在 complaint/logistics 上超 α；分组后每个业务组可独立设 α。</li>
<li><strong>为什么量化生成不量化决策？</strong>实验假设/结果是决策层对量化更敏感；混合精度在内存接近 all-Q4 时保住决策质量。</li>
<li><strong>没有真实数据怎么证明？</strong>合成 benchmark + 双人标注；不声称生产效果；external validity 明确写限制。</li>
<li><strong>实用性在哪？</strong>运营按业务组设 α；模型可替换；本地部署可审计。</li>
</ul>
<p><strong>不要说：</strong>“全自动”“生产级”“真实企业验证”“3B 能解决所有问题”。</p>`,
    code: `{
  "title": "risk-controlled selective handoff",
  "claim": "group-conditional risk control + decision-aware quantization as support",
  "data": "public + synthetic",
  "deploy": "single machine, 16GB"
}`,
    render(d) {
      return `<h1>答辩一句话</h1>
        <div class="pv-code">${esc(d.title)}
${esc(d.claim)}
${esc(d.data)} / ${esc(d.deploy)}</div>`;
    },
  },
];

export { esc };
