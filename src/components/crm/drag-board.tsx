"use client";

import { useState } from "react";

export type DragBoardCard = {
  id: string;
  title: React.ReactNode;
  meta?: React.ReactNode;
  badge?: React.ReactNode;
};

export function DragBoard({
  columns,
  endpoint,
  cardBasePath,
}: {
  columns: Array<{ id: string; title: string; countLabel?: React.ReactNode; cards: DragBoardCard[] }>;
  endpoint: "leads" | "deals";
  cardBasePath: string;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  async function moveCard(cardId: string, columnId: string) {
    setMoveError(null);
    try {
      const response = await fetch(`/api/${endpoint}/${cardId}/${endpoint === "leads" ? "status" : "stage"}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(endpoint === "leads" ? { status: columnId } : { stageId: columnId }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setMoveError(result?.error?.message || "Could not move this record.");
        return;
      }
      document.location.reload();
    } catch {
      setMoveError("Could not move this record. Check your connection and try again.");
    }
  }

  return (
    <>
    {moveError && <p role="alert" className="mb-3 text-sm text-red-600">{moveError}</p>}
    <div className="flex gap-3 overflow-x-auto pb-4">
      {columns.map((column) => (
        <section
          key={column.id}
          data-testid={`board-column-${column.id}`}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDragOverColumn(column.id);
          }}
          onDragLeave={() => setDragOverColumn(null)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOverColumn(null);
            const cardId = event.dataTransfer.getData("text/plain") || draggingId;
            if (cardId) void moveCard(cardId, column.id);
          }}
          className={`w-64 shrink-0 rounded-xl border p-3 transition-colors ${
            dragOverColumn === column.id ? "border-[#ff6b35] bg-orange-50" : "border-slate-200 bg-slate-100/60"
          }`}
        >
          <div className="mb-3">
            <h2 className="font-semibold">{column.title}</h2>
            {column.countLabel && <p className="mt-1 text-xs text-slate-500">{column.countLabel}</p>}
          </div>
          <div className="space-y-2">
            {column.cards.map((card) => (
              <article
                key={card.id}
                data-testid={`board-card-${card.id}`}
                draggable
                onDragStart={(event) => {
                  setDraggingId(card.id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", card.id);
                }}
                onDragEnd={() => { setDraggingId(null); setDragOverColumn(null); }}
                className={`cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-sm active:cursor-grabbing ${
                  draggingId === card.id ? "opacity-50" : ""
                }`}
              >
                <a href={`${cardBasePath}/${card.id}`} className="block font-medium hover:text-[#d84d1f]">{card.title}</a>
                {card.badge && <div className="mt-2">{card.badge}</div>}
                {card.meta && <div className="mt-2 text-sm text-slate-600">{card.meta}</div>}
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
    </>
  );
}
