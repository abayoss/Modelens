import { useEffect, useState } from "react";
import { Icon, type IconName } from "./Icon";
import {
  applyTheme,
  onSystemThemeChange,
  readThemeChoice,
  resolveTheme,
  writeThemeChoice,
  type ThemeChoice,
} from "./theme";
const choices: { value: ThemeChoice; icon: IconName; label: string }[] = [
  { value: "light", icon: "sun", label: "Light theme" },
  { value: "dark", icon: "moon", label: "Dark theme" },
  { value: "system", icon: "monitor", label: "System theme" },
];
export function ThemeToggle() {
  const [choice, setChoice] = useState(readThemeChoice);
  useEffect(() => {
    applyTheme(resolveTheme(choice));
    if (choice === "system") return onSystemThemeChange(applyTheme);
  }, [choice]);
  return (
    <div
      className="flex gap-0.5 rounded-lg border border-zinc-200 bg-zinc-100/70 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
      role="group"
      aria-label="Appearance"
    >
      {choices.map((c) => (
        <button
          key={c.value}
          type="button"
          title={c.label}
          aria-label={c.label}
          aria-pressed={choice === c.value}
          onClick={() => {
            writeThemeChoice(c.value);
            setChoice(c.value);
          }}
          className={`grid size-7 place-items-center rounded-md transition focus-visible:outline-2 focus-visible:outline-teal-600 ${choice === c.value ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white" : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"}`}
        >
          <Icon name={c.icon} className="size-3.5" />
        </button>
      ))}
    </div>
  );
}
