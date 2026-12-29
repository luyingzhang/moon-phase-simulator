(function () {
  'use strict';
  var CX = 360, CY = 200, R = 135, CYCLE = 29.53, MR = 20;
  var $ = function (id) { return document.getElementById(id); };
  var PHASES = [
    { n: '新月', d: '月亮在太陽和地球之間，亮的一面背向我們，幾乎看不到。', c: 0 },
    { n: '眉月', d: '右邊出現細細的彎彎亮邊，像眉毛。月亮一天天變胖。', c: 3.7 },
    { n: '上弦月', d: '右半邊是亮的，像半個圓。', c: 7.4 },
    { n: '盈凸月', d: '亮的部分超過一半，還在變大。', c: 11.1 },
    { n: '滿月', d: '地球在太陽和月球中間，整個圓都是亮的。', c: 14.8 },
    { n: '虧凸月', d: '亮的部分超過一半，但開始變小，缺口在右邊。', c: 18.5 },
    { n: '下弦月', d: '左半邊是亮的，像半個圓。', c: 22.1 },
    { n: '殘月', d: '剩下左邊細細的彎亮邊，月亮一天天變瘦。', c: 25.8 }
  ];
  var BOUNDS = [1.85, 5.54, 9.23, 12.92, 16.61, 20.3, 23.99, 27.68];
  var SPEEDS = [0.5, 1.5, 3, 6, 12]; // days per second
  var SPEED_NAMES = ['很慢', '慢', '中等', '快', '很快'];

  var day = 0, show = true, playing = false, last = 0, dragging = false;
  var mode = 'explore', target = 0, answered = false, ghostOn = false;
  var score = { right: 0, total: 0 };

  function idx(d) {
    d = ((d % CYCLE) + CYCLE) % CYCLE;
    for (var i = 0; i < BOUNDS.length; i++) if (d < BOUNDS[i]) return i === 0 ? 0 : i;
    return 0;
  }
  // BOUNDS[i] is the end of phase i (shifted): phase 0 spans <1.85 and >=27.68
  function phaseIndex(d) {
    d = ((d % CYCLE) + CYCLE) % CYCLE;
    if (d < 1.85 || d >= 27.68) return 0;
    for (var i = 1; i < 8; i++) if (d < BOUNDS[i]) return i;
    return 0;
  }

  // lit path of the moon seen from Earth, radius r, centered at 0,0
  function litPath(d, r) {
    var th = 2 * Math.PI * d / CYCLE, k = Math.cos(th);
    var rx = Math.abs(k) * r, sweep = k > 0 ? 0 : 1;
    return 'M0,' + (-r) + ' A' + r + ',' + r + ' 0 0 1 0,' + r +
      ' A' + rx.toFixed(2) + ',' + r + ' 0 0 ' + sweep + ' 0,' + (-r) + ' Z';
  }
  function setLit(el, d, r) {
    el.setAttribute('d', litPath(d, r));
    var waxing = (((d % CYCLE) + CYCLE) % CYCLE) < CYCLE / 2;
    el.setAttribute('transform', waxing ? '' : 'scale(-1,1)');
  }
  function pos(d) {
    var th = 2 * Math.PI * d / CYCLE;
    return { x: CX - R * Math.cos(th), y: CY + R * Math.sin(th) };
  }

  function render() {
    day = ((day % CYCLE) + CYCLE) % CYCLE;
    var p = pos(day);
    $('moonG').setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')');
    $('moonLit').setAttribute('d', 'M0,' + (-MR) + ' A' + MR + ',' + MR + ' 0 0 0 0,' + MR + ' Z');
    setLit($('viewLit'), day, 100);
    var th = 2 * Math.PI * day / CYCLE;
    var pct = Math.round((1 - Math.cos(th)) / 2 * 100);
    $('litPct').textContent = '亮的部分：約 ' + pct + '%';
    var i = phaseIndex(day);
    var g = $('moonG');
    g.setAttribute('aria-valuenow', day.toFixed(1));
    g.setAttribute('aria-valuetext', '第 ' + day.toFixed(1) + ' 天，' + PHASES[i].n);
    $('daySlider').value = day.toFixed(1);
    var hide = !show || (mode === 'quiz' && !answered);
    $('dayTxt').textContent = hide ? '第 ？ 天' : '第 ' + day.toFixed(1) + ' 天';
    $('nameTxt').textContent = hide ? '？？？' : PHASES[i].n;
    $('descTxt').textContent = hide ? (mode === 'quiz' ? '' : '先猜猜看，這是什麼月相？') : PHASES[i].d;
    $('ansBtn').textContent = show ? '🙈 隱藏答案' : '👀 顯示答案';
    $('ansBtn').setAttribute('aria-pressed', String(!show));
    var gh = $('ghost');
    if (ghostOn) {
      var q = pos(PHASES[target].c);
      gh.setAttribute('cx', q.x); gh.setAttribute('cy', q.y); gh.setAttribute('visibility', 'visible');
    } else gh.setAttribute('visibility', 'hidden');
  }

  // dragging
  var svg = $('space');
  function fromEvent(e) {
    var pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    var l = pt.matrixTransform(svg.getScreenCTM().inverse());
    var th = Math.atan2(l.y - CY, -(l.x - CX));
    if (th < 0) th += 2 * Math.PI;
    day = th / (2 * Math.PI) * CYCLE;
    render();
  }
  $('moonG').addEventListener('pointerdown', function (e) {
    dragging = true; stop();
    try { $('moonG').setPointerCapture(e.pointerId); } catch (x) {}
    $('moonG').style.cursor = 'grabbing';
    e.preventDefault(); fromEvent(e);
  });
  $('moonG').addEventListener('pointermove', function (e) { if (dragging) fromEvent(e); });
  function endDrag() { dragging = false; $('moonG').style.cursor = 'grab'; }
  $('moonG').addEventListener('pointerup', endDrag);
  $('moonG').addEventListener('pointercancel', endDrag);
  // tapping the orbit also moves the moon
  svg.addEventListener('pointerdown', function (e) {
    if (e.target === $('moonG') || $('moonG').contains(e.target)) return;
    stop(); fromEvent(e);
  });
  $('moonG').addEventListener('keydown', function (e) {
    var s = e.shiftKey ? 0.1 : 1, h = true;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') day += s;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') day -= s;
    else if (e.key === 'Home') day = 0;
    else if (e.key === 'End') day = CYCLE - 0.1;
    else h = false;
    if (h) { e.preventDefault(); stop(); render(); }
  });
  $('daySlider').addEventListener('input', function () { stop(); day = parseFloat(this.value); render(); });

  // autoplay
  function frame(t) {
    if (!playing) return;
    var dt = Math.min((t - last) / 1000, 0.1); last = t;
    day += dt * SPEEDS[$('speed').value - 1];
    render();
    requestAnimationFrame(frame);
  }
  function stop() { playing = false; $('playBtn').textContent = '▶ 自動播放'; }
  $('playBtn').addEventListener('click', function () {
    if (playing) { stop(); return; }
    playing = true; this.textContent = '⏸ 暫停';
    last = performance.now(); requestAnimationFrame(frame);
  });
  function spd() { $('speedTxt').textContent = SPEED_NAMES[$('speed').value - 1]; }
  $('speed').addEventListener('input', spd); spd();

  $('ansBtn').addEventListener('click', function () { show = !show; render(); });

  // help
  $('helpBtn').addEventListener('click', function () {
    var h = $('help'); h.hidden = !h.hidden;
    this.setAttribute('aria-expanded', String(!h.hidden));
  });

  // quiz
  function loadScore() {
    try { var s = JSON.parse(localStorage.getItem('moonphase-score')); if (s && s.total >= 0) score = s; } catch (e) {}
  }
  function saveScore() { try { localStorage.setItem('moonphase-score', JSON.stringify(score)); } catch (e) {} }
  function showScore() { $('score').textContent = '成績：答對 ' + score.right + ' 題 / 共 ' + score.total + ' 題'; }
  function newQuestion() {
    var t; do { t = Math.floor(Math.random() * 8); } while (t === target && mode === 'quiz' && Math.random() < 0.9 && false);
    target = t; answered = false; ghostOn = false;
    $('feedback').textContent = '';
    setLit($('targetLit'), PHASES[t].c, 50);
    $('target').setAttribute('aria-label', '題目月相：亮的部分約 ' + Math.round((1 - Math.cos(2 * Math.PI * PHASES[t].c / CYCLE)) / 2 * 100) + '%，' + (PHASES[t].c < CYCLE / 2 ? '亮在右邊' : '亮在左邊'));
    day = (PHASES[t].c + 14.8) % CYCLE; // start far away
    render();
  }
  $('nextBtn').addEventListener('click', newQuestion);
  $('checkBtn').addEventListener('click', function () {
    if (answered) return;
    answered = true;
    var ok = phaseIndex(day) === target;
    score.total++; if (ok) score.right++;
    saveScore(); showScore();
    $('feedback').textContent = ok ? '✔ 答對了！這是「' + PHASES[target].n + '」' : '✘ 再試試看。答案是「' + PHASES[target].n + '」，綠色虛線圈是正確位置';
    ghostOn = !ok;
    render();
  });
  $('clearBtn').addEventListener('click', function () {
    score = { right: 0, total: 0 };
    try { localStorage.removeItem('moonphase-score'); } catch (e) {}
    showScore();
  });

  function setMode(m) {
    mode = m; stop();
    $('modeExplore').setAttribute('aria-pressed', String(m === 'explore'));
    $('modeQuiz').setAttribute('aria-pressed', String(m === 'quiz'));
    $('quizBox').hidden = m !== 'quiz';
    $('playBox').hidden = m === 'quiz';
    $('ansBtn').hidden = m === 'quiz';
    ghostOn = false;
    if (m === 'quiz') newQuestion(); else { answered = false; show = true; render(); }
  }
  $('modeExplore').addEventListener('click', function () { setMode('explore'); });
  $('modeQuiz').addEventListener('click', function () { setMode('quiz'); });

  loadScore(); showScore(); render();
})();
