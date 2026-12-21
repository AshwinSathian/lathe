// Runs as the sidebar is parsed, before it paints, so it opens where the person left it. Only a scroll offset and a width choice are kept,
// in local storage: session storage must be empty once a file hand-off has been read.
(function () {
  var rail = document.getElementById("rail"), b = document.body;
  try { if (localStorage.getItem("lathe:rail") === "min") b.classList.add("rail-min"); } catch (e) { /* Storage can be refused. */ }
  var restore = function () { try { var y = localStorage.getItem("lathe:rail-y"); if (y) rail.scrollTop = +y; } catch (e) { /* As above. */ } };
  restore();
  if (document.prerendering) document.addEventListener("prerenderingchange", restore, { once: true });
  addEventListener("pagehide", function () { try { localStorage.setItem("lathe:rail-y", String(rail.scrollTop)); } catch (e) { /* As above. */ } });
})();
