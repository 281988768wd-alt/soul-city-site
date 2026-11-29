/* =====================================================================
   交互层：视图切换 / 答题进程 / 结果渲染 / 分享卡片 / 存档 / 事件绑定
   ===================================================================== */

/* ==================== 视图渲染 ==================== */
var BUILD_TAG = 'blue-poster-2026-11-29';
try { window.SOUL_LAB_BUILD = BUILD_TAG; } catch(e){}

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
      /* 只有真的写满 maxLines 行、后面还有内容时才省略 */
      if (lines.length === maxLines){
        var rest = line + chars.slice(i + 1).join('');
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

/* ==================== 结果海报（浅蓝奶油 · 3:4） ==================== */
var POSTER = {
  cream:  '#FAF8F3',
  cream2: '#FDFBF7',
  beige:  '#EDE5D9',
  sky:    '#D0E0F5',
  sky2:   '#B8CCE8',
  soft:   '#91ACD0',
  ink:    '#465366',
  deep:   '#3E4B5D',
  muted:  '#6E7C90',
  green:  '#9DB08F'
};

function pFont(ctx, size, weight, serif){
  ctx.font = weight + ' ' + size + 'px ' +
    (serif
      ? '"Noto Serif SC","Songti SC","Source Han Serif SC","SimSun",serif'
      : '"Noto Sans SC","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif');
}

function posterAccent(c){
  var map = {
    clay:  { mid:'#91ACD0', deep:'#5D7CA6' },
    jade:  { mid:'#7F9BBF', deep:'#54729D' },
    indigo:{ mid:'#A7BEDD', deep:'#5D7CA6' },
    gold:  { mid:'#B8CCE8', deep:'#54729D' }
  };
  return map[c.accent] || map.clay;
}

/* 城市插画分四种：现代天际线 / 老城穹顶 / 山城小屋 / 水岸低城 */
var SKYLINE_KIND = {
  tower: '北京 上海 广州 深圳 重庆 香港 台北 东京 大阪 首尔 新加坡 纽约 旧金山 华盛顿 西雅图 温哥华 悉尼 墨尔本 迪拜 法兰克福'.split(' '),
  dome:  '西安 京都 伦敦 科克 巴黎 柏林 慕尼黑 科隆 维也纳 布拉格 伊斯坦布尔 苏黎世'.split(' '),
  hill:  '拉萨 大理 昆明 成都 清迈 乌布 札幌'.split(' '),
  water: '汕尾 澳门 厦门 杭州 阿姆斯特丹 哥本哈根 里斯本 曼谷'.split(' ')
};
function skylineKind(c){
  for (var k in SKYLINE_KIND) if (SKYLINE_KIND[k].indexOf(c.zh) >= 0) return k;
  var h = 0;
  for (var i = 0; i < c.en.length; i++) h = (h * 31 + c.en.charCodeAt(i)) % 4;
  return ['tower', 'dome', 'hill', 'water'][h];
}
function pSeed(str){
  var h = 7;
  for (var i = 0; i < str.length; i++) h = (h * 131 + str.charCodeAt(i)) % 2147483647;
  return h;
}
function pRand(seed){
  var s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return function(){ s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function pCloud(ctx, x, y, s, alpha){
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = POSTER.cream2;
  var blobs = [[-40, 8, 30], [0, 2, 44], [40, -10, 34], [74, 4, 38], [14, 14, 46]];
  for (var i = 0; i < blobs.length; i++){
    var b = blobs[i];
    ctx.beginPath();
    ctx.ellipse(x + b[0] * s, y + b[1] * s, b[2] * s, b[2] * s * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function pSun(ctx, x, y){
  var g = ctx.createRadialGradient(x, y, 36, x, y, 260);
  g.addColorStop(0, 'rgba(253,252,248,.98)');
  g.addColorStop(.42, 'rgba(250,248,243,.55)');
  g.addColorStop(1, 'rgba(250,248,243,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 260, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(253,252,248,.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, 54, 0, Math.PI * 2); ctx.stroke();
}

function pSkyline(ctx, kind, baseY, W, seed){
  var rand = pRand(seed);
  var far = 'rgba(184,204,232,.62)';
  var near = 'rgba(145,172,208,.44)';
  var win = 'rgba(253,252,248,.8)';
  var left = 56, right = W - 56;

  if (kind === 'tower'){
    for (var x = left; x < right - 40;){
      var w = 44 + rand() * 54, h = 46 + rand() * 84;
      ctx.fillStyle = far;
      ctx.fillRect(x, baseY - h, w, h);
      if (rand() > .45){
        var ah = 22 + rand() * 20;
        ctx.fillRect(x + w / 2 - 1.5, baseY - h - ah, 3, ah);
      }
      x += w + 8 + rand() * 20;
    }
    for (var i = 0; i < 9; i++){
      var bx = left + 12 + i * (right - left - 30) / 9 + rand() * 20;
      var bw = 48 + rand() * 38, bh = 86 + rand() * 76;
      if (bx + bw > right) bw = right - bx;
      ctx.fillStyle = near;
      ctx.fillRect(bx, baseY - bh, bw, bh);
      ctx.fillStyle = win;
      for (var yy = baseY - bh + 16; yy < baseY - 14; yy += 20){
        for (var xx = bx + 9; xx < bx + bw - 9; xx += 16){
          if (rand() > .52) ctx.fillRect(xx, yy, 3.5, 8);
        }
      }
    }
  } else if (kind === 'dome'){
    /* 远层：米色老屋顶，给画面一点暖 */
    var cx = left;
    while (cx < right - 60){
      var dw = 54 + rand() * 50, dh = 26 + rand() * 34;
      ctx.fillStyle = 'rgba(237,229,217,.62)';
      ctx.fillRect(cx, baseY - dh, dw, dh);
      ctx.beginPath();
      ctx.moveTo(cx - 4, baseY - dh);
      ctx.lineTo(cx + dw / 2, baseY - dh - 16 - rand() * 10);
      ctx.lineTo(cx + dw + 4, baseY - dh);
      ctx.fill();
      cx += dw + 12 + rand() * 18;
    }

    /* 近层：坡屋顶街屋，更安静的老城 */
    var hx = left + 10;
    while (hx < right - 50){
      var hw = 48 + rand() * 30, hh = 38 + rand() * 38;
      ctx.fillStyle = 'rgba(145,172,208,.40)';
      ctx.fillRect(hx, baseY - 8 - hh, hw, hh);
      ctx.beginPath();
      ctx.moveTo(hx - 6, baseY - 8 - hh);
      ctx.lineTo(hx + hw / 2, baseY - 8 - hh - 20 - rand() * 8);
      ctx.lineTo(hx + hw + 6, baseY - 8 - hh);
      ctx.closePath(); ctx.fill();
      if (rand() > .45){
        ctx.fillStyle = 'rgba(253,252,248,.42)';
        ctx.fillRect(hx + 10, baseY - 8 - hh + 12, 7, 9);
      }
      hx += hw + 8 + rand() * 10;
    }

    /* 一座穹顶，打破平直屋顶 */
    var dx = left + 286, dw = 104, dh = 70;
    ctx.fillStyle = 'rgba(145,172,208,.52)';
    ctx.fillRect(dx, baseY - 8 - dh, dw, dh);
    ctx.beginPath();
    ctx.ellipse(dx + dw / 2, baseY - 8 - dh, dw * .52, dw * .3, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(dx + dw / 2 - 1.5, baseY - 8 - dh - dw * .3 - 8, 3, 10);
    ctx.fillStyle = 'rgba(253,252,248,.40)';
    ctx.beginPath();
    ctx.arc(dx + dw / 2, baseY - 10, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(dx + dw / 2 - 11, baseY - 10, 22, 6);

    /* 一座尖塔 */
    var tx2 = left + 764, tw2 = 16, th2 = 82;
    ctx.fillStyle = 'rgba(145,172,208,.56)';
    ctx.fillRect(tx2, baseY - 8 - th2, tw2, th2);
    ctx.beginPath();
    ctx.moveTo(tx2 - 4, baseY - 8 - th2);
    ctx.lineTo(tx2 + tw2 / 2, baseY - 8 - th2 - 40);
    ctx.lineTo(tx2 + tw2 + 4, baseY - 8 - th2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(237,229,217,.85)';
    ctx.fillRect(tx2 + tw2 / 2 - 1, baseY - 8 - th2 - 48, 2, 8);
  } else if (kind === 'hill'){
    /* 远山：用曲线，柔和一点 */
    ctx.fillStyle = far;
    ctx.beginPath();
    ctx.moveTo(48, baseY);
    ctx.bezierCurveTo(150, baseY - 48, 186, baseY - 132, 300, baseY - 96);
    ctx.bezierCurveTo(372, baseY - 72, 432, baseY - 34, 512, baseY - 44);
    ctx.bezierCurveTo(604, baseY - 56, 636, baseY - 154, 756, baseY - 122);
    ctx.bezierCurveTo(858, baseY - 96, 944, baseY - 30, 1032, baseY - 18);
    ctx.lineTo(1032, baseY);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(184,204,232,.34)';
    ctx.beginPath();
    ctx.moveTo(300, baseY);
    ctx.bezierCurveTo(360, baseY - 60, 420, baseY - 96, 500, baseY - 74);
    ctx.bezierCurveTo(580, baseY - 52, 640, baseY - 12, 700, baseY);
    ctx.closePath(); ctx.fill();

    /* 松树 */
    for (var t = 0; t < 7; t++){
      var tx2 = left + 24 + t * (right - left - 40) / 7 + rand() * 20;
      var th = 40 + rand() * 30;
      ctx.fillStyle = near;
      ctx.fillRect(tx2 - 2, baseY - 14, 4, 14);
      for (var tier = 0; tier < 3; tier++){
        var tw2 = th * .52 * (1 - tier * .2);
        var tyb = baseY - 12 - tier * th * .30;
        ctx.beginPath();
        ctx.moveTo(tx2, tyb - th * .34);
        ctx.lineTo(tx2 + tw2 / 2, tyb);
        ctx.lineTo(tx2 - tw2 / 2, tyb);
        ctx.closePath(); ctx.fill();
      }
    }
    /* 两三间小屋 */
    for (var q = 0; q < 2; q++){
      var hx = left + 150 + q * 330 + rand() * 70;
      var hw = 56 + rand() * 20, hh = 32 + rand() * 12;
      ctx.fillStyle = near;
      ctx.fillRect(hx, baseY - hh, hw, hh);
      ctx.beginPath();
      ctx.moveTo(hx - 7, baseY - hh);
      ctx.lineTo(hx + hw / 2, baseY - hh - 26);
      ctx.lineTo(hx + hw + 7, baseY - hh);
      ctx.fill();
      ctx.fillStyle = 'rgba(253,252,248,.55)';
      ctx.fillRect(hx + hw / 2 - 7, baseY - hh + 9, 14, 9);
    }
  } else {
    /* 水岸小城：山墙房、桥、小船 */
    var hx2 = left;
    while (hx2 < right - 30){
      var hw2 = 44 + rand() * 26, hh2 = 40 + rand() * 56;
      ctx.fillStyle = rand() > .5 ? far : near;
      ctx.fillRect(hx2, baseY - 8 - hh2, hw2, hh2);
      ctx.beginPath();
      ctx.moveTo(hx2 - 5, baseY - 8 - hh2);
      ctx.lineTo(hx2 + hw2 / 2, baseY - 8 - hh2 - 22 - rand() * 10);
      ctx.lineTo(hx2 + hw2 + 5, baseY - 8 - hh2);
      ctx.fill();
      ctx.fillStyle = 'rgba(253,252,248,.5)';
      ctx.fillRect(hx2 + 8, baseY - 8 - hh2 + 14, 9, 12);
      ctx.fillRect(hx2 + hw2 - 17, baseY - 8 - hh2 + 14, 9, 12);
      hx2 += hw2 + 9 + rand() * 12;
    }

    /* 小船 */
    var sx2 = 180 + rand() * 60;
    ctx.fillStyle = near;
    ctx.beginPath();
    ctx.moveTo(sx2, baseY - 16);
    ctx.lineTo(sx2 + 66, baseY - 16);
    ctx.lineTo(sx2 + 56, baseY - 2);
    ctx.lineTo(sx2 + 8, baseY - 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = near; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx2 + 30, baseY - 18); ctx.lineTo(sx2 + 30, baseY - 60); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx2 + 32, baseY - 58);
    ctx.lineTo(sx2 + 62, baseY - 24);
    ctx.lineTo(sx2 + 32, baseY - 24);
    ctx.fill();
  }
}

function pLeaf(ctx, x, y, len, ang, color, alpha){
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function pSprig(ctx, x, y, h, dir, color){
  ctx.save();
  ctx.globalAlpha = .8;
  ctx.strokeStyle = color; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + dir * h * .10, y - h * .58, x + dir * h * .18, y - h);
  ctx.stroke();
  for (var i = 1; i <= 5; i++){
    var t = i / 6.2;
    var px = x + dir * h * .15 * t, py = y - h * t;
    pLeaf(ctx, px, py, 34 - i * 3, dir > 0 ? -0.5 : Math.PI + 0.5, color, .7);
    pLeaf(ctx, px, py, 27 - i * 2, dir > 0 ? Math.PI + 0.55 : -0.55, color, .5);
  }
  var fx = x + dir * h * .18, fy = y - h;
  ctx.globalAlpha = .9; ctx.fillStyle = color;
  for (var k = 0; k < 5; k++){
    var a = k * Math.PI * 2 / 5;
    ctx.beginPath();
    ctx.arc(fx + Math.cos(a) * 6.4, fy + Math.sin(a) * 6.4, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = POSTER.cream; ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(fx, fy, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPoster(){
  var r = state.result;
  var c = r.city;
  var acc = posterAccent(c);
  var W = 1080, H = 1440;
  var cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  var ctx = cv.getContext('2d');

  /* —— 纸面 —— */
  ctx.fillStyle = POSTER.cream;
  ctx.fillRect(0, 0, W, H);
  var paper = ctx.createLinearGradient(0, 0, W * .6, H);
  paper.addColorStop(0, 'rgba(253,251,247,.9)');
  paper.addColorStop(.5, 'rgba(250,248,243,0)');
  paper.addColorStop(1, 'rgba(237,229,217,.55)');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  /* 纸纹：极细的斑点，让奶油白不那么“平” */
  for (var sp = 0; sp < 1200; sp++){
    ctx.fillStyle = 'rgba(70,83,102,' + (0.008 + Math.random() * 0.012).toFixed(3) + ')';
    ctx.fillRect(Math.random() * W, Math.random() * H, 1.4, 1.4);
  }

  /* —— 天空 —— */
  var sky = ctx.createLinearGradient(0, 48, 0, 500);
  sky.addColorStop(0, '#C9DAF2');
  sky.addColorStop(.40, '#DCE7F8');
  sky.addColorStop(.78, '#F3EFE7');
  sky.addColorStop(1, POSTER.cream);
  ctx.fillStyle = sky;
  ctx.fillRect(48, 48, W - 96, 452);

  pSun(ctx, 902, 128);
  pCloud(ctx, 232, 150, 1.0, .92);
  pCloud(ctx, 618, 104, .70, .82);
  pCloud(ctx, 452, 232, .52, .70);
  pCloud(ctx, 806, 246, .46, .62);

  /* 飞鸟 */
  ctx.strokeStyle = 'rgba(70,83,102,.38)'; ctx.lineWidth = 1.2;
  [[300, 300, 1], [340, 286, .8], [372, 306, .7]].forEach(function(b){
    ctx.beginPath();
    ctx.moveTo(b[0] - 7 * b[2], b[1]);
    ctx.quadraticCurveTo(b[0] - 3 * b[2], b[1] - 4 * b[2], b[0], b[1]);
    ctx.quadraticCurveTo(b[0] + 3 * b[2], b[1] - 4 * b[2], b[0] + 7 * b[2], b[1]);
    ctx.stroke();
  });

  pSkyline(ctx, skylineKind(c), 500, W, pSeed(c.en + c.zh));

  /* 地平线雾气，让建筑融进纸面 */
  var haze = ctx.createLinearGradient(0, 452, 0, 516);
  haze.addColorStop(0, 'rgba(250,248,243,0)');
  haze.addColorStop(.55, 'rgba(250,248,243,.42)');
  haze.addColorStop(1, 'rgba(250,248,243,.9)');
  ctx.fillStyle = haze;
  ctx.fillRect(48, 452, W - 96, 64);

  /* 地平线上的植物 */
  pSprig(ctx, 112, 500, 178, 1, POSTER.soft);
  pSprig(ctx, 972, 498, 136, -1, POSTER.soft);

  /* —— 木框 —— */
  ctx.strokeStyle = 'rgba(70,83,102,.26)'; ctx.lineWidth = 1.6;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.strokeStyle = 'rgba(70,83,102,.10)'; ctx.lineWidth = 1;
  ctx.strokeRect(60, 60, W - 120, H - 120);

  /* —— 页眉 —— */
  ctx.save();
  ctx.strokeStyle = 'rgba(145,172,208,.85)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.ellipse(104, 112, 15, 6.6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(104, 112, 6.4, 15.6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = POSTER.ink;
  ctx.beginPath(); ctx.arc(104, 112, 2.6, 0, Math.PI * 2); ctx.fill();

  pFont(ctx, 22, '500', true);
  ctx.fillStyle = POSTER.ink;
  ctx.save(); ctx.letterSpacing = '5px';
  ctx.fillText('灵魂研究所', 134, 118);
  ctx.restore();

  pFont(ctx, 12, '400', false);
  ctx.fillStyle = 'rgba(145,172,208,1)';
  ctx.save(); ctx.letterSpacing = '4px';
  ctx.fillText('SOUL LAB', 136, 140);
  ctx.restore();

  ctx.textAlign = 'right';
  pFont(ctx, 13, '400', false);
  ctx.fillStyle = 'rgba(70,83,102,.55)';
  ctx.save(); ctx.letterSpacing = '3px';
  ctx.fillText(c.en.toUpperCase() + '  ·  CITY PERSONALITY', W - 104, 120);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.restore();

  /* —— 标题 —— */
  pFont(ctx, 26, '400', false);
  ctx.fillStyle = 'rgba(70,83,102,.72)';
  ctx.fillText('你的灵魂老家是', 96, 596);

  /* 城市名 */
  var nameSize = 112;
  if (c.zh.length >= 5) nameSize = 96;
  pFont(ctx, nameSize, '700', true);
  ctx.fillStyle = POSTER.ink;
  ctx.save(); ctx.letterSpacing = '6px';
  ctx.fillText(c.zh, 96, 720);
  ctx.restore();

  pFont(ctx, 22, '500', false);
  ctx.fillStyle = acc.deep;
  ctx.save(); ctx.letterSpacing = '5px';
  ctx.fillText(c.en.toUpperCase(), 102, 764);
  ctx.restore();

  pFont(ctx, 20, '400', false);
  ctx.fillStyle = POSTER.muted;
  ctx.fillText(c.region + '  ·  ' + c.tag, 102, 800);

  /* 匹配度印章 */
  var sx = 928, sy = 676;
  ctx.strokeStyle = acc.mid; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(sx, sy, 70, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(145,172,208,.28)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(sx, sy, 58, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = 'center';
  pFont(ctx, 40, '600', true);
  ctx.fillStyle = POSTER.ink;
  ctx.fillText(r.percent + '%', sx, sy + 4);
  pFont(ctx, 10, '500', false);
  ctx.fillStyle = POSTER.soft;
  ctx.save(); ctx.letterSpacing = '2px';
  ctx.fillText('SOUL MATCH', sx, sy + 30);
  ctx.restore();
  ctx.textAlign = 'left';

  /* —— 金句 —— */
  ctx.strokeStyle = 'rgba(70,83,102,.16)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(96, 838); ctx.lineTo(W - 96, 838); ctx.stroke();

  pFont(ctx, 50, '700', true);
  ctx.fillStyle = POSTER.sky2;
  ctx.fillText('“', 92, 908);

  /* 金句自动收缩字号，尽量保持单行，避免只剩一两个字换行 */
  var qMax = W - 280;
  var qSize = 40;
  pFont(ctx, qSize, '600', true);
  while (qSize > 30 && ctx.measureText(c.line).width > qMax){
    qSize -= 2;
    pFont(ctx, qSize, '600', true);
  }
  var qLineH = qSize + 17;
  ctx.fillStyle = POSTER.deep;
  var qLines = wrapText(ctx, c.line, 152, 902, qMax, qLineH, 2);
  qLines.forEach(function(l, i){ ctx.fillText(l, 152, 902 + i * qLineH); });

  /* —— 关键词 —— */
  var chipY = 902 + (qLines.length - 1) * qLineH + 58;
  pFont(ctx, 21, '400', false);
  var tx = 96;
  c.tags.forEach(function(t){
    var tw = ctx.measureText(t).width + 40;
    ctx.fillStyle = 'rgba(208,224,245,.55)';
    ctx.strokeStyle = 'rgba(145,172,208,.55)'; ctx.lineWidth = 1;
    roundRect(ctx, tx, chipY, tw, 44, 22);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = POSTER.ink;
    ctx.fillText(t, tx + 20, chipY + 30);
    tx += tw + 12;
  });

  /* —— 性格特点 —— */
  var ty2 = chipY + 44 + 42;
  pFont(ctx, 15, '500', false);
  ctx.fillStyle = acc.deep;
  ctx.save(); ctx.letterSpacing = '6px';
  ctx.fillText('01', 96, ty2);
  ctx.restore();
  pFont(ctx, 16, '400', false);
  ctx.fillStyle = POSTER.muted;
  ctx.save(); ctx.letterSpacing = '3px';
  ctx.fillText('性格特点  PERSONALITY', 130, ty2);
  ctx.restore();

  pFont(ctx, 24, '400', false);
  ctx.fillStyle = '#4C5A6C';
  var tLines = wrapText(ctx, c.traits, 96, ty2 + 44, W - 200, 42, 2);
  tLines.forEach(function(l, i){ ctx.fillText(l, 96, ty2 + 44 + i * 42); });

  /* —— 六维坐标（一行） —— */
  var capY = ty2 + 44 + (tLines.length - 1) * 42 + 52;
  pFont(ctx, 13, '500', false);
  ctx.fillStyle = acc.deep;
  ctx.save(); ctx.letterSpacing = '3px';
  ctx.fillText('六维坐标', 96, capY);
  ctx.restore();
  var capX = 200;
  pFont(ctx, 16, '400', false);
  ctx.fillStyle = POSTER.muted;
  var dims = AXES.map(function(ax, i){
    var v = state.scores[i];
    return (v >= 0 ? ax.high : ax.low) + ' ' + Math.round(Math.abs(v) * 100);
  }).join('  ·  ');
  ctx.fillText(dims, capX, capY);

  /* —— 页脚 —— */
  ctx.strokeStyle = 'rgba(70,83,102,.16)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(96, 1268); ctx.lineTo(W - 96, 1268); ctx.stroke();

  pFont(ctx, 24, '600', true);
  ctx.fillStyle = POSTER.ink;
  ctx.save(); ctx.letterSpacing = '4px';
  ctx.fillText('灵魂研究所', 96, 1320);
  ctx.restore();

  pFont(ctx, 13, '500', false);
  ctx.fillStyle = POSTER.soft;
  ctx.save(); ctx.letterSpacing = '4px';
  ctx.fillText('SOUL LAB', 98, 1348);
  ctx.restore();

  ctx.textAlign = 'right';
  pFont(ctx, 15, '400', false);
  ctx.fillStyle = 'rgba(70,83,102,.6)';
  ctx.fillText('48 道题 · 47 座城市 · 六维坐标', W - 96, 1320);
  pFont(ctx, 12, '400', false);
  ctx.fillStyle = 'rgba(95,110,130,.62)';
  ctx.fillText('趣味测试 · 非专业心理诊断 · 结果仅供娱乐', W - 96, 1348);
  ctx.textAlign = 'left';



  return cv;
}

/* —— 海报预览与下载 —— */
function openPoster(){
  var cv = drawPoster();
  state.poster = cv;
  var img = $('poster-img');
  if (img){
    try { img.src = cv.toDataURL('image/png'); } catch(e){}
  }
  var modal = $('poster-modal');
  if (!modal){ savePoster(cv); return; }
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-locked');
}

function closePoster(){
  var modal = $('poster-modal');
  if (!modal) return;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('is-locked');
}

function savePoster(canvas){
  var cv = canvas || state.poster || drawPoster();
  cv.toBlob(function(blob){
    if (!blob) return;
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '灵魂研究所-城市人格-' + state.result.city.zh + '-' + state.result.percent + '.png';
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
      document.fonts.ready.then(function(){ openPoster(); });
    } else {
      openPoster();
    }
  });

  var posterSave = $('btn-poster-save');
  if (posterSave) posterSave.addEventListener('click', function(){ savePoster(); });
  var posterClose = $('btn-poster-close');
  if (posterClose) posterClose.addEventListener('click', closePoster);

  var posterModal = $('poster-modal');
  if (posterModal){
    posterModal.addEventListener('click', function(e){
      if (e.target === posterModal) closePoster();
    });
  }
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') closePoster();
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
  try { console.info('[SoulLab] build', BUILD_TAG); } catch(e){}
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
