"use client";

import { useEffect } from "react";

/** Registers a SW that refuses to cache Owner OS routes. */
export function OwnerPwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/owner-sw.js", { scope: "/owner" }).catch(() => {
      /* ignore — PWA optional for local demo */
    });
  }, []);
  return null;
}
