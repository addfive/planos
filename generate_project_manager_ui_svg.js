const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "project_driven_daily_planner_ui.svg");

const W = 1440;
const H = 960;
const GAP_X = 80;
const GAP_Y = 120;
const M = 40;
const SIDEBAR = 244;
const TOPBAR = 72;

const colors = {
  bg: "#F6F7F9",
  canvas: "#EEF1F5",
  surface: "#FFFFFF",
  border: "#E5E7EB",
  border2: "#D9DEE7",
  text: "#111827",
  muted: "#6B7280",
  soft: "#F9FAFB",
  blue: "#2563EB",
  blueSoft: "#EFF6FF",
  green: "#059669",
  greenSoft: "#ECFDF5",
  purple: "#7C3AED",
  purpleSoft: "#F5F3FF",
  orange: "#EA580C",
  orangeSoft: "#FFF7ED",
  red: "#B91C1C",
  redSoft: "#FEF2F2",
  amber: "#B45309",
  amberSoft: "#FFFBEB",
  grayTag: "#F3F4F6"
};

const projects = [
  {
    name: "Nimbus CRM 重构",
    color: colors.blue,
    soft: colors.blueSoft,
    progress: 68,
    due: "07/12",
    phase: "接口联调",
    next: "完成客户详情页空状态与错误态",
    risk: "后端搜索字段仍未冻结",
    category: "工作项目"
  },
  {
    name: "Q3 运营复盘",
    color: colors.green,
    soft: colors.greenSoft,
    progress: 42,
    due: "07/05",
    phase: "数据清洗",
    next: "整理渠道转化漏斗，输出第一版图表",
    risk: "缺少 5 月广告消耗明细",
    category: "工作项目"
  },
  {
    name: "Rust 系统编程",
    color: colors.purple,
    soft: colors.purpleSoft,
    progress: 54,
    due: "08/20",
    phase: "所有权练习",
    next: "完成 lifetimes 小节笔记和 3 道练习",
    risk: "连续两天学习时长不足",
    category: "学习项目"
  },
  {
    name: "英语输出训练",
    color: colors.orange,
    soft: colors.orangeSoft,
    progress: 76,
    due: "07/30",
    phase: "主题演讲",
    next: "录制 3 分钟项目汇报，复盘语速",
    risk: "口语素材复用率偏高",
    category: "学习项目"
  }
];

const tasks = [
  { time: "09:00-10:30", title: "CRM 客户详情页错误态设计", project: projects[0], p: "P0", dur: "90m", state: "进行中" },
  { time: "10:45-11:30", title: "整理 Q3 渠道转化漏斗数据", project: projects[1], p: "P1", dur: "45m", state: "待开始" },
  { time: "13:30-14:20", title: "Rust lifetimes 章节笔记", project: projects[2], p: "P2", dur: "50m", state: "待开始" },
  { time: "15:00-16:00", title: "CRM 后端搜索字段对齐会", project: projects[0], p: "P1", dur: "60m", state: "待确认" },
  { time: "19:30-20:10", title: "英语 3 分钟项目汇报录制", project: projects[3], p: "P3", dur: "40m", state: "待开始" }
];

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function tag(x, y, text, fill, stroke, color, w) {
  const width = w || Math.max(40, text.length * 8 + 20);
  return `<g><rect x="${x}" y="${y}" width="${width}" height="24" rx="6" fill="${fill}" stroke="${stroke || fill}"/><text x="${x + 10}" y="${y + 16}" class="tag" fill="${color}">${esc(text)}</text></g>`;
}

function text(x, y, s, cls = "body", fill = colors.text, extra = "") {
  return `<text x="${x}" y="${y}" class="${cls}" fill="${fill}" ${extra}>${esc(s)}</text>`;
}

function rect(x, y, w, h, fill = colors.surface, stroke = colors.border, rx = 8, extra = "") {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" ${extra}/>`;
}

