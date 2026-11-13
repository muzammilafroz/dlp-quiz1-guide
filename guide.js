/* Quiz 1 guide: shared behaviour for every page.
   - Builds the sticky chapter bar and the prev/next pager from PAGES (study order).
     A page declares itself with <body data-page="w2"> (index uses data-page="home"
     on its <main>, since the publish skeleton owns <body>).
   - Wires every .q self-check question:
       <div class="q" id="q-w2-1" data-type="mcq|msq|sa" data-answer="b" | "a,c,d" | "4.72"
            data-tol="0.01" data-unit="M" data-marks="2">
         <p class="q-stem">…</p>
         <div class="q-opts"><label><input type="radio" name="q-w2-1" value="a"> …</label> …</div>
         <div class="q-explain" hidden>…why…</div>
       </div>
     SA questions need no inputs: an answer box is added. Tolerance defaults to 0.5% of the answer.
     A .qset wrapper may hold a <p class="qscore"></p>, which shows the running score.
   - window.G: small helpers for widgets (number formatting, safe storage). */
(function () {
  "use strict";

  var PAGES = [
    { id: "home", href: "index.html", label: "Plan" },
    { id: "foundations", href: "foundations.html", label: "0 · Foundations" },
    { id: "w2", href: "week2-tokenization.html", label: "W2 · Tokenization" },
    { id: "w3", href: "week3-lm-gpt.html", label: "W3 · LMs & GPT" },
    { id: "w4", href: "week4-adaptation.html", label: "W4 · Adapting LLMs" },
    { id: "w1", href: "week1-datasets.html", label: "W1 · Datasets" },
    { id: "formula", href: "formula-sheet.html", label: "Formula sheet" }
  ];

  var store = {
    get: function (k) { try { return window.localStorage.getItem("q1g:" + k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem("q1g:" + k, v); } catch (e) { /* storage blocked */ } }
  };

  function fmt(n, d) {
    if (!isFinite(n)) return "—";
    if (d === undefined) d = 2;
    return Number(n).toLocaleString("en-US", { maximumFractionDigits: d });
  }
  function human(n, d) {
    if (!isFinite(n)) return "—";
    if (d === undefined) d = 2;
    var a = Math.abs(n);
    if (a >= 1e12) return fmt(n / 1e12, d) + "T";
    if (a >= 1e9) return fmt(n / 1e9, d) + "B";
    if (a >= 1e6) return fmt(n / 1e6, d) + "M";
    if (a >= 1e3) return fmt(n / 1e3, d) + "K";
    return fmt(n, d);
  }
  function gb(bytes, d) { return fmt(bytes / 1e9, d === undefined ? 2 : d) + " GB"; }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  window.G = { fmt: fmt, human: human, gb: gb, store: store, el: el, pages: PAGES };

  function pageId() {
    var host = document.querySelector("[data-page]");
    return host ? host.getAttribute("data-page") : "";
  }

  function buildChrome() {
    var id = pageId();
    var main = document.querySelector("main");
    if (!main) return;
    var bar = el("header", { class: "topbar" });
    var brand = el("a", { class: "brand", href: "index.html" }, "Quiz 1 <span>·</span> DLP");
    var nav = el("nav", { "aria-label": "Guide pages" });
    PAGES.forEach(function (p) {
      var a = el("a", { href: p.href }, p.label);
      if (p.id === id) a.setAttribute("aria-current", "page");
      nav.appendChild(a);
    });
    bar.appendChild(brand);
    bar.appendChild(nav);
    main.parentNode.insertBefore(bar, main);
    var cur = nav.querySelector('[aria-current="page"]');
    if (cur && cur.scrollIntoView) { try { nav.scrollLeft = cur.offsetLeft - 80; } catch (e) { /* ignore */ } }

    var i = -1;
    PAGES.forEach(function (p, j) { if (p.id === id) i = j; });
    if (i >= 0 && !main.querySelector(".pager")) {
      var pager = el("nav", { class: "pager", "aria-label": "Previous and next page" });
      if (i > 0) pager.appendChild(el("a", { href: PAGES[i - 1].href, class: "prev" }, '<span class="dir">← Previous</span><span>' + PAGES[i - 1].label + "</span>"));
      if (i < PAGES.length - 1) pager.appendChild(el("a", { href: PAGES[i + 1].href, class: "next" }, '<span class="dir">Next →</span><span>' + PAGES[i + 1].label + "</span>"));
      main.appendChild(pager);
    }
  }

  function parseNum(s) {
    if (s === null || s === undefined) return NaN;
    s = String(s).replace(/[, _]/g, "").trim();
    if (!s) return NaN;
    return Number(s);
  }

  function updateScore(qset) {
    if (!qset) return;
    var out = qset.querySelector(".qscore");
    if (!out) return;
    var qs = qset.querySelectorAll(".q");
    var done = 0, right = 0;
    qs.forEach(function (q) {
      var r = q.getAttribute("data-result");
      if (r !== null) { done++; if (r === "1") right++; }
    });
    out.textContent = "Score: " + right + " / " + done + " checked · " + qs.length + " questions";
  }

  function wireQuestions() {
    var id = pageId();
    var n = 0;
    document.querySelectorAll(".q").forEach(function (q) {
      n++;
      var type = (q.getAttribute("data-type") || "mcq").toLowerCase();
      var ans = (q.getAttribute("data-answer") || "").toLowerCase().replace(/\s/g, "");
      var marks = q.getAttribute("data-marks");
      var qid = q.id || ("q" + n);

      if (!q.querySelector(".q-head")) {
        var head = el("div", { class: "q-head" },
          "<span>Q" + n + "</span><span class=\"t\">" + (type === "msq" ? "MSQ · select all correct" : type === "sa" ? "Numeric" : "MCQ · one correct") + "</span>" +
          (marks ? "<span>" + marks + " marks</span>" : ""));
        q.insertBefore(head, q.firstChild);
      }

      var saInput = null;
      if (type === "sa") {
        var box = q.querySelector(".q-sa");
        if (!box) {
          box = el("div", { class: "q-sa" });
          var exp0 = q.querySelector(".q-explain");
          q.insertBefore(box, exp0);
        }
        saInput = box.querySelector("input");
        if (!saInput) {
          saInput = el("input", { type: "text", inputmode: "decimal", id: qid + "-in", "aria-label": "Your answer" });
          box.appendChild(saInput);
          var unit = q.getAttribute("data-unit");
          if (unit) box.appendChild(el("span", { class: "muted" }, unit));
        }
      }

      var actions = el("div", { class: "q-actions" });
      var check = el("button", { type: "button", class: "btn primary" }, "Check");
      var show = el("button", { type: "button", class: "btn" }, "Show answer");
      var res = el("span", { class: "q-result", "aria-live": "polite" });
      actions.appendChild(check); actions.appendChild(show); actions.appendChild(res);
      var exp = q.querySelector(".q-explain");
      q.insertBefore(actions, exp);

      function mark(scored) {
        var correct = false;
        var labels = q.querySelectorAll(".q-opts label");
        if (type === "sa") {
          var target = parseNum(ans);
          var tolAttr = q.getAttribute("data-tol");
          var tol = tolAttr !== null ? Number(tolAttr) : Math.abs(target) * 0.005;
          var v = parseNum(saInput.value);
          correct = isFinite(v) && Math.abs(v - target) <= tol + 1e-12;
          if (!scored) saInput.value = q.getAttribute("data-answer");
        } else {
          var want = ans.split(",").filter(Boolean);
          var picked = [];
          labels.forEach(function (lab) {
            var inp = lab.querySelector("input");
            var isAns = want.indexOf(String(inp.value).toLowerCase()) >= 0;
            lab.classList.remove("is-right", "is-wrong");
            if (isAns) lab.classList.add("is-right");
            else if (inp.checked) lab.classList.add("is-wrong");
            if (inp.checked) picked.push(String(inp.value).toLowerCase());
            if (!scored) inp.checked = isAns;
          });
          correct = picked.length === want.length && want.every(function (w) { return picked.indexOf(w) >= 0; });
        }
        if (exp) exp.hidden = false;
        if (scored) {
          res.className = "q-result " + (correct ? "good" : "bad");
          res.textContent = correct ? "Correct" : "Not quite. The correct answer is marked";
          if (type === "sa" && !correct) res.textContent = "Not quite. Answer: " + q.getAttribute("data-answer") + (q.getAttribute("data-unit") ? " " + q.getAttribute("data-unit") : "");
          q.setAttribute("data-result", correct ? "1" : "0");
          if (id) store.set(id + ":" + qid, correct ? "1" : "0");
        } else {
          res.className = "q-result";
          res.textContent = "Answer shown (not scored)";
        }
        updateScore(q.closest(".qset"));
      }
      check.addEventListener("click", function () { mark(true); });
      show.addEventListener("click", function () { mark(false); });

      var prev = id ? store.get(id + ":" + qid) : null;
      if (prev !== null) {
        q.setAttribute("data-result", prev);
        res.className = "q-result muted";
        res.textContent = prev === "1" ? "You got this right last time" : "You missed this last time";
      }
    });
    document.querySelectorAll(".qset").forEach(updateScore);
  }

  /* Typeset equations: any element with data-tex="LaTeX" is rendered by KaTeX as MathML
     (no KaTeX fonts or stylesheet needed). Its plain-text content is the fallback if KaTeX
     can't load. An empty data-tex marks a line merged into the one above; it is hidden
     only after rendering succeeds. */
  var KATEX_SRC = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js";
  function renderMath() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll("[data-tex]"));
    if (!nodes.length) return;
    function go() {
      if (!window.katex) return;
      nodes.forEach(function (node) {
        var src = node.getAttribute("data-tex");
        if (!src) { node.hidden = true; return; }
        try {
          node.innerHTML = window.katex.renderToString("\\displaystyle " + src, {
            displayMode: false, output: "mathml", throwOnError: false, strict: "ignore"
          });
          node.classList.add("tex-done");
        } catch (e) { /* keep the plain-text fallback */ }
      });
    }
    if (window.katex) { go(); return; }
    var s = document.createElement("script");
    s.src = KATEX_SRC;
    s.onload = go;
    document.head.appendChild(s);
  }

  function init() { buildChrome(); wireQuestions(); renderMath(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
