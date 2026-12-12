/* CBX overlay behavior: ripple, haptics, honesty badges, QRAG/Spatial collision fix. */
(() => {
  const ready = (fn) => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn();
  ready(() => {
    if (!document.querySelector('.cbx-here')) {
      const bar = document.createElement('div'); bar.className = 'cbx-here';
      bar.textContent = 'YOU ARE HERE · AGENTROPOLIS MCP · READ ONLY · DRY_RUN';
      document.body.prepend(bar);
      const horizon = document.createElement('div'); horizon.className = 'cbx-horizon'; horizon.setAttribute('aria-hidden','true');
      horizon.textContent = 'AGENTROPOLIS'; document.body.appendChild(horizon);
    }
    const hero = document.querySelector('.hero-copy,.hero');
    if (hero && !hero.querySelector('.cbx-badges')) {
      const b = document.createElement('div'); b.className = 'cbx-badges';
      b.innerHTML = '<span class="red">PRE-LAUNCH</span><span>READ ONLY</span><span>DRY_RUN</span><span>RECEIPT YOU CAN VERIFY</span>';
      hero.appendChild(b);
    }
    const card = document.getElementById('structureCard');
    if (card) {
      card.setAttribute('role','button'); card.setAttribute('tabindex','0'); card.setAttribute('aria-expanded','false');
      const toggle = () => { const open = card.classList.toggle('cbx-open'); card.setAttribute('aria-expanded', String(open)); };
      card.addEventListener('click', toggle);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    }
    document.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('button,a.glass-button,a.button,.tab');
      if (!el) return;
      try { navigator.vibrate && navigator.vibrate(el.classList.contains('primary') ? [12,40,12] : 10); } catch (_) {}
      const r = el.getBoundingClientRect(), s = document.createElement('span');
      s.className = 'cbx-ripple'; const d = Math.max(r.width, r.height);
      s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;
      el.appendChild(s); setTimeout(() => s.remove(), 500);
    }, { passive: true });

    /* Collision fix: QRAG host lifted above Spatial pill; Spatial container
       itself never intercepts, only its button and panel do. Poll briefly
       because both widgets mount async after fetch/defer. */
    const fix = () => {
      const qrag = document.getElementById('agentropolis-loop-baseline');
      if (qrag) { qrag.style.bottom = '76px'; qrag.style.right = '14px'; qrag.style.zIndex = '2147483001'; }
      const spatial = document.querySelector('[data-agentropolis-spatial-status]');
      if (spatial) {
        spatial.style.pointerEvents = 'none';
        spatial.querySelectorAll('button,aside').forEach(n => { n.style.pointerEvents = 'auto'; n.style.minHeight = '44px'; });
      }
      return Boolean(qrag && spatial);
    };
    fix();
    const timer = setInterval(() => { if (fix()) clearInterval(timer); }, 250);
    setTimeout(() => clearInterval(timer), 10000);
    new MutationObserver(fix).observe(document.body, { childList: true });
  });
})();