function line(x1, y1, x2, y2, color = colors.border) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="1"/>`;
}

function progress(x, y, w, pct, color) {
  return `<g><rect x="${x}" y="${y}" width="${w}" height="7" rx="3.5" fill="#EDF0F4"/><rect x="${x}" y="${y}" width="${Math.round(w * pct / 100)}" height="7" rx="3.5" fill="${color}"/></g>`;
}

function pTag(x, y, p) {
  const map = {
    P0: [colors.redSoft, "#FECACA", colors.red],
    P1: [colors.amberSoft, "#FDE68A", colors.amber],
    P2: [colors.blueSoft, "#BFDBFE", colors.blue],
    P3: [colors.grayTag, colors.border2, colors.muted]
  };
  const c = map[p] || map.P3;
  return tag(x, y, p, c[0], c[1], c[2], 38);
}

function icon(x, y, kind, color = "#64748B") {
  const c = color;
  if (kind === "dash") return `<g stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"><rect x="${x}" y="${y}" width="15" height="15" rx="3"/><path d="M${x+4} ${y+5}h7M${x+4} ${y+9}h7"/></g>`;
  if (kind === "board") return `<g stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"><rect x="${x}" y="${y}" width="15" height="15" rx="3"/><path d="M${x+5} ${y}v15M${x+10} ${y}v15"/></g>`;
  if (kind === "today") return `<g stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"><rect x="${x}" y="${y+1}" width="15" height="14" rx="3"/><path d="M${x+4} ${y-1}v4M${x+11} ${y-1}v4M${x+4} ${y+7}h7"/></g>`;
  if (kind === "review") return `<g stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M${x+2} ${y+8}l4 4 8-9"/><path d="M${x+2} ${y+15}h13"/></g>`;
  if (kind === "auto") return `<g stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"><circle cx="${x+7.5}" cy="${y+7.5}" r="5.5"/><path d="M${x+7.5} ${y+1}v3M${x+7.5} ${y+11}v3M${x+1} ${y+7.5}h3M${x+11} ${y+7.5}h3"/></g>`;
  return `<g stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M${x+8} ${y+1}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>`;
}

function sidebar(x, y, active) {
  const nav = [
    ["Dashboard", "dash"],
    ["项目看板", "board"],
    ["今日待办", "today"],
    ["每日回顾", "review"],
    ["自动化设置", "auto"],
    ["AI 助手", "ai"]
  ];
  let s = `<g>`;
  s += rect(x, y, SIDEBAR, H, "#FFFFFF", colors.border, 0);
  s += `<rect x="${x}" y="${y}" width="4" height="${H}" fill="#111827"/>`;
  s += `<g transform="translate(${x + 24},${y + 24})"><rect width="34" height="34" rx="8" fill="#111827"/><path d="M10 18h14M17 11v14" stroke="#fff" stroke-width="2" stroke-linecap="round"/><text x="46" y="14" class="brand" fill="${colors.text}">PlanOS</text><text x="46" y="31" class="caption" fill="${colors.muted}">Project driven day</text></g>`;
  s += `<g transform="translate(${x + 14},${y + 102})">`;
  nav.forEach((n, i) => {
    const yy = i * 44;
    const is = n[0] === active;
    s += `<g transform="translate(0,${yy})">`;
    if (is) s += `<rect x="0" y="0" width="${SIDEBAR - 28}" height="36" rx="7" fill="#EEF2FF" stroke="#DDE7FF"/>`;
    s += icon(14, 10, n[1], is ? colors.blue : "#6B7280");
    s += text(42, 24, n[0], is ? "nav active" : "nav", is ? "#1E3A8A" : "#4B5563");
    s += `</g>`;
  });
  s += `</g>`;
  s += `<g transform="translate(${x + 20},${y + 760})">`;
  s += rect(0, 0, SIDEBAR - 40, 144, "#F8FAFC", "#E2E8F0", 8);
  s += text(16, 28, "今日计划状态", "smallTitle");
  s += text(16, 56, "5 个任务 · 4h45m", "body", colors.text);
  s += progress(16, 74, SIDEBAR - 72, 72, colors.blue);
  s += text(16, 108, "自动生成 09:00", "caption", colors.muted);
  s += tag(122, 92, "需确认", colors.amberSoft, "#FDE68A", colors.amber, 66);
  s += `</g></g>`;
  return s;
}

