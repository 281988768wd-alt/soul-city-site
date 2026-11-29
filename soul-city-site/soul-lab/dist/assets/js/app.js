/* =====================================================================
   交互层：视图切换 / 答题进程 / 结果渲染 / 分享卡片 / 存档 / 事件绑定
   ===================================================================== */

/* ==================== 视图渲染 ==================== */
var state = {
  answers: new Array(QUESTIONS.length).fill(null),
  index: 0,
  result: null,
  busy: false
};
var STORE_KEY = 'soulcity.progress.v2';

var $ = function(id){ return document.getElementById(id); };

function showView(id){
  var views = document.querySelectorAll('.view');
  for (var i = 0; i < views.length; i++) views[i].classList.remove('is-active');
  var el = $(id);
  if (!el) return;
  // 重置入场动画
  el.classList.remove('is-active');
  void el.offsetWidth;
  el.classList.add('is-active');
  window.scrollTo(0, 0);
}

function letter(i){ return ['A','B','C','D'][i]; }

function renderQuestion(animate){
  var q = QUESTIONS[state.index];
  var card = $('qcard');

  function paint(){
    var qi = state.index;
    $('qblock').textContent = BLOCKS[q.b] + ' · ' + String(state.index + 1).padStart(2, '0');
    $('qtext').textContent = q.q;
    $('qcount').textContent = String(state.index + 1).padStart(2, '0') + ' / ' + QUESTIONS.length;
    $('bar-fill').style.width = (state.index / QUESTIONS.length * 100) + '%';

    var box = $('qoptions');
    box.innerHTML = '';
    q.o.forEach(function(opt, i){
      var btn = document.createElement('button');
      btn.type = 'button';
      /* 新题一律从未选中开始，只恢复本题已保存的答案 */
      btn.className = 'opt' + (state.answers[qi] === i ? ' sel' : '');
      btn.dataset.qi = String(qi);
      btn.style.setProperty('--i', i);
      btn.setAttribute('aria-label', letter(i) + '：' + opt[0]);
      var key = document.createElement('span');
      key.className = 'key';
      key.textContent = letter(i);
      var txt = document.createElement('span');
      txt.className = 'txt';
      txt.textContent = opt[0];
      btn.appendChild(key);
      btn.appendChild(txt);
      btn.addEventListener('click', function(){ choose(i, qi); });
      box.appendChild(btn);
    });

    $('btn-back').disabled = state.index === 0;
    /* 新题已经画好，立即可答，不用再等动画尾巴 */
    state.busy = false;
  }

  if (animate){
    card.classList.add('is-leaving');
    setTimeout(function(){
      card.classList.remove('is-leaving');
      paint();
      card.classList.add('is-entering');
      setTimeout(function(){ card.classList.remove('is-entering'); }, 430);
    }, 230);
  } else {
    paint();
    card.classList.add('is-entering');
    setTimeout(function(){ card.classList.remove('is-entering'); }, 430);
  }
}

function choose(i, qi){
  /* 选项属于哪一题就答哪一题：换题动画期间旧选项的点击直接丢弃 */
  if (typeof qi === 'number' && qi !== state.index) return;
  if (state.busy) return;
  if (!$('view-quiz').classList.contains('is-active')) return;
  state.busy = true;
  state.answers[state.index] = i;
  saveProgress();

  var opts = $('qoptions').children;
  for (var k = 0; k < opts.length; k++) opts[k].classList.remove('sel');
  if (opts[i]) opts[i].classList.add('sel');

  var card = $('qcard');
  setTimeout(function(){
    if (state.index < QUESTIONS.length - 1){
      state.index++;
      renderQuestion(true);
    } else {
      state.busy = false;
      finish();
    }
  }, 250);
}

function finish(){
  saveProgress();
  showView('view-loading');
  setTimeout(function(){
    var scores = computeScores(state.answers);
    state.result = matchCity(scores);
    state.scores = scores;
    renderResult();
    showView('view-result');
    localStorage.removeItem(STORE_KEY);
  }, 1250);
}

