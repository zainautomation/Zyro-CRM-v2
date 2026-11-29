"use client";

export function DealStageSelect({
  dealId,
  stageId,
  options,
}: {
  dealId: string;
  stageId: string;
  options: Array<{ value: string; label: string }>;
}) {
  async function changeStage(stageId: string) {
    await fetch(`/api/deals/${dealId}/stage`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stageId }),
    });
    document.location.reload();
  }
  return (
    <div className="mt-2">
      <select
        name="stageId"
        defaultValue={stageId}
        onChange={(event) => void changeStage(event.currentTarget.value)}
        className="h-8 w-full rounded border border-slate-200 px-2 text-xs"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </div>
  );
}