function topbar(x, y, title, status = "今日计划已生成") {
  const sx = x + SIDEBAR;
  let s = `<g>`;
  s += rect(sx, y, W - SIDEBAR, TOPBAR, "#FFFFFF", colors.border, 0);
  s += text(sx + 32, y + 31, title, "screenTitle");
  s += text(sx + 32, y + 53, "2026年6月30日 周二 · 09:24", "caption", colors.muted);
  s += tag(sx + 814, y + 24, status, colors.greenSoft, "#BBF7D0", colors.green, 122);
  s += rect(sx + 966, y + 18, 178, 36, "#111827", "#111827", 7);
  s += `<path d="M${sx+986} ${y+36}h12M${sx+992} ${y+30}v12" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`;
  s += text(sx + 1010, y + 42, "生成今日待办", "button", "#FFFFFF");
  s += `</g>`;
  return s;
}

function projectCard(x, y, w, p, compact = false) {
  let h = compact ? 156 : 178;
  let s = `<g>`;
  s += rect(x, y, w, h, colors.surface, colors.border, 8, `filter="url(#softShadow)"`);
  s += `<rect x="${x}" y="${y}" width="4" height="${h}" rx="2" fill="${p.color}"/>`;
  s += tag(x + 18, y + 16, p.category.replace("项目", ""), p.soft, p.color + "33", p.color, 54);
  s += text(x + 18, y + 59, p.name, "cardTitle");
  s += text(x + w - 56, y + 59, `${p.progress}%`, "smallTitle", p.color);
  s += progress(x + 18, y + 76, w - 36, p.progress, p.color);
  s += text(x + 18, y + 112, `截止 ${p.due}`, "caption", colors.muted);
  s += text(x + 118, y + 112, `阶段：${p.phase}`, "caption", colors.muted);
  s += text(x + 18, y + 139, `下一步：${p.next}`, "captionStrong", colors.text);
  if (!compact) {
    s += tag(x + 18, y + 150, `风险：${p.risk}`, "#FFF7ED", "#FED7AA", "#C2410C", w - 36);
  }
  s += `</g>`;
  return s;
}

function taskCard(x, y, w, task, focused = false) {
  let s = `<g>`;
  s += rect(x, y, w, 86, focused ? "#FCFCFD" : colors.surface, focused ? "#CBD5E1" : colors.border, 8, `filter="url(#softShadow)"`);
  s += `<rect x="${x}" y="${y}" width="4" height="86" rx="2" fill="${task.project.color}"/>`;
  s += text(x + 18, y + 26, task.time, "mono", colors.muted);
  s += text(x + 18, y + 53, task.title, "cardTitle");
  s += tag(x + 18, y + 61, task.project.name.split(" ")[0], task.project.soft, task.project.color + "44", task.project.color, 82);
  s += pTag(x + w - 148, y + 17, task.p);
  s += tag(x + w - 102, y + 17, task.dur, "#F8FAFC", "#E2E8F0", colors.muted, 48);
  s += tag(x + w - 102, y + 49, task.state, task.state === "进行中" ? colors.greenSoft : "#F8FAFC", task.state === "进行中" ? "#BBF7D0" : "#E2E8F0", task.state === "进行中" ? colors.green : colors.muted, 70);
  s += `</g>`;
  return s;
}

function aiPanel(x, y, w, h) {
  let s = `<g>`;
  s += rect(x, y, w, h, "#FFFFFF", "#D7DDEA", 8, `filter="url(#softShadow)"`);
  s += text(x + 20, y + 32, "AI 计划助手", "sectionTitle");
  s += tag(x + w - 128, y + 16, "基于项目进度", colors.purpleSoft, "#DDD6FE", colors.purple, 106);
  s += text(x + 20, y + 62, "建议把 P0 CRM 错误态安排在上午深度工作时段，并把数据清洗拆成 45 分钟块。", "body", colors.text);
  s += text(x + 20, y + 94, "推荐理由", "smallTitle");
  s += bullet(x + 22, y + 121, "Nimbus CRM 距截止日 12 天，风险仍未解除");
  s += bullet(x + 22, y + 148, "上午可用连续时间最长，适合处理高认知负荷任务");
  s += bullet(x + 22, y + 175, "学习项目保持低摩擦推进，不压缩晚间回顾");
  s += text(x + 20, y + 214, "可调整项", "smallTitle");
  s += tag(x + 20, y + 232, "延后英语练习", "#F8FAFC", "#E2E8F0", colors.muted, 94);
  s += tag(x + 122, y + 232, "压缩会议缓冲", "#F8FAFC", "#E2E8F0", colors.muted, 102);
  s += tag(x + 232, y + 232, "保留午后学习", "#F8FAFC", "#E2E8F0", colors.muted, 102);
  s += `</g>`;
  return s;
}

