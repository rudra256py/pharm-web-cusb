"use client";

import { useId } from "react";

// Subject box with suggestions, so every uploader spells a subject the same way
// (the subject becomes a sub-folder inside the chosen folder).
export default function SubjectInput({
  value,
  onChange,
  suggestions,
  required,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  required?: boolean;
  id: string;
}) {
  const list = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>Subject (becomes a sub-folder){required ? "" : " (optional)"}</label>
      <input
        id={id}
        list={list}
        required={required}
        maxLength={100}
        className="input"
        placeholder="Pick from the list or type a new subject"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
      />
      <datalist id={list}>
        {suggestions.map((s) => <option key={s} value={s} />)}
      </datalist>
    </div>
  );
}