function renderResult(){
  var r = state.result;
  var c = r.city;
  var card = $('result-card');
  card.className = 'result-card accent-' + c.accent;

  $('report-date').textContent = (function(){
    var d = new Date();
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0');
  })();

  $('city-rank').textContent = 'CITY ' + String(r.index + 1).padStart(2, '0') + ' / ' + CITIES.length;
  $('city-zh').textContent = c.zh;
  $('city-en').textContent = c.en;
  $('city-region').textContent = c.region + ' · ' + c.tag;
  $('city-line').textContent = c.line;
  $('city-traits').textContent = c.traits;
  $('city-why').textContent = c.why;
  $('city-edge').textContent = c.edge;
  $('city-egg').textContent = c.egg;

  var tagBox = $('city-tags');
  tagBox.innerHTML = '';
  c.tags.forEach(function(t){
    var s = document.createElement('span');
    s.className = 'tag';
    s.textContent = t;
    tagBox.appendChild(s);
  });

  $('match-num').textContent = r.percent;
  var arc = $('ring-arc');
  var C = 2 * Math.PI * 42;
  var accentHex = {
    clay:'#8FA383', jade:'#6F8567', indigo:'#A9765A', gold:'#B08A6C'
  }[c.accent] || '#8FA383';
  arc.setAttribute('stroke-dasharray', C.toFixed(1));
  arc.style.stroke = accentHex;
  arc.setAttribute('stroke-dashoffset', C.toFixed(1));
  setTimeout(function(){
    arc.setAttribute('stroke-dashoffset', (C * (1 - r.percent / 100)).toFixed(1));
  }, 60);

  var list = $('axis-list');
  list.innerHTML = '';
  AXES.forEach(function(ax, i){
    var v = state.scores[i];
    var mag = Math.round(Math.abs(v) * 100);
    var toward = v >= 0 ? ax.high : ax.low;
    var row = document.createElement('div');
    row.className = 'axis';
    var fillLeft, fillW;
    if (v >= 0){ fillLeft = 50; fillW = v * 50; }
    else { fillLeft = 50 + v * 50; fillW = Math.abs(v) * 50; }
    row.innerHTML =
      '<div class="axis-top"><span class="axis-name">' + ax.name + '</span>' +
      '<span class="v">偏' + toward + ' ' + mag + '%</span></div>' +
      '<div class="axis-track"><span class="mid"></span><i style="left:' + fillLeft + '%;width:0"></i></div>' +
      '<div class="axis-ends"><span>' + ax.low + '</span><span>' + ax.high + '</span></div>';
    list.appendChild(row);
    var bar = row.querySelector('i');
    setTimeout(function(){ bar.style.width = fillW + '%'; }, 80 + i * 60);
  });

  var sc = r.second;
  $('second-city').innerHTML = sc.city.zh + ' <span>' + sc.city.en + ' · ' + sc.percent + '%</span>';
}