function bullet(x, y, s) {
  return `<g><circle cx="${x}" cy="${y - 5}" r="3" fill="${colors.blue}"/>${text(x + 14, y, s, "captionStrong", colors.text)}</g>`;
}

function screenFrame(x, y, name) {
  return `<g id="${esc(name)}" transform="translate(${x},${y})"><rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="${colors.bg}" stroke="#D8DEE8" filter="url(#screenShadow)"/>`;
}

function closeScreen() {
  return `</g>`;
}

function dashboard(x, y) {
  let s = screenFrame(x, y, "Dashboard 总览页");
  s += sidebar(0, 0, "Dashboard") + topbar(0, 0, "Dashboard 总览");
  const cx = SIDEBAR + 32;
  const cy = TOPBAR + 28;
  const contentW = W - SIDEBAR - 64;
  const statW = (contentW - 36) / 4;
  [
    ["今日计划", "5 个任务", "4h45m 预计专注"],
    ["项目健康度", "3 / 4 正常", "1 个风险待处理"],
    ["本周推进", "18.5h", "比上周 +12%"],
    ["自动化", "09:00 / 21:00", "需用户确认发布"]
  ].forEach((st, i) => {
    const xx = cx + i * (statW + 12);
    s += rect(xx, cy, statW, 92, colors.surface, colors.border, 8, `filter="url(#softShadow)"`);
    s += text(xx + 16, cy + 28, st[0], "caption", colors.muted);
    s += text(xx + 16, cy + 58, st[1], "stat");
    s += text(xx + 16, cy + 78, st[2], "caption", colors.muted);
  });
  const boardX = cx;
  const boardY = cy + 120;
  const boardW = 676;
  const todoX = boardX + boardW + 24;
  const todoW = contentW - boardW - 24;
  s += text(boardX, boardY - 10, "项目看板", "sectionTitle");
  s += text(todoX, boardY - 10, "今日待办时间轴", "sectionTitle");
  s += rect(boardX, boardY + 6, boardW, 636, "#FFFFFF", colors.border, 8);
  s += rect(todoX, boardY + 6, todoW, 636, "#FFFFFF", colors.border, 8);
  s += tag(boardX + 20, boardY + 24, "工作项目", "#F8FAFC", "#E2E8F0", colors.text, 78);
  s += tag(boardX + 348, boardY + 24, "学习项目", "#F8FAFC", "#E2E8F0", colors.text, 78);
  s += projectCard(boardX + 20, boardY + 64, 308, projects[0], true);
  s += projectCard(boardX + 20, boardY + 236, 308, projects[1], true);
  s += projectCard(boardX + 348, boardY + 64, 308, projects[2], true);
  s += projectCard(boardX + 348, boardY + 236, 308, projects[3], true);
  s += aiPanel(boardX + 20, boardY + 424, boardW - 40, 188);
  s += `<g transform="translate(${todoX + 24},${boardY + 32})">`;
  tasks.slice(0, 5).forEach((t, i) => {
    const yy = i * 104;
    s += `<circle cx="8" cy="${yy + 44}" r="5" fill="${t.project.color}"/><line x1="8" y1="${yy + 52}" x2="8" y2="${yy + 104}" stroke="#D8DEE8"/>`;
    s += taskCard(28, yy, todoW - 76, t, i === 0);
  });
  s += `</g>`;
  return s + closeScreen();
}

