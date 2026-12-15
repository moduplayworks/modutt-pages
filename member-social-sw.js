// Member push worker. Follow and join notices stay generic on purpose (no names, tournaments or teams).
// Club notices are the one exception: they name the club and the event, never a person (ADR-0016).
// A "test" push is sent by the member's own "send a test notification" button. A "saju" push is the
// opt-in morning fortune: the headline only, opening the fortune screen.
const TEST_COPY = {
  ko: ["테스트 알림이에요", "이 기기에서 알림이 잘 오고 있어요."],
  en: [
    "This is a test notification",
    "Notifications are working on this device.",
  ],
  ja: ["テスト通知です", "この端末で通知が届いています。"],
  "zh-Hans": ["这是一条测试通知", "此设备可以正常接收通知。"],
  "zh-Hant": ["這是一則測試通知", "此裝置可以正常接收通知。"],
};

const CLUB_COPY = {
  ko: {
    event_new: "새 일정: {event}",
    event_changed: "{event} 일정이 바뀌었어요",
    event_canceled: "{event} 일정이 취소됐어요",
    deadline: "{event} 응답이 곧 마감돼요",
    join_request: "새 가입 신청이 있어요",
    join_approved: "가입이 승인됐어요",
    recruitment: "{event} 팀원을 찾고 있어요",
  },
  en: {
    event_new: "New event: {event}",
    event_changed: "{event} was changed",
    event_canceled: "{event} was canceled",
    deadline: "Reply to {event} closes soon",
    join_request: "New join request",
    join_approved: "Your request was approved",
    recruitment: "Looking for teammates: {event}",
  },
  ja: {
    event_new: "新しい予定：{event}",
    event_changed: "{event}の予定が変更されました",
    event_canceled: "{event}は中止になりました",
    deadline: "{event}の回答締切が近づいています",
    join_request: "新しい加入申請があります",
    join_approved: "加入が承認されました",
    recruitment: "{event}のチームメンバーを募集中",
  },
  "zh-Hans": {
    event_new: "新日程：{event}",
    event_changed: "{event} 已变更",
    event_canceled: "{event} 已取消",
    deadline: "{event} 的回复即将截止",
    join_request: "有新的加入申请",
    join_approved: "加入申请已通过",
    recruitment: "{event} 正在招募队友",
  },
  "zh-Hant": {
    event_new: "新行程：{event}",
    event_changed: "{event} 已變更",
    event_canceled: "{event} 已取消",
    deadline: "{event} 的回覆即將截止",
    join_request: "有新的加入申請",
    join_approved: "加入申請已通過",
    recruitment: "{event} 正在招募隊友",
  },
};

const JOIN_REQUEST_NAMED = {
  ko: "{name}님이 가입을 신청했어요",
  en: "{name} asked to join",
  ja: "{name}さんが参加を申請しました",
  "zh-Hans": "{name}申请加入",
  "zh-Hant": "{name}申請加入",
};

const CLUB_PATH = /^club\/[0-9a-f-]{36}(\/events\/[0-9a-f-]{36})?$/u;

function deviceLocale() {
  const language = String(
    (self.navigator && self.navigator.language) || "ko",
  ).toLowerCase();
  if (language.startsWith("ja")) return "ja";
  if (language.startsWith("en")) return "en";
  if (language.startsWith("zh"))
    return /tw|hk|hant/u.test(language) ? "zh-Hant" : "zh-Hans";
  return "ko";
}

function pushPayload(event) {
  try {
    const payload = event.data ? event.data.json() : null;
    return payload && typeof payload.type === "string" ? payload : { type: "" };
  } catch {
    // An unreadable payload is still a visible notice, never a silent push.
    return { type: "" };
  }
}

/** Returns null for anything this worker version does not understand, which then shows generically. */
function clubNotice(payload) {
  const template = CLUB_COPY[deviceLocale()][payload.kind];
  if (
    typeof template !== "string" ||
    typeof payload.club !== "string" ||
    !payload.club ||
    typeof payload.path !== "string" ||
    !CLUB_PATH.test(payload.path)
  )
    return null;
  const name = typeof payload.event === "string" ? payload.event : "";
  if (template.includes("{event}") && !name) return null;
  // Only a join request names a person: the applicant, for the managers who will decide on it.
  const applicant =
    payload.kind === "join_request" && typeof payload.applicant === "string"
      ? payload.applicant.trim().slice(0, 30)
      : "";
  return {
    title: payload.club.slice(0, 60),
    body: applicant
      ? JOIN_REQUEST_NAMED[deviceLocale()].replace("{name}", () => applicant)
      : template.replace("{event}", () => name.slice(0, 100)),
    // One notice per club and event, so different clubs never replace each other.
    tag: payload.path,
    // A join request is for the managers: open the member tab, where the request is approved.
    path:
      payload.kind === "join_request"
        ? payload.path + "?tab=members"
        : payload.path,
  };
}

const GENERIC_NOTICE = {
  title: "탁구 소식이 도착했어요",
  body: "팔로우와 조인 소식을 알림함에서 확인해 주세요.",
  tag: "member-social",
  path: "account/activity",
};

function sajuNotice(payload) {
  if (typeof payload.headline !== "string" || !payload.headline.trim())
    return null;
  return {
    title: "오늘의 탁구 운세",
    body: payload.headline.trim().slice(0, 100),
    tag: "saju-daily",
    path: "saju",
  };
}

function noticeFor(payload) {
  if (payload.type === "test") {
    const [title, body] = TEST_COPY[deviceLocale()];
    return { title, body, tag: "push-test", path: "account/settings" };
  }
  // Friend news is listed and read in the inbox; the activity address leads to the join screen.
  if (payload.type === "member-social")
    return { ...GENERIC_NOTICE, path: "account/notifications" };
  if (payload.type === "saju") return sajuNotice(payload) || GENERIC_NOTICE;
  return (payload.type === "club" && clubNotice(payload)) || GENERIC_NOTICE;
}

self.addEventListener("push", (event) => {
  const { title, body, tag, path } = noticeFor(pushPayload(event));
  const icon = new URL(
    "modutt-favicon.png",
    self.registration.scope,
  ).toString();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      badge: icon,
      tag,
      data: { path },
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
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        const existing = clients.find((client) => client.url === target);
        if (existing && "focus" in existing) return existing.focus();
        return self.clients.openWindow(target);
      }),
  );
});
