/* Water Living Check — pages-home.js  (경로: /) */
(function () {
  "use strict";
  var S = window.WLC_SITE;

  var PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 1 0-13 0c0 5.4 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></svg>';
  var SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m15.8 15.8 4.4 4.4"/></svg>';
  var MAPIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4.5 3.5 6.8v12.7L9 17.2l6 2.3 5.5-2.3V4.5L15 6.8Z"/><path d="M9 4.5v12.7M15 6.8v12.7"/></svg>';

  var alive = false, scene = null, rafH = 0;

  var MARK_TEXT = { bath: "욕실", kitchen: "주방", tank: "저수조", pump: "펌프", riser: "배관" };
  var MARK_NUM = { bath: "1", kitchen: "2", tank: "3", pump: "4", riser: "5" };

  function tpl() {
    return '' +
      '<section class="hero2">' +
      '  <div class="wrap hero2-grid">' +
      '    <div class="hero2-copy">' +
      '      <h1>이사하기 전,<br>우리 집 <em>물</em>부터 확인하세요.</h1>' +
      '      <p class="hero2-sub">아파트 수질과 물 사용 환경을 한곳에서 확인하세요.</p>' +
      '      <div class="hsearch2" role="search">' +
      '        <span class="pin">' + PIN + '</span>' +
      '        <input id="hq" type="search" inputmode="search" autocomplete="off" placeholder="아파트 이름이나 주소를 입력해 주세요" aria-label="아파트 이름이나 주소 검색" aria-autocomplete="list" aria-controls="hac">' +
      '        <button class="hgo" id="hgo" type="button" aria-label="검색">' + SEARCH + '</button>' +
      '        <div class="ac h-ac" id="hac" role="listbox" hidden></div>' +
      '      </div>' +
      '      <div class="hero2-cta">' +
      '        <a class="btn pri btn-lg" data-nav="/compare" href="' + S.href("/compare") + '">우리 집과 비교하기 <span class="arr">→</span></a>' +
      '        <a class="maplink" data-nav="/map" href="' + S.href("/map") + '">' + MAPIC + '<span>지도에서 찾기</span></a>' +
      '      </div>' +
      '    </div>' +
      '    <div class="hero2-vis" id="hvis">' +
      '      <div class="hero2-glow" aria-hidden="true"></div>' +
      '      <canvas id="heroCv" aria-label="아파트 급수 구조를 보여 주는 3D 모델. 마커를 선택하면 해당 체험으로 이동합니다."></canvas>' +
      '      <div class="hero-load" id="hload"><div><div class="spin"></div>3D 아파트를 준비하고 있어요…</div></div>' +
      '      <div class="hmarks" id="hmarks"></div>' +
      '      <div class="hero2-cap">설명용 가상 구조 · 실제 단지 도면 아님</div>' +
      '    </div>' +
      '  </div>' +
      '</section>' +
      '<section class="ask">' +
      '  <div class="wrap">' +
      '    <div class="ask-head"><h2>어떤 것이 궁금하세요?</h2><p>궁금한 것을 고르면 3D 체험과 공공데이터로 바로 확인할 수 있어요.</p></div>' +
      '    <div class="ask-grid">' +
      '      <a class="svc-h" data-nav="/experience" href="' + S.href("/experience") + '" data-fx="/experience" data-fxlabel="욕실 물줄기 체험으로 이동합니다" data-fxkind="shower">' +
      '        <div class="sh-body"><span class="sh-num">01</span><h3>물이 잘 나올까요?</h3><p>욕실 샤워기를 켜고 물줄기·수압·용량을 3D로 체험해 보세요.</p><span class="sh-go">3D 물줄기 체험하기 <span class="arr">→</span></span></div>' +
      '        <div class="sh-vis blue"><span class="sh-badge">가상 체험</span><img data-poster="shower" alt="크롬 레인샤워기에서 물줄기가 쏟아지는 3D 이미지" loading="lazy"></div>' +
      '      </a>' +
      '      <a class="svc-h" data-nav="/compare" href="' + S.href("/compare") + '" data-fx="/compare" data-fxlabel="우리 집과 비교 화면으로 이동합니다" data-fxkind="compare">' +
      '        <div class="sh-body"><span class="sh-num">02</span><h3>지금 집보다 좋을까요?</h3><p>같은 물통을 채우는 시간을 나란히 놓고 비교해 보세요.</p><span class="sh-go">우리 집과 비교하기 <span class="arr">→</span></span></div>' +
      '        <div class="sh-vis mint"><span class="sh-badge">가상 비교</span><img data-poster="compare" alt="물이 절반과 많이 채워진 투명 컵 두 개의 3D 이미지" loading="lazy"></div>' +
      '      </a>' +
      '    </div>' +
      '    <div class="ask-grid3">' +
      '      <a class="svc-s" data-nav="/quality" href="' + S.href("/quality") + '" data-fx="/quality" data-fxlabel="수질 확인으로 이동합니다" data-fxkind="pipe">' +
      '        <div class="ss-vis"><img data-poster="quality" alt="수도꼭지에서 유리컵으로 물이 흐르는 3D 이미지" loading="lazy"></div>' +
      '        <div class="ss-body"><span class="sh-num">03</span><h3>물이 깨끗할까요?</h3><p>공식 수질검사 기록과 확인된 범위를 구분해서 보여 드려요.</p><span class="sh-go">수질 확인하기 <span class="arr">→</span></span></div>' +
      '      </a>' +
      '      <a class="svc-s" data-nav="/measure" href="' + S.href("/measure") + '" data-fx="/measure" data-fxlabel="직접 측정으로 이동합니다" data-fxkind="timer">' +
      '        <div class="ss-vis"><img data-poster="measure" alt="스마트폰과 물병, 타이머 3D 이미지" loading="lazy"></div>' +
      '        <div class="ss-body"><span class="sh-num">04</span><h3>직접 확인하고 싶어요</h3><p>물병에 물을 받는 시간을 재면 1분 유량을 계산할 수 있어요.</p><span class="sh-go">직접 측정하기 <span class="arr">→</span></span></div>' +
      '      </a>' +
      '      <a class="svc-s" data-nav="/facility" href="' + S.href("/facility") + '" data-fx="/facility" data-fxlabel="시설 관리로 이동합니다" data-fxkind="building">' +
      '        <div class="ss-vis"><img data-poster="facility" alt="배관 단면과 저수조, 펌프 3D 이미지" loading="lazy"></div>' +
      '        <div class="ss-body"><span class="sh-num">05</span><h3>배관 관리는 잘 되고 있을까요?</h3><p>K-apt에 공개된 급수시설 계약·공고 기록을 확인해 보세요.</p><span class="sh-go">시설 관리 확인하기 <span class="arr">→</span></span></div>' +
      '      </a>' +
      '    </div>' +
      '  </div>' +
      '</section>' +
      '<section class="home-band">' +
      '  <div class="wrap">' +
      '    <div class="qa-band">' +
      '      <div><small class="band-k">DATA · 3D · 직접 측정</small><h2>화면의 모든 숫자는 <em>어디서 왔는지</em> 함께 보여 드립니다.</h2><p>공식 기록 · 지역 참고자료 · 근거 기반 추론 · 가상 체험 · 실제 측정 · 추가 확인 필요 — 6가지 배지로 구분합니다.</p></div>' +
      '      <div class="qa-list">' +
      '        <a data-nav="/search" href="' + S.href("/search") + '">전국 아파트 22,671단지 찾기 <span>→</span></a>' +
      '        <a data-nav="/analysis" href="' + S.href("/analysis") + '">AI 분석 보고서 보기 <span>→</span></a>' +
      '        <a data-nav="/experience/simultaneous" href="' + S.href("/experience/simultaneous") + '">동시 물 사용 체험 <span>→</span></a>' +
      '        <a data-nav="/sources" href="' + S.href("/sources") + '">데이터 출처와 배지 안내 <span>→</span></a>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</section>';
  }

  function render(view) {
    alive = true; scene = null;
    view.innerHTML = tpl();
    var q = S.$("#hq", view), ac = S.$("#hac", view), go = S.$("#hgo", view), vis = S.$("#hvis", view);
    var items = [], sel = -1;

    function hide() { ac.hidden = true; ac.innerHTML = ""; items = []; sel = -1; }
    function show(list) {
      items = list; sel = -1;
      if (!list.length) {
        ac.hidden = false;
        ac.innerHTML = '<div class="ac-empty">검색 결과가 없습니다. 아파트 이름 일부나 지역 이름(예: 수지, 목동)으로 검색해 보세요.</div>';
        return;
      }
      ac.hidden = false;
      ac.innerHTML = '<div class="ac-h"><span>아파트</span><span>' + list.length + '건 미리보기</span></div>' + list.map(function (a, i) {
        var code = a[S.I.CODE], nm = a[S.I.NAME], dup = S.nameCount(nm) > 1;
        return '<button type="button" class="ac-i" role="option" data-i="' + i + '" data-code="' + S.esc(code) + '">' +
          '<span class="ic">' + S.esc(nm.slice(0, 1)) + '</span><span class="grow"><b>' + S.esc(nm) + '</b><small>' + S.esc(S.region(a)) + ' · ' + S.esc(String(a[S.I.USE] || "").slice(0, 4)) + '년 사용' + (a[S.I.HH] ? " · " + S.fmtNum(a[S.I.HH]) + "세대" : "") + '</small></span>' +
          (dup ? '<span class="dup">동명 ' + S.nameCount(nm) + '곳</span>' : "") + '</button>';
      }).join("");
    }
    var run = S.debounce(function () {
      var v = q.value.trim();
      if (!v) { hide(); return; }
      show(S.searchApts(v, { limit: 7 }).items);
    }, 110);
    q.addEventListener("input", run);
    q.addEventListener("focus", function () { if (q.value.trim() && !items.length) run(); });
    q.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" && items.length) { e.preventDefault(); sel = (sel + 1) % items.length; paint(); }
      else if (e.key === "ArrowUp" && items.length) { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; paint(); }
      else if (e.key === "Enter") {
        e.preventDefault();
        if (sel >= 0 && items[sel]) { S.navApt(items[sel][S.I.CODE]); return; }
        submit();
      } else if (e.key === "Escape") { hide(); }
    });
    function paint() { S.$$(".ac-i", ac).forEach(function (b, i) { b.classList.toggle("sel", i === sel); if (i === sel) b.scrollIntoView({ block: "nearest" }); }); }
    ac.addEventListener("mousedown", function (e) { e.preventDefault(); });
    ac.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".ac-i"); if (!b) return;
      S.navApt(b.getAttribute("data-code"));
    });
    function submit() {
      var v = q.value.trim();
      if (!v) { q.focus(); return; }
      hide();
      if (items.length === 1) { S.navApt(items[0][S.I.CODE]); return; }
      S.nav("/search?q=" + encodeURIComponent(v));
    }
    go.addEventListener("click", submit);
    document.addEventListener("click", function (e) { if (!e.target.closest || !e.target.closest(".hsearch2")) hide(); });
    view.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest(".svc-h, .svc-s");
      if (!a || !a.getAttribute("data-fx")) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      var target = a.getAttribute("data-fx");
      if (!S.motion()) return;
      e.preventDefault(); e.stopPropagation();
      S.APP.go(target, { label: a.getAttribute("data-fxlabel"), kind: a.getAttribute("data-fxkind"), dur: 480 });
    }, true);

    /* 포스터(3D 오브젝트 이미지) 비동기 채우기 */
    function fillPosters() {
      S.$$("img[data-poster]", view).forEach(function (img) {
        var k = img.getAttribute("data-poster"), u = window.WLC_POSTERS && window.WLC_POSTERS[k];
        if (typeof u === "string" && u) img.src = u;
      });
    }
    if (window.WLC_POSTERS && typeof window.WLC_POSTERS.shower === "string") fillPosters();
    else if (window.WLC_POSTERS && window.WLC_POSTERS.build) window.WLC_POSTERS.build(fillPosters);

    /* 히어로 3D */
    var load = S.$("#hload", view), marks = S.$("#hmarks", view);
    var cv = S.$("#heroCv", view);
    setTimeout(function () {
      if (!alive) return;
      try {
        scene = window.WLC_SCENES.heroApartment(cv, { quality: "high" });
      } catch (e) {
        if (window.console) console.error(e);
        load.innerHTML = "<div>3D를 표시할 수 없는 브라우저예요.<br>아래 검색과 메뉴는 그대로 사용할 수 있어요.</div>";
        return;
      }
      load.classList.add("off");
      var defs = [
        { k: "bath", path: "/experience", label: "욕실", tip: "샤워기 물줄기를 3D로 체험해 보세요.", fx: "bath" },
        { k: "kitchen", path: "/experience/simultaneous", label: "주방", tip: "동시에 물을 쓸 때 물줄기가 어떻게 변하는지 체험해 보세요.", fx: "simul" },
        { k: "tank", path: "/facility?focus=tank", label: "지하 저수조", tip: "저수조와 수질·시설 관리 정보를 확인해 보세요.", fx: "tank" },
        { k: "pump", path: "/facility?focus=pump", label: "부스터펌프", tip: "우리 단지의 공개된 급수방식·관리 이력을 확인해 보세요.", fx: "pump" },
        { k: "riser", path: "/facility?focus=riser", label: "급수배관", tip: "배관 구조와 급수시설 관리 이력(공개 기록)을 확인해 보세요.", fx: "pipe" }
      ];
      marks.innerHTML = defs.map(function (d) {
        var m = null; scene.markers.forEach(function (x) { if (x.key === d.k) m = x; });
        return '<button type="button" class="hmark" data-k="' + d.k + '" data-path="' + d.path + '" data-fx="' + d.fx + '" data-label="' + d.label + '" style="left:50%;top:50%">' +
          '<i>' + MARK_NUM[d.k] + '</i>' + d.label + '<span class="tip"><b>' + d.label + '</b>' + d.tip + '</span></button>';
      }).join("");
      var btns = S.$$(".hmark", marks);
      function tick() {
        if (!alive || !scene) return;
        rafH = requestAnimationFrame(tick);
        for (var i = 0; i < btns.length; i++) {
          var b = btns[i], pr = scene.project(b.getAttribute("data-k"));
          if (!pr) continue;
          b.style.left = pr.x.toFixed(1) + "px"; b.style.top = pr.y.toFixed(1) + "px";
          b.style.opacity = pr.vis ? "1" : "0";
          b.style.pointerEvents = pr.vis ? "auto" : "none";
        }
      }
      tick();
      marks.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest(".hmark"); if (!b) return;
        var k = b.getAttribute("data-k"), path = b.getAttribute("data-path"), lab = b.getAttribute("data-label");
        if (!S.motion()) { S.nav(path); return; }
        btns.forEach(function (x) { x.style.pointerEvents = "none"; });
        scene.focusMarker(k, function () {
          if (!alive) return;
          S.APP.go(path, { label: lab + "로 이동합니다", kind: b.getAttribute("data-fx"), dur: 380 });
        });
      });
      marks.addEventListener("pointerover", function (e) { var b = e.target.closest && e.target.closest(".hmark"); if (b) b.classList.add("hot"); });
      marks.addEventListener("pointerout", function (e) { var b = e.target.closest && e.target.closest(".hmark"); if (b) b.classList.remove("hot"); });
      vis.addEventListener("webglcontextlost", function (ev) { ev.preventDefault(); load.classList.remove("off"); load.innerHTML = "<div>3D 표시가 중단됐어요. 새로고침하면 다시 볼 수 있어요.</div>"; }, false);
    }, 60);
  }

  S.route("/", {
    name: "home", title: "", match: ["/"], render: render,
    unmount: function () {
      alive = false; if (rafH) cancelAnimationFrame(rafH); rafH = 0;
      if (scene) { try { scene.dispose(); } catch (e) {} scene = null; }
    }
  });
})();