function projectBoard(x, y) {
  let s = screenFrame(x, y, "项目看板页");
  s += sidebar(0, 0, "项目看板") + topbar(0, 0, "项目看板", "4 个活跃项目");
  const cx = SIDEBAR + 32;
  const cy = TOPBAR + 30;
  s += text(cx, cy + 4, "长期项目按工作/学习分组，下一步任务会进入每日计划候选池。", "body", colors.muted);
  s += rect(cx + 878, cy - 24, 128, 36, "#FFFFFF", colors.border, 7);
  s += text(cx + 904, cy - 1, "筛选：活跃", "buttonDark", colors.text);
  s += rect(cx + 1018, cy - 24, 118, 36, "#111827", "#111827", 7);
  s += text(cx + 1040, cy - 1, "新建项目", "button", "#FFFFFF");
  const colW = 552;
  const y0 = cy + 36;
  [["工作项目", 0, [projects[0], projects[1]]], ["学习项目", 1, [projects[2], projects[3]]]].forEach(([label, idx, list]) => {
    const xx = cx + idx * (colW + 28);
    s += rect(xx, y0, colW, 780, "#F9FAFB", "#E2E8F0", 8);
    s += text(xx + 20, y0 + 34, label, "sectionTitle");
    s += tag(xx + colW - 82, y0 + 18, `${list.length} 项`, "#FFFFFF", colors.border, colors.muted, 56);
    list.forEach((p, i) => {
      s += projectCard(xx + 20, y0 + 62 + i * 204, colW - 40, p, false);
    });
    s += rect(xx + 20, y0 + 498, colW - 40, 238, "#FFFFFF", "#E5E7EB", 8);
    s += text(xx + 40, y0 + 532, idx === 0 ? "自动生成规则" : "学习节奏规则", "smallTitle");
    s += bullet(xx + 42, y0 + 566, idx === 0 ? "P0 风险任务优先进入上午 90 分钟块" : "学习任务默认安排在午后或晚间低压时段");
    s += bullet(xx + 42, y0 + 596, idx === 0 ? "截止日前 7 天自动提高优先级" : "连续两天未完成会触发轻量补偿任务");
    s += bullet(xx + 42, y0 + 626, "每张项目卡可手动锁定下一步任务");
  });
  return s + closeScreen();
}

function todayTimeline(x, y) {
  let s = screenFrame(x, y, "今日待办时间轴页");
  s += sidebar(0, 0, "今日待办") + topbar(0, 0, "今日待办", "待发布 · 需确认");
  const cx = SIDEBAR + 32;
  const cy = TOPBAR + 28;
  s += rect(cx, cy, 316, 796, "#FFFFFF", colors.border, 8, `filter="url(#softShadow)"`);
  s += text(cx + 20, cy + 34, "计划摘要", "sectionTitle");
  s += text(cx + 20, cy + 68, "根据 4 个项目的下一步任务生成，优先保障高风险工作项目。", "body", colors.muted);
  s += progress(cx + 20, cy + 108, 276, 72, colors.blue);
  s += text(cx + 20, cy + 144, "4h45m 预计专注 · 1 个 P0 · 2 个 P1", "captionStrong");
  [["P0", "必须今天推进", colors.redSoft, "#FECACA", colors.red], ["P1", "高优先级", colors.amberSoft, "#FDE68A", colors.amber], ["P2", "稳定推进", colors.blueSoft, "#BFDBFE", colors.blue], ["P3", "可弹性安排", colors.grayTag, colors.border2, colors.muted]].forEach((r, i) => {
    s += tag(cx + 20, cy + 184 + i * 38, r[0], r[2], r[3], r[4], 42);
    s += text(cx + 76, cy + 201 + i * 38, r[1], "captionStrong", colors.text);
  });
  s += aiPanel(cx + 20, cy + 374, 276, 360);
  const tx = cx + 340;
  s += rect(tx, cy, 800, 796, "#FFFFFF", colors.border, 8, `filter="url(#softShadow)"`);
  s += text(tx + 24, cy + 36, "时间轴", "sectionTitle");
  s += text(tx + 650, cy + 36, "09:00 - 21:00", "mono", colors.muted);
  tasks.forEach((t, i) => {
    const yy = cy + 72 + i * 132;
    s += text(tx + 24, yy + 32, t.time.split("-")[0], "mono", colors.muted);
    s += line(tx + 86, yy + 28, tx + 86, yy + 116, "#D9DEE7");
    s += `<circle cx="${tx + 86}" cy="${yy + 34}" r="6" fill="${t.project.color}"/>`;
    s += taskCard(tx + 112, yy, 648, t, i === 0);
  });
  return s + closeScreen();
}

