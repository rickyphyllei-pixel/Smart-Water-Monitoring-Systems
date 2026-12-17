const $ = id => document.getElementById(id);
const tanks = [{ id: "TANK-MAIN", name: "Main Tank", lvl: 84, cap: 10000 }, { id: "TANK-NORTH", name: "North Tank", lvl: 76, cap: 6000 }, { id: "TANK-SOUTH", name: "South Tank", lvl: 72, cap: 6000 }, { id: "TANK-SURGE", name: "Surge Tank", lvl: 68, cap: 3000 }];
const pipes = [{ id: "PIPE-NS", name: "North Supply Pipe", psi: 62, flow: 42, from: "TANK-NORTH", to: "TANK-MAIN" }, { id: "PIPE-SS", name: "South Supply Pipe", psi: 60, flow: 38, from: "TANK-SOUTH", to: "TANK-MAIN" }, { id: "PIPE-XO", name: "Crossover Pipe", psi: 55, flow: 20, from: "TANK-NORTH", to: "TANK-SOUTH" }, { id: "PIPE-MO", name: "Main Outlet Pipe", psi: 58, flow: 65, from: "TANK-MAIN", to: "OUT" }, { id: "PIPE-SO", name: "Surge Outlet Pipe", psi: 52, flow: 15, from: "TANK-SURGE", to: "OUT" }];
const base = { tanks: JSON.parse(JSON.stringify(tanks)), pipes: JSON.parse(JSON.stringify(pipes)) };
tanks.forEach((t, i) => { t.psi = [48, 44, 43, 40][i]; t.flow = [65, 42, 38, 15][i]; t.loss = 0; t.leak = null; t.upd = new Date() });
pipes.forEach(p => { p.loss = 0; p.leak = null; p.upd = new Date() });
const base2 = { tl: tanks.map(t => t.loss) };
const ago = h => new Date(Date.now() - h * 36e5);
let alerts = [{ id: "AL-003", asset: "Main Outlet Pipe", aid: "PIPE-MO", type: "Pipeline", loc: "Pipe section", sev: "Minor", rate: 3.5, drop: 4, status: "resolved", at: ago(20), res: ago(19.6) }, { id: "AL-002", asset: "South Tank", aid: "TANK-SOUTH", type: "Tank", loc: "Tank body", sev: "Moderate", rate: 9.5, drop: 0, status: "resolved", at: ago(52), res: ago(51.4) }, { id: "AL-001", asset: "North Supply Pipe", aid: "PIPE-NS", type: "Pipeline", loc: "Pipe section", sev: "Major", rate: 20, drop: 24, status: "resolved", at: ago(75), res: ago(74.5) }], aid = 4, hist = [];
const daily = [4, 6, 3, 8, 5, 7, .3], weekly = [210, 185, 240, 160, 198, 172, 140];
const T = d => d.toLocaleTimeString();
let mode = "in";
function authMode(m) { mode = m; $("nm").style.display = m === "up" ? "block" : "none"; $("tabIn").className = "act" + (m === "in" ? "" : " gray"); $("tabUp").className = "act" + (m === "up" ? "" : " gray"); $("goBtn").textContent = m === "in" ? "Login" : "Create account"; err.textContent = "" }
async function submitAuth() {
    const e = $("em").value.trim().toLowerCase(), pw = p.value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { err.textContent = "Enter a valid email."; return }
    if (mode === "up" && pw.length < 8) { err.textContent = "Password must be at least 8 characters."; return }
    const r = await api(mode === "up" ? "/api/register" : "/api/login", { email: e, password: pw, name: $("nm").value });
    if (r === null) {
        if (mode === "up") { err.textContent = "Registering needs the server. Run: python ."; return }
        if (e === "demo@smartwater.com" && pw === "demo123") { $("login").style.display = "none", askNotif(); return }
        err.textContent = "Server not running. Offline demo login: demo@smartwater.com / demo123"; return
    }
    if (r.ok) { $("login").style.display = "none", askNotif(); } else err.textContent = r.error || "Invalid email or password."
}
document.querySelectorAll("nav button").forEach(b => b.onclick = () => { document.querySelectorAll("nav button").forEach(x => x.classList.remove("on")); b.classList.add("on"); document.querySelectorAll(".sec").forEach(s => s.classList.toggle("on", s.id === b.dataset.s)); render() });
const asset = (type, id) => (type === "tank" ? tanks : pipes).find(a => a.id === id);
function fillAssets() { const l = cat.value === "tank" ? tanks : pipes; asset_ = l; $("asset").innerHTML = l.map(a => `<option value="${a.id}">${a.name}</option>`).join("") }
let asset_ = tanks;
function rate(v) { rs.value = v; rv.textContent = v }
function sev(r) { return r >= 20 ? "Major" : r >= 9.5 ? "Moderate" : "Minor" }
function startLeak() {
    const type = cat.value, a = asset(type, $("asset").value), r = +rs.value; if (a.leak) return;
    a.leak = { rate: r, at: new Date(), alert: aid }; a.loss = r; a.upd = new Date();
    if (type === "pipe") { a.psi = Math.max(10, Math.round(base.pipes.find(x => x.id === a.id).psi - r * 1.2)); a.flow = Math.max(2, Math.round(base.pipes.find(x => x.id === a.id).flow - r)); }
    alerts.unshift({ id: "AL-" + String(aid++).padStart(3, "0"), asset: a.name, aid: a.id, type: type === "tank" ? "Tank" : "Pipeline", loc: type === "tank" ? "Tank body" : "Pipe section", sev: sev(r), rate: r, drop: type === "pipe" ? base.pipes.find(x => x.id === a.id).psi - a.psi : 0, status: "active", at: new Date(), res: null });
    hist.push(a.id); notify(alerts[0]); api("/api/leaks/start", { type, id: a.id, rate: r }); render()
}
function stopLeak() {
    const a = asset(cat.value, $("asset").value); if (!a.leak) return; api("/api/leaks/stop", { id: a.id }); const al = alerts.find(x => x.aid === a.id && x.status !== "resolved"); if (al) { al.status = "resolved"; al.res = new Date() }
    a.leak = null; a.loss = 0; if (cat.value === "pipe") { const b = base.pipes.find(x => x.id === a.id); a.psi = b.psi; a.flow = b.flow } else a.loss = 0; a.upd = new Date(); render()
}
function resetSim() { api("/api/reset", {}); tanks.forEach((t, i) => { t.lvl = base.tanks[i].lvl; t.leak = null; t.loss = base2.tl[i] }); pipes.forEach((p, i) => { Object.assign(p, { psi: base.pipes[i].psi, flow: base.pipes[i].flow, loss: 0, leak: null }) }); alerts.forEach(a => { if (a.status !== "resolved") { a.status = "resolved"; a.res = new Date() } }); render() }
function ack(i) { api("/api/alerts/ack", { id: alerts[i].id.replace("AL-", "") }); alerts[i].status = "ack"; render() }
function cond(a) { return a.leak ? (a.leak.rate >= 20 ? "Critical" : "Leaking") : "Normal" }
function col(a) { return a.leak ? (a.leak.rate >= 20 ? "bad" : "warn") : "ok" }
function lc(a) { return a.leak ? (a.leak.rate >= 20 ? "var(--bad)" : "var(--warn)") : "var(--ok)" }
function renderHero() {
    const tl = tanks.filter(t => t.leak).length, pl = pipes.filter(p => p.leak).length, n = tl + pl, loss = tanks.reduce((s, t) => s + t.loss, 0) + pipes.reduce((s, p) => s + p.loss, 0), dem = pipes.filter(p => p.to === "OUT").reduce((a, p) => a + p.flow, 0), need = base.pipes.filter(p => p.to === "OUT").reduce((a, p) => a + p.flow, 0), pct = Math.round(dem / need * 100);
    $("hLeaks").textContent = n; $("hLeaks").className = "kv " + (n ? "bad" : "ok"); $("hLoss").textContent = loss.toFixed(1); $("hDem").textContent = pct + "%"; $("hDem").style.color = pct < 100 ? "var(--warn)" : "var(--ok)"; $("hPill").textContent = n ? n + (n > 1 ? " active leaks" : " active leak") : "All clear"; $("hPill").className = "pill " + (n ? "bad" : "ok")
}
function renderStats() {
    renderHero(); const tl = tanks.filter(t => t.leak).length, pl = pipes.filter(p => p.leak).length, act = alerts.filter(a => a.status === "active").length;
    const loss = tanks.reduce((s, t) => s + t.loss, 0) + pipes.reduce((s, p) => s + p.loss, 0);
    const items = [["Monitored assets", 9], ["Water tanks", 4], ["Pipelines", 5], ["Tank leaks", tl, tl ? "bad" : "ok"], ["Pipeline leaks", pl, pl ? "bad" : "ok"], ["Active leaks", tl + pl, tl + pl ? "bad" : "ok"], ["Active alerts", act, act ? "bad" : "ok"], ["Water loss L/min", loss.toFixed(1), loss > 1 ? "warn" : "ok"], ["System health", tl + pl ? "Degraded" : "Healthy", tl + pl ? "bad" : "ok"]];
    $("stats").innerHTML = items.map(statCard).join("")
}
function chart(el, d) { const m = Math.max(...d, 1); el.innerHTML = d.map((v, i) => `<rect x="${14 + i * 40}" y="${95 - v / m * 80}" width="26" height="${v / m * 80}" rx="4" fill="${i === d.length - 1 ? "#2f9bff" : "#1b3f7a"}"/><text x="${27 + i * 40}" y="108" font-size="9" fill="#8aa4c8" text-anchor="middle">${v}</text>`).join("") }
function renderOv() {
    $("ov").innerHTML = "<tr><th>Asset</th><th>Type</th><th>Status</th></tr>" + [...tanks.map(t => [t, "Tank"]), ...pipes.map(p => [p, "Pipeline"])].map(([a, ty]) => `<tr><td>${a.name}</td><td>${ty}</td><td class="${col(a)}">${cond(a)}</td></tr>`).join("");
    const r = alerts.slice(0, 4); $("recent").innerHTML = r.length ? r.map(a => `<div style="margin-bottom:6px"><b class="${a.sev === "Major" ? "bad" : "warn"}">${a.sev}</b> ${a.type} leak: ${a.asset} (${a.rate} L/min) <span class="mu">${T(a.at)}</span></div>`).join("") : "No alerts yet."
}
function renderTanks() { $("tankGrid").innerHTML = tanks.map(t => `<div class="card tank ${t.leak ? "leak" : ""}" onclick="tankInfo('${t.id}')"><b>${t.name}</b><div class="mu">${t.id}</div><div class="bar"><div class="fill" style="height:${t.lvl}%"></div></div><div class="big">${t.lvl.toFixed(1)}%</div><div class="${col(t)}">${t.leak ? "LEAK · " + t.leak.rate + " L/min" : "No leak"}</div></div>`).join("") }
function tankInfo(id) { const t = asset("tank", id); $("tankDetail").innerHTML = `<h2>${t.name} (${t.id})</h2>Capacity ${t.cap} L · Volume ${Math.round(t.cap * t.lvl / 100)} L · Pressure ${t.psi} PSI · Flow ${t.flow} L/min · Loss ${t.loss.toFixed(2)} L/min<br>Condition: <b class="${col(t)}">${cond(t)}</b> · Updated ${T(t.upd)}` }
function renderPipes() { $("pipeTbl").innerHTML = "<tr><th>Pipeline</th><th>ID</th><th>PSI</th><th>Flow L/min</th><th>Loss L/min</th><th>Condition</th><th>Leak</th></tr>" + pipes.map(p => `<tr style="cursor:pointer" onclick="pipeInfo('${p.id}')"><td>${p.name}</td><td>${p.id}</td><td>${p.psi}</td><td>${p.flow}</td><td>${p.loss.toFixed(1)}</td><td class="${col(p)}">${cond(p)}</td><td>${p.leak ? "Detected" : "None"}</td></tr>`).join("") }
function pipeInfo(id) { const p = asset("pipe", id); $("pipeDetail").innerHTML = `<h2>${p.name}</h2>Pressure ${p.psi} PSI · Flow ${p.flow} L/min · Loss ${p.loss.toFixed(1)} L/min<br>Severity: ${p.leak ? sev(p.leak.rate) : "None"} · Status: <b class="${col(p)}">${p.leak ? "Active leak" : "Normal"}</b> · Detected: ${p.leak ? p.leak.at.toLocaleString() : "—"}` }
const PATHS = {
    "PIPE-NS": { d: [[140, 100], [235, 100], [235, 180], [330, 180]], lab: [187, 86, "middle"], mk: [235, 140] },
    "PIPE-SS": { d: [[140, 290], [235, 290], [235, 200], [330, 200]], lab: [187, 308, "middle"], mk: [235, 245] },
    "PIPE-XO": { d: [[100, 130], [100, 260]], lab: [112, 192, "start"], mk: [100, 160] },
    "PIPE-MO": { d: [[410, 180], [690, 180]], lab: [550, 164, "middle"], mk: [450, 180] },
    "PIPE-SO": { d: [[410, 340], [550, 340], [550, 210], [690, 210]], lab: [480, 358, "middle"], mk: [550, 275] }
};
const pos = { "TANK-NORTH": [60, 70], "TANK-SOUTH": [60, 260], "TANK-MAIN": [330, 165], "TANK-SURGE": [330, 310] };
function renderNet() {
    let s = "";
    pipes.forEach(p => {
        const P = PATHS[p.id], c = lc(p), pts = P.d.map(q => q.join(",")).join(" ");
        s += `<g style="cursor:pointer" onclick="netInfo('pipe','${p.id}')"><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="9" stroke-linejoin="round" opacity=".3"/><polyline class="flow" points="${pts}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>${p.leak ? `<circle class="leakp" cx="${P.mk[0]}" cy="${P.mk[1]}" r="12" fill="var(--bad)"/><text x="${P.mk[0]}" y="${P.mk[1] + 4}" text-anchor="middle" font-size="12" fill="#fff">!</text><circle class="d" cx="${P.mk[0] - 4}" cy="${P.mk[1] + 12}" r="3" fill="#9bd0ff"/><circle class="d" cx="${P.mk[0] + 4}" cy="${P.mk[1] + 12}" r="3" fill="#9bd0ff" style="animation-delay:.5s"/>` : ""}<text x="${P.lab[0]}" y="${P.lab[1]}" text-anchor="${P.lab[2]}" font-size="10.5" fill="#e8f1ff">${p.name}</text><text x="${P.lab[0]}" y="${P.lab[1] + 12}" text-anchor="${P.lab[2]}" font-size="10.5" fill="#8aa4c8">${p.psi} PSI</text></g>`
    });
    tanks.forEach(t => { const [x, y] = pos[t.id]; s += `<g style="cursor:pointer" onclick="netInfo('tank','${t.id}')"><rect x="${x}" y="${y}" width="80" height="60" rx="10" fill="#071733" stroke="${t.leak ? "var(--bad)" : "#2f9bff"}" stroke-width="2.5"/><svg x="${x + 3}" y="${y + 3}" width="74" height="54"><rect class="w" y="${54 * (1 - t.lvl / 100)}" width="74" height="${54 * t.lvl / 100 + 6}" fill="#2f9bff" opacity=".4"/></svg><text x="${x + 40}" y="${y + 18}" text-anchor="middle" font-size="10.5" fill="#fff" stroke="#071733" stroke-width="2.5" paint-order="stroke">${t.name}</text><text x="${x + 40}" y="${y + 38}" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" stroke="#071733" stroke-width="2.5" paint-order="stroke">${t.lvl.toFixed(0)}%</text>${t.leak ? `<text x="${x + 40}" y="${y + 54}" text-anchor="middle" font-size="9" font-weight="700" fill="var(--bad)" stroke="#071733" stroke-width="2" paint-order="stroke">TANK LEAK</text>` : ""}</g>` });
    const od = pipes.filter(p => p.to === "OUT"), dem = od.reduce((a, p) => a + p.flow, 0), need = base.pipes.filter(p => p.to === "OUT").reduce((a, p) => a + p.flow, 0), pct = Math.round(dem / need * 100);
    s += `<g style="cursor:pointer" onclick="$('netDetail').innerHTML='<h2>Consumers <span class=pill>Demand</span></h2>Receives '+${dem}+' of '+${need}+' L/min needed ('+${pct}+'% of demand met) through the Main and Surge outlet pipes.'"><rect x="690" y="150" width="64" height="90" rx="10" fill="#071733" stroke="#2f9bff" stroke-width="2.5"/><path d="M700 200h44M706 190v18M722 190v18M738 190v18" stroke="#2f9bff" stroke-width="2" fill="none"/><text x="722" y="170" text-anchor="middle" font-size="11" fill="#e8f1ff">Consumers</text><text x="722" y="224" text-anchor="middle" font-size="16" font-weight="700" fill="${pct < 100 ? '#f59e0b' : '#2f9bff'}">${pct}%</text><text x="722" y="236" text-anchor="middle" font-size="10" fill="#8aa4c8">${dem} L/min</text></g>`;
    $("netsvg").innerHTML = s; $("dashNet").innerHTML = s
}
function netInfo(ty, id) { const a = asset(ty, id); $("netDetail").innerHTML = `<h2>${a.name} <span class="pill ${col(a)}">${ty === "tank" ? "Tank" : "Pipeline"}</span></h2>Pressure ${a.psi} PSI · Flow ${a.flow} L/min · Loss ${a.loss.toFixed(1)} L/min<br>Severity: ${a.leak ? sev(a.leak.rate) : "None"} · Status: ${a.leak ? "Leaking" : "Normal"} · Detected: ${a.leak ? a.leak.at.toLocaleString() : "—"}` }
function renderAlerts() {
    const f = $("flt").value; const l = alerts.filter(a => f === "all" || a.status === f || a.type === f);
    $("alTbl").innerHTML = "<tr><th>ID</th><th>Asset</th><th>Type</th><th>Location</th><th>Severity</th><th>Loss</th><th>Pressure drop</th><th>Status</th><th>Detected</th><th>Resolved</th><th></th></tr>" + (l.length ? l.map(a => `<tr><td>${a.id}</td><td>${a.asset}</td><td>${a.type}</td><td>${a.loc}</td><td>${a.sev}</td><td>${a.rate} L/min</td><td>${a.drop} PSI</td><td>${a.status}</td><td>${a.at.toLocaleString()}</td><td>${a.res ? a.res.toLocaleString() : "—"}</td><td>${a.status === "active" ? `<button class="act gray" onclick="ack(${alerts.indexOf(a)})">Acknowledge</button>` : ""}</td></tr>`).join("") : "<tr><td colspan=11 class='mu'>No alerts match. Start a leak in the simulator.</td></tr>")
}
function renderMon() {
    const bar = (l, v, max, c, u) => `<div style="margin-bottom:8px"><div class="mu">${l}: ${v}${u}</div><div style="height:8px;background:var(--line);border-radius:4px"><div style="height:8px;width:${Math.min(100, v / max * 100)}%;background:${c};border-radius:4px"></div></div></div>`;
    $("lv").innerHTML = tanks.map(t => bar(t.name, t.lvl.toFixed(1), 100, lc(t), "%")).join("");
    $("pf").innerHTML = pipes.map(p => bar(p.name + " pressure", p.psi, 80, lc(p), " PSI") + bar(p.name + " flow", p.flow, 80, "var(--teal)", " L/min")).join("");
    const ev = []; alerts.forEach(a => { ev.push([a.at, `<b class="${a.sev === "Major" ? "bad" : "warn"}">${a.sev}</b> ${a.type.toLowerCase()} leak started on ${a.asset} (${a.rate} L/min)`]); if (a.res) ev.push([a.res, `<b class="ok">Resolved</b> ${a.asset} leak`]) });
    ev.sort((x, y) => y[0] - x[0]); $("act").innerHTML = ev.slice(0, 7).map(e => `<div style="margin-bottom:5px">${e[1]} <span class="mu">${e[0].toLocaleString()}</span></div>`).join("")
}
const WK = [["Monday", 109500, 108400, 430], ["Tuesday", 112000, 111200, 410], ["Wednesday", 110600, 109800, 450], ["Thursday", 114300, 113500, 520], ["Friday", 119700, 118900, 480], ["Saturday", 126000, 125300, 390], ["Sunday", 122400, 121700, 360]];
const HW = [2, 1.5, 1.2, 1.2, 1.5, 3, 6, 8, 7, 5, 4.5, 4.5, 5, 4.5, 4, 4, 4.5, 5.5, 7, 7.5, 6.5, 5, 3.5, 2.5];
const fd = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
function wkInfo() { const d = new Date(), wd = (d.getDay() + 6) % 7, mon = new Date(d); mon.setDate(d.getDate() - wd); return { wd, mon: fd(mon), today: fd(d), rows: WK.map((r, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return [r[0], fd(x), r[1], r[2], r[3], r[1] - r[2] - r[3]] }) } }
function dayRows() { const { wd, rows } = wkInfo(), t = rows[wd], h = new Date().getHours(), HI = HW.map((_, i) => 1 + .25 * Math.sin(i / 24 * 6.283)), sw = HW.reduce((a, b) => a + b), si = HI.reduce((a, b) => a + b), out = []; for (let i = 0; i <= h; i++) { const inn = Math.round(t[2] * HI[i] / si), used = Math.round(t[3] * HW[i] / sw), lost = Math.round(t[4] / 24); out.push([String(i).padStart(2, "0") + ":00", inn, used, lost, inn - used - lost]) } return out }
function csv(rows) { return rows.map(r => r.map(v => /[",\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(",")).join("\r\n") }
async function saveCsv(name, rows) {
    const text = csv(rows);
    try { if (window.claude && claude.use) { const d = await claude.use("downloads"); if (d) { await d.save({ filename: name, data: text }); return } } } catch (e) { if (e && e.code === "declined") return }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; document.body.appendChild(a); a.click(); a.remove()
}
function dlWeek() { const i = wkInfo(), s = (k) => i.rows.reduce((a, r) => a + r[k], 0); saveCsv("weekly-water-record-" + i.mon + ".csv", [["Day", "Date", "Water in (L)", "Water used (L)", "Water lost (L)", "Stored in tanks (L)"], ...i.rows, ["Total", "", s(2), s(3), s(4), s(5)]]) }
function dlDay() { const i = wkInfo(), d = dayRows(), s = k => d.reduce((a, r) => a + r[k], 0); saveCsv("daily-water-record-" + i.today + ".csv", [["Hour", "Water in (L)", "Water used (L)", "Water lost (L)", "Stored in tanks (L)"], ...d, ["Total so far", s(1), s(2), s(3), s(4)]]) }
function renderReports() {
    const w = wkInfo().rows, d = dayRows(), sum = (a, i) => a.reduce((s, r) => s + r[i], 0), f = n => n.toLocaleString(), th = a => "<tr>" + a.map(x => "<th>" + x + "</th>").join("") + "</tr>", tr = r => "<tr>" + r.map((x, i) => "<td>" + (typeof x === "number" ? f(x) : x) + "</td>").join("") + "</tr>";
    $("rptTiles").innerHTML = [["Today: water in (L)", sum(d, 1)], ["Today: water used (L)", sum(d, 2)], ["Today: water lost (L)", sum(d, 3)], ["Week: water in (L)", sum(w, 2)], ["Week: water used (L)", sum(w, 3)], ["Week: water lost (L)", sum(w, 4)]].map(t => `<div class="card"><div class="mu">${t[0]}</div><div class="big">${f(t[1])}</div></div>`).join("");
    $("rptChart").innerHTML = w.map((r, i) => { const x = 24 + i * 56, hi = r[2] / 130000 * 110, hu = r[3] / 130000 * 110; return `<rect x="${x}" y="${125 - hi}" width="16" height="${hi}" rx="3" fill="#2f9bff"/><rect x="${x + 18}" y="${125 - hu}" width="16" height="${hu}" rx="3" fill="#f59e0b"/><text x="${x + 17}" y="140" font-size="10" fill="#8aa4c8" text-anchor="middle">${r[0].slice(0, 3)}</text>` }).join("") + `<rect x="24" y="148" width="8" height="8" fill="#2f9bff"/><text x="36" y="156" font-size="9" fill="#8aa4c8">Water in</text><rect x="100" y="148" width="8" height="8" fill="#f59e0b"/><text x="112" y="156" font-size="9" fill="#8aa4c8">Water used</text>`;
    $("rptWeek").innerHTML = th(["Day", "Date", "Water in (L)", "Water used (L)", "Water lost (L)", "Stored in tanks (L)"]) + w.map(tr).join("") + tr(["Total", "", sum(w, 2), sum(w, 3), sum(w, 4), sum(w, 5)]);
    $("rptDay").innerHTML = th(["Hour", "Water in (L)", "Water used (L)", "Water lost (L)", "Stored in tanks (L)"]) + d.map(tr).join("") + tr(["Total so far", sum(d, 1), sum(d, 2), sum(d, 3), sum(d, 4)])
}

function render() { renderDash(); renderReports(); renderTanks(); renderPipes(); renderNet(); renderAlerts() }
function tick() {
    tanks.forEach(t => { const out = t.loss; t.lvl = Math.max(0, t.lvl - out / t.cap * 100 * 3); if (t.leak) t.upd = new Date() });
    pipes.forEach(p => { if (p.leak && p.from !== "OUT") { const t = asset("tank", p.from); if (t && !t.leak) t.lvl = Math.max(0, t.lvl - p.loss / t.cap * 100 * 3) } });
    if (!tick.n) tick.n = 0; tick.n++; if (tick.n % 2 === 0) { tanks.forEach(t => { if (!t.leak && t.loss <= .1 && t.lvl < base.tanks.find(b => b.id === t.id).lvl) t.lvl += .02 }) }
    renderDash(); renderTanks(); renderNet(); renderPipes()
}
function demo() { resetSim();[["pipe", "PIPE-NS", 9.5], ["tank", "TANK-SOUTH", 20], ["pipe", "PIPE-MO", 3.5]].forEach(([c, id, r], i) => { const go = f => () => { cat.value = c; fillAssets(); $("asset").value = id; rate(r); f() }; setTimeout(go(startLeak), i * 5000); setTimeout(go(stopLeak), i * 5000 + 4000) }) }
const fmt = n => Math.round(n).toLocaleString();
let rng = "1D";
function setR(r, b) { rng = r; b.parentNode.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); renderTrend() }
function go(s) { document.querySelector('nav button[data-s="' + s + '"]').click() }
function line(el, v, lab) {
    if (v.length < 2) { v = [v[0], v[0]]; lab = [lab[0], lab[0]] }
    const W = 400, H = 170, px = 34, py = 20, m = Math.max(...v, 1) * 1.1, n = v.length, X = i => px + i * (W - px - 10) / (n - 1), Y = x => H - py - x / m * (H - py - 14), pts = v.map((x, i) => X(i) + "," + Y(x)).join(" "), at = f => Math.round((n - 1) * f);
    el.innerHTML = `<polygon points="${X(0)},${H - py} ${pts} ${X(n - 1)},${H - py}" fill="#2f9bff" opacity=".18"/><polyline points="${pts}" fill="none" stroke="#2f9bff" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${X(n - 1)}" cy="${Y(v[n - 1])}" r="4" fill="#e8f1ff"/>` + [0, .5, 1].map(f => `<text x="${X(at(f))}" y="${H - 4}" font-size="10" fill="#8aa4c8" text-anchor="${f === 0 ? "start" : f === 1 ? "end" : "middle"}">${lab[at(f)]}</text><text x="2" y="${Y(m / 1.1 * f) + 3}" font-size="9" fill="#8aa4c8">${Math.round(m / 1.1 * f / 1000)}k</text>`).join("")
}
function renderTrend() {
    let v, l;
    if (rng === "1D") { const d = dayRows(); v = d.map(r => r[2]); l = d.map(r => r[0]) }
    else if (rng === "1W") { v = WK.map(r => r[2]); l = WK.map(r => r[0].slice(0, 3)) }
    else { v = Array.from({ length: 30 }, (_, i) => Math.round(112000 + 9000 * Math.sin(i / 4.2) + 3000 * Math.cos(i * 1.7))); l = v.map((_, i) => "Day " + (i + 1)) }
    line($("trend"), v, l)
}
function renderDash() {
    const n = tanks.filter(t => t.leak).length + pipes.filter(p => p.leak).length, cap = tanks.reduce((s, t) => s + t.cap, 0), cur = tanks.reduce((s, t) => s + t.cap * t.lvl / 100, 0), avg = cur / cap * 100, psi = Math.round(pipes.reduce((s, p) => s + p.psi, 0) / pipes.length), loss = tanks.reduce((s, t) => s + t.loss, 0) + pipes.reduce((s, p) => s + p.loss, 0), d = dayRows(), w = WK.map(r => r[2]), mx = Math.max(...w), mn = Math.min(...w), act = alerts.filter(a => a.status === "active").length;
    $("kTank").textContent = avg.toFixed(0) + "%"; $("kBar").style.width = avg + "%"; $("kFill").style.height = avg + "%";
    $("kPsi").textContent = psi + " PSI"; $("kPsiN").textContent = psi < 50 ? "Below normal range" : "Normal range"; $("kPsiN").className = "mu " + (psi < 50 ? "warn" : "ok");
    $("kLeak").textContent = n ? "Leak detected" : "No leak"; $("kLeak").className = "kb " + (n ? "bad" : ""); $("kLeakN").textContent = n ? n + " active, " + loss.toFixed(1) + " L/min" : "All good"; $("kLeakN").className = "mu " + (n ? "bad" : "ok"); $("kLeakCard").className = "card kp" + (n ? " lk" : "");
    $("kUse").textContent = fmt(d.reduce((s, r) => s + r[2], 0)) + " L";
    $("kSpark").innerHTML = `<polyline points="${w.map((x, i) => i * 20 + "," + (26 - (x - mn) / (mx - mn) * 22)).join(" ")}" fill="none" stroke="#2f9bff" stroke-width="2"/>`;
    $("rRing").style.strokeDashoffset = 314 * (1 - avg / 100); $("rPct").textContent = avg.toFixed(0) + "%"; $("rCap").textContent = fmt(cap) + " L"; $("rCur").textContent = fmt(cur) + " L"; $("rLoss").textContent = loss.toFixed(1) + " L/min";
    $("lLost").textContent = fmt(d.reduce((s, r) => s + r[3], 0)) + " L";
    $("dAl").innerHTML = alerts.slice(0, 3).map(a => `<div class="al"><i class="dt ${a.status === "resolved" ? "g" : "r"}"></i><div><b>${a.type} leak, ${a.asset}</b><div class="mu">${a.rate} L/min, ${a.sev}, ${a.at.toLocaleTimeString()}${a.status === "resolved" ? ", resolved" : ""}</div></div></div>`).join("") || '<div class="mu">No alerts</div>';
    $("nb").textContent = act || ""; $("nb").style.display = act ? "inline-block" : "none"; renderTrend()
}
function toast(a) { const t = document.createElement("div"); t.className = "toast"; t.innerHTML = `<b>Leak detected</b><div>${a.asset}: ${a.rate} L/min (${a.sev})</div><div class="mu">${a.type} leak, ${new Date().toLocaleTimeString()}</div><button onclick="go('alerts');this.parentNode.remove()">View alert</button><button class="x" onclick="this.parentNode.remove()">Dismiss</button>`; $("toasts").appendChild(t); setTimeout(() => t.remove(), 12000) }
function notify(a) {
    toast(a); try { const c = new AudioContext(), o = c.createOscillator(); o.frequency.value = 880; o.connect(c.destination); o.start(); setTimeout(() => o.stop(), 180) } catch (e) { }
    try { if (window.Notification && Notification.permission === "granted") new Notification("Leak detected: " + a.asset, { body: a.rate + " L/min, " + a.sev + " " + a.type.toLowerCase() + " leak" }) } catch (e) { }
}
async function enableNotif() { try { const r = await Notification.requestPermission(); $("qaN").textContent = r === "granted" ? "Notifications on" : "Notifications blocked" } catch (e) { $("qaN").textContent = "Not supported here" } }
setInterval(() => { $("clk").textContent = new Date().toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) }, 1000);

/* ---- original-style dashboard, one Assets page, selectable network, graphs, leak alarm ---- */
let extraLoss = 0, selN = null, alarmT = null, AC = null;
function renderHero() { }
function renderStats() {
    const tl = tanks.filter(t => t.leak).length, pl = pipes.filter(p => p.leak).length, act = alerts.filter(a => a.status === "active").length, loss = tanks.reduce((s, t) => s + t.loss, 0) + pipes.reduce((s, p) => s + p.loss, 0);
    const items = [["Total monitored assets", tanks.length + pipes.length], ["Total water tanks", tanks.length], ["Total pipelines", pipes.length], ["Active tank leaks", tl, tl ? "bad" : "ok"], ["Active pipeline leaks", pl, pl ? "bad" : "ok"], ["Total active leaks", tl + pl, tl + pl ? "bad" : "ok"], ["Active alerts", act, act ? "bad" : "ok"], ["Total water loss (L/min)", loss > 0 ? +loss.toFixed(1) : 0, loss >= 9.5 ? "bad" : loss > 0 ? "warn" : "ok"], ["System health", tl + pl ? "Degraded" : "Healthy", tl + pl ? "bad" : "ok"]];
    $("stats").innerHTML = items.map(statCard).join("")
}
function renderOv() { $("ov").innerHTML = "<tr><th>Asset</th><th>Type</th><th>Status</th></tr>" + [...tanks.map(t => [t, "Tank"]), ...pipes.map(p => [p, "Pipeline"])].map(([a, ty]) => `<tr><td>${a.name}</td><td>${ty}</td><td class="${col(a)}">${cond(a)}</td></tr>`).join("") }
function lineChart(el, S, lab, W, H, leg, hi) {
    el.setAttribute("viewBox", "0 0 " + W + " " + H);
    const px = 52, py = 30, top = leg ? 30 : 16, m = Math.max(...S.flatMap(s => s.v), 1) * 1.12, n = lab.length, X = i => px + i * (W - px - 18) / (n - 1), Y = v => H - py - v / m * (H - py - top), f = v => v >= 10000 ? Math.round(v / 1000) + "K" : v >= 1000 ? (v / 1000).toFixed(1) + "K" : Math.round(v); let s = "";
    for (let k = 0; k <= 4; k++) { const v = m / 1.12 * k / 4; s += `<line x1="${px}" x2="${W - 14}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2e3b46"/><text x="${px - 8}" y="${Y(v) + 3}" text-anchor="end" font-size="10" fill="#98a6b1">${f(v)}</text>` }
    S.forEach((r, j) => {
        const pts = r.v.map((v, i) => X(i) + "," + Y(v)).join(" ");
        if (j === 0) s += `<polygon points="${X(0)},${H - py} ${pts} ${X(n - 1)},${H - py}" fill="${r.c}" opacity=".15"/>`;
        s += `<polyline points="${pts}" fill="none" stroke="${r.c}" stroke-width="2.5" stroke-linejoin="round"/>` + r.v.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="${hi === i ? 6 : 3.5}" fill="${hi === i ? "#fff" : r.c}" stroke="${r.c}" stroke-width="2"><title>${lab[i]}: ${Math.round(v).toLocaleString()} L</title></circle>` + (hi === i ? `<text x="${X(i)}" y="${Y(v) - 11}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${Math.round(v).toLocaleString()} L</text>` : "")).join("")
    });
    s += lab.map((l, i) => `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="${W > 500 ? 11 : 9}" fill="${hi === i ? "#fff" : "#98a6b1"}">${l}</text>`).join("");
    if (leg) s += S.map((r, j) => `<circle cx="${px + j * 110}" cy="12" r="5" fill="${r.c}"/><text x="${px + j * 110 + 10}" y="16" font-size="11" fill="#f1f4f6">${r.n}</text>`).join("");
    el.innerHTML = s
}
function dailyLoss() { const wd = wkInfo().wd, v = WK.map((r, i) => r[3] + (i === wd ? extraLoss : 0)); lineChart($("dLoss"), [{ v, c: "#ff6b5e", n: "Water lost" }], WK.map(r => r[0]), 460, 220, false, wd) }
function renderDash() { if (!document.querySelector("#stats .hv:hover")) renderStats(); renderMon(); dailyLoss(); const act = alerts.filter(a => a.status === "active").length; $("nb").textContent = act || ""; $("nb").style.display = act ? "inline-block" : "none" }
const _rr = renderReports;
renderReports = function () { _rr(); const w = wkInfo().rows; lineChart($("rptChart"), [{ v: w.map(r => r[2]), c: "#1fb5ac", n: "Water in" }, { v: w.map(r => r[3]), c: "#f2b632", n: "Water used" }], w.map(r => r[0]), 720, 300, true) };
const SEL = "#4da3ff";
function renderNet() {
    let s = "";
    pipes.forEach(p => {
        const P = PATHS[p.id], on = selN && selN[1] === p.id, c = on ? SEL : lc(p), pts = P.d.map(q => q.join(",")).join(" "), [lx, ly, an] = P.lab;
        s += `<g style="cursor:pointer" onclick="netInfo('pipe','${p.id}')"><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="${on ? 16 : 9}" stroke-linejoin="round" opacity=".3"/><polyline class="flow" points="${pts}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>${p.leak ? `<circle class="leakp" cx="${P.mk[0]}" cy="${P.mk[1]}" r="12" fill="var(--bad)"/><text x="${P.mk[0]}" y="${P.mk[1] + 4}" text-anchor="middle" font-size="12" fill="#fff">!</text><circle class="d" cx="${P.mk[0] - 4}" cy="${P.mk[1] + 12}" r="3" fill="#8fd3ff"/><circle class="d" cx="${P.mk[0] + 4}" cy="${P.mk[1] + 12}" r="3" fill="#8fd3ff" style="animation-delay:.5s"/>` : ""}<text x="${lx}" y="${ly}" text-anchor="${an}" font-size="10.5" fill="${on ? SEL : "#f1f4f6"}" font-weight="${on ? 700 : 400}">${p.name}</text><text x="${lx}" y="${ly + 12}" text-anchor="${an}" font-size="10.5" fill="#98a6b1">${p.psi} PSI</text></g>`
    });
    tanks.forEach(t => { const [x, y] = pos[t.id], on = selN && selN[1] === t.id; s += `<g style="cursor:pointer" onclick="netInfo('tank','${t.id}')"><rect x="${x}" y="${y}" width="80" height="60" rx="10" fill="${on ? "#17324d" : "#1f2830"}" stroke="${on ? SEL : t.leak ? "#ff6b5e" : "#1fb5ac"}" stroke-width="${on ? 4 : 2.5}"/><svg x="${x + 3}" y="${y + 3}" width="74" height="54"><rect class="w" y="${54 * (1 - t.lvl / 100)}" width="74" height="${54 * t.lvl / 100 + 6}" fill="${on ? SEL : "#1fb5ac"}" opacity=".45"/></svg><text x="${x + 40}" y="${y + 18}" text-anchor="middle" font-size="11" fill="#fff">${t.name}</text><text x="${x + 40}" y="${y + 40}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">${t.lvl.toFixed(0)}%</text>${t.leak ? `<text x="${x + 40}" y="${y + 54}" text-anchor="middle" font-size="9" font-weight="700" fill="#ff6b5e">TANK LEAK</text>` : ""}</g>` });
    const dem = pipes.filter(p => p.to === "OUT").reduce((a, p) => a + p.flow, 0), need = base.pipes.filter(p => p.to === "OUT").reduce((a, p) => a + p.flow, 0), pct = Math.round(dem / need * 100), oc = selN && selN[0] === "out";
    s += `<g style="cursor:pointer" onclick="netInfo('out','OUT')"><rect x="690" y="150" width="64" height="90" rx="10" fill="${oc ? "#17324d" : "#1f2830"}" stroke="${oc ? SEL : "#f2b632"}" stroke-width="${oc ? 4 : 2.5}"/><path d="M700 200h44M706 190v18M722 190v18M738 190v18" stroke="${oc ? SEL : "#f2b632"}" stroke-width="2" fill="none"/><text x="722" y="170" text-anchor="middle" font-size="11" fill="#fff">Consumers</text><text x="722" y="224" text-anchor="middle" font-size="16" font-weight="700" fill="${pct < 100 ? "#f2b632" : "#5fe0b0"}">${pct}%</text><text x="722" y="236" text-anchor="middle" font-size="10" fill="#98a6b1">${dem} L/min</text></g>`;
    $("netsvg").innerHTML = s; const b = $("netDetail");
    if (!selN) b.innerHTML = "Select a tank or pipe in the diagram. The one you select turns blue.";
    else if (selN[0] === "out") b.innerHTML = `<b>Consumers</b> receive ${dem} of ${need} L/min needed (${pct}% of demand met).`;
    else { const a = asset(selN[0], selN[1]); b.innerHTML = `<h2 style="color:${SEL}">${a.name} (${selN[0] === "tank" ? "Tank" : "Pipeline"})</h2>Pressure ${a.psi} PSI · Flow ${a.flow} L/min · Loss ${a.loss > 0 ? a.loss.toFixed(1) : 0} L/min<br>Severity: ${a.leak ? sev(a.leak.rate) : "None"} · Status: <b class="${col(a)}">${a.leak ? "Leaking" : "Normal"}</b> · Detected: ${a.leak ? a.leak.at.toLocaleString() : "-"}` }
}
function netInfo(ty, id) { selN = selN && selN[1] === id ? null : [ty, id]; renderNet() }
document.addEventListener("click", () => { try { AC = AC || new AudioContext(); AC.resume() } catch (e) { } }, { once: true });
function askNotif() { try { Notification.requestPermission() } catch (e) { } }
function alarm(on) {
    clearInterval(alarmT); alarmT = null; document.title = "Smart Water Monitoring System"; if (!on) return; let n = 0;
    const ring = () => {
        try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(); o.type = "square"; o.frequency.value = n % 2 ? 660 : 880; g.gain.value = .12; o.connect(g); g.connect(AC.destination); o.start(); setTimeout(() => o.stop(), 280) } catch (e) { }
        try { navigator.vibrate && navigator.vibrate([250, 120, 250]) } catch (e) { } document.title = n % 2 ? "LEAK DETECTED" : "Smart Water Monitoring System"; if (++n > 60) alarm(false)
    };
    ring(); alarmT = setInterval(ring, 500)
}
function toast(a) { const t = document.createElement("div"); t.className = "toast"; t.innerHTML = `<b>Leak detected</b><div>${a.asset}: ${a.rate} L/min (${a.sev})</div><div class="mu">${a.type} leak, ${new Date().toLocaleTimeString()}</div><button onclick="alarm(false);go('alerts');this.parentNode.remove()">View alert</button><button class="x" onclick="alarm(false);this.parentNode.remove()">Stop alarm</button>`; $("toasts").appendChild(t); setTimeout(() => t.remove(), 20000) }
function notify(a) { toast(a); alarm(true); try { if (window.Notification && Notification.permission === "granted") new Notification("Leak detected: " + a.asset, { body: a.rate + " L/min, " + a.sev + " " + a.type.toLowerCase() + " leak", requireInteraction: true, vibrate: [300, 150, 300] }) } catch (e) { } }
function render() { renderDash(); renderTanks(); renderPipes(); renderNet(); renderAlerts(); renderReports() }
function tick() {
    tanks.forEach(t => { t.lvl = Math.max(0, t.lvl - t.loss / t.cap * 100 * 3); if (t.leak) t.upd = new Date() });
    pipes.forEach(p => { if (p.leak && p.from !== "OUT") { const t = asset("tank", p.from); if (t && !t.leak) t.lvl = Math.max(0, t.lvl - p.loss / t.cap * 100 * 3) } });
    extraLoss += (tanks.reduce((s, t) => s + t.loss, 0) + pipes.reduce((s, p) => s + p.loss, 0)) * 3;
    if (!tick.n) tick.n = 0; tick.n++; if (tick.n % 2 === 0) tanks.forEach(t => { const b = base.tanks.find(x => x.id === t.id); if (!t.leak && t.lvl < b.lvl) t.lvl += .02 });
    if (alarmT && !alerts.some(a => a.status === "active")) alarm(false);
    renderDash(); renderTanks(); renderNet(); renderPipes()
}

/* ---- hover card on monitored assets, and highlighted selection on the Assets page ---- */
function statCard(i) {
    const pop = i[0] === "Total monitored assets" ? `<div class="pop"><div class="pg"><div><div class="mu">Tanks (${tanks.length})</div>${tanks.map(t => `<div class="pr"><i class="dot ${t.leak ? "r" : ""}"></i>${t.name}<span>${t.lvl.toFixed(0)}%</span></div>`).join("")}</div><div><div class="mu">Pipelines (${pipes.length})</div>${pipes.map(p => `<div class="pr"><i class="dot ${p.leak ? "r" : ""}"></i>${p.name}<span>${p.psi} PSI</span></div>`).join("")}</div></div></div>` : "";
    return `<div class="card${pop ? " hv" : ""}"${pop ? ' tabindex="0"' : ""}><div class="mu">${i[0]}</div><div class="big ${i[2] || ""}">${i[1]}</div>${pop}</div>`
}
let selT = null, selP = null;
function renderTanks() {
    $("tankGrid").innerHTML = tanks.map(t => `<div class="card tank ${t.leak ? "leak" : ""} ${selT === t.id ? "sel" : ""}" onclick="tankInfo('${t.id}')"><b>${t.name}</b>${t.custom ? ' <span class="pill ok">Added</span>' : ""}${selT === t.id ? ' <span class="pill" style="color:#4da3ff">Selected</span>' : ""}<div class="mu">${t.id}</div><div class="bar"><div class="fill" style="height:${t.lvl}%"></div></div><div class="big">${t.lvl.toFixed(1)}%</div><div class="${col(t)}">${t.leak ? "LEAK · " + t.leak.rate + " L/min" : "No leak"}</div></div>`).join("");
    const b = $("tankDetail"); if (!selT) { b.innerHTML = "Select a tank for details."; return } const t = asset("tank", selT);
    b.innerHTML = `<h2 style="color:#4da3ff">${t.name} (${t.id})</h2>Capacity ${t.cap.toLocaleString()} L · Volume ${Math.round(t.cap * t.lvl / 100).toLocaleString()} L · Pressure ${t.psi} PSI · Flow ${t.flow} L/min · Loss ${t.loss > 0 ? t.loss.toFixed(1) : 0} L/min<br>Condition: <b class="${col(t)}">${cond(t)}</b> · Updated ${T(t.upd)}`
}
function tankInfo(id) { selT = selT === id ? null : id; renderTanks() }
function renderPipes() {
    $("pipeTbl").innerHTML = "<tr><th>Pipeline</th><th>ID</th><th>PSI</th><th>Flow L/min</th><th>Loss L/min</th><th>Condition</th><th>Leak</th></tr>" + pipes.map(p => `<tr class="${selP === p.id ? "sel" : ""}" style="cursor:pointer" onclick="pipeInfo('${p.id}')"><td>${p.name}</td><td>${p.id}</td><td>${p.psi}</td><td>${p.flow}</td><td>${p.loss > 0 ? p.loss.toFixed(1) : 0}</td><td class="${col(p)}">${cond(p)}</td><td>${p.leak ? "Detected" : "None"}</td></tr>`).join("");
    const b = $("pipeDetail"); if (!selP) { b.innerHTML = "Select a pipeline row for details."; return } const p = asset("pipe", selP);
    b.innerHTML = `<h2 style="color:#4da3ff">${p.name} (${p.id})</h2>Pressure ${p.psi} PSI · Flow ${p.flow} L/min · Loss ${p.loss > 0 ? p.loss.toFixed(1) : 0} L/min<br>Severity: ${p.leak ? sev(p.leak.rate) : "None"} · Status: <b class="${col(p)}">${p.leak ? "Active leak" : "Normal"}</b> · Detected: ${p.leak ? p.leak.at.toLocaleString() : "-"}`
}
function pipeInfo(id) { selP = selP === id ? null : id; renderPipes() }

/* ---- dashboard keeps only the recent leakage activities list ---- */
function renderMon() {
    const ev = []; alerts.forEach(a => { ev.push([a.at, `<b class="${a.sev === "Major" ? "bad" : "warn"}">${a.sev}</b> ${a.type.toLowerCase()} leak started on ${a.asset} (${a.rate} L/min)`]); if (a.res) ev.push([a.res, `<b class="ok">Resolved</b> ${a.asset} leak`]) });
    ev.sort((x, y) => y[0] - x[0]); $("act").innerHTML = ev.slice(0, 8).map(e => `<div style="margin-bottom:6px">${e[1]} <span class="mu">${e[0].toLocaleString()}</span></div>`).join("") || '<div class="mu">No leaks recorded yet.</div>'
}

/* ---- locations, add / remove tanks and pipelines, local accounts ---- */
const LOC = { "TANK-MAIN": "Main Plant", "TANK-NORTH": "North Block", "TANK-SOUTH": "South Block", "TANK-SURGE": "Pump House", "PIPE-NS": "North Block to Main Plant", "PIPE-SS": "South Block to Main Plant", "PIPE-XO": "North Block to South Block", "PIPE-MO": "Main Plant to Consumers", "PIPE-SO": "Pump House to Consumers" };
[...tanks, ...pipes].forEach(a => a.loc = LOC[a.id]);
function showForm(t) {
    $("fTank").style.display = t === "tank" ? "block" : "none"; $("fPipe").style.display = t === "pipe" ? "block" : "none";
    if (t === "pipe") { const o = tanks.map(a => `<option value="${a.id}">${a.name}</option>`).join(""); $("plFrom").innerHTML = o; $("plTo").innerHTML = o + '<option value="OUT">Consumers</option>'; $("plTo").value = "OUT" }
}
function slug(n, p) { const b = p + "-" + n.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 14); let id = b, i = 2; while ([...tanks, ...pipes].some(a => a.id === id)) id = b + "-" + i++; return id }
function saveAssets() { try { localStorage.setItem("wms_assets", JSON.stringify({ tanks: tanks.filter(t => t.custom), pipes: pipes.filter(p => p.custom) })) } catch (e) { } }
function srvAsset(a, k) { return { id: a.id, name: a.name, type: k === "tank" ? "Tank" : "Pipeline", psi: a.psi, flow: a.flow, level: a.lvl || 0, capacity: a.cap || 0, location: a.loc, from: a.from, to: a.to } }
function registerAsset(k, a, quiet) {
    (k === "tank" ? tanks : pipes).push(a); (k === "tank" ? base.tanks : base.pipes).push(JSON.parse(JSON.stringify(a))); if (k === "tank") { base2.tl.push(0); pos[a.id] = a.xy }
    if (!quiet) { saveAssets(); api("/api/assets", srvAsset(a, k)) }
}
function syncAssets() { tanks.filter(t => t.custom).forEach(t => api("/api/assets", srvAsset(t, "tank"))); pipes.filter(p => p.custom).forEach(p => api("/api/assets", srvAsset(p, "pipe"))) }
function dupName(n) { return [...tanks, ...pipes].some(a => a.name.toLowerCase() === n.toLowerCase()) }
function addTank() {
    const g = i => $(i).value.trim(), n = g("tnName"), loc = g("tnLoc"), cap = +g("tnCap"), lvl = +g("tnLvl"), psi = +g("tnPsi"), flow = +g("tnFlow"), e = $("fTankErr");
    if (!n || !loc) { e.textContent = "Enter a name and a location."; return } if (dupName(n)) { e.textContent = "An asset with that name already exists."; return }
    if (!(cap > 0) || !(lvl >= 0 && lvl <= 100) || !(psi >= 0) || !(flow >= 0)) { e.textContent = "Check the numbers: capacity above 0 and level from 0 to 100."; return }
    const k = tanks.filter(t => t.custom).length; registerAsset("tank", { id: slug(n, "TANK"), name: n, loc, cap, lvl, psi, flow, loss: 0, leak: null, upd: new Date(), custom: true, xy: [20 + (k % 6) * 120, 410 + Math.floor(k / 6) * 90] });
    e.textContent = "";["tnName", "tnLoc"].forEach(i => $(i).value = ""); showForm(""); render()
}
function addPipe() {
    const g = i => $(i).value.trim(), n = g("plName"), loc = g("plLoc"), psi = +g("plPsi"), flow = +g("plFlow"), from = $("plFrom").value, to = $("plTo").value, e = $("fPipeErr");
    if (!n || !loc) { e.textContent = "Enter a name and a location."; return } if (dupName(n)) { e.textContent = "An asset with that name already exists."; return }
    if (!from || from === to) { e.textContent = "Choose two different ends for the pipeline."; return } if (!(psi >= 0) || !(flow >= 0)) { e.textContent = "Check the numbers."; return }
    registerAsset("pipe", { id: slug(n, "PIPE"), name: n, loc, psi, flow, from, to, loss: 0, leak: null, upd: new Date(), custom: true });
    e.textContent = "";["plName", "plLoc"].forEach(i => $(i).value = ""); showForm(""); render()
}
function removeAsset(k, id) {
    const L = k === "tank" ? tanks : pipes, a = L.find(x => x.id === id), m = $(k === "tank" ? "tankDetail" : "pipeDetail");
    if (a.leak) { m.innerHTML += `<div class="bad">Stop the leak on ${a.name} before removing it.</div>`; return }
    if (k === "tank" && pipes.some(p => p.from === id || p.to === id)) { m.innerHTML += `<div class="bad">Remove the pipelines connected to ${a.name} first.</div>`; return }
    const i = L.indexOf(a); L.splice(i, 1); (k === "tank" ? base.tanks : base.pipes).splice(i, 1); if (k === "tank") { base2.tl.splice(i, 1); delete pos[id]; selT = null } else { delete PATHS[id]; selP = null }
    if (selN && selN[1] === id) selN = null; saveAssets(); api("/api/assets/delete", { id }); render()
}
const rmBtn = (k, a) => a.custom ? `<br><button class="act red" onclick="removeAsset('${k}','${a.id}')">Remove this ${k === "tank" ? "tank" : "pipeline"}</button>` : "";
function renderTanks() {
    $("tankGrid").innerHTML = tanks.map(t => `<div class="card tank ${t.leak ? "leak" : ""} ${selT === t.id ? "sel" : ""}" onclick="tankInfo('${t.id}')"><b>${t.name}</b>${selT === t.id ? ' <span class="pill" style="color:#4da3ff">Selected</span>' : ""}<div class="mu">${t.id}</div><div class="mu">${t.loc || ""}</div><div class="bar"><div class="fill" style="height:${t.lvl}%"></div></div><div class="big">${t.lvl.toFixed(1)}%</div><div class="${col(t)}">${t.leak ? "LEAK · " + t.leak.rate + " L/min" : "No leak"}</div></div>`).join("");
    const b = $("tankDetail"); if (!selT) { b.innerHTML = "Select a tank for details."; return } const t = asset("tank", selT);
    b.innerHTML = `<h2 style="color:#4da3ff">${t.name} (${t.id})</h2>Location: ${t.loc || "-"} · Capacity ${t.cap.toLocaleString()} L · Volume ${Math.round(t.cap * t.lvl / 100).toLocaleString()} L · Pressure ${t.psi} PSI · Flow ${t.flow} L/min · Loss ${t.loss > 0 ? t.loss.toFixed(1) : 0} L/min<br>Condition: <b class="${col(t)}">${cond(t)}</b> · Updated ${T(t.upd)}${rmBtn("tank", t)}`
}
function renderPipes() {
    $("pipeTbl").innerHTML = "<tr><th>Pipeline</th><th>ID</th><th>Location</th><th>PSI</th><th>Flow L/min</th><th>Loss L/min</th><th>Condition</th><th>Leak</th></tr>" + pipes.map(p => `<tr class="${selP === p.id ? "sel" : ""}" style="cursor:pointer" onclick="pipeInfo('${p.id}')"><td>${p.name}${p.custom ? ' <span class="pill ok">Added</span>' : ""}</td><td>${p.id}</td><td>${p.loc || ""}</td><td>${p.psi}</td><td>${p.flow}</td><td>${p.loss > 0 ? p.loss.toFixed(1) : 0}</td><td class="${col(p)}">${cond(p)}</td><td>${p.leak ? "Detected" : "None"}</td></tr>`).join("");
    const b = $("pipeDetail"); if (!selP) { b.innerHTML = "Select a pipeline row for details."; return } const p = asset("pipe", selP), nm = id => id === "OUT" ? "Consumers" : (asset("tank", id) || {}).name;
    b.innerHTML = `<h2 style="color:#4da3ff">${p.name} (${p.id})</h2>Location: ${p.loc || "-"} · From ${nm(p.from)} to ${nm(p.to)} · Pressure ${p.psi} PSI · Flow ${p.flow} L/min · Loss ${p.loss > 0 ? p.loss.toFixed(1) : 0} L/min<br>Severity: ${p.leak ? sev(p.leak.rate) : "None"} · Status: <b class="${col(p)}">${p.leak ? "Active leak" : "Normal"}</b> · Detected: ${p.leak ? p.leak.at.toLocaleString() : "-"}${rmBtn("pipe", p)}`
}
function geo(p) {
    if (PATHS[p.id]) return PATHS[p.id];
    const T0 = id => id === "OUT" ? { x: 690, y: 150, w: 64, h: 90 } : { x: pos[id][0], y: pos[id][1], w: 80, h: 60 }, f = T0(p.from), t = T0(p.to); let d;
    if (p.to === "OUT") { const k = pipes.filter(q => q.custom && q.to === "OUT").indexOf(p), sy = f.y + f.h / 2, ex = 690, ey = 165 + Math.min(Math.max(k, 0), 5) * 14, mx = 652 - 6 * Math.max(k, 0); d = [[f.x + f.w, sy], [mx, sy], [mx, ey], [ex, ey]] }
    else if (t.x >= f.x + f.w + 20) { const sy = f.y + f.h / 2, ey = t.y + t.h / 2, m = (f.x + f.w + t.x) / 2, mx = [265, 285, 480, 500, 620].reduce((q, c) => Math.abs(c - m) < Math.abs(q - m) ? c : q); d = [[f.x + f.w, sy], [mx, sy], [mx, ey], [t.x, ey]] }
    else { const dn = t.y > f.y, sx = f.x + f.w / 2, ex = t.x + t.w / 2, sy = dn ? f.y + f.h : f.y, ey = dn ? t.y : t.y + t.h, my = (sy + ey) / 2; d = [[sx, sy], [sx, my], [ex, my], [ex, ey]] }
    const mid = [(d[1][0] + d[2][0]) / 2, (d[1][1] + d[2][1]) / 2]; return PATHS[p.id] = { d, lab: [mid[0] + 10, mid[1] - 14, "start"], mk: mid }
}
function renderNet() {
    let s = "";
    pipes.forEach(p => {
        const P = geo(p), on = selN && selN[1] === p.id, c = on ? SEL : lc(p), pts = P.d.map(q => q.join(",")).join(" "), [lx, ly, an] = P.lab;
        s += `<g style="cursor:pointer" onclick="netInfo('pipe','${p.id}')"><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="${on ? 16 : 9}" stroke-linejoin="round" opacity=".3"/><polyline class="flow" points="${pts}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>${p.leak ? `<circle class="leakp" cx="${P.mk[0]}" cy="${P.mk[1]}" r="12" fill="var(--bad)"/><text x="${P.mk[0]}" y="${P.mk[1] + 4}" text-anchor="middle" font-size="12" fill="#fff">!</text><circle class="d" cx="${P.mk[0] - 4}" cy="${P.mk[1] + 12}" r="3" fill="#8fd3ff"/><circle class="d" cx="${P.mk[0] + 4}" cy="${P.mk[1] + 12}" r="3" fill="#8fd3ff" style="animation-delay:.5s"/>` : ""}<text x="${lx}" y="${ly}" text-anchor="${an}" font-size="10.5" fill="${on ? SEL : "#f1f4f6"}" font-weight="${on ? 700 : 400}">${p.name}</text><text x="${lx}" y="${ly + 12}" text-anchor="${an}" font-size="10.5" fill="#98a6b1">${p.psi} PSI</text></g>`
    });
    tanks.forEach(t => { const [x, y] = pos[t.id], on = selN && selN[1] === t.id; s += `<g style="cursor:pointer" onclick="netInfo('tank','${t.id}')"><rect x="${x}" y="${y}" width="80" height="60" rx="10" fill="${on ? "#17324d" : "#1f2830"}" stroke="${on ? SEL : t.leak ? "#ff6b5e" : "#1fb5ac"}" stroke-width="${on ? 4 : 2.5}"/><svg x="${x + 3}" y="${y + 3}" width="74" height="54"><rect class="w" y="${54 * (1 - t.lvl / 100)}" width="74" height="${54 * t.lvl / 100 + 6}" fill="${on ? SEL : "#1fb5ac"}" opacity=".45"/></svg><text x="${x + 40}" y="${y + 18}" text-anchor="middle" font-size="${t.name.length > 11 ? 9 : 11}" fill="#fff">${t.name}</text><text x="${x + 40}" y="${y + 40}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">${t.lvl.toFixed(0)}%</text>${t.leak ? `<text x="${x + 40}" y="${y + 54}" text-anchor="middle" font-size="9" font-weight="700" fill="#ff6b5e">TANK LEAK</text>` : ""}</g>` });
    const dem = pipes.filter(p => p.to === "OUT").reduce((a, p) => a + p.flow, 0), need = base.pipes.filter(p => p.to === "OUT").reduce((a, p) => a + p.flow, 0), pct = need ? Math.round(dem / need * 100) : 100, oc = selN && selN[0] === "out";
    s += `<g style="cursor:pointer" onclick="netInfo('out','OUT')"><rect x="690" y="150" width="64" height="90" rx="10" fill="${oc ? "#17324d" : "#1f2830"}" stroke="${oc ? SEL : "#f2b632"}" stroke-width="${oc ? 4 : 2.5}"/><path d="M700 200h44M706 190v18M722 190v18M738 190v18" stroke="${oc ? SEL : "#f2b632"}" stroke-width="2" fill="none"/><text x="722" y="170" text-anchor="middle" font-size="11" fill="#fff">Consumers</text><text x="722" y="224" text-anchor="middle" font-size="16" font-weight="700" fill="${pct < 100 ? "#f2b632" : "#5fe0b0"}">${pct}%</text><text x="722" y="236" text-anchor="middle" font-size="10" fill="#98a6b1">${dem} L/min</text></g>`;
    $("netsvg").setAttribute("viewBox", "0 0 760 " + Math.max(380, Math.max(...tanks.map(t => pos[t.id][1] + 60)) + 30)); $("netsvg").innerHTML = s; const b = $("netDetail");
    if (!selN) b.innerHTML = "Select a tank or pipe in the diagram. The one you select turns blue.";
    else if (selN[0] === "out") b.innerHTML = `<b>Consumers</b> receive ${dem} of ${need} L/min needed (${pct}% of demand met).`;
    else { const a = asset(selN[0], selN[1]); b.innerHTML = `<h2 style="color:${SEL}">${a.name} (${selN[0] === "tank" ? "Tank" : "Pipeline"})</h2>Location: ${a.loc || "-"} · Pressure ${a.psi} PSI · Flow ${a.flow} L/min · Loss ${a.loss > 0 ? a.loss.toFixed(1) : 0} L/min<br>Severity: ${a.leak ? sev(a.leak.rate) : "None"} · Status: <b class="${col(a)}">${a.leak ? "Leaking" : "Normal"}</b> · Detected: ${a.leak ? a.leak.at.toLocaleString() : "-"}` }
}
/* accounts: server database when it is running, otherwise stored (hashed) in this browser */
const hex = u => [...u].map(x => x.toString(16).padStart(2, "0")).join(""), unhex = s => new Uint8Array(s.match(/../g).map(q => parseInt(q, 16)));
async function hashPw(pw, salt) { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]); return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, k, 256))) }
async function localAuth(mode, e, pw, name) {
    let U = {}; try { U = JSON.parse(localStorage.getItem("wms_users") || "{}") } catch (x) { }
    if (mode === "up") { if (U[e] || e === "demo@smartwater.com") return { ok: false, error: "That email is already registered." }; const salt = crypto.getRandomValues(new Uint8Array(16)); U[e] = { name, salt: hex(salt), h: await hashPw(pw, salt) }; localStorage.setItem("wms_users", JSON.stringify(U)); return { ok: true, name } }
    if (e === "demo@smartwater.com" && pw === "demo123") return { ok: true, name: "Demo" };
    const u = U[e]; if (!u || await hashPw(pw, unhex(u.salt)) !== u.h) return { ok: false, error: "Invalid email or password." }; return { ok: true, name: u.name }
}
async function submitAuth() {
    const e = $("em").value.trim().toLowerCase(), pw = p.value, nm = $("nm").value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { err.textContent = "Enter a valid email."; return }
    if (mode === "up" && pw.length < 8) { err.textContent = "Password must be at least 8 characters."; return }
    let r = await api(mode === "up" ? "/api/register" : "/api/login", { email: e, password: pw, name: nm });
    if (r === null) { try { r = await localAuth(mode, e, pw, nm) } catch (x) { err.textContent = "This browser cannot store accounts here (private window or blocked storage)."; return } }
    if (r.ok) { err.textContent = ""; $("login").style.display = "none"; askNotif(); syncAssets() } else err.textContent = r.error || "Invalid email or password."
}
function loadAssets() { try { const d = JSON.parse(localStorage.getItem("wms_assets") || "null"); if (!d) return; (d.tanks || []).forEach(t => { t.upd = new Date(); t.leak = null; t.loss = 0; registerAsset("tank", t, 1) }); (d.pipes || []).forEach(p => { p.upd = new Date(); p.leak = null; p.loss = 0; registerAsset("pipe", p, 1) }) } catch (e) { } }
loadAssets();

