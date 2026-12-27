// 오프라인 준비 상태를 작은 알림으로 보여 준다. 새 버전은 게임을 열 때 아직 아무것도 누르지 않았으면 바로 적용하고, 하던 중이면 적용 단추를 낸다.
(() => {
  if (!('serviceWorker' in navigator)) return;
  const box = document.getElementById('pwa'), text = box.firstElementChild, btn = box.lastElementChild;
  let timer = 0, reg = null, claimed = false, touched = false, reloaded = false; const first = !navigator.serviceWorker.controller;
  const show = (t, ms) => { text.textContent = t; box.hidden = false; clearTimeout(timer); if (ms) timer = setTimeout(() => { box.hidden = true; }, ms); };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { touched = true; }, { capture: true, once: true });
  // 기다리는 버전은 뒤에서 더 새 것으로 바뀔 수 있으므로 누르는 때의 reg.waiting에 알린다.
  // 몇 초가 지나도 바뀌지 않으면 등록을 지우고 새로 연다. 받아 둔 파일과 저장한 게임은 그대로 남는다.
  let applying = false;
  const apply = () => {
    if (applying) return; applying = true; btn.hidden = true; show('새 버전을 적용하는 중');
    reg?.waiting?.postMessage('skip');
    setTimeout(async () => { if (reloaded) return; if (navigator.onLine === false) { applying = false; btn.hidden = false; show('인터넷이 될 때 다시 눌러 주세요.'); return; } reloaded = true; await reg?.unregister?.().catch(() => {}); location.reload(); }, 5000);
  };
  const offer = () => { if (!touched) { apply(); return; } btn.hidden = false; show('새 버전을 받았습니다.'); };
  btn.addEventListener('click', apply);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (first && !claimed) { claimed = true; return; } if (!reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.addEventListener('message', (e) => {
    const m = e.data; if (!m?.sl) return;
    if (m.type === 'progress' && m.done < m.total) show(`${first ? '오프라인 준비' : '새 버전 받는 중'} ${Math.floor((m.done / m.total) * 100)}%`);
    if (m.type === 'failed') show('일부 파일을 받지 못했습니다. 인터넷이 될 때 다시 열면 이어서 받습니다.', 8000);
    if (m.type === 'ready' && first && failedBoot()) { location.reload(); return; }
    if (m.type === 'ready' && first) show('오프라인 준비가 끝났습니다. 이제 인터넷 없이 열립니다.', 6000);
  });
  // 게임이 먼저 뜬 뒤에 받기 시작한다. 처음부터 같이 받으면 게임이 쓸 파일이 밀려 첫 화면이 실패할 수 있다.
  const app = document.getElementById('app'), failedBoot = () => app.textContent.includes('불러오지 못했습니다');
  const booted = new Promise((res) => {
    const ok = () => app.childElementCount > 0 || failedBoot();
    if (ok()) return res();
    const mo = new MutationObserver(() => { if (ok()) { mo.disconnect(); res(); } });
    mo.observe(app, { childList: true, subtree: true, characterData: true }); setTimeout(res, 20000);
  });
  const watch = (w) => w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller && !first) offer(); });
  booted.then(() => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })).then((r) => {
    reg = r; if (reg.waiting && navigator.serviceWorker.controller) offer();
    watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing));
    // 홈 화면 앱은 내렸다 올려도 새로 열리지 않는다. 다시 보일 때마다(5분에 한 번까지) 새 버전을 찾는다.
    let last = Date.now(); document.addEventListener('visibilitychange', () => { if (document.hidden || Date.now() - last < 300000) return; last = Date.now(); reg.update().catch(() => {}); });
    navigator.storage?.persist?.();
  }).catch(() => {});
})();
