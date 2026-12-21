import { clearStash, stash } from "./client";
import { hevcConfig } from "../engine/heif";
import { rank, type Entry } from "./search";

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
let index: Promise<Entry[]>;
const list = () => (index ??= fetch("/tools.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch((e) => { index = undefined; throw e; }));
const KIND: Record<string, string> = { image: "Images", pdf: "PDF", video: "Video" };

// A file handed between tools is stored only for the navigation. Anything left from an interrupted one is removed here.
// A page prerendered on hover waits until it is shown, so it cannot clear a hand-over the current page is still writing.
const whenShown = (fn: () => void) => ((document as any).prerendering ? document.addEventListener("prerenderingchange", fn, { once: true }) : fn());
if (!new URLSearchParams(location.search).has("with")) whenShown(() => clearStash().catch(() => { /* Storage may be unavailable, and then nothing was stored. */ }));

// Only these keys are kept: model consent, chosen settings, recent tool names, the sidebar width and scroll offset, and a dismissed install offer.
// Earlier versions stored typed text with settings; anything else is deleted.
try { for (const k of Object.keys(localStorage)) if (k.startsWith("lathe:") && !/^lathe:((model|settings):|(recent|rail|rail-y|install)$)/.test(k)) localStorage.removeItem(k); } catch { /* Private windows can refuse storage. */ }

// The finder. With no query it lists recent tools, then every tool by kind, so on a phone it is also the tool switcher.
const dlg = $<HTMLDialogElement>("dialog.palette"), input = dlg.querySelector("input"), ul = dlg.querySelector("ul");
let hits: Entry[] = [], sel = 0, scope = "", searching: Promise<void> = Promise.resolve();
const glyph = (group: string) => { const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), use = document.createElementNS(NS, "use"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("class", "ico"); use.setAttribute("href", `#g-${group.toLowerCase()}`); svg.append(use); return svg; };
const note = (text: string, action?: [string, () => void]) => { const li = document.createElement("li"); li.className = "none"; li.role = "presentation"; li.append(Object.assign(document.createElement("p"), { textContent: text })); if (action) { const b = Object.assign(document.createElement("button"), { type: "button", className: "btn alt small", textContent: action[0] }); b.onclick = action[1]; li.append(b); } return li; };
const draw = (sections?: [string, Entry[]][]) => {
  const groups = sections ?? [["", hits]];
  let i = 0;
  ul.replaceChildren(...groups.flatMap(([title, items]) => [...(title ? [Object.assign(document.createElement("li"), { className: "sect", role: "presentation", textContent: title })] : []), ...items.map((t) => {
    const li = document.createElement("li"), a = document.createElement("a"), s = document.createElement("small"), n = i++;
    li.role = "none"; a.id = `palette-${n}`; a.role = "option"; a.setAttribute("aria-selected", String(n === sel)); a.dataset.tool = "";
    a.href = `/${t.id}`; a.tabIndex = -1; a.className = t.kind; a.append(glyph(t.group), Object.assign(document.createElement("span"), { textContent: t.name })); s.textContent = `${KIND[t.kind] ?? "Images"}, ${t.group}`; a.append(s); li.append(a); return li;
  })]));
  if (hits.length) input.setAttribute("aria-activedescendant", `palette-${sel}`); else input.removeAttribute("aria-activedescendant");
};
const select = (n: number) => { sel = n; ul.querySelectorAll("[role=option]").forEach((a, i) => a.setAttribute("aria-selected", String(i === sel))); input.setAttribute("aria-activedescendant", `palette-${sel}`); ul.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" }); };
const search = () => (searching = find());
const find = async () => {
  const q = input.value.trim();
  let all: Entry[];
  try { all = await list(); } catch { hits = []; ul.replaceChildren(note("The tool list could not be loaded.", ["Try again", search])); return; }
  sel = 0;
  if (q) {
    hits = rank(all, q).slice(0, 30);
    if (hits.length) draw(); else ul.replaceChildren(note(`No tool matches “${q}”. Try a format, like “heic”, or a task, like “merge”.`));
    return;
  }
  const pool = scope ? all.filter((t) => t.kind === scope) : all, mine = scope ? [] : recent().map((id) => all.find((t) => t.id === id)).filter(Boolean);
  const sections: [string, Entry[]][] = [...(mine.length ? [["Recent", mine] as [string, Entry[]]] : []), ...Object.keys(KIND).map((k) => [KIND[k], pool.filter((t) => t.kind === k && !mine.includes(t))] as [string, Entry[]]).filter(([, l]) => l.length)];
  hits = sections.flatMap(([, l]) => l); draw(sections);
};
const openPalette = (q = "", kind = "", fromKeyboard = false) => { input.value = q; scope = kind; dlg.classList.toggle("instant", fromKeyboard); dlg.showModal(); search(); };
// A search from the address bar or a search engine arrives as ?q=, and opens the finder with that query.
const asked = new URLSearchParams(location.search).get("q");
if (asked) whenShown(() => { openPalette(asked.slice(0, 80)); history.replaceState(null, "", location.pathname + location.hash); });
input.addEventListener("input", () => { scope = ""; search(); });
input.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); select((sel + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % (hits.length || 1)); }
  // Opening goes through the link itself, so an open file is carried along exactly as a click would carry it.
  // Enter typed before the list for the latest keystroke is drawn waits for it, so it never opens the previous query's first hit.
  if (e.key === "Enter") { e.preventDefault(); searching.then(() => { if (hits[sel]) ul.querySelector<HTMLAnchorElement>(`#palette-${sel}`)?.click(); }); }
});
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
dlg.querySelector<HTMLButtonElement>(".pal-close").onclick = () => dlg.close();
document.querySelectorAll<HTMLElement>("[data-palette], [data-find-kind]").forEach((b) => b.addEventListener("click", () => openPalette("", b.dataset.findKind ?? "")));
addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); dlg.open ? dlg.close() : openPalette("", "", true); } });
// Only the finder's own hint names the modifier key. Every other key cap is the same on every system.
if (!/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelectorAll("kbd[data-mod]").forEach((k) => (k.textContent = "Ctrl K"));
if ("serviceWorker" in navigator && !import.meta.env.DEV) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => { /* Offline support is optional. A navigation can also abort registration. */ }));

