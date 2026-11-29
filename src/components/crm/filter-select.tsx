"use client";

import { useRouter } from "next/navigation";

export function FilterSelect({
  name,
  defaultValue,
  options,
  className,
}: {
  name: string;
  defaultValue?: string;
  options: Array<{ value: string; label: string }>;
  className?: string;
}) {
  const router = useRouter();
  return (
    <select
      name={name}
      defaultValue={defaultValue}
      onChange={(event) => router.push(`/contacts?${name}=${encodeURIComponent(event.currentTarget.value)}`)}
      className={className}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
}
