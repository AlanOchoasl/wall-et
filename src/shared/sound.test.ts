import { afterEach, describe, expect, it, vi } from "vitest";

import { playSound, setSoundOutput } from "./sound";

describe("playSound", () => {
  afterEach(() => {
    setSoundOutput(false);
    vi.unstubAllGlobals();
  });

  it("no usa el audio si los sonidos están apagados", async () => {
    const AudioContextMock = vi.fn();
    vi.stubGlobal("AudioContext", AudioContextMock);

    await playSound("save");

    expect(AudioContextMock).not.toHaveBeenCalled();
  });

  it("no falla si el audio no está disponible", async () => {
    vi.stubGlobal("AudioContext", undefined);
    setSoundOutput(true);

    await expect(playSound("save")).resolves.toBeUndefined();
  });
});
