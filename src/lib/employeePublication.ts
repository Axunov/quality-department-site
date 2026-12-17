// Same-origin invalidation only; never broadcasts employee records.
const channelName = "okko:employees:changed";

export function notifyEmployeesChanged() {
  try {
    const channel = new BroadcastChannel(channelName);
    channel.postMessage("changed");
    channel.close();
  } catch {
    // Focus and page restoration refresh work without BroadcastChannel.
  }
}

export function subscribeEmployeeChanges(refresh: () => void) {
  let lastRefresh = 0;
  const update = () => {
    if (Date.now() - lastRefresh < 750) return;
    lastRefresh = Date.now();
    refresh();
  };
  let channel: BroadcastChannel | undefined;
  try {
    channel = new BroadcastChannel(channelName);
    channel.onmessage = (event) => {
      if (event.data === "changed") update();
    };
  } catch { /* Older browsers still refresh on focus. */ }

  const onVisible = () => {
    if (document.visibilityState === "visible") update();
  };
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) update();
  };
  window.addEventListener("focus", onVisible);
  window.addEventListener("pageshow", onPageShow);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    channel?.close();
    window.removeEventListener("focus", onVisible);
    window.removeEventListener("pageshow", onPageShow);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
