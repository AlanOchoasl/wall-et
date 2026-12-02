import { beforeEach, describe, expect, it, vi } from "vitest";

import { bootstrap, bootstrapTheme, normalizeTheme } from "./main";
import { getTheme } from "./shared/api";

vi.mock("./shared/api", () => ({
  getTheme: vi.fn(),
}));

const renderMock = vi.fn();

vi.mock("react-dom/client", () => ({
  createRoot: vi.fn(() => ({ render: renderMock })),
}));

vi.mock("./App", () => ({
  App: ({ initialTheme }: { initialTheme: string }) => <div data-theme-prop={initialTheme} />,
}));

import { createRoot } from "react-dom/client";
const mockedGetTheme = vi.mocked(getTheme);
const mockedCreateRoot = vi.mocked(createRoot);

describe("main bootstrap 7.3", () => {
  beforeEach(() => {
    mockedGetTheme.mockReset();
    renderMock.mockReset();
    mockedCreateRoot.mockClear();
    document.body.innerHTML = '<div id="root"></div>';
    document.documentElement.dataset.theme = "dark";
  });

  it("normalizeTheme fallback dark", () => {
    expect(normalizeTheme("light")).toBe("light");
    expect(normalizeTheme("dark")).toBe("dark");
    expect(normalizeTheme("sepia")).toBe("dark");
    expect(normalizeTheme(undefined)).toBe("dark");
  });

  it("bootstrapTheme usa preferencia dark", async () => {
    mockedGetTheme.mockResolvedValue("dark");
    await expect(bootstrapTheme()).resolves.toBe("dark");
  });

  it("bootstrapTheme usa preferencia light", async () => {
    mockedGetTheme.mockResolvedValue("light");
    await expect(bootstrapTheme()).resolves.toBe("light");
  });

  it("bootstrapTheme fallback dark en preferencia ausente/inválida simulada", async () => {
    mockedGetTheme.mockResolvedValue("sepia" as unknown as "dark");
    await expect(bootstrapTheme()).resolves.toBe("dark");
  });

  it("bootstrapTheme fallback dark en error de lectura", async () => {
    mockedGetTheme.mockRejectedValue(new Error("db"));
    await expect(bootstrapTheme()).resolves.toBe("dark");
  });

  it("aplica data-theme antes del primer render y monta una vez sin consultas duplicadas", async () => {
    mockedGetTheme.mockResolvedValue("light");
    let themeAtRender: string | undefined;

    renderMock.mockImplementation(() => {
      themeAtRender = document.documentElement.dataset.theme;
    });

    await bootstrap();

    expect(mockedGetTheme).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(themeAtRender).toBe("light");
    expect(mockedCreateRoot).toHaveBeenCalledTimes(1);
    expect(renderMock).toHaveBeenCalledTimes(1);
  });
});
