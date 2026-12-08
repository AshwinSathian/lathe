import { clearStash, stash } from "./client";
import { hevcConfig } from "../engine/heif";

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
type Entry = { id: string; name: string; kind: string; group: string; blurb: string; accepts: string };
let index: Promise<Entry[]>;
const list = () => (index ??= fetch("/tools.json").then((r) => r.json()).catch((e) => { index = undefined; throw e; }));

// A file handed between tools is stored only for the navigation. Anything left from an interrupted one is removed here.
// A page prerendered on hover waits until it is shown, so it cannot clear a hand-over the current page is still writing.
const whenShown = (fn: () => void) => ((document as any).prerendering ? document.addEventListener("prerenderingchange", fn, { once: true }) : fn());
if (!new URLSearchParams(location.search).has("with")) whenShown(() => clearStash().catch(() => { /* Storage may be unavailable, and then nothing was stored. */ }));

// Earlier versions stored typed text with settings. Anything in the old format is deleted.
try { for (const k of Object.keys(localStorage)) if (k.startsWith("lathe:") && !/^lathe:((model|settings):|recent$)/.test(k)) localStorage.removeItem(k); } catch { /* Private windows can refuse storage. */ }

// Command palette
const dlg = $<HTMLDialogElement>("dialog.palette"), input = dlg.querySelector("input"), ul = dlg.querySelector("ul");
let hits: Entry[] = [], sel = 0;
const glyph = (group: string) => { const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), use = document.createElementNS(NS, "use"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("class", "ico"); use.setAttribute("href", `#g-${group.toLowerCase()}`); svg.append(use); return svg; };
const score = (t: Entry, q: string) => {
  const name = t.name.toLowerCase(), id = t.id.replace(/-/g, " "), hay = `${name} ${id} ${t.blurb.toLowerCase()} ${t.group.toLowerCase()}`, words = q.split(/\s+/).filter(Boolean);
  if (!words.every((w) => hay.includes(w))) return 0;
  return (name === q || id === q ? 100 : 0) + (name.startsWith(q) ? 40 : 0) + words.reduce((a, w) => a + (name.includes(w) || id.includes(w) ? 10 : 1), 0) - name.length / 40;
};
const draw = () => {
  ul.replaceChildren(...hits.map((t, i) => {
    const li = document.createElement("li"), a = document.createElement("a"), s = document.createElement("small");
    li.role = "none"; a.id = `palette-${i}`; a.role = "option"; a.setAttribute("aria-selected", String(i === sel));
    a.href = `/${t.id}`; a.tabIndex = -1; a.className = t.kind; a.append(glyph(t.group), Object.assign(document.createElement("span"), { textContent: t.name })); s.textContent = `${({ pdf: "PDF", video: "Video" } as Record<string, string>)[t.kind] ?? "Images"}, ${t.group}`; a.append(s); li.append(a); return li;
  }));
  if (hits.length) input.setAttribute("aria-activedescendant", `palette-${sel}`); else input.removeAttribute("aria-activedescendant");
  ul.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
};
const search = async () => {
  const q = input.value.trim().toLowerCase(), all = await list().catch(() => [] as Entry[]);
  hits = q ? all.map((t) => [t, score(t, q)] as const).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 30).map((x) => x[0]) : [...recent().map((id) => all.find((t) => t.id === id)).filter(Boolean), ...all].filter((t, i, a) => a.indexOf(t) === i).slice(0, 12);
  sel = 0; draw();
};
const openPalette = (q = "") => { input.value = q; dlg.showModal(); search(); };
// A search from the address bar or a search engine arrives as ?q=, and opens the finder with that query.
const asked = new URLSearchParams(location.search).get("q");
if (asked) whenShown(() => { openPalette(asked.slice(0, 80)); history.replaceState(null, "", location.pathname + location.hash); });
input.addEventListener("input", search);
input.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % (hits.length || 1); draw(); }
  if (e.key === "Enter" && hits[sel]) location.href = `/${hits[sel].id}`;
});
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
document.querySelectorAll("[data-palette]").forEach((b) => b.addEventListener("click", () => openPalette()));
addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); dlg.open ? dlg.close() : openPalette(); } });
if (/Win|Linux/.test(navigator.platform)) document.querySelectorAll("kbd").forEach((k) => (k.textContent = "Ctrl K"));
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
if (benchTool) try { const id = JSON.parse(benchTool).id as string; localStorage.setItem("lathe:recent", JSON.stringify([id, ...recent().filter((x) => x !== id)].slice(0, 8))); } catch { /* Recent tools just will not show. */ }
const recentHosts = [$("#recent"), $(".rail-recent")].filter(Boolean);
if (recentHosts.length && recent().length) list().then((all) => {
  const here = benchTool ? JSON.parse(benchTool).id : "";
  const items = recent().filter((id) => id !== here).map((id) => all.find((t) => t.id === id)).filter(Boolean).slice(0, 6);
  if (!items.length) return;
  for (const host of recentHosts) {
    const rail = host.classList.contains("rail-recent");
    host.querySelector("ul").replaceChildren(...items.map((t) => {
      const li = document.createElement("li"), a = document.createElement("a"); a.href = `/${t.id}`;
      if (rail) a.textContent = t.name;
      else { a.className = `tile ${t.kind}`; const i = document.createElement("span"), x = document.createElement("span"), b = document.createElement("b"), m = document.createElement("small"); i.className = "tile-ico"; i.append(glyph(t.group)); x.className = "tile-t"; b.textContent = t.name; m.textContent = t.kind === "pdf" ? `PDF, ${t.group}` : `Images, ${t.group}`; x.append(b, m); a.append(i, x); }
      li.append(a); return li;
    }));
    host.hidden = false;
  }
}).catch(() => { /* The list is optional. */ });