function aiModal(x, y) {
  let s = screenFrame(x, y, "AI 生成今日计划弹窗");
  s += sidebar(0, 0, "AI 助手") + topbar(0, 0, "AI 计划助手", "生成草稿中");
  const cx = SIDEBAR + 32;
  const cy = TOPBAR + 28;
  s += rect(cx, cy, W - SIDEBAR - 64, 796, "#FFFFFF", colors.border, 8);
  s += projectCard(cx + 24, cy + 70, 340, projects[0], true);
  s += projectCard(cx + 24, cy + 248, 340, projects[1], true);
  s += taskCard(cx + 396, cy + 80, 700, tasks[0], true);
  s += taskCard(cx + 396, cy + 188, 700, tasks[1], false);
  s += taskCard(cx + 396, cy + 296, 700, tasks[2], false);
  s += `<rect x="${cx}" y="${cy}" width="${W - SIDEBAR - 64}" height="796" rx="8" fill="#0F172A" opacity="0.34"/>`;
  const mx = cx + 246;
  const my = cy + 86;
  s += rect(mx, my, 702, 620, "#FFFFFF", "#D9DEE7", 8, `filter="url(#modalShadow)"`);
  s += text(mx + 28, my + 42, "AI 生成今日计划", "modalTitle");
  s += text(mx + 28, my + 72, "基于项目进度、截止日期、风险提示和你的可用时间生成。", "body", colors.muted);
  s += tag(mx + 552, my + 30, "建议草稿", colors.purpleSoft, "#DDD6FE", colors.purple, 92);
  s += rect(mx + 28, my + 104, 646, 128, "#F8FAFC", "#E2E8F0", 8);
  s += text(mx + 48, my + 136, "推荐安排", "smallTitle");
  s += text(mx + 48, my + 168, "09:00-10:30 处理 CRM P0 错误态；10:45-11:30 清洗 Q3 数据；晚间保留英语输出训练。", "body", colors.text);
  s += text(mx + 48, my + 202, "生成后状态：待用户确认发布", "captionStrong", colors.amber);
  s += text(mx + 28, my + 270, "推荐理由", "sectionTitle");
  s += bullet(mx + 32, my + 304, "CRM 项目进度 68%，但风险来自搜索字段不稳定，上午推进可降低阻塞");
  s += bullet(mx + 32, my + 334, "Q3 复盘离截止还有 5 天，先完成漏斗数据可释放后续图表制作");
  s += bullet(mx + 32, my + 364, "学习项目维持连续性，不抢占工作高峰时段");
  s += text(mx + 28, my + 420, "可调整项", "sectionTitle");
  [["深度工作块", "90 分钟", 0], ["会议缓冲", "15 分钟", 1], ["学习任务", "晚间保留", 2]].forEach((r, i) => {
    const xx = mx + 28 + i * 214;
    s += rect(xx, my + 444, 194, 76, "#FFFFFF", colors.border, 8);
    s += text(xx + 14, my + 472, r[0], "caption", colors.muted);
    s += text(xx + 14, my + 502, r[1], "smallTitle");
  });
  s += rect(mx + 396, my + 554, 112, 38, "#FFFFFF", colors.border, 7);
  s += text(mx + 428, my + 579, "取消", "buttonDark", colors.text);
  s += rect(mx + 520, my + 554, 154, 38, "#111827", "#111827", 7);
  s += text(mx + 548, my + 579, "确认并发布", "button", "#FFFFFF");
  return s + closeScreen();
}