/* ---- private accounts, stay logged in, assets stored on the server ---- */
const _am = authMode; authMode = function (m) { _am(m); p.autocomplete = m === "up" ? "new-password" : "current-password" };
async function eKey(e) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("wms:" + e)))) }
async function localAuth(mode, e, pw, name) {
    let U = {}; try { U = JSON.parse(localStorage.getItem("wms_users") || "{}") } catch (x) { } const k = await eKey(e);
    if (U[e]) { U[k] = U[e]; delete U[e]; localStorage.setItem("wms_users", JSON.stringify(U)) }
    if (mode === "up") { if (U[k] || e === "demo@smartwater.com") return { ok: false, error: "That email is already registered." }; const salt = crypto.getRandomValues(new Uint8Array(16)); U[k] = { name, salt: hex(salt), h: await hashPw(pw, salt) }; localStorage.setItem("wms_users", JSON.stringify(U)); return { ok: true, name } }
    if (e === "demo@smartwater.com" && pw === "demo123") return { ok: true, name: "Demo" };
    const u = U[k]; if (!u || await hashPw(pw, unhex(u.salt)) !== u.h) return { ok: false, error: "Invalid email or password." }; return { ok: true, name: u.name }
}
function dropAsset(k, id) { const L = k === "tank" ? tanks : pipes, i = L.findIndex(x => x.id === id); if (i < 0) return; L.splice(i, 1); (k === "tank" ? base.tanks : base.pipes).splice(i, 1); if (k === "tank") { base2.tl.splice(i, 1); delete pos[id] } else delete PATHS[id]; if (selN && selN[1] === id) selN = null; if (selT === id) selT = null; if (selP === id) selP = null }
async function loadServerAssets() {
    const r = await api("/api/assets"); if (!r || !r.ok) return;
    if (!r.assets.length) { syncAssets(); return }
    pipes.filter(q => q.custom).forEach(q => dropAsset("pipe", q.id)); tanks.filter(t => t.custom).forEach(t => dropAsset("tank", t.id));
    r.assets.filter(a => a.type === "Tank").forEach((a, k) => registerAsset("tank", { id: a.id, name: a.name, loc: a.location, cap: a.capacity, lvl: a.level, psi: a.psi, flow: a.flow, loss: 0, leak: null, upd: new Date(), custom: true, xy: [20 + (k % 6) * 120, 410 + Math.floor(k / 6) * 90] }, 1));
    r.assets.filter(a => a.type === "Pipeline").forEach(a => registerAsset("pipe", { id: a.id, name: a.name, loc: a.location, psi: a.psi, flow: a.flow, from: a.from, to: a.to, loss: 0, leak: null, upd: new Date(), custom: true }, 1));
    saveAssets(); render()
}
function enter(viaServer) { $("login").style.display = "none"; if (viaServer) loadServerAssets() }
async function submitAuth() {
    const e = $("em").value.trim().toLowerCase(), pw = p.value, nm = $("nm").value.trim(), rem = $("rem").checked;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { err.textContent = "Enter a valid email."; return }
    if (mode === "up" && pw.length < 8) { err.textContent = "Password must be at least 8 characters."; return }
    let r = await api(mode === "up" ? "/api/register" : "/api/login", { email: e, password: pw, name: nm, remember: rem }); const viaServer = r !== null;
    if (r === null) { try { r = await localAuth(mode, e, pw, nm) } catch (x) { err.textContent = "This browser cannot store accounts here (private window or blocked storage)."; return } }
    if (!r.ok) { err.textContent = r.error || "Invalid email or password."; return }
    err.textContent = ""; if (!viaServer) { try { (rem ? localStorage : sessionStorage).setItem("wms_session", JSON.stringify({ exp: Date.now() + 30 * 864e5 })) } catch (x) { } }
    enter(viaServer); askNotif()
}
async function autoLogin() {
    const r = await api("/api/me"); if (r) { if (r.ok) enter(true); return }
    try { const s = JSON.parse(localStorage.getItem("wms_session") || sessionStorage.getItem("wms_session") || "null"); if (s && s.exp > Date.now()) enter(false) } catch (e) { }
}
async function logout() { await api("/api/logout", {}); try { localStorage.removeItem("wms_session"); sessionStorage.removeItem("wms_session") } catch (e) { } location.reload() }
const _rt = renderTanks; renderTanks = function () { _rt(); $("hT").textContent = "Water tanks (" + tanks.length + ")" };
const _rp = renderPipes; renderPipes = function () { _rp(); $("hP").textContent = "Pipelines (" + pipes.length + ")" };