/* —— 分享卡片 —— */
function roundRect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines){
  var chars = Array.from(text);
  var line = '';
  var lines = [];
  for (var i = 0; i < chars.length; i++){
    var test = line + chars[i];
    if (ctx.measureText(test).width > maxW && line){
      lines.push(line);
      line = chars[i];
      if (lines.length === maxLines - 1){
        var rest = chars.slice(i).join('');
        while (ctx.measureText(rest + '…').width > maxW && rest.length > 1) rest = rest.slice(0, -1);
        lines.push(rest + '…');
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawPoster(){
  var r = state.result;
  var c = r.city;
  var accent = getComputedStyle($('result-card')).getPropertyValue('--accent').trim() || '#8FA383';
  var W = 1080, H = 1560;
  var cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  var ctx = cv.getContext('2d');

  var g = ctx.createLinearGradient(0, 0, W * 0.4, H);
  g.addColorStop(0, '#FEFCF5');
  g.addColorStop(0.55, '#F6F1E2');
  g.addColorStop(1, '#EFF2E8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  var glow = ctx.createRadialGradient(W * 0.82, 120, 20, W * 0.82, 120, 520);
  glow.addColorStop(0, accent + '2E');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 700);

  ctx.strokeStyle = 'rgba(51,48,42,.3)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(44, 44, W - 88, H - 88);

  ctx.fillStyle = '#6F8567';
  ctx.font = '500 24px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.save();
  ctx.letterSpacing = '6px';
  ctx.fillText('SOUL HOMETOWN TEST', 100, 132);
  ctx.restore();

  ctx.strokeStyle = 'rgba(51,48,42,.18)';
  ctx.beginPath(); ctx.moveTo(100, 168); ctx.lineTo(W - 100, 168); ctx.stroke();

  ctx.fillStyle = '#4A4438';
  ctx.font = '400 30px "Noto Sans SC", "PingFang SC", sans-serif';
  ctx.fillText('你的灵魂老家是', 100, 268);

  ctx.fillStyle = '#33302A';
  ctx.font = '700 106px "Noto Serif SC", "Songti SC", serif';
  ctx.fillText(c.zh, 96, 396);

  ctx.fillStyle = accent;
  ctx.font = '500 26px "Helvetica Neue", Arial, sans-serif';
  ctx.save(); ctx.letterSpacing = '4px';
  ctx.fillText(c.en.toUpperCase(), 102, 444);
  ctx.restore();

  ctx.fillStyle = 'rgba(51,48,42,.78)';
  ctx.font = '400 24px "Noto Sans SC", sans-serif';
  ctx.fillText(c.region + '  ·  ' + c.tag, 102, 486);

  /* 匹配度 */
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = '600 54px "Noto Serif SC", serif';
  ctx.fillText(r.percent + '%', W - 100, 286);
  ctx.fillStyle = '#7A7466';
  ctx.font = '400 18px "Noto Sans SC", sans-serif';
  ctx.fillText('灵魂匹配度', W - 100, 318);
  ctx.textAlign = 'left';

  /* 专属文案 */
  ctx.strokeStyle = 'rgba(51,48,42,.14)';
  ctx.beginPath(); ctx.moveTo(100, 566); ctx.lineTo(W - 100, 566); ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '700 54px "Noto Serif SC", serif';
  ctx.fillText('“', 96, 650);

  ctx.fillStyle = '#33302A';
  ctx.font = '600 42px "Noto Serif SC", "Songti SC", serif';
  var lines = wrapText(ctx, c.line, 156, 646, W - 260, 66, 2);
  lines.forEach(function(l, i){ ctx.fillText(l, 156, 646 + i * 66); });

  /* 标签 */
  var ty = 790;
  ctx.font = '400 24px "Noto Sans SC", "PingFang SC", sans-serif';
  var tx = 100;
  c.tags.forEach(function(t){
    var tw = ctx.measureText(t).width + 44;
    ctx.strokeStyle = 'rgba(51,48,42,.32)';
    ctx.lineWidth = 1;
    roundRect(ctx, tx, ty, tw, 48, 24);
    ctx.stroke();
    ctx.fillStyle = '#4A4438';
    ctx.fillText(t, tx + 22, ty + 32);
    tx += tw + 14;
  });

  /* 六维 */
  var ay = 910;
  ctx.fillStyle = '#6F8567';
  ctx.font = '400 20px "Noto Sans SC", sans-serif';
  ctx.save(); ctx.letterSpacing = '3px';
  ctx.fillText('SIX DIMENSIONS', 100, ay);
  ctx.restore();

  AXES.forEach(function(ax, i){
    var y = ay + 56 + i * 74;
    var v = state.scores[i];
    var mag = Math.round(Math.abs(v) * 100);
    ctx.fillStyle = '#4A4438';
    ctx.font = '400 24px "Noto Sans SC", sans-serif';
    ctx.fillText(ax.name, 100, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7A7466';
    ctx.font = '400 20px "Noto Sans SC", sans-serif';
    ctx.fillText((v >= 0 ? ax.high : ax.low) + ' ' + mag + '%', W - 100, y);
    ctx.textAlign = 'left';

    var bx = 300, bw = 560, by = y - 8;
    ctx.fillStyle = 'rgba(51,48,42,.12)';
    ctx.fillRect(bx, by, bw, 4);
    var w = Math.abs(v) * bw / 2;
    ctx.fillStyle = accent;
    if (v >= 0) ctx.fillRect(bx + bw / 2, by, w, 4);
    else ctx.fillRect(bx + bw / 2 - w, by, w, 4);
  });

  /* 底部 */
  ctx.strokeStyle = 'rgba(51,48,42,.14)';
  ctx.beginPath(); ctx.moveTo(100, H - 150); ctx.lineTo(W - 100, H - 150); ctx.stroke();

  ctx.fillStyle = '#6F695C';
  ctx.font = '400 22px "Noto Sans SC", sans-serif';
  ctx.fillText('你的灵魂老家在哪座城市 · 48 题趣味人格测试', 100, H - 96);
  ctx.fillStyle = '#9A9284';
  ctx.font = '400 19px "Noto Sans SC", sans-serif';
  ctx.fillText('趣味测试，非专业心理诊断 · 结果仅供娱乐', 100, H - 58);

  return cv;
}

function savePoster(){
  var cv = drawPoster();
  cv.toBlob(function(blob){
    if (!blob) return;
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '灵魂老家-' + state.result.city.zh + '-' + state.result.percent + '.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(function(){
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 400);
  }, 'image/png');
}

/* —— 进度存档 —— */
function saveProgress(){
  try{
    localStorage.setItem(STORE_KEY, JSON.stringify({
      answers: state.answers, index: state.index
    }));
  }catch(e){}
}

function loadProgress(){
  try{
    var s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!s || !Array.isArray(s.answers) || s.answers.length !== QUESTIONS.length) return null;
    return s;
  }catch(e){ return null; }
}

/* —— 分享文案 —— */
function shareText(){
  var r = state.result, c = r.city;
  return '我的灵魂老家是「' + c.zh + '」，匹配度 ' + r.percent + '%。\n' +
    c.line + '\n' + c.tags.join(' / ') + '\n' +
    '—— 你的灵魂老家在哪座城市？48题趣味测试';
}

function copyText(t){
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(t).then(function(){ toast('已复制，去粘贴吧'); },
      function(){ fallbackCopy(t); });
  } else {
    fallbackCopy(t);
  }
}
function fallbackCopy(t){
  var ta = document.createElement('textarea');
  ta.value = t;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try{ document.execCommand('copy'); toast('已复制，去粘贴吧'); }
  catch(e){ toast('复制失败，请手动选择文字'); }
  document.body.removeChild(ta);
}
var toastTimer = null;
function toast(msg){
  var el = $('toast');
  if (!el){
    el = document.createElement('div');
    el.id = 'toast';
    el.style.cssText = 'position:fixed;left:50%;bottom:34px;transform:translateX(-50%) translateY(10px);' +
      'background:rgba(51,48,42,.92);color:#FBF9F0;font-size:13px;letter-spacing:.06em;padding:11px 22px;' +
      'border-radius:999px;z-index:20;opacity:0;transition:all .3s;pointer-events:none;white-space:nowrap;' +
      'box-shadow:0 12px 30px -12px rgba(0,0,0,.6)';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  requestAnimationFrame(function(){
    el.style.opacity = '1';
    el.style.transform = 'translateX(-50%) translateY(0)';
  });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){
    el.style.opacity = '0';
    el.style.transform = 'translateX(-50%) translateY(10px)';
  }, 1900);
}

/* —— 事件绑定 —— */
function bind(){
  $('btn-start').addEventListener('click', function(){
    state.answers = new Array(QUESTIONS.length).fill(null);
    state.index = 0;
    showView('view-quiz');
    renderQuestion('init');
  });

  $('btn-resume').addEventListener('click', function(){
    var s = loadProgress();
    if (!s) return;
    state.answers = s.answers;
    state.index = Math.min(s.index || 0, QUESTIONS.length - 1);
    showView('view-quiz');
    renderQuestion('init');
  });

  $('btn-back').addEventListener('click', function(){
    if (state.index === 0 || state.busy) return;
    state.index--;
    state.busy = true;
    renderQuestion('prev');
    setTimeout(function(){ state.busy = false; }, 560);
  });

  $('btn-restart').addEventListener('click', function(){
    state.answers = new Array(QUESTIONS.length).fill(null);
    state.index = 0;
    state.result = null;
    state.scores = null;
    try{ localStorage.removeItem(STORE_KEY); }catch(e){}
    showView('view-quiz');
    renderQuestion('init');
  });

  $('btn-poster').addEventListener('click', function(){
    if (document.fonts && document.fonts.ready){
      document.fonts.ready.then(function(){ savePoster(); });
    } else {
      savePoster();
    }
  });

  $('btn-copy').addEventListener('click', function(){ copyText(shareText()); });

  document.addEventListener('keydown', function(e){
    if (!$('view-quiz').classList.contains('is-active')) return;
    var k = e.key;
    if (k >= '1' && k <= '4') choose(parseInt(k, 10) - 1);
    else if (k === 'ArrowLeft') $('btn-back').click();
  });
}

function init(){
  bind();
  var saved = loadProgress();
  if (saved && saved.answers.some(function(a){ return a !== null; })){
    var done = saved.answers.filter(function(a){ return a !== null; }).length;
    $('resume-n').textContent = (saved.index || 0) + 1;
    $('resume-box').classList.add('show');
    if (done >= QUESTIONS.length) $('resume-box').classList.remove('show');
  }
}

document.addEventListener('DOMContentLoaded', init);