function automation(x, y) {
  let s = screenFrame(x, y, "自动化设置页");
  s += sidebar(0, 0, "自动化设置") + topbar(0, 0, "自动化设置", "自动化已启用");
  const cx = SIDEBAR + 32;
  const cy = TOPBAR + 28;
  s += rect(cx, cy, 720, 760, "#FFFFFF", colors.border, 8, `filter="url(#softShadow)"`);
  s += text(cx + 28, cy + 42, "每日自动化", "sectionTitle");
  s += text(cx + 28, cy + 72, "设置每天何时生成计划、何时提醒回顾，以及发布前是否需要确认。", "body", colors.muted);
  [
    ["每日计划生成时间", "09:00", "从项目下一步任务中生成今日时间轴"],
    ["每日回顾时间", "21:00", "汇总完成、延期和明日建议"],
    ["AI 自动生成", "已启用", "开启后系统会基于项目进度生成计划"],
    ["用户确认后发布", "需要确认", "避免自动计划直接写入今日看板"]
  ].forEach((row, i) => {
    const yy = cy + 118 + i * 122;
    s += line(cx + 28, yy - 24, cx + 692, yy - 24);
    s += text(cx + 28, yy + 4, row[0], "smallTitle");
    s += text(cx + 28, yy + 30, row[2], "caption", colors.muted);
    if (i < 2) {
      s += rect(cx + 522, yy - 12, 132, 42, "#F9FAFB", "#D1D5DB", 7);
      s += text(cx + 560, yy + 15, row[1], "mono", colors.text);
    } else {
      const on = true;
      s += `<rect x="${cx + 566}" y="${yy - 7}" width="58" height="30" rx="15" fill="${on ? colors.blue : "#CBD5E1"}"/><circle cx="${cx + 609}" cy="${yy + 8}" r="12" fill="#FFFFFF"/>`;
      s += text(cx + 628, yy + 14, row[1], "captionStrong", colors.text);
    }
  });
  s += rect(cx + 760, cy, 380, 760, "#FFFFFF", colors.border, 8, `filter="url(#softShadow)"`);
  s += text(cx + 784, cy + 42, "运行预览", "sectionTitle");
  s += text(cx + 784, cy + 74, "明天的自动流程", "caption", colors.muted);
  [["09:00", "生成今日待办草稿"], ["09:05", "等待用户确认发布"], ["12:00", "检查 P0 是否开始"], ["21:00", "弹出每日回顾"], ["21:10", "生成 AI 明日建议"]].forEach((r, i) => {
    const yy = cy + 124 + i * 86;
    s += text(cx + 784, yy + 4, r[0], "mono", colors.muted);
    s += `<circle cx="${cx + 860}" cy="${yy}" r="5" fill="${i < 2 ? colors.blue : colors.green}"/>`;
    if (i < 4) s += line(cx + 860, yy + 8, cx + 860, yy + 72, "#D9DEE7");
    s += rect(cx + 882, yy - 24, 224, 52, "#F8FAFC", "#E2E8F0", 7);
    s += text(cx + 898, yy + 7, r[1], "captionStrong", colors.text);
  });
  s += rect(cx + 784, cy + 612, 322, 96, colors.blueSoft, "#BFDBFE", 8);
  s += text(cx + 804, cy + 644, "建议", "smallTitle", "#1E3A8A");
  s += text(cx + 804, cy + 674, "开启确认发布适合高频工具，能让 AI 自动化保持可控。", "body", "#1E3A8A");
  return s + closeScreen();
}

function review(x, y) {
  let s = screenFrame(x, y, "每日回顾页");
  s += sidebar(0, 0, "每日回顾") + topbar(0, 0, "每日回顾", "等待 21:00 回顾");
  const cx = SIDEBAR + 32;
  const cy = TOPBAR + 28;
  const leftW = 546;
  s += rect(cx, cy, leftW, 360, "#FFFFFF", colors.border, 8, `filter="url(#softShadow)"`);
  s += text(cx + 24, cy + 38, "完成任务", "sectionTitle");
  tasks.slice(0, 3).forEach((t, i) => {
    const yy = cy + 76 + i * 82;
    s += `<circle cx="${cx + 34}" cy="${yy + 23}" r="9" fill="${colors.greenSoft}" stroke="#86EFAC"/><path d="M${cx+29} ${yy+23}l4 4 8-9" stroke="${colors.green}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
    s += text(cx + 58, yy + 18, t.title, "captionStrong", colors.text);
    s += text(cx + 58, yy + 42, `${t.time} · ${t.project.name}`, "caption", colors.muted);
  });
  s += rect(cx, cy + 386, leftW, 374, "#FFFFFF", colors.border, 8, `filter="url(#softShadow)"`);
  s += text(cx + 24, cy + 424, "延期任务", "sectionTitle");
  tasks.slice(3).forEach((t, i) => {
    const yy = cy + 462 + i * 92;
    s += `<circle cx="${cx + 34}" cy="${yy + 24}" r="9" fill="${colors.amberSoft}" stroke="#FDE68A"/><path d="M${cx+34} ${yy+18}v7l5 3" stroke="${colors.amber}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
    s += text(cx + 58, yy + 18, t.title, "captionStrong", colors.text);
    s += text(cx + 58, yy + 42, `${t.time} · 建议改排明天上午`, "caption", colors.muted);
    s += pTag(cx + 438, yy + 7, t.p);
  });
  const rx = cx + leftW + 24;
  s += rect(rx, cy, 570, 360, "#FFFFFF", colors.border, 8, `filter="url(#softShadow)"`);
  s += text(rx + 24, cy + 38, "今日总结", "sectionTitle");
  s += rect(rx + 24, cy + 70, 522, 244, "#F9FAFB", "#E2E8F0", 7);
  s += text(rx + 44, cy + 108, "今天优先推进了 CRM 错误态设计，上午专注度较高；Q3 数据清洗完成了渠道字段对齐。下午会议占用比预期多，导致英语输出训练延期。", "body", colors.text);
  s += text(rx + 44, cy + 250, "能量评分：7/10 · 明日建议保留一个无会议深度工作块。", "captionStrong", colors.text);
  s += rect(rx, cy + 386, 570, 374, "#FFFFFF", colors.border, 8, `filter="url(#softShadow)"`);
  s += text(rx + 24, cy + 424, "AI 明日建议", "sectionTitle");
  s += bullet(rx + 28, cy + 462, "把 CRM 字段对齐后的开发实现设为 P0，安排 09:00-10:30");
  s += bullet(rx + 28, cy + 500, "Q3 复盘进入图表初稿阶段，预计 60 分钟");
  s += bullet(rx + 28, cy + 538, "英语输出训练只保留 30 分钟，避免补偿性排程过载");
  s += rect(rx + 24, cy + 594, 522, 96, colors.greenSoft, "#BBF7D0", 8);
  s += text(rx + 44, cy + 626, "明日自动生成条件", "smallTitle", "#065F46");
  s += text(rx + 44, cy + 656, "若 09:00 前无手动计划，AI 将按以上建议生成草稿并等待确认。", "body", "#065F46");
  return s + closeScreen();
}

