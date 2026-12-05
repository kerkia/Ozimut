// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
// distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The way back from full screen. Two full screens: a post shown on the whole screen (the speaker's « Plein écran »: the
// element's own, which hides the ribbon and its button) and the app's window (its menu « Affichage › Plein écran », which
// hides the menu). While either is on, a button « Quitter le plein écran » sits in the top right corner, inside what is
// shown, and Escape leaves it (the app's window: app/main.mjs, which also says when the window enters and leaves it).

import { t } from "../lib/i18n.js";

let started = false, winFull = false, btn = null;

const leave = () => {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (winFull) window.chronoApp?.leaveFull?.();
};

function place() {
  const on = !!document.fullscreenElement || winFull;
  if (!on) { btn?.remove(); return; }
  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "btn btn-primary chr-fullexit";
    btn.addEventListener("click", leave);
  }
  btn.textContent = `⤡ ${t("chr.full.leave")}`;
  btn.title = t("chr.full.leaveTip");
  const host = document.fullscreenElement || document.body;
  if (btn.parentNode !== host) host.appendChild(btn);
}

/** Starts watching (once a page): the button and Escape. */
export function watchFull() {
  if (started || typeof document === "undefined") return;
  started = true;
  document.addEventListener("fullscreenchange", place);
  window.chronoApp?.onFull?.((on) => { winFull = !!on; place(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && (document.fullscreenElement || winFull)) leave(); });
  // a post drawn again empties what holds the button: put it back
  new MutationObserver(() => { if ((document.fullscreenElement || winFull) && btn && !btn.isConnected) place(); }).observe(document.body, { childList: true, subtree: true });
}