// The rail is always in view on a wide screen. On a narrower one it slides over the page from the menu button.
const railBtn = $<HTMLButtonElement>(".railbtn"), rail = $("#rail");
if (railBtn && rail) {
  const set = (on: boolean) => { document.body.classList.toggle("rail-open", on); railBtn.setAttribute("aria-expanded", String(on)); railBtn.setAttribute("aria-label", on ? "Hide tools" : "Show tools"); if (on) rail.querySelector<HTMLElement>("a")?.focus(); };
  railBtn.onclick = () => set(!document.body.classList.contains("rail-open"));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("rail-open")) { set(false); railBtn.focus(); } });
  document.addEventListener("click", (e) => { if (document.body.classList.contains("rail-open") && !rail.contains(e.target as Node) && !railBtn.contains(e.target as Node)) set(false); });
  rail.querySelector("[aria-current=page]")?.scrollIntoView({ block: "center" });
}

// The status in the bar says where the work happens, and notices when the network goes.
const status = $("#status span");
const net = () => { status.textContent = navigator.onLine ? "On this device" : "Offline, on this device"; $("#status").classList.toggle("off", !navigator.onLine); };
addEventListener("online", net); addEventListener("offline", net); net();

// Home: the library filter, the kind switch, and the "/" shortcut.
const filter = $<HTMLInputElement>("#lib-filter");
if (filter) {
  let kind = "";
  const apply = () => {
    const words = filter.value.trim().toLowerCase().split(/\s+/).filter(Boolean); let shown = 0;
    document.querySelectorAll<HTMLElement>(".library .kind").forEach((k) => {
      const kindOk = !kind || k.dataset.kind === kind; let inKind = 0;
      k.querySelectorAll<HTMLElement>(".group").forEach((g) => {
        let n = 0; g.querySelectorAll<HTMLElement>(".tile").forEach((t) => { const ok = kindOk && words.every((w) => t.dataset.find.includes(w)); t.parentElement.hidden = !ok; n += +ok; });
        g.hidden = !n; inKind += n;
      });
      k.hidden = !inKind; shown += inKind;
    });
    $(".lib-empty").hidden = shown > 0;
  };
  filter.addEventListener("input", apply);
  filter.addEventListener("keydown", (e) => { if (e.key === "Enter") { const first = document.querySelector<HTMLAnchorElement>(".library li:not([hidden]) .tile"); if (first) location.href = first.href; } if (e.key === "Escape") { filter.value = ""; apply(); filter.blur(); } });
  document.querySelectorAll<HTMLButtonElement>(".library .seg button").forEach((b) => (b.onclick = () => { kind = b.dataset.kind; document.querySelectorAll(".library .seg button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); apply(); }));
  addEventListener("keydown", (e) => { if (e.key === "/" && !(e.target as Element).closest?.("input, textarea, select, [contenteditable]") && !dlg.open) { e.preventDefault(); filter.focus(); filter.scrollIntoView({ block: "center", behavior: "smooth" }); } });
}

// A light follows the pointer across tiles, panels and the bay. One listener sets the position on whatever is under it.
addEventListener("pointermove", (e) => { const n = (e.target as Element)?.closest?.<HTMLElement>(".tile, .bay, .caps li"); if (!n) return; const b = n.getBoundingClientRect(); n.style.setProperty("--mx", `${e.clientX - b.left}px`); n.style.setProperty("--my", `${e.clientY - b.top}px`); }, { passive: true });

// Home: what this browser can do, checked here rather than claimed.
const caps = $(".caps");
if (caps) {
  const put = (k: string, text: string, ok: boolean) => { const li = caps.querySelector<HTMLElement>(`[data-cap=${k}]`); li.querySelector("span").textContent = text; li.dataset.ok = String(ok); };
  const cores = navigator.hardwareConcurrency;
  put("cores", cores ? `${cores} logical cores. Engines run in background workers, so the page stays responsive.` : "Engines run in background workers, so the page stays responsive.", true);
  (async () => { try { return !!(await (navigator as any).gpu?.requestAdapter()); } catch { return false; } })().then((gpu) => put("gpu", gpu ? "WebGPU is available, so models run on your graphics chip." : "No WebGPU here, so models run on the processor. They work, more slowly.", gpu));
  (typeof VideoEncoder === "undefined" ? Promise.resolve(false) : VideoEncoder.isConfigSupported(hevcConfig(1280, 720, 80)).then((r) => !!r.supported, () => false)).then((ok) => put("hevc", ok ? "This browser has an HEVC encoder, so Lathe can write HEIC." : "No HEVC encoder in this browser, so HEIC can be opened but not saved.", ok));
  (navigator.storage?.estimate?.() ?? Promise.reject()).then((e) => { const free = (e.quota - e.usage) / 1073741824; put("disk", free >= 1 ? `About ${Math.floor(free)} GB free for models, which download once and stay cached.` : `About ${Math.round(free * 1024)} MB free for models. The largest needs about 141 MB.`, free > 0.3); }, () => put("disk", "Models download once, after you agree, and stay cached.", true));
}
