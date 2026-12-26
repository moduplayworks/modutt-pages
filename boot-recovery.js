/*
 * 배포 직후 첫 접속 복구 (엔트리 청크 자체가 404인 경우).
 * GitHub Pages는 index.html을 max-age=600으로 캐시시키고 배포 때 해시
 * 청크를 통째로 교체한다. 캐시된 옛 index가 사라진 옛 엔트리를 부르면
 * 앱 JS가 아예 실행되지 않으므로, 모듈보다 먼저 도는 이 작은 스크립트가
 * 자산 로드 실패를 잡아 캐시 우회 파라미터로 한 번만 다시 불러온다.
 * 가드 키는 src/lib/stale-bundle-recovery.ts와 공유한다.
 */
(function () {
  var KEY = "modutt-stale-bundle-reload-at";
  var GUARD_MS = 120000;
  function recover() {
    try {
      var now = Date.now();
      var last = Number(window.sessionStorage.getItem(KEY) || 0);
      if (last > 0 && now - last < GUARD_MS) return;
      window.sessionStorage.setItem(KEY, String(now));
      var url = new URL(window.location.href);
      url.searchParams.set("__modutt_v", String(now));
      window.location.replace(url.toString());
    } catch (error) {
      void error;
    }
  }
  window.addEventListener(
    "error",
    function (event) {
      var target = event && event.target;
      if (!target || target === window) return;
      var tag = target.tagName;
      if (tag !== "SCRIPT" && tag !== "LINK") return;
      var source = target.src || target.href || "";
      if (source.indexOf("/assets/") !== -1) recover();
    },
    true,
  );
})();
