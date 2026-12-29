/* Aaradhya Avaan concept demo. Every picture is pre-rendered; this file only plays, scrubs and labels them.
   Stages: load > intro > tower > reveal > home > flyin > rooms */
(() => {
  const D = window.AVAAN;
  // three sets of media: wide for computers, a separately framed upright set for phones, a lighter wide set for phones held sideways.
  // Clips play while the camera moves; the moment it rests, a high-resolution still of the same frame fades in over them.
  const lite = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 700, isTall = () => (lite && innerWidth / innerHeight < .66) || (innerWidth <= 760 && innerWidth / innerHeight < .9), tall = isTall();
  const V = tall ? D.up : D.wide, DIR = tall ? "media/p/" : lite ? "media/w/" : "media/l/", SHARP = tall ? "media/p/sharp/" : "media/l/sharp/";
  const PW = tall ? 1080 : 1920, PH = tall ? 1920 : 1080, step = lite && !tall ? 2 : 1, HN = tall ? V.hero.vp.length : lite ? 46 : V.hero.vp.length, HMID = Math.round(V.hero.mid / step), hvp = (i) => V.hero.vp[i * step];
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const stage = $("#stage"), ov = $("#ov"), labels = $("#labels");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const svg = (tag, cls) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); if (cls) e.setAttribute("class", cls); return e; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---- picture space (PW x PH, cropped to cover the window) <-> window pixels
  const cover = () => { const s = Math.max(innerWidth / PW, innerHeight / PH); return { s, ox: (innerWidth - PW * s) / 2, oy: (innerHeight - PH * s) / 2 }; };
  const toWin = (p) => { const c = cover(); return [c.ox + p[0] * c.s, c.oy + p[1] * c.s]; };
  const toPic = (x, y) => { const c = cover(); return [(x - c.ox) / c.s, (y - c.oy) / c.s]; };
  const proj = (m, x, y, z) => { const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(cx / cw * .5 + .5) * PW, (.5 - cy / cw * .5) * PH, cw]; };
  const hull = (P) => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of P.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
  const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const path = (P) => "M" + P.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";

  // ---- state
  const S = { stage: "load", level: 28, hot: null, stop: 0, theme: "warm", busy: false, goal: null };
  const vIntro = $("#vIntro"), vReveal = $("#vReveal"), vFly = $("#vFlyin"), cut = $("#cutaway"), heroWrap = $("#heroWrap"), veil = $("#veil");
  const vInt = Object.fromEntries($$(".vInt").map((v) => [v.dataset.theme, v]));
  stage.classList.toggle("lite", lite); stage.classList.toggle("tall", tall); ov.setAttribute("viewBox", `0 0 ${PW} ${PH}`);
  const src = (v, name) => { if (!v.dataset.set) { v.dataset.set = 1; v.src = DIR + name; if (v.load) v.load(); } };   // media is fetched only when a stage is about to need it
  const srcCut = () => { if (!cut.dataset.set) { cut.dataset.set = 1; cut.src = SHARP + "cut.webp"; } };
  const hasWalk = (id = S.theme) => !D.walks || D.walks[tall ? "up" : "wide"].includes(id);
  const srcRooms = (id) => hasWalk(id) && src(vInt[id], `rooms-${id}.mp4`);
  vIntro.poster = DIR + "intro-first.webp"; src(vIntro, "intro.mp4");   // the first frame shows at once, the film starts over it
  const show = (e, on = true) => e.classList.toggle("on", on);
  const only = (...keep) => { for (const e of [heroWrap, vIntro, vReveal, cut, vFly, ...Object.values(vInt)]) show(e, keep.includes(e)); };
  // ---- the sharp still for a resting camera. Two layers, so one still can dissolve into the next
  const still = [$("#stillA"), $("#stillB")]; let sIdx = 0, sTok = 0; const kept = new Map();
  const fetchStill = (name) => { let p = kept.get(name); if (!p) { const im = new Image(); im.src = SHARP + name; p = im.decode().then(() => im, () => null); kept.set(name, p); if (kept.size > 14) kept.delete(kept.keys().next().value); } return p; };
  async function rest(name) { const k = ++sTok; if (!name) { for (const s of still) show(s, false); return; } const im = await fetchStill(name); if (k !== sTok || !im) return; const a = still[sIdx], b = still[1 - sIdx]; sIdx = 1 - sIdx; b.src = im.src; try { await b.decode(); } catch (e) { } if (k !== sTok) return; b.style.zIndex = 2; a.style.zIndex = 1; show(b, true); setTimeout(() => { if (k === sTok) show(a, false); }, 420); }
  const stopStill = (i) => `${S.theme}-${i}.webp`;
  const hint = (t) => { const h = $("#hint"); h.textContent = t || ""; show(h, !!t); };
  const ord = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  function setStage(s) { S.stage = s; stage.dataset.stage = s; crumbs(); show($("#levelCtl"), s === "tower"); show($("#homeCard"), s === "home"); show($("#panel"), s === "rooms"); show($("#roomName"), s === "rooms"); show($("#mini"), s === "rooms"); show($("#next"), s === "rooms"); show($("#intro"), s === "intro" || s === "load"); if (s !== "tower") { show($("#pick"), false); show($("#floorCard"), false); band.setAttribute("d", ""); } if (s !== "home") { hotRoom(null); } labelBox.style.display = s === "reveal" ? "" : "none"; roomSvg.style.display = s === "home" ? "" : "none"; }

  // ---- breadcrumbs double as the way back
  function crumbs() {
    const c = $("#crumbs"), s = S.stage; c.innerHTML = ""; const steps = [["tower", "Towers"], ["home", "Level " + S.level], ["rooms", "Rooms"]]; const at = s === "tower" ? 0 : s === "reveal" || s === "home" ? 1 : s === "flyin" || s === "rooms" ? 2 : -1; show(c, at >= 0);
    steps.forEach(([k, name], i) => { const b = el("button", "", name); b.type = "button"; if (i === at) b.setAttribute("aria-current", "step"); b.disabled = i > at || S.busy && i !== at; b.onclick = () => { if (i === at || S.busy) return; if (k === "tower") toTower(); else if (k === "home") toHome(); }; c.append(b); });
  }

  // =====================================================================  1  the towers
  const hero = { img: [], pos: HMID, goal: HMID, shown: -1, ready: false, sharp: -1, since: 0 };
  const cvs = $("#hero"), ctx = cvs.getContext("2d");
  const band = svg("path", "band"); ov.append(band);
  const T = D.tower, boxOf = (lv, dx = 0) => { const y0 = (lv - T.base) * T.fh, y1 = y0 + T.fh, P = []; for (const x of [T.x0, T.x1]) for (const z of [T.z0, T.z1]) for (const y of [y0, y1]) P.push([x + dx, y, z]); return P; };
  let hulls = null;
  function buildHulls(i) { const m = hvp(i); hulls = { i, a: [], b: [] }; for (let lv = 1; lv <= T.levels; lv++) hulls.a[lv] = hull(boxOf(lv).map((p) => proj(m, ...p))); for (let lv = 1; lv <= T.serano.levels; lv++) hulls.b[lv] = hull(boxOf(lv, T.serano.dx).map((p) => proj(m, ...p))); const near = (dx) => proj(m, (T.x0 + T.x1) / 2 + dx, 0, (T.z0 + T.z1) / 2)[2]; hulls.front = near(0) <= near(T.serano.dx) ? "a" : "b"; }
  function levelAt(px, py) { if (!hulls) return null; const hit = (k, n) => { let best = null, bd = 1e9; for (let lv = 1; lv <= n; lv++) { const P = hulls[k][lv]; if (inside(P, px, py)) { const cy = P.reduce((s, p) => s + p[1], 0) / P.length, d = Math.abs(cy - py); if (d < bd) { bd = d; best = lv; } } } return best; }; const order = hulls.front === "a" ? ["a", "b"] : ["b", "a"]; for (const k of order) { const lv = hit(k, k === "a" ? T.levels : T.serano.levels); if (lv) return { k, lv }; } return null; }
  const about = (lv) => lv === 28 ? ["5 BHK Luxe", "3,087 sq ft RERA carpet"] : lv <= 12 && lv !== 7 ? ["5 BHK Suite", "3,033 sq ft RERA carpet"] : ["5 BHK", "3,033 to 3,087 sq ft RERA carpet"];
  function drawHero() {
    const i = Math.max(0, Math.min(HN - 1, Math.round(hero.pos))), im = hero.img[i];
    if (i !== hero.shown && im && im.naturalWidth) { if (cvs.width !== im.naturalWidth) { cvs.width = im.naturalWidth; cvs.height = im.naturalHeight; } ctx.drawImage(im, 0, 0); hero.shown = i; if (hero.sharp >= 0 && hero.sharp !== i) { hero.sharp = -1; rest(null); } buildHulls(i); if (S.hot) markLevel(S.hot); }
  }
  function markLevel(h) {
    S.hot = h; const pick = $("#pick"), card = $("#floorCard");
    if (!h || S.stage !== "tower") { band.setAttribute("d", ""); show(pick, false); show(card, false); stage.classList.remove("hot"); return; }
    const P = hulls[h.k][h.lv]; band.setAttribute("d", path(P)); const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]); const cy = (Math.min(...ys) + Math.max(...ys)) / 2; const L = toWin([Math.min(...xs), cy]), R = toWin([Math.max(...xs), cy]);
    if (h.k === "a") { const [kind, area] = about(h.lv); $("#pickNum").textContent = h.lv; pick.style.transform = `translate(${Math.max(L[0] - 12, pick.offsetWidth + 14)}px,${L[1]}px) translate(-100%,-50%)`; show(pick, true); card.innerHTML = `<h2>Level ${h.lv}, Oceano</h2><p>Residence 01, ${kind}<br>${area}<br>Arabian Sea and Queen's Necklace views</p><p class="go">Click to open this level</p>`; stage.classList.add("hot"); $("#lvl").value = h.lv; }
    else { show(pick, false); card.innerHTML = `<h2>Serano tower</h2><p>Not part of this concept demo. Choose a level on Oceano, the tower beside it.</p>`; stage.classList.remove("hot"); }
    const cw = 320, x = R[0] + 22 + cw > innerWidth - 12 ? L[0] - cw - 22 : R[0] + 22; card.style.transform = `translate(${Math.max(12, x)}px,${Math.max(110, Math.min(innerHeight - 150, R[1]))}px) translateY(-50%)`; show(card, true);
  }
  function loadHero() {
    let done = 0; const bar = $("#loadBar");
    return Promise.all(Array.from({ length: HN }, (_, i) => new Promise((res) => { const im = new Image(); im.onload = im.onerror = () => { hero.img[i] = im; bar.style.width = (++done / HN * 100) + "%"; res(); }; im.src = `${DIR}hero/f${String(i).padStart(3, "0")}.webp`; }))).then(() => { hero.ready = true; show($("#load"), false); });
  }
  function heroLoop(t) {
    if (S.stage === "tower") {
      if (!drag && !hero.spin) hero.goal = Math.round(hero.goal); const d = hero.goal - hero.pos; hero.pos += Math.abs(d) < .02 ? d : d * (hero.spin ? .10 : .16); drawHero();
      if (Math.abs(hero.goal - hero.pos) > .02 || hero.spin) hero.since = t; else if (t - hero.since > 90 && hero.sharp !== hero.shown && hero.shown >= 0) { hero.sharp = hero.shown; rest(`hero-${String(hero.shown * step).padStart(3, "0")}.webp`); }
    }
    else if (S.stage === "reveal") planLabels();
    requestAnimationFrame(heroLoop);
  }
  // pointer: drag turns the towers, hover lights a level, click opens it
  let drag = null;
  stage.addEventListener("pointerdown", (e) => { if (S.stage !== "tower" || S.busy || e.target.closest("button,input,a,aside,#levelCtl")) return; drag = { x: e.clientX, pos: hero.goal, moved: false }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener("pointermove", (e) => {
    if (S.stage === "tower") { if (S.busy) return; if (drag) { const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) { drag.moved = true; stage.classList.add("drag"); } if (drag.moved) { hero.goal = Math.max(0, Math.min(HN - 1, drag.pos - dx / (innerWidth / (lite ? 46 : 95)))); markLevel(null); return; } } if (e.target.closest("aside,#levelCtl,#top")) return; const [px, py] = toPic(e.clientX, e.clientY); markLevel(levelAt(px, py)); }
    else if (S.stage === "home") { if (e.target.closest("aside,#top")) return; const [px, py] = toPic(e.clientX, e.clientY); hotRoom(roomAt(px, py), e); }
  });
  let eye = null; const skipEye = "button,input,a,aside,#top,#panel";
  stage.addEventListener("pointerdown", (e) => { if (S.stage !== "rooms" || S.busy || e.target.closest(skipEye)) return; eye = { x: e.clientX, y: e.clientY, live: look.on }; stage.setPointerCapture(e.pointerId); if (!look.on) look.begin().then((ok) => { if (eye) eye.live = ok; }); stage.classList.add("drag"); });
  stage.addEventListener("pointermove", (e) => { if (!eye || S.stage !== "rooms" || S.busy) return; if (!eye.live) { eye.x = e.clientX; eye.y = e.clientY; return; } look.turn(e.clientX - eye.x, e.clientY - eye.y); if (!looked && Math.abs(e.clientX - eye.x) > 2) { looked = true; hint(""); } eye.x = e.clientX; eye.y = e.clientY; });
  for (const k of ["pointerup", "pointercancel"]) stage.addEventListener(k, () => { if (eye) { eye = null; stage.classList.remove("drag"); } });
  stage.addEventListener("pointerup", (e) => {
    const d = drag; drag = null; stage.classList.remove("drag"); if (e.target.closest("button,input,a,aside,#levelCtl")) return;
    if (S.stage === "tower" && !(d && d.moved)) { const [px, py] = toPic(e.clientX, e.clientY); const h = levelAt(px, py); if (h && h.k === "a") { if (e.pointerType === "touch" && !(S.hot && S.hot.k === "a" && S.hot.lv === h.lv)) markLevel(h); else openLevel(h.lv); } else markLevel(h); }
    else if (S.stage === "home") { const [px, py] = toPic(e.clientX, e.clientY); const r = roomAt(px, py); if (r) stepInside(r.stop ?? 0); }
  });
  stage.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && S.stage === "tower" && !drag && !S.busy) markLevel(null); });
  const lvl = $("#lvl"), setLvl = (n) => { n = Math.max(1, Math.min(T.levels, Math.round(n) || 28)); lvl.value = n; markLevel({ k: "a", lv: n }); return n; };
  $("#lvlUp").onclick = () => setLvl(+lvl.value + 1); $("#lvlDown").onclick = () => setLvl(+lvl.value - 1); lvl.onchange = () => setLvl(+lvl.value); $("#lvlOpen").onclick = () => openLevel(setLvl(+lvl.value));

  function toTower(opening) { S.busy = false; look.off(); if (opening !== true) rest(null); only(heroWrap); heroWrap.classList.remove("dive"); if (S.stage !== "load" && S.stage !== "intro") hero.pos = hero.goal = HMID; setStage("tower"); hint("Choose your level"); hero.shown = hero.sharp = -1; hero.spin = false; drawHero(); if (opening === true) hero.sharp = hero.shown; }

  // =====================================================================  2  the level opens: plan, then the furnished home
  const labelBox = el("div"); labels.append(labelBox); const plabs = D.labels.map(([n, s, x, z, k]) => { const e = el("div", "plab", `<b>${n}</b><i>${s}</i>`); e.style.fontSize = (k || 1) + "em"; labelBox.append(e); return { e, x, z, k: k || 1 }; });
  function planLabels() { const t = vReveal.currentTime, f = Math.max(0, Math.min(V.reveal.vp.length - 1, Math.round(t * D.fps))), m = V.reveal.vp[f]; for (const L of plabs) { const d = Math.hypot(L.x - 3.2, L.z - 5.2); const a = 2.55 + d * .055, gone = 4.2 + Math.pow(d / 24, 1 / 1.35) * 1.9 - .12; const o = Math.max(0, Math.min(1, (t - a) / .25)) * (1 - Math.max(0, Math.min(1, (t - gone + .1) / .25))); L.e.style.opacity = o; if (o > 0) { const p = toWin(proj(m, L.x, 0, L.z)); L.e.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%) scale(${L.k})`; } } const h = t < 2.2 ? "Level " + S.level + " opens" : t < 4.3 ? "The RERA plan, 28th floor, 3,087 sq ft carpet" : t < 6.2 ? "Now furnished" : ""; if ($("#hint").textContent !== h) hint(h); }
  async function openLevel(lv) {
    if (S.busy || S.stage !== "tower") return; S.busy = true; S.level = lv; markLevel({ k: "a", lv }); show($("#levelCtl"), false); hint("Level " + lv);
    src(vReveal, "reveal.mp4"); srcCut(); if (vReveal.readyState >= 1) vReveal.currentTime = 0;
    const pre = vReveal.play(); if (pre) pre.then(() => { if (S.stage === "tower") { vReveal.pause(); vReveal.currentTime = 0; } }).catch(() => { });   // phones allow play only from the tap
    // turn the towers to the side the camera leaves from, then dive at the chosen level
    if (!calm) { hero.spin = true; hero.goal = HN - 1; await new Promise((r) => { const t0 = performance.now(), go = () => hero.goal - hero.pos < .6 || performance.now() - t0 > 2600 ? r() : requestAnimationFrame(go); go(); }); hero.pos = hero.goal; drawHero(); hero.spin = false; }
    const P = hulls.a[lv], c = toWin([P.reduce((q, p) => q + p[0], 0) / P.length, P.reduce((q, p) => q + p[1], 0) / P.length]);
    vReveal.pause(); await seek(vReveal, 0); setStage("reveal"); hint("Level " + lv + " opens"); src(vFly, "flyin.mp4"); srcRooms(S.theme);
    if (!calm) { heroWrap.style.transformOrigin = `${c[0]}px ${c[1]}px`; heroWrap.classList.add("dive"); await wait(430); }
    show(vReveal, true); try { await vReveal.play(); } catch (e) { } await wait(560); show(heroWrap, false); heroWrap.classList.remove("dive");
    await new Promise((r) => { const end = () => { vReveal.removeEventListener("ended", end); r(); }; vReveal.addEventListener("ended", end); if (calm) { vReveal.currentTime = Math.max(0, vReveal.duration - .05); } });
    S.busy = false; if (S.stage === "reveal") toHome();
  }
  // room outlines on the cutaway
  const roomSvg = svg("g"); ov.append(roomSvg); const tip = el("div"); tip.id = "roomTip"; labels.append(tip);
  const rooms = D.rooms.map((r) => { const m = V.cut.vp, top = r.poly.map(([x, z]) => proj(m, x, 3.08, z)), fl = r.poly.map(([x, z]) => proj(m, x, .02, z)); const a = svg("path", "room floor"), b = svg("path", "room top"); a.setAttribute("d", path(fl)); b.setAttribute("d", path(top)); roomSvg.append(a, b); const c = r.poly.reduce((s, p) => [s[0] + p[0] / r.poly.length, s[1] + p[1] / r.poly.length], [0, 0]); return { ...r, top, fl, a, b, depth: proj(m, c[0], 1.5, c[1])[2], tipAt: proj(m, c[0], 3.08, c[1]) }; }).sort((p, q) => p.depth - q.depth);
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
  async function toHome() { if (S.stage === "rooms") { S.busy = true; await look.home(); } S.busy = false; hint(""); srcCut(); rest(null); for (const v of [vFly, ...Object.values(vInt)]) v.pause(); only(cut); setStage("home"); homeCard(); hint("Choose a room to walk into"); }

  // =====================================================================  3  inside
  const stops = D.stops, tOf = (i) => stops[i].frame / D.fps + .004;
  function playTo(v, tEnd, rate) { return new Promise((res) => { v.playbackRate = rate; const p = v.play(); if (p) p.catch(() => { }); const tick = () => { if (v.currentTime >= tEnd - .012 || v.ended) { v.pause(); v.playbackRate = 1; if (Math.abs(v.currentTime - tEnd) > .02) v.currentTime = tEnd; res(); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }); }
  const seek = (v, t) => new Promise((res) => { let did = false; const go = () => { if (did) return; did = true; if (Math.abs(v.currentTime - t) < .001 && v.readyState > 1) return res(); const ok = () => { v.removeEventListener("seeked", ok); res(); }; v.addEventListener("seeked", ok); v.currentTime = t; setTimeout(res, 2500); }; if (v.readyState >= 1) go(); else { v.addEventListener("loadedmetadata", go, { once: true }); setTimeout(go, 8000); } });
  async function stepInside(goal) {
    if (S.busy || S.stage !== "home") return; S.busy = true; hotRoom(null); setStage("flyin"); hint("");
    const v = vInt[S.theme]; src(vFly, "flyin.mp4"); srcRooms(S.theme); fetchStill(stopStill(0));
    // start both inside the tap itself: phones only let a video play when the tap asks for it
    const warm = hasWalk() && v.play(); if (warm) warm.then(() => v.pause()).catch(() => { });
    if (vFly.readyState >= 1) vFly.currentTime = 0; show(vFly, true);
    if (calm) await seek(vFly, Math.max(0, (vFly.duration || 5) - .05)); else { const p = vFly.play(); if (p) p.catch(() => { }); await Promise.race([new Promise((r) => vFly.addEventListener("ended", r, { once: true })), wait(15000)]); }
    if (hasWalk()) { v.pause(); await seek(v, tOf(0)); show(v, true); } show(cut, false); S.stop = 0; setStage("rooms"); panel(); roomName(); await rest(stopStill(0)); await wait(300); show(vFly, false); S.busy = false; crumbs(); lookHint(); if (goal > 0) goTo(goal);
  }
  async function goTo(i) {
    if (S.busy || S.stage !== "rooms" || i === S.stop || i < 0 || i >= stops.length) return; S.busy = true; const v = vInt[S.theme], from = S.stop; show($("#roomName"), false); await look.home(); S.stop = i; panel(); fetchStill(stopStill(i));
    if (i > from && !calm && hasWalk()) { await seek(v, tOf(from)); if (from === 1 || from === 5) { stage.classList.add("soft"); rest(null); await wait(420); stage.classList.remove("soft"); } const go = playTo(v, tOf(i), Math.min(3, 1 + (i - from - 1) * .7)); rest(null); await go; }
    else if (hasWalk()) { show(veil, true); await wait(330); rest(null); await seek(v, tOf(i)); }
    await rest(stopStill(i)); show(veil, false); roomName(); S.busy = false; lookHint();
  }
  async function setTheme(id) {
    if (S.busy || id === S.theme || S.stage !== "rooms") return; S.busy = true; const a = vInt[S.theme], b = vInt[id], was = look.on && look.view(); a.pause(); srcRooms(id); S.theme = id; panel();
    if (was) { await look.swap(); await rest(stopStill(S.stop)); } else { await look.home(); await rest(stopStill(S.stop)); await wait(430); }
    if (hasWalk()) { show(b, true); seek(b, tOf(S.stop)); } show(a, false); S.busy = false;
  }
  // ---- drag to look around: six pictures of the room from the same spot, joined in one view that starts exactly on the still
  const look = (() => {
    const cv = $("#look"), o = { on: false, yaw: 0, pit: 0, ty: 0, tp: 0, k: 1 }; let gl = null, U = {}, tex = [], key = "", raf = 0, mix = 1;
    const VS = "attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}", FS = "precision highp float;varying vec2 v;uniform samplerCube a,b;uniform float m;uniform vec3 X,Y,Z;uniform vec4 q;void main(){vec3 d=normalize(X*v.x*q.x+Y*(v.y*q.y-q.z)-Z);d.x=-d.x;vec3 c=mix(textureCube(a,d).rgb,textureCube(b,d).rgb,m);vec2 w=v*vec2(.4,.5);float g=smoothstep(0.,1.,(1.-dot(w,w)*.85)*1.1);c*=mix(.76,1.,g);gl_FragColor=vec4(c,1.);}";
    function init() { gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" }); if (!gl) return false; const pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(pr, h); } gl.linkProgram(pr); gl.useProgram(pr); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); for (const n of ["a", "b", "m", "X", "Y", "Z", "q"]) U[n] = gl.getUniformLocation(pr, n); gl.uniform1i(U.a, 0); gl.uniform1i(U.b, 1); return true; }
    const name = () => `${S.theme}-${S.stop}`;
    async function load(k) { const F = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => new Promise((r) => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(() => r(im)); im.onerror = () => r(null); im.src = `media/look/${lite ? "s" : "l"}/${k}-${i}.webp`; }))); if (F.some((f) => !f)) return null; const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); F.forEach((im, i) => gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im)); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, a, b); return t; }
    const rot = (v, ax, a) => { const c = Math.cos(a), s = Math.sin(a), d = v[0] * ax[0] + v[1] * ax[1] + v[2] * ax[2]; return [v[0] * c + (ax[1] * v[2] - ax[2] * v[1]) * s + ax[0] * d * (1 - c), v[1] * c + (ax[2] * v[0] - ax[0] * v[2]) * s + ax[1] * d * (1 - c), v[2] * c + (ax[0] * v[1] - ax[1] * v[0]) * s + ax[2] * d * (1 - c)]; };
    function draw() {
      const w = Math.round(innerWidth * Math.min(devicePixelRatio || 1, 2)), h = Math.round(innerHeight * Math.min(devicePixelRatio || 1, 2)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h);
      const B = V.look[S.stop], up = [0, 1, 0]; let R = B.X, T2 = B.Y, Q = B.Z; R = rot(R, up, o.yaw); T2 = rot(T2, up, o.yaw); Q = rot(Q, up, o.yaw); const ax = R; T2 = rot(T2, ax, o.pit); Q = rot(Q, ax, o.pit);
      const f = Math.tan(B.fov * Math.PI / 360), c = cover(), hx = f * PW / PH * innerWidth / (PW * c.s), hy = f * innerHeight / (PH * c.s); gl.uniform3fv(U.X, R); gl.uniform3fv(U.Y, T2); gl.uniform3fv(U.Z, Q); gl.uniform4f(U.q, hx, hy, f * V.shift, 0); gl.uniform1f(U.m, mix); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex[0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex[1] || tex[0]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const lim = () => { const p0 = Math.asin(Math.max(-1, Math.min(1, -V.look[S.stop].Z[1]))); o.tp = Math.max(-1.05 - p0, Math.min(.95 - p0, o.tp)); };
    function loop() { if (!o.on) { raf = 0; mini.aim(); return; } mini.aim(); o.yaw += (o.ty - o.yaw) * o.k; o.pit += (o.tp - o.pit) * o.k; draw(); raf = requestAnimationFrame(loop); }
    let loading = null;
    o.warm = () => { if (!gl && !init()) return Promise.resolve(false); const k = name(); if (key === k) return Promise.resolve(true); if (!loading || loading.k !== k) { loading = load(k).then((t) => { if (!t) return false; if (name() !== k) { gl.deleteTexture(t); return false; } if (!o.on) { for (const x of tex) if (x) gl.deleteTexture(x); tex = [t]; mix = 0; } else { tex[1] = t; } key = k; return true; }); loading.k = k; } return loading; };
    o.turn = (dx, dy) => { const f = V.look[S.stop].fov * Math.PI / 180 / (PH * cover().s); o.ty += dx * f; o.tp += dy * f; lim(); };
    o.begin = async () => { const at = S.stop, ok = await o.warm(); if (!ok || S.busy || S.stage !== "rooms" || S.stop !== at) return false; if (!o.on) { o.on = true; o.yaw = o.pit = 0; o.k = .22; draw(); show(cv, true); if (!raf) loop(); } return true; };
    o.off = () => { o.on = false; show(cv, false); o.yaw = o.pit = o.ty = o.tp = 0; };
    o.view = () => ({ yaw: o.yaw, pit: o.pit });
    o.home = async () => { if (!o.on) return; o.ty = Math.round(o.ty / (2 * Math.PI)) * 2 * Math.PI; o.tp = 0; o.k = .16; const t0 = performance.now(); await new Promise((r) => { const go = () => Math.abs(o.ty - o.yaw) + Math.abs(o.pit) < .004 || performance.now() - t0 > 1400 ? r() : requestAnimationFrame(go); go(); }); show(cv, false); await wait(260); o.on = false; o.yaw = o.pit = o.ty = o.tp = 0; };
    o.swap = async () => { const ok = await o.warm(); if (!ok) return o.home(); const t0 = performance.now(); await new Promise((r) => { const go = () => { mix = Math.min(1, (performance.now() - t0) / 420); mix < 1 ? requestAnimationFrame(go) : r(); }; go(); }); draw(); const old = tex[0]; tex = [tex[1]]; mix = 0; gl.deleteTexture(old); };
    return o;
  })();
  let looked = false; function lookHint() { if (!lite) look.warm(); if (!looked) { hint("Drag to look around"); } }
  // ---- mini plan: the real room outlines, every stop, and a cone that follows the view while you look around
  const mini = (() => {
    const box = $("#mini"), K = 9.6, map = (x, z) => [(17.9 - z) * K + 14, (x + 10.2) * K + 12]; let cone = null, dots = [];
    for (const r of D.rooms) { const p = svg("path", "mr"); p.setAttribute("d", path(r.poly.map(([x, z]) => map(x, z)))); box.append(p); }
    cone = svg("path", "cone"); box.append(cone);
    dots = stops.map((s, i) => { const [x, z] = D.spots[i], c = map(x, z), g = svg("g", "spot"), a = svg("circle", "hit"), b = svg("circle", "dot"); for (const [e, q] of [[a, 11], [b, 3.6]]) { e.setAttribute("cx", c[0]); e.setAttribute("cy", c[1]); e.setAttribute("r", q); } const t = svg("title"); t.textContent = s.name; g.append(t, a, b); g.addEventListener("click", () => goTo(i)); box.append(g); return g; });
    const aim = () => { const B = V.look[S.stop], c = Math.cos(look.yaw), s = Math.sin(look.yaw), fx = -B.Z[0], fz = -B.Z[2], dx = fx * c + fz * s, dz = -fx * s + fz * c, l = Math.hypot(dx, dz) || 1, o = map(...D.spots[S.stop]), ux = -dz / l, uy = dx / l, h = Math.atan(Math.tan(B.fov * Math.PI / 360) * (tall ? .5625 : 1.7778)), R = 46; const arm = (a) => [o[0] + (ux * Math.cos(a) - uy * Math.sin(a)) * R, o[1] + (ux * Math.sin(a) + uy * Math.cos(a)) * R]; const p = arm(-h), q = arm(h); cone.setAttribute("d", `M${o[0].toFixed(1)} ${o[1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}A${R} ${R} 0 0 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}Z`); };
    return { aim, at: () => { dots.forEach((g, i) => g.classList.toggle("on", i === S.stop)); aim(); } };
  })();
  function nextBtn() { const b = $("#next"), n = stops[S.stop + 1]; b.innerHTML = n ? `<span>Continue to</span><b>${n.name}</b>` : `<span>Back to the</span><b>Floor plan</b>`; b.onclick = () => { if (S.busy) return; n ? goTo(S.stop + 1) : toHome(); }; }
  function roomName() { mini.at(); nextBtn(); const r = $("#roomName"); const s = stops[S.stop]; r.innerHTML = `<b>${s.name}</b><span>${s.sub}</span>`; show(r, S.stage === "rooms"); }
  function panel() {
    const p = $("#panel"), th = D.themes; p.innerHTML = `<h2>Your home</h2><p class="lead">Level ${S.level}, Residence 01</p><p class="note" style="margin-top:4px;color:#ded7ea;font-size:14px">${about(S.level).join(', ')}</p>
      <h3>See the rooms</h3><div class="rooms">${stops.map((s, i) => `<button type="button" data-i="${i}" ${i === S.stop ? 'aria-current="true"' : ""}><img src="media/thumbs/${S.theme}-${i}.jpg" alt=""><span>${s.name}</span></button>`).join("")}</div>
      <h3>Try a different interior</h3><div class="styles">${th.map((t) => `<button type="button" data-t="${t.id}" aria-pressed="${t.id === S.theme}"><span class="sw">${t.sw.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span><b>${t.name}</b><small>${t.desc}</small></span></button>`).join("")}</div>
      <button class="ghost" type="button" id="backHome">Back to the floor plan</button>`;
    const cur = p.querySelector(".rooms [aria-current]"); if (cur) cur.parentElement.scrollLeft = cur.offsetLeft - 70;
    p.querySelectorAll(".rooms button").forEach((b) => b.onclick = () => goTo(+b.dataset.i)); p.querySelectorAll(".styles button").forEach((b) => b.onclick = () => setTheme(b.dataset.t)); $("#backHome").onclick = () => { if (!S.busy) toHome(); };
  }
  addEventListener("keydown", (e) => { if (e.target.matches("input")) { if (e.key === "Enter" && S.stage === "tower") openLevel(setLvl(+lvl.value)); return; } if (S.stage === "rooms") { if (e.key === "ArrowRight") goTo(S.stop + 1); if (e.key === "ArrowLeft") goTo(S.stop - 1); } if (S.stage === "tower") { if (e.key === "ArrowRight") { hero.goal = Math.min(HN - 1, hero.goal + 4); } if (e.key === "ArrowLeft") { hero.goal = Math.max(0, hero.goal - 4); } if (e.key === "ArrowUp") { setLvl(+lvl.value + 1); e.preventDefault(); } if (e.key === "ArrowDown") { setLvl(+lvl.value - 1); e.preventDefault(); } } if (e.key === "Escape") { if (S.stage === "rooms" && !S.busy) toHome(); else if (S.stage === "home") toTower(); } });
  // share the page: the phone's own share sheet, or a copied link
  $("#share").onclick = async () => { const url = "https://avaan-concept-site.vercel.app/", title = "Possession 2030. Walk in today."; if (navigator.share) { try { await navigator.share({ title, text: "Pick a floor and walk through this Mumbai home before it's built. A concept by Modak AI.", url }); } catch (e) { } return; } let ok = true; try { await navigator.clipboard.writeText(url); } catch (e) { ok = false; } const h = $("#hint"), was = h.textContent, on = h.classList.contains("on"), msg = ok ? "Link copied" : "Copy the link from the address bar"; hint(msg); setTimeout(() => { if (h.textContent === msg) hint(on ? was : ""); }, 1800); };
  let turn = 0;
  addEventListener("resize", () => { if (isTall() !== tall) { clearTimeout(turn); turn = setTimeout(() => { if (isTall() !== tall) location.reload(); }, 250); return; } if (S.hot) markLevel(S.hot); hotRoom(null); });
  $("#brand").onclick = (e) => { e.preventDefault(); if (!S.busy && hero.ready && S.stage !== "load" && S.stage !== "intro") toTower(); };

  // =====================================================================  0  opening
  async function start() {
    setStage("load"); show(vIntro, true); show($("#load"), true); requestAnimationFrame(heroLoop);
    let skipped = calm; $("#skip").onclick = () => { skipped = true; vIntro.pause(); vIntro.dispatchEvent(new Event("ended")); };
    await Promise.race([new Promise((r) => vIntro.readyState >= 4 ? r() : vIntro.addEventListener("canplaythrough", r, { once: true })), wait(7000)]);
    setStage("intro"); show(vIntro, true); fetchStill(`hero-${String(HMID * step).padStart(3, "0")}.webp`); const ready = loadHero();
    if (!skipped) { try { await vIntro.play(); await new Promise((r) => vIntro.addEventListener("ended", r, { once: true })); } catch (e) { } }
    rest(`hero-${String(HMID * step).padStart(3, "0")}.webp`); await ready; hero.pos = hero.goal = HMID; toTower(true); src(vReveal, "reveal.mp4"); if (!lite) { src(vFly, "flyin.mp4"); srcRooms(S.theme); }
  }
  start();
  window.__avaan = { S, look, rest, openLevel, stepInside, goTo, setTheme, toHome, toTower, hero, setLvl };
})();
