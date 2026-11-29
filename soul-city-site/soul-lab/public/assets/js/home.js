/* =====================================================================
   灵魂研究所 Soul Lab —— 首页交互
   只做两件事：滚动进场、未上线分类的轻提示
   ===================================================================== */
(function () {
  'use strict';

  /* —— 滚动进场 —— */
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    items.forEach(function (el, i) {
      el.style.transitionDelay = (i % 4) * 60 + 'ms';
      io.observe(el);
    });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* —— 即将上线：不发请求、不跳转，只给一句提示 —— */
  var toast = document.getElementById('toast');
  var timer = null;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(function () { toast.classList.remove('show'); }, 2100);
  }

  document.querySelectorAll('.soon-card').forEach(function (card) {
    function tease() {
      var name = card.querySelector('h4');
      say('「' + (name ? name.textContent : '这个测试') + '」还在实验室里打样，敬请期待');
    }
    card.addEventListener('click', tease);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tease(); }
    });
  });
})();
