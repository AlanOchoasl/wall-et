import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import "./styles.css";
import { getTheme, type ThemePreference } from "./shared/api";

function applyTheme(theme: ThemePreference): void {
  document.documentElement.dataset.theme = theme;
}

export function normalizeTheme(value: unknown): ThemePreference {
  return value === "light" ? "light" : "dark";
}

export async function bootstrapTheme(): Promise<ThemePreference> {
  try {
    return normalizeTheme(await getTheme());
  } catch {
    return "dark";
  }
}

export async function bootstrap(): Promise<void> {
  const container = document.getElementById("root");
  if (!container) {
    throw new Error("No se encontró el elemento raíz de la aplicación.");
  }

  const initialTheme = await bootstrapTheme();
  applyTheme(initialTheme);

  createRoot(container).render(
    <StrictMode>
      <App initialTheme={initialTheme} />
    </StrictMode>,
  );
}

if (typeof document !== "undefined" && document.getElementById("root")) {
  void bootstrap();
}
