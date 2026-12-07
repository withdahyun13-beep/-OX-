(function () {
  "use strict";
  var data = { weekTitles: {}, questions: [] };
  // mode "week": one week's questions; mode "wrong": every question answered wrong so far.
  // In "wrong" mode, answers for this round live in state.review so each one can be retried.
  // wrongScope: "week" reviews wrong answers from the weekly sets, "exam" from the final practice set.
  var state = { mode: "week", week: null, idx: 0, wrong: [], review: {}, wrongScope: "week" };
  var progress = {};

  function $(id) { return document.getElementById(id); }
  try { progress = JSON.parse(localStorage.getItem("ox-progress") || "{}") || {}; } catch (e) {}
  function saveProgress() { try { localStorage.setItem("ox-progress", JSON.stringify(progress)); } catch (e) {} }

  function weeks() {
    var set = {};
    data.questions.forEach(function (q) { set[q.week] = true; });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }
  function qsOf(w) { return data.questions.filter(function (q) { return q.week === w; }); }
  function weekLabel(w) { return w + "주차"; }
  function firstUnsolved(w) {
    var qs = qsOf(w);
    for (var i = 0; i < qs.length; i++) if (!progress[qs[i].id]) return i;
    return 0;
  }

  function color(w) { return "c" + (weeks().indexOf(w) % 6); }
  function stats(w) {
    var qs = qsOf(w), solved = 0, right = 0;
    qs.forEach(function (x) { if (progress[x.id]) { solved++; if (progress[x.id] === x.answer) right++; } });
    return { total: qs.length, solved: solved, right: right };
  }

  // the midterm practice set lives in data.exam, separate from the weekly questions
  function examQs() { return data.exam || []; }
  function firstUnsolvedIn(qs) {
    for (var i = 0; i < qs.length; i++) if (!progress[qs[i].id]) return i;
    return 0;
  }
  function wrongQuestions(scope) {
    var pool = scope === "exam" ? examQs() : data.questions;
    return pool.filter(function (q) { return progress[q.id] && progress[q.id] !== q.answer; });
  }
  function list() { return state.mode === "wrong" ? state.wrong : state.mode === "exam" ? examQs() : qsOf(state.week); }
  function pickOf(q) { return state.mode === "wrong" ? state.review[q.id] : progress[q.id]; }
  function showQuiz() {
    $("homeView").hidden = true; $("quizView").hidden = false;
    document.body.classList.remove("at-home");
    render();
  }

  // "#w2" opens week 2, "#exam" the final practice set, "#wrong" / "#examwrong" the wrong-answer
  // reviews for the weekly sets / the final practice set;
  // anything else shows the week list
  function route() {
    var m = location.hash.match(/^#w(\d+)$/);
    var w = m ? parseInt(m[1], 10) : null;
    if (location.hash === "#wrong" || location.hash === "#examwrong") {
      var scope = location.hash === "#examwrong" ? "exam" : "week";
      if (state.mode !== "wrong" || state.wrongScope !== scope) {
        state.mode = "wrong"; state.wrongScope = scope; state.week = null;
        state.wrong = wrongQuestions(scope); state.review = {}; state.idx = 0;
      }
      showQuiz();
    } else if (location.hash === "#exam") {
      if (state.mode !== "exam") { state.mode = "exam"; state.week = null; state.idx = firstUnsolvedIn(examQs()); }
      showQuiz();
    } else if (w !== null && weeks().indexOf(w) >= 0) {
      if (state.mode !== "week" || state.week !== w) { state.mode = "week"; state.week = w; state.idx = firstUnsolved(w); }
      showQuiz();
    } else {
      state.mode = "week"; state.week = null;
      $("quizView").hidden = true; $("homeView").hidden = false;
      document.body.classList.add("at-home");
      renderHome();
    }
    window.scrollTo(0, 0);
  }

  function renderHome() {
    var grid = $("weekGrid"); grid.textContent = "";
    var ws = weeks();
    if (!ws.length) {
      var e = document.createElement("p"); e.className = "empty"; e.textContent = "아직 등록된 문제가 없어요.";
      grid.appendChild(e); return;
    }
    ws.forEach(function (w) {
      var st = stats(w);
      var a = document.createElement("a");
      a.className = "wcard " + color(w); a.href = "#w" + w;
      var main = document.createElement("div"); main.className = "wc-main";
      var t = document.createElement("b"); t.textContent = weekLabel(w);
      var info = document.createElement("span");
      info.textContent = st.total + "문제" + (st.solved ? " · " + st.solved + "문제 풀었어요 · 맞힌 문제 " + st.right : "");
      main.append(t, info);
      var go = document.createElement("div"); go.className = "wc-go";
      go.textContent = !st.solved ? "시작하기 →" : st.solved < st.total ? "이어 풀기 →" : "다 풀었어요 ✓";
      var bar = document.createElement("div"); bar.className = "bar";
      var fill = document.createElement("i"); fill.style.width = Math.round(st.solved / st.total * 100) + "%";
      bar.appendChild(fill);
      a.append(main, go, bar);
      grid.appendChild(a);
    });

    var ex = examQs(), eBox = $("examBox"); eBox.textContent = "";
    {
      var eSolved = 0, eRight = 0;
      ex.forEach(function (x) { if (progress[x.id]) { eSolved++; if (progress[x.id] === x.answer) eRight++; } });
      var c = document.createElement("a"); c.className = "wcard examcard"; c.href = "#exam";
      var cm = document.createElement("div"); cm.className = "wc-main";
      var ct = document.createElement("b"); ct.textContent = "기말고사 대비 실전 연습";
      var ci = document.createElement("span");
      var nCore = ex.filter(function (x) { return x.core; }).length;
      ci.textContent = !ex.length ? "문제를 준비하고 있어요" : (nCore ? "시험 직전 핵심 " + nCore + "문항부터 · " : "") + "22강→12강 순 · 총 " + ex.length + "문항" + (eSolved ? " · " + eSolved + "문항 풀었어요 · 맞힌 문제 " + eRight : "");
      cm.append(ct, ci);
      var cg = document.createElement("div"); cg.className = "wc-go";
      cg.textContent = !ex.length ? "준비 중" : !eSolved ? "시작하기 →" : eSolved < ex.length ? "이어 풀기 →" : "다 풀었어요 ✓";
      var cb = document.createElement("div"); cb.className = "bar";
      var cf = document.createElement("i"); cf.style.width = (ex.length ? Math.round(eSolved / ex.length * 100) : 0) + "%";
      cb.appendChild(cf);
      c.append(cm, cg, cb);
      eBox.appendChild(c);
    }
    var nExWrong = wrongQuestions("exam").length;
    var xw = document.createElement("a");
    xw.className = "wcard wrongcard examwrong" + (nExWrong ? "" : " none"); xw.href = "#examwrong";
    var xm = document.createElement("div"); xm.className = "wc-main";
    var xt = document.createElement("b"); xt.textContent = "실전 오답 다시 풀기";
    var xi = document.createElement("span");
    xi.textContent = nExWrong ? "실전 연습에서 틀린 " + nExWrong + "문제" : "아직 틀린 문제가 없어요";
    xm.append(xt, xi);
    var xg = document.createElement("div"); xg.className = "wc-go"; xg.textContent = nExWrong ? "다시 풀기 →" : "✓";
    xw.append(xm, xg);
    eBox.appendChild(xw);

    var nWrong = wrongQuestions("week").length;
    var box = $("wrongBox"); box.textContent = "";
    var r = document.createElement("a");
    r.className = "wcard wrongcard" + (nWrong ? "" : " none"); r.href = "#wrong";
    var rm = document.createElement("div"); rm.className = "wc-main";
    var rt = document.createElement("b"); rt.textContent = "틀린 문제 다시 풀기";
    var ri = document.createElement("span");
    ri.textContent = nWrong ? "주차별 문제에서 틀린 " + nWrong + "문제" : "아직 틀린 문제가 없어요";
    rm.append(rt, ri);
    var rg = document.createElement("div"); rg.className = "wc-go"; rg.textContent = nWrong ? "다시 풀기 →" : "✓";
    r.append(rm, rg);
    box.appendChild(r);
  }

  function render() {
    var ws = weeks();
    var tabs = $("weekList");
    tabs.textContent = "";
    ws.forEach(function (w) {
      var st = stats(w);
      var b = document.createElement("a");
      b.className = "wk " + color(w) + (state.mode === "week" && w === state.week ? " on" : ""); b.href = "#w" + w;
      var t = document.createElement("b"); t.textContent = weekLabel(w);
      var s = document.createElement("small"); s.textContent = st.solved + " / " + st.total;
      b.append(t, s);
      tabs.appendChild(b);
    });

    var wrongMode = state.mode === "wrong", examMode = state.mode === "exam";
    var qs = list();
    $("weekTitle").textContent = wrongMode ? (state.wrongScope === "exam" ? "실전 오답 다시 풀기" : "틀린 문제 다시 풀기") : examMode ? "기말고사 대비 실전 연습" : weekLabel(state.week);
    if (!qs.length) {
      $("card").hidden = true; $("empty").hidden = false; $("dots").textContent = ""; $("score").textContent = "";
      $("empty").textContent = wrongMode ? (state.wrongScope === "exam" ? "틀린 문제가 없어요. 기말고사 대비 실전 연습을 먼저 풀어 보세요." : "틀린 문제가 없어요. 주차별 문제를 먼저 풀어 보세요.") : examMode ? "기말고사 대비 문제를 준비하고 있어요." : "아직 등록된 문제가 없어요.";
      return;
    }
    if (state.idx >= qs.length) state.idx = qs.length - 1;
    var q = qs[state.idx];
    $("card").hidden = false; $("empty").hidden = true;

    var solved = 0, right = 0;
    qs.forEach(function (x) { var p = pickOf(x); if (p) { solved++; if (p === x.answer) right++; } });
    var sc = $("score"); sc.textContent = "맞힌 문제 ";
    var bb = document.createElement("b"); bb.textContent = right + " / " + solved; sc.append(bb);
    sc.append(" · 전체 " + qs.length + "문제");

    var dots = $("dots"); dots.textContent = "";
    var n = qs.length, show = {}, last = -1;
    [0, 1, state.idx, n - 2, n - 1].forEach(function (i) { if (i >= 0 && i < n) show[i] = true; });
    Object.keys(show).map(Number).sort(function (a, b) { return a - b; }).forEach(function (i) {
      if (i - last > 1) {
        var gap = document.createElement("span"); gap.className = "gap"; gap.textContent = "…";
        dots.appendChild(gap);
      }
      last = i;
      var x = qs[i];
      var d = document.createElement("button");
      d.type = "button"; d.className = "dot";
      var p = pickOf(x);
      if (p) d.className += p === x.answer ? " right" : " wrong";
      if (i === state.idx) d.className += " cur";
      d.textContent = i + 1;
      d.setAttribute("aria-label", (i + 1) + "번 문제");
      d.onclick = function () { state.idx = i; render(); };
      dots.appendChild(d);
    });

    // exam questions show their lecture, and the must-see ones before the exam get a ★ 핵심 label
    var where = q.exam ? (wrongMode ? "실전 연습 · " : "") + (q.core ? "★ 핵심 · " : "") + (q.lecture ? q.lecture + "강 · " : "")
      : wrongMode ? weekLabel(q.week) + " · " : "";
    $("qmeta").textContent = where + "문제 " + (state.idx + 1) + " / " + qs.length;
    $("qtext").textContent = q.text;
    var pick = pickOf(q);
    ["O", "X"].forEach(function (v) {
      var btn = $("btn" + v);
      btn.className = "oxbtn";
      btn.disabled = !!pick;
      if (pick) {
        if (v === q.answer) btn.className += " answer";
        else if (v === pick) btn.className += " miss";
        else btn.className += " dim";
      }
    });
    $("result").hidden = !pick;
    if (pick) {
      var chip = $("ansChip"); chip.className = "ans-chip " + q.answer; chip.textContent = "정답 " + (q.answer === "O" ? "○" : "×");
      $("expl").textContent = q.explanation;
      $("basis").hidden = !q.basis; $("basis").textContent = q.basis || "";
    }
    $("prev").disabled = state.idx === 0;
    var last = state.idx === qs.length - 1;
    var nextWeek = state.mode === "week" ? ws[ws.indexOf(state.week) + 1] : undefined;
    $("next").hidden = last && nextWeek === undefined;
    $("retry").textContent = wrongMode ? "처음부터 다시 풀기" : examMode ? "전체 다시 풀기" : "이 주차 다시 풀기";
    $("next").textContent = last ? weekLabel(nextWeek) + "로" : "다음 문제";
  }

  function answer(v) {
    var q = list()[state.idx];
    if (!q || pickOf(q)) return;
    // in review mode the new answer also replaces the saved one, so a fixed mistake leaves the wrong list
    if (state.mode === "wrong") state.review[q.id] = v;
    progress[q.id] = v; saveProgress(); render();
  }
  function go(delta) {
    var qs = list(), ws = weeks();
    var n = state.idx + delta;
    if (n < 0) return;
    if (n >= qs.length) {
      if (state.mode !== "week") return;
      var nw = ws[ws.indexOf(state.week) + 1];
      if (nw === undefined) return;
      location.hash = "w" + nw; return;
    } else state.idx = n;
    render();
  }
  $("btnO").onclick = function () { answer("O"); };
  $("btnX").onclick = function () { answer("X"); };
  $("prev").onclick = function () { go(-1); };
  $("next").onclick = function () { go(1); };
  $("retry").onclick = function () {
    if (state.mode === "wrong") { state.review = {}; state.idx = 0; render(); return; }
    list().forEach(function (q) { delete progress[q.id]; });
    saveProgress(); state.idx = 0; render();
  };
  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || $("quizView").hidden) return;
    var k = e.key.toLowerCase();
    if (k === "o") answer("O");
    else if (k === "x") answer("X");
    else if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
  });

  // Questions come from two places: the copy deployed with the site, and GitHub directly
  // (so a save from the admin page shows up before the next deploy). GitHub's file cache
  // can lag, so load both and keep whichever was saved most recently.
  var RAW = "https://raw.githubusercontent.com/withdahyun13-beep/-OX-/claude/civil-law-ox-quiz-site-5vofqz/docs/questions.json";
  function getJSON(url) {
    return fetch(url, { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return null; });
  }
  function newer(a, b) {
    if (!a) return b;
    if (!b) return a;
    var ta = a.updatedAt || "", tb = b.updatedAt || "";
    if (ta !== tb) return ta > tb ? a : b;
    return (b.questions || []).length > (a.questions || []).length ? b : a;
  }
  Promise.all([getJSON("questions.json?t=" + Date.now()), getJSON(RAW)]).then(function (r) {
    var d = newer(r[0], r[1]);
    if (!d) { $("homeView").hidden = false; $("homeEmpty").textContent = "문제를 불러오지 못했어요. 잠시 후 새로고침해 주세요."; return; }
    data = d; data.questions = data.questions || []; route();
  });
  window.addEventListener("hashchange", route);
})();