// Home: the spindle, and routing a dropped file to the right tools
const spindle = $("#spindle");
if (spindle) {
  let spin = 0;
  const route = async (files: File[]) => {
    if (!files.length) return;
    const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name), pdfs = files.filter(isPdf).length, heic = files.some((f) => /\.hei[cf]$/i.test(f.name) || /hei[cf]/.test(f.type)), svg = files.every((f) => /\.svg$/i.test(f.name));
    const every = (re: RegExp) => files.every((f) => re.test(f.name));
    const ids = every(/\.(mp4|m4v|mov|mkv|webm)$/i) ? ["remove-video-metadata", "share-check", "trim-video", "extract-audio", "convert-video"] : every(/\.docx$/i) ? ["word-to-pdf", "word-to-markdown", "share-check"] : every(/\.(xlsx|csv|tsv)$/i) ? ["excel-to-pdf"] : pdfs === files.length ? (pdfs > 1 ? ["merge-pdf", "compress-pdf", "protect-pdf", "organize-pdf", "pdf-metadata", "watermark-pdf"] : ["compress-pdf", "organize-pdf", "split-pdf", "protect-pdf", "share-check", "pdf-to-images", "pdf-to-text", "sign-pdf", "redact-pdf"])
      : pdfs ? ["images-to-pdf"] : svg ? ["optimize-svg", "svg-to-png", "convert-image"]
      : [...(heic ? ["heic-to-jpg", "heic-to-png"] : []), "compress-image", "convert-image", "resize-image", ...(files.length > 1 ? ["images-to-pdf", "scan-to-pdf", "collage", "make-gif"] : ["crop-image", "scan-to-pdf", "remove-background", "adjust-image", "share-check", "remove-metadata", "ocr-image"])];
    if (pdfs && pdfs !== files.length) { const pics = files.filter((f) => !isPdf(f)); files = pics; }
    const all = await list(), box = $("#route");
    const size = files.reduce((a, f) => a + f.size, 0), kb = size < 1048576 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / 1048576).toFixed(1)} MB`;
    box.querySelector(".route-file").textContent = `${files.length === 1 ? (files[0].name.split(".").pop() ?? "").slice(0, 4).toUpperCase() || "FILE" : `${files.length} files`} · ${kb}`;
    box.querySelector("h2").textContent = files.length === 1 ? `What should happen to ${files[0].name}?` : `What should happen to these ${files.length} files?`;
    box.querySelector(".chips").replaceChildren(...ids.map((id) => { const a = document.createElement("a"), t = all.find((x) => x.id === id); a.className = "chip"; a.href = `/${id}?with=files`; a.textContent = t.name; a.onclick = async (e) => {
      e.preventDefault();
      try { await stash(files); location.href = a.href; }
      catch { clearStash().catch(() => {}); box.querySelector(".stash-full")?.remove(); const m = document.createElement("p"); m.className = "alert stash-full"; m.role = "alert"; m.textContent = "Your browser storage is full. Open the tool first, then add your file there."; box.append(m); }
    }; a.prepend(glyph(t.group)); return a; }));
    box.classList.add("on"); box.scrollIntoView({ block: "nearest", behavior: "smooth" });
    spin = 1;
  };
  const inp = $<HTMLInputElement>("#home-input");
  inp.addEventListener("change", () => route([...inp.files]));
  const veil = (on: boolean) => document.body.classList.toggle("dragging", on);
  addEventListener("dragover", (e) => { e.preventDefault(); spin = 1; veil(true); });
  addEventListener("dragleave", (e) => { if (!e.relatedTarget) { spin = 0; veil(false); } });
  addEventListener("drop", (e) => { e.preventDefault(); veil(false); route([...e.dataTransfer.files]); });
  addEventListener("paste", (e) => route([...e.clipboardData.files]));
  (window as any).launchQueue?.setConsumer?.(async (p: any) => route(await Promise.all(p.files.map((h: any) => h.getFile()))));

  // The workpiece: a turned steel profile with brass collars, lit by a light that follows the pointer.
  // Compiling the shader is slow on phones, so it waits until the page has finished its first work.
  const c = spindle.querySelector("canvas"), whenIdle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
  whenIdle(() => {
    const gl = c.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return;
    const FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float T, A; uniform vec2 R, L; uniform vec3 B;
float sb(float a,float b,float x){return smoothstep(a,b,x);}
float rad(float x){ float r=.46; r-=.13*sb(.135,.15,x); r+=.09*sb(.25,.262,x)-.09*sb(.33,.342,x); r-=.08*sb(.46,.49,x); r+=.05*(1.-pow(abs(x-.62)/.13,2.))*step(abs(x-.62),.13); r+=.12*sb(.76,.772,x)-.04*sb(.87,.88,x); r-=.13*sb(.955,.97,x); r+=.012*sin(x*170.)*step(.5,fract(x*2.))*step(.49,x)*step(x,.495); return r; }
float h(float n){return fract(sin(n)*43758.5453);} float noise(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
bool brass(float x){return (x>.25&&x<.342)||(x>.87&&x<.955);}
void main(){ float x=v.x, y=v.y-.5, r=rad(x), e=fwidth(y)*1.2, m=1.-smoothstep(r-e,r+e,abs(y)); if(m<=0.){o=vec4(0);return;}
 float dx=.0016, s=(rad(x+dx)-rad(x-dx))/(2.*dx), ny=y/r; float nz=sqrt(max(0.,1.-ny*ny)); vec3 n=normalize(vec3(-s*ny*nz*.75,ny,nz));
 float ang=asin(clamp(ny,-1.,1.)), g=noise(x*R.x*.52+sin(ang*2.+T)*.28)*.5+noise(x*R.x*.17+7.)*.5; float cut=sin(x*R.x*.9+ang*2.)*.5+.5;
 vec3 l=normalize(vec3(L.x-x,L.y,.72)), V=vec3(0,0,1), H=normalize(l+V); vec3 tan=vec3(0,1,0); tan=normalize(tan-n*dot(n,tan)); float th=dot(tan,H), nh=max(dot(n,H),0.), sp=pow(max(0.,sqrt(max(0.,1.-th*th))),170.)*.95+pow(nh,18.)*.2;
 float pass=exp(-pow((x-fract(T*.055)*1.3+.15)/.035,2.))*A*.65; float env=.17+.72*pow(.5+.5*n.y,2.2)+.26*pow(max(0.,1.-abs(n.y-.42)*3.3),3.)+.12*pow(max(0.,-n.y),3.);
 vec3 base=brass(x)?vec3(.86,.64,.3):mix(vec3(.5,.56,.67),vec3(.72,.77,.85),g); vec3 c=base*(env*(.76+.3*g)+.05*cut)+mix(vec3(1),base,brass(x)?.55:.15)*(sp*(.68+.5*g)+pass);
 float edge=smoothstep(.035,.0,abs(s)>1.2?.0:1.), steps=smoothstep(.6,3.5,abs(s)); c*=1.-steps*.34; c+=edge*0.; c*=.68+.32*nz; c=pow(c,vec3(.92)); o=vec4(c*m,m); }`;
    const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0,1); }`;
    const compile = (t: number, src: string) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const U = { T: gl.getUniformLocation(prog, "T"), A: gl.getUniformLocation(prog, "A"), R: gl.getUniformLocation(prog, "R"), L: gl.getUniformLocation(prog, "L") };
    c.style.background = "transparent"; spindle.style.background = "none";
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lx = 0.32, ly = 0.34, tx = 0.32, ty = 0.34, t = 0, a = 0, last = performance.now(), visible = true, raf = 0;
    addEventListener("pointermove", (e) => { const b = c.getBoundingClientRect(); tx = (e.clientX - b.left) / b.width; ty = Math.max(-0.4, Math.min(0.9, 0.5 - (e.clientY - b.top) / b.height)); if (still) frame(performance.now()); }, { passive: true });
    const size = () => { const k = Math.min(devicePixelRatio, 2), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); } };
    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; size();
      lx += (tx - lx) * Math.min(1, dt * 5); ly += (ty - ly) * Math.min(1, dt * 5); a += (spin - a) * Math.min(1, dt * 3); t += dt * (0.22 + a * 3);
      gl.uniform1f(U.T, t); gl.uniform1f(U.A, a); gl.uniform2f(U.R, c.clientWidth, c.clientHeight); gl.uniform2f(U.L, lx, ly); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!still && visible && !document.hidden) raf = requestAnimationFrame(frame); else raf = 0;
    }
    const wake = () => { if (!raf && !still) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(c);
    document.addEventListener("visibilitychange", wake);
    addEventListener("resize", () => (still ? frame(performance.now()) : wake()));
    frame(performance.now());
  });
}

// Recently opened tools. Only tool names are kept, never a file or anything typed.
function recent(): string[] { try { const r = JSON.parse(localStorage.getItem("lathe:recent") ?? "[]"); return Array.isArray(r) ? r.filter((x) => typeof x === "string").slice(0, 8) : []; } catch { return []; } }
const benchTool = $("#bench")?.dataset.tool;
// Recorded only once the page is shown: a tool prerendered because the pointer passed over its link was not opened.
if (benchTool) whenShown(() => { try { const id = JSON.parse(benchTool).id as string; localStorage.setItem("lathe:recent", JSON.stringify([id, ...recent().filter((x) => x !== id)].slice(0, 8))); } catch { /* Recent tools just will not show. */ } });
const recentHosts = [$("#recent"), $(".rail-recent")].filter(Boolean);
if (recentHosts.length && recent().length) list().then((all) => {
  const here = benchTool ? JSON.parse(benchTool).id : "";
  const items = recent().filter((id) => id !== here).map((id) => all.find((t) => t.id === id)).filter(Boolean).slice(0, 4);
  if (!items.length) return;
  for (const host of recentHosts) {
    const rail = host.classList.contains("rail-recent");
    host.querySelector("ul").replaceChildren(...items.map((t) => {
      const li = document.createElement("li"), a = document.createElement("a"); a.href = `/${t.id}`; a.dataset.tool = "";
      if (rail) a.append(Object.assign(document.createElement("span"), { textContent: t.name }));
      else { a.className = `tile ${t.kind}`; const i = document.createElement("span"), x = document.createElement("span"), b = document.createElement("b"), m = document.createElement("small"); i.className = "tile-ico"; i.append(glyph(t.group)); x.className = "tile-t"; b.textContent = t.name; m.textContent = `${KIND[t.kind] ?? "Images"}, ${t.group}`; x.append(b, m); a.append(i, x); }
      li.append(a); return li;
    }));
    host.hidden = false;
  }
}).catch(() => { /* The list is optional. */ });

// The sidebar button: on a wide window it narrows the sidebar to icons; on a phone, where there is no sidebar, it opens the tool switcher.
const railBtn = $<HTMLButtonElement>(".railbtn"), rail = $("#rail"), narrow = matchMedia("(max-width: 940px)");
if (railBtn && rail) {
  const setMin = (on: boolean) => { document.body.classList.toggle("rail-min", on); try { on ? localStorage.setItem("lathe:rail", "min") : localStorage.removeItem("lathe:rail"); } catch { /* Not remembered. */ } };
  const label = () => { railBtn.ariaLabel = narrow.matches ? "Tools" : document.body.classList.contains("rail-min") ? "Show sidebar" : "Hide sidebar"; railBtn.toggleAttribute("aria-expanded", false); if (!narrow.matches) railBtn.setAttribute("aria-expanded", String(!document.body.classList.contains("rail-min"))); };
  railBtn.onclick = () => { if (narrow.matches) openPalette(); else { setMin(!document.body.classList.contains("rail-min")); label(); } };
  narrow.addEventListener("change", label); label();
  // A group clicked in the narrow sidebar opens the sidebar out, so its tools can be read.
  rail.addEventListener("click", (e) => { if (document.body.classList.contains("rail-min") && (e.target as Element).closest("summary")) { setMin(false); label(); } });
  // The current tool is brought into view only when the restored position does not already show it.
  const cur = rail.querySelector<HTMLElement>("[aria-current=page]");
  if (cur) { const r = cur.getBoundingClientRect(), b = rail.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) cur.scrollIntoView({ block: "center" }); }
}

// The status in the bar says where the work happens, and notices when the network goes.
const status = $("#status span");
const net = () => { status.textContent = navigator.onLine ? "On this device" : "Offline, on this device"; $("#status").classList.toggle("off", !navigator.onLine); };
addEventListener("online", net); addEventListener("offline", net); net();

// The status popover: what this browser can do, checked when it is first opened rather than claimed.
const device = $("#device");
device?.addEventListener("toggle", () => {
  if (device.dataset.checked) return; device.dataset.checked = "1";
  const caps = device.querySelector(".caps"), put = (k: string, text: string, ok: boolean) => { const li = caps.querySelector<HTMLElement>(`[data-cap=${k}]`); li.querySelector("span").textContent = text; li.dataset.ok = String(ok); };
  const cores = navigator.hardwareConcurrency;
  put("cores", cores ? `${cores} logical cores. Engines run in background workers, so the window stays responsive.` : "Engines run in background workers, so the window stays responsive.", true);
  (async () => { try { return !!(await (navigator as any).gpu?.requestAdapter()); } catch { return false; } })().then((gpu) => put("gpu", gpu ? "WebGPU is available, so models run on your graphics chip." : "No WebGPU here, so models run on the processor. They work, more slowly.", gpu));
  (typeof VideoEncoder === "undefined" ? Promise.resolve(false) : VideoEncoder.isConfigSupported(hevcConfig(1280, 720, 80)).then((r) => !!r.supported, () => false)).then((ok) => put("hevc", ok ? "This browser has an HEVC encoder, so Lathe can write HEIC." : "No HEVC encoder in this browser, so HEIC can be opened but not saved.", ok));
  (navigator.storage?.estimate?.() ?? Promise.reject()).then((e) => { const free = (e.quota - e.usage) / 1073741824; put("disk", free >= 1 ? `About ${Math.floor(free)} GB free for models, which download once and stay cached.` : `About ${Math.round(free * 1024)} MB free for models. The largest needs about 141 MB.`, free > 0.3); }, () => put("disk", "Models download once, after you agree, and stay cached.", true));
});

// Installing is offered once Lathe has been used for more than one tool, in the sidebar's foot, and never again once dismissed.
const install = $<HTMLButtonElement>(".rail .install");
let deferred: any = null;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); deferred = e;
  let dismissed = false; try { dismissed = localStorage.getItem("lathe:install") === "no"; } catch { /* Offer anyway. */ }
  if (install && !dismissed && recent().length >= 2) install.hidden = false;
});
if (install) install.onclick = async () => { if (!deferred) return; deferred.prompt(); const { outcome } = await deferred.userChoice; deferred = null; install.hidden = true; if (outcome !== "accepted") try { localStorage.setItem("lathe:install", "no"); } catch { /* Offered again later. */ } };
addEventListener("appinstalled", () => { if (install) install.hidden = true; });
