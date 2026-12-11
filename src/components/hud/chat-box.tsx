"use client";

import { useEffect, useRef, useState } from "react";
import { useGameStore, type ChatMessage } from "@/lib/game-store";

type Tab = "all" | "system" | "loot";
const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "Visi" },
  { id: "system", label: "Sistema" },
  { id: "loot", label: "Grobis" },
];

function colorFor(m: ChatMessage) {
  if (m.type === "system") return "#f0c25a";
  if (m.type === "loot") return "#8fe28a";
  return "#f3ead2";
}

export function ChatBox({ onSend }: { onSend: (text: string) => void }) {
  const messages = useGameStore((s) => s.chatMessages);
  const [tab, setTab] = useState<Tab>("all");
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const visible = tab === "all" ? messages : messages.filter((m) => m.type === tab);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [visible.length, tab]);

  // Enter – pradėti rašyti (kaip MMO)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "Enter" && tag !== "INPUT" && tag !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (clean) onSend(clean);
    setText("");
    inputRef.current?.blur();
  };

  return (
    <div className="sr-panel pointer-events-auto absolute bottom-7 left-3 z-10 flex h-[200px] w-[300px] max-w-[calc(100vw-1.5rem)] flex-col p-1.5">
      <div className="mb-1 flex gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className="rounded-sm border px-2 py-0.5 text-[10px] font-bold"
            style={{
              color: tab === t.id ? "#1b140b" : "#c9b88f",
              background: tab === t.id ? "#d9b25a" : "#2a2016",
              borderColor: "#6b5226",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="sr-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto rounded-sm bg-black/35 px-1.5 py-1 text-[11px] leading-snug">
        {visible.map((m) => (
          <div key={m.id} style={{ color: colorFor(m) }}>
            {m.type === "all" && <span className="font-bold text-[#e7c46a]">{m.sender}: </span>}
            {m.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="mt-1">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") inputRef.current?.blur();
          }}
          maxLength={160}
          placeholder="Spausk Enter ir rašyk..."
          className="w-full rounded-sm border border-[#6b5226] bg-black/50 px-2 py-1 text-[11px] text-[#f3ead2] outline-none placeholder:text-[#8a7a58] focus:border-[#e7c46a]"
        />
      </form>
    </div>
  );
}