/* ---- registration with an email verification code ---- */
let otpStage = false;
const _am2 = authMode; authMode = function (m) { _am2(m); otpStage = false; $("otpBox").style.display = "none"; $("goBtn").textContent = m === "in" ? "Login" : "Send verification code" };
async function startRegister(e, pw) {
    const nm = $("nm").value.trim();
    if (!nm) { err.textContent = "Enter your name."; return } if (pw.length < 8) { err.textContent = "Password must be at least 8 characters."; return }
    err.textContent = "Sending the code..."; const r = await api("/api/register/start", { email: e, password: pw, name: nm });
    if (r === null) { err.textContent = "Registration needs the project server, because the code is sent by email. Run: python ."; return }
    if (!r.ok) { err.textContent = r.error || "Could not send the code."; return }
    otpStage = true; err.textContent = ""; $("otpBox").style.display = "block"; $("goBtn").textContent = "Verify and create account";
    $("otpMsg").textContent = r.dev ? "Email sending is not set up yet, so the code was printed in the server window." : "We sent a 6-digit code to " + e + ". It expires in 10 minutes."
}
async function verifyRegister(e, rem) {
    const r = await api("/api/register/verify", { email: e, otp: $("otp").value.trim(), remember: rem });
    if (!r || !r.ok) { err.textContent = (r && r.error) || "Could not verify the code."; return } err.textContent = ""; enter(true); askNotif()
}
async function submitAuth() {
    const e = $("em").value.trim().toLowerCase(), pw = p.value, rem = $("rem").checked;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { err.textContent = "Enter a valid email."; return }
    if (mode === "up") return otpStage ? verifyRegister(e, rem) : startRegister(e, pw);
    let r = await api("/api/login", { email: e, password: pw, remember: rem }); const viaServer = r !== null;
    if (r === null) { try { r = await localAuth("in", e, pw, "") } catch (x) { err.textContent = "This browser cannot check accounts here (private window or blocked storage)."; return } }
    if (!r.ok) { err.textContent = r.error || "Invalid email or password."; return }
    err.textContent = ""; if (!viaServer) { try { (rem ? localStorage : sessionStorage).setItem("wms_session", JSON.stringify({ exp: Date.now() + 30 * 864e5 })) } catch (x) { } }
    enter(viaServer); askNotif()
}
fillAssets(); render(); setInterval(tick, 3000);
autoLogin();
