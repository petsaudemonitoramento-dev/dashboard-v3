"use client";

import { useEffect } from "react";

// Acknowledge native activation only. No interception or extra requests.
const ACTION = "button,a[href],summary,select,input[type=\"button\"],input[type=\"submit\"],input[type=\"reset\"],input[type=\"checkbox\"],input[type=\"radio\"],[role=\"button\"],[role=\"link\"],[role=\"tab\"],[role=\"menuitem\"],[role=\"menuitemcheckbox\"],[role=\"menuitemradio\"],label[for],label:has(input[type=\"checkbox\"],input[type=\"radio\"],input[type=\"file\"]),[data-click-feedback]";
export function InteractionFeedback() {
  useEffect(() => {
    const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      const target = event.target.closest(ACTION);
      if (!(target instanceof HTMLElement) || target.closest('[inert],[aria-disabled="true"],[disabled]') || target.matches(":disabled")) return;
      if (target instanceof HTMLLabelElement && target.control?.matches(":disabled")) return;
      const previous = timers.get(target);
      if (previous !== undefined) clearTimeout(previous);
      target.dataset.pressFeedback = "true";
      timers.set(target, setTimeout(() => {
        delete target.dataset.pressFeedback;
        timers.delete(target);
      }, 180));
    }
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      for (const [target, timer] of timers) {
        clearTimeout(timer);
        delete target.dataset.pressFeedback;
      }
    };
  }, []);
  return null;
}
