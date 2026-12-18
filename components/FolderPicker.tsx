"use client";

import { FOLDERS, type FolderValue } from "@/lib/constants";

// Big, easy-to-tap choice of folder. Used on the Upload page and the Library uploader.
export default function FolderPicker({
  value,
  onChange,
  idPrefix = "fp",
}: {
  value: FolderValue;
  onChange: (v: FolderValue) => void;
  idPrefix?: string;
}) {
  return (
    <fieldset>
      <legend className="label">Save in folder</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {FOLDERS.map((f) => {
          const on = value === f.value;
          return (
            <label
              key={f.value}
              htmlFor={`${idPrefix}-${f.value}`}
              className={`cursor-pointer rounded-md border p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-brand/40 ${
                on ? "border-brand bg-brand-tint" : "border-ink/20 bg-white hover:border-brand"
              }`}
            >
              <input
                id={`${idPrefix}-${f.value}`}
                type="radio"
                name={`${idPrefix}-folder`}
                className="sr-only"
                checked={on}
                onChange={() => onChange(f.value)}
              />
              <span className="block font-semibold text-brand-dark">{f.label}</span>
              <span className="block text-xs text-ink/65">{f.desc}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
