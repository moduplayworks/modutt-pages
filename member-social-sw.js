// Member push worker. Real notices stay generic on purpose (no names, tournaments or teams); the payload only
// says what kind of push this is. A "test" push is sent by the member's own "send a test notification" button.
const TEST_COPY = {
  ko: ["테스트 알림이에요", "이 기기에서 알림이 잘 오고 있어요."],
  en: ["This is a test notification", "Notifications are working on this device."],
  ja: ["テスト通知です", "この端末で通知が届いています。"],
  "zh-Hans": ["这是一条测试通知", "此设备可以正常接收通知。"],
  "zh-Hant": ["這是一則測試通知", "此裝置可以正常接收通知。"],
};

function testCopy() {
  const language = String(
    (self.navigator && self.navigator.language) || "ko",
  ).toLowerCase();
  if (language.startsWith("ja")) return TEST_COPY.ja;
  if (language.startsWith("en")) return TEST_COPY.en;
  if (language.startsWith("zh"))
    return /tw|hk|hant/u.test(language) ? TEST_COPY["zh-Hant"] : TEST_COPY["zh-Hans"];
  return TEST_COPY.ko;
}

function pushType(event) {
  try {
    const payload = event.data ? event.data.json() : null;
    return payload && typeof payload.type === "string" ? payload.type : "";
  } catch {
    // An unreadable payload is still a visible notice, never a silent push.
    return "";
  }
}

self.addEventListener("push", (event) => {
  const isTest = pushType(event) === "test";
  const [title, body] = isTest
    ? testCopy()
    : ["탁구 소식이 도착했어요", "팔로우와 조인 소식을 알림함에서 확인해 주세요."];
  const icon = new URL("modutt-favicon.png", self.registration.scope).toString();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      badge: icon,
      tag: isTest ? "push-test" : "member-social",
      data: { path: isTest ? "account/settings" : "account/activity" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path =
    event.notification.data && typeof event.notification.data.path === "string"
      ? event.notification.data.path
      : "account/activity";
  const target = new URL(path, self.registration.scope).toString();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url === target);
      if (existing && "focus" in existing) return existing.focus();
      return self.clients.openWindow(target);
    }),
  );
});