const totalW = M * 2 + W * 3 + GAP_X * 2;
const totalH = M * 2 + H * 2 + GAP_Y;
let svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">\n`;
svg += `<defs>
  <filter id="softShadow" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0F172A" flood-opacity="0.08"/></filter>
  <filter id="screenShadow" x="-5%" y="-5%" width="110%" height="120%"><feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#0F172A" flood-opacity="0.12"/></filter>
  <filter id="modalShadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="18" stdDeviation="24" flood-color="#0F172A" flood-opacity="0.22"/></filter>
  <style>
    text { font-family: Inter, "Microsoft YaHei", "PingFang SC", Arial, sans-serif; letter-spacing: 0; }
    .brand { font-size: 16px; font-weight: 700; }
    .screenTitle { font-size: 18px; font-weight: 700; }
    .sectionTitle { font-size: 17px; font-weight: 700; }
    .modalTitle { font-size: 24px; font-weight: 760; }
    .cardTitle { font-size: 15px; font-weight: 700; }
    .smallTitle { font-size: 14px; font-weight: 700; }
    .stat { font-size: 24px; font-weight: 760; }
    .body { font-size: 13px; font-weight: 400; }
    .caption { font-size: 12px; font-weight: 400; }
    .captionStrong { font-size: 12px; font-weight: 650; }
    .tag { font-size: 11px; font-weight: 700; }
    .nav { font-size: 13px; font-weight: 600; }
    .nav.active { font-weight: 760; }
    .button { font-size: 13px; font-weight: 700; }
    .buttonDark { font-size: 13px; font-weight: 700; }
    .mono { font-size: 12px; font-family: "SFMono-Regular", Consolas, monospace; font-weight: 650; }
  </style>
</defs>`;
svg += `<rect width="${totalW}" height="${totalH}" fill="${colors.canvas}"/>`;
svg += text(M, 26, "个人项目管理与时间管理工具 Web App UI · 6 key screens", "smallTitle", colors.text);
svg += dashboard(M, M);
svg += projectBoard(M + W + GAP_X, M);
svg += todayTimeline(M + (W + GAP_X) * 2, M);
svg += aiModal(M, M + H + GAP_Y);
svg += automation(M + W + GAP_X, M + H + GAP_Y);
svg += review(M + (W + GAP_X) * 2, M + H + GAP_Y);
svg += `\n</svg>\n`;

fs.writeFileSync(OUT, svg, "utf8");
console.log(OUT);
