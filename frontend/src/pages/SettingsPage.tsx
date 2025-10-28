import { useMemo } from "react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { settingsDefaults, useSettings } from "../store/settings";

export function SettingsPage() {
  const settings = useSettings();

  const aspectOptions = useMemo(
    () => [
      { value: "square", label: "Square (1:1)" },
      { value: "portrait", label: "Portrait (3:4)" },
      { value: "landscape", label: "Landscape (16:9)" },
      { value: "custom", label: "Custom" },
    ],
    []
  );

  const formats = ["PNG", "JPG", "JPEG", "WEBP"] as const;
  const guidances = [0.2, 0.4, 0.6, 0.8, 1.0];
  const safeties = ["standard", "relaxed", "strict"];

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="border-b border-border">
        <div className="mx-auto max-w-4xl px-6 py-6">
          <h1 className="text-2xl font-semibold">Settings</h1>
          <p className="text-muted-foreground text-sm">
            Configure defaults for generation and the local workspace directory.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8 space-y-10">
        <section className="border border-border rounded-lg bg-card p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Workspace</h2>
            <p className="text-sm text-muted-foreground">
              Update the path that stores generated images, attachments, and cached thumbnails.
            </p>
          </div>
          <label className="space-y-1 text-sm">
            <span className="font-medium">Data directory</span>
            <Input
              value={settings.dataDir}
              onChange={(event) => settings.setSetting("dataDir", event.target.value)}
            />
          </label>
          <Textarea
            className="text-xs text-muted-foreground"
            value={`Files are served from ${settings.dataDir}. Ensure the FastAPI backend has read/write permissions.`}
            readOnly
          />
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => settings.reset()}>
              Reset to defaults
            </Button>
          </div>
        </section>

        <section className="border border-border rounded-lg bg-card p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Generation defaults</h2>
            <p className="text-sm text-muted-foreground">
              These values populate new prompts in the chat workspace. You can override them per request.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Output format</span>
              <select
                value={settings.defaultFormat}
                onChange={(event) =>
                  settings.setSetting("defaultFormat", event.target.value as (typeof formats)[number])
                }
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {formats.map((format) => (
                  <option key={format} value={format}>
                    {format}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium">Aspect ratio</span>
              <select
                value={settings.defaultAspect}
                onChange={(event) =>
                  settings.setSetting("defaultAspect", event.target.value as typeof settings.defaultAspect)
                }
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {aspectOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {settings.defaultAspect === "custom" && (
              <div className="grid grid-cols-2 gap-4 md:col-span-2">
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Custom width (px)</span>
                  <Input
                    type="number"
                    value={settings.customWidth ?? ""}
                    onChange={(event) =>
                      settings.setSetting(
                        "customWidth",
                        event.target.value ? Number(event.target.value) : settingsDefaults.customWidth
                      )
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium">Custom height (px)</span>
                  <Input
                    type="number"
                    value={settings.customHeight ?? ""}
                    onChange={(event) =>
                      settings.setSetting(
                        "customHeight",
                        event.target.value ? Number(event.target.value) : settingsDefaults.customHeight
                      )
                    }
                  />
                </label>
              </div>
            )}

            <label className="space-y-1 text-sm">
              <span className="font-medium">Guidance</span>
              <select
                value={settings.guidance ?? settingsDefaults.guidance}
                onChange={(event) => settings.setSetting("guidance", Number(event.target.value))}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {guidances.map((value) => (
                  <option key={value} value={value}>
                    {value.toFixed(1)}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium">Safety profile</span>
              <select
                value={settings.safety ?? settingsDefaults.safety}
                onChange={(event) => settings.setSetting("safety", event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {safeties.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm md:col-span-2">
              <span className="font-medium">Concurrent generations</span>
              <input
                type="range"
                min={1}
                max={4}
                value={settings.concurrency}
                onChange={(event) => settings.setSetting("concurrency", Number(event.target.value))}
                className="w-full"
              />
              <span className="text-xs text-muted-foreground">
                {settings.concurrency} parallel requests. Adjust based on your Gemini quota.
              </span>
            </label>
          </div>
        </section>
      </main>
    </div>
  );
}
