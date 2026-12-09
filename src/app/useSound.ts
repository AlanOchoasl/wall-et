import { useState } from "react";

import { setSoundEnabled } from "../shared/api";
import { playSound, setSoundOutput } from "../shared/sound";

export type SoundControl = {
  enabled: boolean;
  saving: boolean;
  error: string | null;
  onChange: (enabled: boolean) => void;
};

export function useSound(initialEnabled: boolean): SoundControl {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: boolean): Promise<void> {
    setEnabled(next);
    setSoundOutput(next);
    void playSound("navigate");
    setError(null);
    setSaving(true);

    try {
      await setSoundEnabled(next);
    } catch {
      setError(
        "No se pudo guardar la preferencia de sonido. Se mantendrá durante esta sesión.",
      );
    } finally {
      setSaving(false);
    }
  }

  return { enabled, saving, error, onChange: (next) => void change(next) };
}
