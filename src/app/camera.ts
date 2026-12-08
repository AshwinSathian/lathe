// Scanning pages with the device's camera. The live view outlines the page it sees, and takes the photo by itself once
// the page has been held still, so a stack of pages can be scanned without touching the screen.
import { detectPage, type Quad } from "../engine/scan";
import { el } from "./editors";

export const hasCamera = () => !!navigator.mediaDevices?.getUserMedia;

const HOLD = 8; // Frames, about a second, that the page must stay put before an automatic photo.

/**
 * Opens the camera full screen. Returns the photos taken when the person closes it, or the error's name when the camera
 * cannot be used, such as NotAllowedError when permission is refused, so the caller can offer the file picker instead.
 */
export async function scanWithCamera(say: (m: string) => void): Promise<File[] | string> {
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 4096 }, height: { ideal: 3072 } } }); }
  catch (e) { return (e as Error).name || "Error"; }
  const track = stream.getVideoTracks()[0], shots: File[] = [];
  const video = el("video", { muted: true, playsInline: true, autoplay: true }) as HTMLVideoElement; video.srcObject = stream;
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), outline = document.createElementNS(NS, "polygon");
  svg.setAttribute("viewBox", "0 0 1 1"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true"); svg.append(outline);
  const view = el("div", { className: "camview" }, video, svg);
  const hint = el("p", { className: "camhint", role: "status", textContent: "Point the camera at a page on a darker surface." });
  const count = el("span", { className: "camcount", textContent: "No pages yet" });
  const shutter = el("button", { className: "shutter", type: "button", "aria-label": "Take photo" });
  const autoBox = el("input", { type: "checkbox", checked: true }) as HTMLInputElement;
  const done = el("button", { className: "btn small", type: "button", textContent: "Done" });
  const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
  let torchOn = false;
  const torch = caps.torch ? el("button", { className: "btn alt small", type: "button", textContent: "Light", "aria-pressed": "false" }) : null;
  if (torch) torch.onclick = async () => { torchOn = !torchOn; try { await track.applyConstraints({ advanced: [{ torch: torchOn } as MediaTrackConstraintSet] }); torch.setAttribute("aria-pressed", String(torchOn)); } catch { torchOn = !torchOn; } };
  const bar = el("div", { className: "cambar" }, el("label", { className: "check" }, "Take photos automatically", autoBox), ...(torch ? [torch] : []), shutter, count, done);
  const dialog = el("dialog", { className: "camera", "aria-label": "Scan with camera" }, view, hint, bar) as HTMLDialogElement;
  document.body.append(dialog); dialog.showModal(); done.focus();

  // Closing works from the moment the dialog shows, so the camera is never left on, whichever way the person leaves.
  let tick = 0, closed = false, pending: Promise<void> | null = null, finish: (f: File[]) => void;
  const finished = new Promise<File[]>((r) => (finish = r));
  const close = async () => {
    if (closed) return; closed = true; clearInterval(tick);
    await pending; // A photo already being taken still counts.
    stream.getTracks().forEach((t) => t.stop()); dialog.close(); dialog.remove(); finish(shots);
  };
  done.onclick = close;
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  // A camera that is unplugged or taken by another app ends the session with what was taken so far.
  track.addEventListener("ended", close);

  try {
    await video.play().catch(() => {});
    await new Promise((r) => (video.videoWidth ? r(0) : video.addEventListener("loadedmetadata", r, { once: true })));
  } catch { close(); }
  if (closed) return finished;
  view.style.setProperty("--ar", String(video.videoWidth / video.videoHeight));

  // Detection runs on a small copy of each frame, a few times a second.
  const small = document.createElement("canvas"), k = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
  small.width = Math.round(video.videoWidth * k); small.height = Math.round(video.videoHeight * k);
  const sc = small.getContext("2d", { willReadFrequently: true });
  const history: (Quad | null)[] = []; let armed = true, taking = false, last: Quad | null = null;
  const moved = (a: Quad, b: Quad) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
  const area = (q: Quad) => Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % 4]; return s + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2;
  tick = window.setInterval(() => {
    if (closed || taking || video.readyState < 2) return;
    sc.drawImage(video, 0, 0, small.width, small.height);
    const q = detectPage(sc.getImageData(0, 0, small.width, small.height));
    history.push(q); if (history.length > HOLD) history.shift();
    outline.setAttribute("points", q ? q.map((p) => p.join(",")).join(" ") : "");
    // After a photo, the next one waits for a different page: the outline must go away or move well clear first.
    if (!armed && (!q || (last && moved(q, last) > 0.12))) armed = true;
    const steady = history.length === HOLD && history.every((h) => h && moved(h, history[HOLD - 1]) < 0.015) && area(q) > 0.15;
    view.classList.toggle("found", !!q); view.classList.toggle("steady", steady && armed);
    hint.textContent = !q ? "Point the camera at a page on a darker surface." : !armed ? "Turn to the next page, or select Done." : steady ? "Hold still…" : autoBox.checked ? "Hold the camera steady over the page." : "Take the photo when the page is outlined.";
    if (steady && armed && autoBox.checked) take(q);
  }, 130);

  function take(q: Quad | null) { if (!taking && !closed) pending = shoot(q); }
  async function shoot(q: Quad | null) {
    taking = true; shutter.disabled = true;
    try {
      let blob: Blob | null = null;
      // A still photo uses the camera's full resolution, which is often far above the video's.
      if ("ImageCapture" in window) try { blob = await new (window as any).ImageCapture(track).takePhoto(); } catch { blob = null; }
      if (!blob) {
        const c = document.createElement("canvas"); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext("2d").drawImage(video, 0, 0);
        blob = await new Promise<Blob>((r) => c.toBlob(r, "image/jpeg", 0.92));
      }
      shots.push(new File([blob], `page-${shots.length + 1}.jpg`, { type: blob.type || "image/jpeg", lastModified: Date.now() }));
      count.textContent = `${shots.length} page${shots.length === 1 ? "" : "s"}`;
      say(`Page ${shots.length} taken.`);
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) view.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 220 });
      navigator.vibrate?.(30);
      last = q ?? last; armed = false; history.length = 0;
    } finally { taking = false; shutter.disabled = false; }
  }
  shutter.onclick = () => take(history[history.length - 1] ?? null);

  return finished;
}
