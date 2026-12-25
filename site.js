/* Aaradhya Avaan concept demo. Every picture is pre-rendered; this file only plays, scrubs and labels them.
   Stages: load > intro > tower > reveal > home > flyin > rooms */
(() => {
  const D = window.AVAAN, W = 1920, H = 1080;
  // phones get lighter pictures: a tall centre crop held upright, a 720p set held sideways, and every second orbit frame
  const lite = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 700, tall = lite && innerWidth / innerHeight < .66;
  const SET = tall ? { dir: "media/t/", pw: 608, ox: 656 } : lite ? { dir: "media/w/", pw: W, ox: 0 } : { dir: "media/", pw: W, ox: 0 };
  const PW = SET.pw, OX = SET.ox, HN = lite ? 45 : D.hero.n, HMID = lite ? 22 : D.hero.mid, hvp = (i) => D.hero.vp[lite ? 1 + 2 * i : i];
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const stage = $("#stage"), ov = $("#ov"), labels = $("#labels");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const svg = (tag, cls) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); if (cls) e.setAttribute("class", cls); return e; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---- picture space (1920 x 1080, cropped to cover the window) <-> window pixels
  const cover = () => { const s = Math.max(innerWidth / PW, innerHeight / H); return { s, ox: (innerWidth - PW * s) / 2, oy: (innerHeight - H * s) / 2 }; };
  const toWin = (p) => { const c = cover(); return [c.ox + (p[0] - OX) * c.s, c.oy + p[1] * c.s]; };
  const toPic = (x, y) => { const c = cover(); return [(x - c.ox) / c.s + OX, (y - c.oy) / c.s]; };
  const proj = (m, x, y, z) => { const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(cx / cw * .5 + .5) * W, (.5 - cy / cw * .5) * H, cw]; };
  const hull = (P) => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of P.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
  const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const path = (P) => "M" + P.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";

  // ---- state
  const S = { stage: "load", level: 28, hot: null, stop: 0, theme: "warm", busy: false, goal: null };
  const vIntro = $("#vIntro"), vReveal = $("#vReveal"), vFly = $("#vFlyin"), cut = $("#cutaway"), heroWrap = $("#heroWrap"), veil = $("#veil");
  const vInt = Object.fromEntries($$(".vInt").map((v) => [v.dataset.theme, v]));
  stage.classList.toggle("lite", lite); stage.classList.toggle("tall", tall); ov.setAttribute("viewBox", `${OX} 0 ${PW} ${H}`);
  const src = (v, name) => { if (!v.dataset.set) { v.dataset.set = 1; v.src = SET.dir + name; if (v.load) v.load(); } };   // media is fetched only when a stage is about to need it
  const srcRooms = (id) => src(vInt[id], `rooms-${id}.mp4`);
  src(vIntro, "intro.mp4"); src(cut, "cutaway.jpg");
  const show = (e, on = true) => e.classList.toggle("on", on);
  const only = (...keep) => { for (const e of [heroWrap, vIntro, vReveal, cut, vFly, ...Object.values(vInt)]) show(e, keep.includes(e)); };
  const hint = (t) => { const h = $("#hint"); h.textContent = t || ""; show(h, !!t); };
  const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  function setStage(s) { S.stage = s; stage.dataset.stage = s; crumbs(); show($("#levelCtl"), s === "tower"); show($("#homeCard"), s === "home"); show($("#panel"), s === "rooms"); show($("#roomName"), s === "rooms"); show($("#intro"), s === "intro" || s === "load"); if (s !== "tower") { show($("#pick"), false); show($("#floorCard"), false); band.setAttribute("d", ""); } if (s !== "home") { hotRoom(null); } labelBox.style.display = s === "reveal" ? "" : "none"; roomSvg.style.display = s === "home" ? "" : "none"; }

  // ---- breadcrumbs double as the way back
  function crumbs() {
    const c = $("#crumbs"), s = S.stage; c.innerHTML = ""; const steps = [["tower", "Towers"], ["home", "Level " + S.level], ["rooms", "Rooms"]]; const at = s === "tower" ? 0 : s === "reveal" || s === "home" ? 1 : s === "flyin" || s === "rooms" ? 2 : -1; show(c, at >= 0);
    steps.forEach(([k, name], i) => { const b = el("button", "", name); b.type = "button"; if (i === at) b.setAttribute("aria-current", "step"); b.disabled = i > at || S.busy && i !== at; b.onclick = () => { if (i === at || S.busy) return; if (k === "tower") toTower(); else if (k === "home") toHome(); }; c.append(b); });
  }

  // =====================================================================  1  the towers
  const hero = { img: [], pos: HMID, goal: HMID, shown: -1, ready: false, auto: true, t0: 0 };
  const cvs = $("#hero"), ctx = cvs.getContext("2d");
  const band = svg("path", "band"); ov.append(band);
  const T = D.tower, boxOf = (lv, dx = 0) => { const y0 = (lv - T.base) * T.fh, y1 = y0 + T.fh, P = []; for (const x of [T.x0, T.x1]) for (const z of [T.z0, T.z1]) for (const y of [y0, y1]) P.push([x + dx, y, z]); return P; };
  let hulls = null;
  function buildHulls(i) { const m = hvp(i); hulls = { i, a: [], b: [] }; for (let lv = 1; lv <= T.levels; lv++) hulls.a[lv] = hull(boxOf(lv).map((p) => proj(m, ...p))); for (let lv = 1; lv <= T.serano.levels; lv++) hulls.b[lv] = hull(boxOf(lv, T.serano.dx).map((p) => proj(m, ...p))); const near = (dx) => proj(m, (T.x0 + T.x1) / 2 + dx, 0, (T.z0 + T.z1) / 2)[2]; hulls.front = near(0) <= near(T.serano.dx) ? "a" : "b"; }
  function levelAt(px, py) { if (!hulls) return null; const hit = (k, n) => { let best = null, bd = 1e9; for (let lv = 1; lv <= n; lv++) { const P = hulls[k][lv]; if (inside(P, px, py)) { const cy = P.reduce((s, p) => s + p[1], 0) / P.length, d = Math.abs(cy - py); if (d < bd) { bd = d; best = lv; } } } return best; }; const order = hulls.front === "a" ? ["a", "b"] : ["b", "a"]; for (const k of order) { const lv = hit(k, k === "a" ? T.levels : T.serano.levels); if (lv) return { k, lv }; } return null; }
  const about = (lv) => lv === 28 ? ["5 BHK Luxe", "3,087 sq ft RERA carpet"] : lv <= 12 && lv !== 7 ? ["5 BHK Suite", "3,033 sq ft RERA carpet"] : ["5 BHK", "3,033 to 3,087 sq ft RERA carpet"];
  function drawHero() {
    const i = Math.max(0, Math.min(HN - 1, Math.round(hero.pos))), im = hero.img[i];
    if (i !== hero.shown && im && im.naturalWidth) { if (cvs.width !== im.naturalWidth) { cvs.width = im.naturalWidth; cvs.height = im.naturalHeight; } ctx.drawImage(im, 0, 0); hero.shown = i; buildHulls(i); if (S.hot) markLevel(S.hot); }
  }
  function markLevel(h) {
    S.hot = h; const pick = $("#pick"), card = $("#floorCard");
    if (!h || S.stage !== "tower") { band.setAttribute("d", ""); show(pick, false); show(card, false); stage.classList.remove("hot"); return; }
    const P = hulls[h.k][h.lv]; band.setAttribute("d", path(P)); const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]); const cy = (Math.min(...ys) + Math.max(...ys)) / 2; const L = toWin([Math.min(...xs), cy]), R = toWin([Math.max(...xs), cy]);
    if (h.k === "a") { const [kind, area] = about(h.lv); $("#pickNum").textContent = h.lv; pick.style.transform = `translate(${L[0] - 12}px,${L[1]}px) translate(-100%,-50%)`; show(pick, true); card.innerHTML = `<h2>Level ${h.lv}, Oceano</h2><p>Residence 01, ${kind}<br>${area}<br>Arabian Sea and Queen's Necklace views</p><p class="go">Click to open this level</p>`; stage.classList.add("hot"); $("#lvl").value = h.lv; }
    else { show(pick, false); card.innerHTML = `<h2>Serano tower</h2><p>Not part of this concept demo. Choose a level on Oceano, the tower beside it.</p>`; stage.classList.remove("hot"); }
    const cw = 320, x = R[0] + 22 + cw > innerWidth - 12 ? L[0] - cw - 22 : R[0] + 22; card.style.transform = `translate(${Math.max(12, x)}px,${Math.max(110, Math.min(innerHeight - 150, R[1]))}px) translateY(-50%)`; show(card, true);
  }
  function loadHero() {
    let done = 0; const bar = $("#loadBar");
    return Promise.all(Array.from({ length: HN }, (_, i) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = () => { hero.img[i] = im; bar.style.width = (++done / HN * 100) + "%"; res(); }; im.src = `${SET.dir}hero/f${String(i).padStart(3, "0")}.webp`; }))).then(() => { hero.ready = true; show($("#load"), false); });
  }
  function heroLoop(t) {
    if (S.stage === "tower") { if (hero.auto && !calm) hero.goal = HMID + Math.sin((t - hero.t0) / 5200) * (lite ? 6 : 13); hero.pos += (hero.goal - hero.pos) * .14; drawHero(); }
    else if (S.stage === "reveal") planLabels();
    requestAnimationFrame(heroLoop);
  }
  // pointer: drag turns the towers, hover lights a level, click opens it
  let drag = null;
  stage.addEventListener("pointerdown", (e) => { if (S.stage !== "tower" || e.target.closest("button,input,a,aside,#levelCtl")) return; drag = { x: e.clientX, pos: hero.goal, moved: false }; hero.auto = false; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener("pointermove", (e) => {
    if (S.stage === "tower") { if (drag) { const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) { drag.moved = true; stage.classList.add("drag"); } if (drag.moved) { hero.goal = Math.max(0, Math.min(HN - 1, drag.pos - dx / (innerWidth / (lite ? 60 : 105)))); markLevel(null); return; } } if (e.target.closest("aside,#levelCtl,#top")) return; const [px, py] = toPic(e.clientX, e.clientY); const h = levelAt(px, py); if (h && h.k === "a") hero.auto = false; markLevel(h); }
    else if (S.stage === "home") { if (e.target.closest("aside,#top")) return; const [px, py] = toPic(e.clientX, e.clientY); hotRoom(roomAt(px, py), e); }
  });
  stage.addEventListener("pointerup", (e) => {
    const d = drag; drag = null; stage.classList.remove("drag"); if (e.target.closest("button,input,a,aside,#levelCtl")) return;
    if (S.stage === "tower" && !(d && d.moved)) { const [px, py] = toPic(e.clientX, e.clientY); const h = levelAt(px, py); if (h && h.k === "a") { if (e.pointerType === "touch" && !(S.hot && S.hot.k === "a" && S.hot.lv === h.lv)) { hero.auto = false; markLevel(h); } else openLevel(h.lv); } else markLevel(h); }
    else if (S.stage === "home") { const [px, py] = toPic(e.clientX, e.clientY); const r = roomAt(px, py); if (r) stepInside(r.stop ?? 0); }
  });
  stage.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && S.stage === "tower" && !drag) markLevel(null); });
  const lvl = $("#lvl"), setLvl = (n) => { n = Math.max(1, Math.min(T.levels, Math.round(n) || 28)); lvl.value = n; hero.auto = false; markLevel({ k: "a", lv: n }); return n; };
  $("#lvlUp").onclick = () => setLvl(+lvl.value + 1); $("#lvlDown").onclick = () => setLvl(+lvl.value - 1); lvl.onchange = () => setLvl(+lvl.value); $("#lvlOpen").onclick = () => openLevel(setLvl(+lvl.value));

  function toTower() { S.busy = false; only(heroWrap); heroWrap.classList.remove("dive"); setStage("tower"); hint("Choose your level"); hero.shown = -1; hero.t0 = performance.now() - 1; drawHero(); }

  // =====================================================================  2  the level opens: plan, then the furnished home
  const labelBox = el("div"); labels.append(labelBox); const plabs = D.labels.map(([n, s, x, z, k]) => { const e = el("div", "plab", `<b>${n}</b><i>${s}</i>`); e.style.fontSize = (k || 1) + "em"; labelBox.append(e); return { e, x, z, k: k || 1 }; });
  function planLabels() { const t = vReveal.currentTime, f = Math.max(0, Math.min(D.reveal.vp.length - 1, Math.round(t * D.fps))), m = D.reveal.vp[f]; for (const L of plabs) { const d = Math.hypot(L.x - 3.2, L.z - 5.2); const a = 2.55 + d * .055, gone = 4.2 + Math.pow(d / 24, 1 / 1.35) * 1.9 - .12; const o = Math.max(0, Math.min(1, (t - a) / .25)) * (1 - Math.max(0, Math.min(1, (t - gone + .1) / .25))); L.e.style.opacity = o; if (o > 0) { const p = toWin(proj(m, L.x, 0, L.z)); L.e.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) scale(${L.k})`; } } const h = t < 2.2 ? "Level " + S.level + " opens" : t < 4.3 ? "The RERA plan, 28th floor, 3,087 sq ft carpet" : t < 6.2 ? "Now furnished" : ""; if ($("#hint").textContent !== h) hint(h); }
  async function openLevel(lv) {
    if (S.busy || S.stage !== "tower") return; S.busy = true; S.level = lv; markLevel({ k: "a", lv }); const P = hulls.a[lv], c = toWin([P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length]);
    setStage("reveal"); hint("Level " + lv + " opens"); src(vReveal, "reveal.mp4"); vReveal.currentTime = 0; src(vFly, "flyin.mp4"); srcRooms(S.theme);
    if (!calm) { heroWrap.style.transformOrigin = `${c[0]}px ${c[1]}px`; heroWrap.classList.add("dive"); await wait(520); }
    show(vReveal, true); try { await vReveal.play(); } catch (e) { } await wait(560); show(heroWrap, false); heroWrap.classList.remove("dive");
    await new Promise((r) => { const end = () => { vReveal.removeEventListener("ended", end); r(); }; vReveal.addEventListener("ended", end); if (calm) { vReveal.currentTime = Math.max(0, vReveal.duration - .05); } });
    S.busy = false; if (S.stage === "reveal") toHome();
  }
  // room outlines on the cutaway
  const roomSvg = svg("g"); ov.append(roomSvg); const tip = el("div"); tip.id = "roomTip"; labels.append(tip);
  const rooms = D.rooms.map((r) => { const m = D.cut.vp, top = r.poly.map(([x, z]) => proj(m, x, 3.08, z)), fl = r.poly.map(([x, z]) => proj(m, x, .02, z)); const a = svg("path", "room floor"), b = svg("path", "room top"); a.setAttribute("d", path(fl)); b.setAttribute("d", path(top)); roomSvg.append(a, b); const c = r.poly.reduce((s, p) => [s[0] + p[0] / r.poly.length, s[1] + p[1] / r.poly.length], [0, 0]); return { ...r, top, fl, a, b, depth: proj(m, c[0], 1.5, c[1])[2], tipAt: proj(m, c[0], 3.08, c[1]) }; }).sort((p, q) => p.depth - q.depth);
  const roomAt = (px, py) => rooms.find((r) => inside(r.top, px, py)) || rooms.find((r) => inside(r.fl, px, py)) || null;
  let hot = null;
  function hotRoom(r) { if (r === hot) return; if (hot) { hot.a.classList.remove("hot"); hot.b.classList.remove("hot"); } hot = r; stage.classList.toggle("hot", !!r && S.stage === "home"); if (!r) { show(tip, false); return; } r.a.classList.add("hot"); r.b.classList.add("hot"); const p = toWin(r.tipAt); tip.innerHTML = `<b>${r.name}</b>${r.size ? `<span>${r.size}</span>` : ""}<em>${r.stop != null ? "Click to walk in here" : "Click to step inside the home"}</em>`; tip.style.transform = `translate(${Math.max(110, Math.min(innerWidth - 110, p[0]))}px,${Math.max(90, p[1])}px) translate(-50%,calc(-100% - 16px))`; show(tip, true); }
  function homeCard() {
    const c = $("#homeCard"), lv = S.level; c.innerHTML = `<h2>Residence 01</h2><p class="lead">Level ${lv}, Oceano tower</p>
      <dl><dt>Home</dt><dd>${about(lv)[0]}</dd><dt>RERA carpet</dt><dd>${about(lv)[1].replace(' RERA carpet','')}</dd><dt>Balcony</dt><dd>132 sq ft</dd><dt>Views</dt><dd>Arabian Sea, Queen's Necklace</dd><dt>MahaRERA</dt><dd>P51900048675</dd><dt>Promoter</dt><dd>Shreepati Skies</dd></dl>
      ${lv !== 28 ? `<p class="note">Shown with the published ${ord(28)}-floor plan (5 BHK Luxe, 3,087 sq ft) and the view from level 28.</p>` : ""}
      <button class="cta" type="button" id="goIn">Step inside</button><p class="note">${tall ? "Turn your phone sideways to see the whole floor." : "Or point at any room in the model and click it."}</p>`;
    $("#goIn").onclick = () => stepInside(0);
  }
  function toHome() { S.busy = false; for (const v of [vFly, ...Object.values(vInt)]) v.pause(); only(cut); setStage("home"); homeCard(); hint("Choose a room to walk into"); }

  // =====================================================================  3  inside
  const stops = D.stops, tOf = (i) => stops[i].frame / D.fps + .004;
  function playTo(v, tEnd, rate) { return new Promise((res) => { v.playbackRate = rate; const p = v.play(); if (p) p.catch(() => { }); const tick = () => { if (v.currentTime >= tEnd - .012 || v.ended) { v.pause(); v.playbackRate = 1; if (Math.abs(v.currentTime - tEnd) > .02) v.currentTime = tEnd; res(); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); }
  const seek = (v, t) => new Promise((res) => { let did = false; const go = () => { if (did) return; did = true; if (Math.abs(v.currentTime - t) < .001 && v.readyState > 1) return res(); const ok = () => { v.removeEventListener("seeked", ok); res(); }; v.addEventListener("seeked", ok); v.currentTime = t; setTimeout(res, 2500); }; if (v.readyState >= 1) go(); else { v.addEventListener("loadedmetadata", go, { once: true }); setTimeout(go, 8000); } });
  async function stepInside(goal) {
    if (S.busy || S.stage !== "home") return; S.busy = true; hotRoom(null); setStage("flyin"); hint("");
    const v = vInt[S.theme]; src(vFly, "flyin.mp4"); srcRooms(S.theme);
    // start both inside the tap itself: phones only let a video play when the tap asks for it
    const warm = v.play(); if (warm) warm.then(() => v.pause()).catch(() => { });
    if (vFly.readyState >= 1) vFly.currentTime = 0; show(vFly, true);
    if (calm) await seek(vFly, Math.max(0, (vFly.duration || 5) - .05)); else { const p = vFly.play(); if (p) p.catch(() => { }); await Promise.race([new Promise((r) => vFly.addEventListener("ended", r, { once: true })), wait(15000)]); }
    v.pause(); await seek(v, tOf(0)); show(cut, false); show(v, true); S.stop = 0; setStage("rooms"); panel(); roomName(); await wait(120); show(vFly, false); S.busy = false; crumbs(); if (goal > 0) goTo(goal);
  }
  async function goTo(i) {
    if (S.busy || S.stage !== "rooms" || i === S.stop || i < 0 || i >= stops.length) return; S.busy = true; const v = vInt[S.theme], from = S.stop; S.stop = i; panel(); show($("#roomName"), false);
    if (i > from && !calm) { await playTo(v, tOf(i), Math.min(3, 1 + (i - from - 1) * .7)); }
    else { show(veil, true); await wait(330); await seek(v, tOf(i)); show(veil, false); await wait(200); }
    roomName(); S.busy = false;
  }
  async function setTheme(id) {
    if (S.busy || id === S.theme || S.stage !== "rooms") return; S.busy = true; const a = vInt[S.theme], b = vInt[id]; a.pause(); srcRooms(id); await seek(b, a.currentTime); show(b, true); S.theme = id; panel(); await wait(560); show(a, false); S.busy = false;
  }
  function roomName() { const r = $("#roomName"); const s = stops[S.stop]; r.innerHTML = `<b>${s.name}</b><span>${s.sub}</span>`; show(r, S.stage === "rooms"); }
  function panel() {
    const p = $("#panel"), th = D.themes; p.innerHTML = `<h2>Your home</h2><p class="lead">Level ${S.level}, Residence 01</p><p class="note" style="margin-top:4px;color:#ded7ea;font-size:14px">${about(S.level).join(', ')}</p>
      <h3>See the rooms</h3><div class="rooms">${stops.map((s, i) => `<button type="button" data-i="${i}" ${i === S.stop ? 'aria-current="true"' : ""}><img src="media/thumbs/${S.theme}-${i}.jpg" alt=""><span>${s.name}</span></button>`).join("")}</div>
      <h3>Try a different interior</h3><div class="styles">${th.map((t) => `<button type="button" data-t="${t.id}" aria-pressed="${t.id === S.theme}"><span class="sw">${t.sw.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span><b>${t.name}</b><small>${t.desc}</small></span></button>`).join("")}</div>
      <button class="ghost" type="button" id="backHome">Back to the floor plan</button>`;
    p.querySelectorAll(".rooms button").forEach((b) => b.onclick = () => goTo(+b.dataset.i)); p.querySelectorAll(".styles button").forEach((b) => b.onclick = () => setTheme(b.dataset.t)); $("#backHome").onclick = () => { if (!S.busy) toHome(); };
  }
  addEventListener("keydown", (e) => { if (e.target.matches("input")) { if (e.key === "Enter" && S.stage === "tower") openLevel(setLvl(+lvl.value)); return; } if (S.stage === "rooms") { if (e.key === "ArrowRight") goTo(S.stop + 1); if (e.key === "ArrowLeft") goTo(S.stop - 1); } if (S.stage === "tower") { if (e.key === "ArrowRight") { hero.auto = false; hero.goal = Math.min(HN - 1, hero.goal + 4); } if (e.key === "ArrowLeft") { hero.auto = false; hero.goal = Math.max(0, hero.goal - 4); } if (e.key === "ArrowUp") { setLvl(+lvl.value + 1); e.preventDefault(); } if (e.key === "ArrowDown") { setLvl(+lvl.value - 1); e.preventDefault(); } } if (e.key === "Escape") { if (S.stage === "rooms" && !S.busy) toHome(); else if (S.stage === "home") toTower(); } });
  addEventListener("resize", () => { if (lite && (innerWidth / innerHeight < .66) !== tall) return location.reload(); if (S.hot) markLevel(S.hot); hotRoom(null); });
  $("#brand").onclick = (e) => { e.preventDefault(); if (!S.busy && hero.ready && S.stage !== "load" && S.stage !== "intro") toTower(); };

  // =====================================================================  0  opening
  async function start() {
    setStage("load"); show($("#load"), true); const ready = loadHero(); requestAnimationFrame(heroLoop);
    let skipped = calm; $("#skip").onclick = () => { skipped = true; vIntro.pause(); vIntro.dispatchEvent(new Event("ended")); };
    setStage("intro"); show(vIntro, true);
    if (!skipped) { try { await vIntro.play(); await new Promise((r) => vIntro.addEventListener("ended", r, { once: true })); } catch (e) { } }
    await ready; hero.pos = hero.goal = HMID; drawHero(); src(vReveal, "reveal.mp4"); if (!lite) { src(vFly, "flyin.mp4"); for (const k in vInt) srcRooms(k); } show(heroWrap, true); await wait(skipped ? 50 : 500); toTower(); show(vIntro, false);
  }
  start();
  window.__avaan = { S, openLevel, stepInside, goTo, setTheme, toHome, toTower, hero, setLvl };
})();
