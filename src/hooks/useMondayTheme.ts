import { useEffect, useState } from "react";
import mondaySdk from "monday-sdk-js";
import { isInsideMondayIframe } from "../services/mondayApi";

export type MondayTheme = "light" | "dark" | "black" | "hacker_theme";

const THEME_CLASSES: Record<MondayTheme, string> = {
  light: "light-app-theme",
  dark: "dark-app-theme",
  black: "black-app-theme",
  hacker_theme: "hacker_theme-app-theme"
};

const ALL_CLASSES = Object.values(THEME_CLASSES);

export function useMondayTheme() {
  const [theme, setTheme] = useState<MondayTheme>(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("theme");
    if (q === "dark" || q === "black" || q === "hacker_theme") return q;
    return "light";
  });

  useEffect(() => {
    document.body.classList.remove(...ALL_CLASSES);
    document.body.classList.add(THEME_CLASSES[theme]);
  }, [theme]);

  useEffect(() => {
    if (!isInsideMondayIframe()) return;
    const monday = mondaySdk();
    const unsubscribe = monday.listen("context", (res: { data?: { theme?: string } }) => {
      const incoming = res?.data?.theme;
      if (incoming === "light" || incoming === "dark" || incoming === "black" || incoming === "hacker_theme") {
        setTheme(incoming);
      }
    });
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, []);

  return { theme, setTheme };
}
