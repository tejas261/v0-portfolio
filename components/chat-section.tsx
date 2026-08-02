"use client";

import type React from "react";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type ChatMessage = {
  role: "assistant" | "user";
  content: string;
  ts: number;
};

const SUGGESTIONS = [
  "What do you do at Fynd?",
  "Walk me through your tech stack",
  "Can I see your resume?",
];

const formatTime = (ts: number) =>
  new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function ChatSection() {
  const frameRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm Tejas. Feel free to ask me anything about my work, skills, or let's just chat!",
      ts: Date.now(),
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // Scroll only the messages container — scrollIntoView would scroll the
  // whole page toward this section on initial mount.
  useEffect(() => {
    if (messages.length <= 1) return;
    const container = messagesRef.current;
    container?.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, isTyping]);

  const sendMessage = async (text: string) => {
    const question = text.trim();
    if (!question || isTyping) return;

    setMessages((prev) => [
      ...prev,
      { role: "user", content: question, ts: Date.now() },
    ]);
    setMessage("");
    setIsTyping(true);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const errText = data?.error || `Error ${res.status}`;
        setIsTyping(false);
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: errText.includes("Index not built")
              ? "The AI index isn't built yet. Please initialize it by calling POST /api/agent/build with your resume file paths or text."
              : `Sorry, I ran into an issue: ${errText}`,
            ts: Date.now(),
          },
        ]);
        return;
      }

      const data = (await res.json()) as { answer?: string };
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer || "I couldn't generate an answer.",
          ts: Date.now(),
        },
      ]);
    } catch (error: any) {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Network error: ${error?.message || "unknown"}`,
          ts: Date.now(),
        },
      ]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(message);
  };

  return (
    <section
      className="section relative flex flex-col justify-center px-6 py-24 md:px-[4.5%]"
      id="connect"
    >
      <div className="mb-12">
        <div className="journey-section-head">
          <span className="journey-section-index">04</span>
          <div>
            <h2 className="journey-section-title">Let's connect.</h2>
            <p className="journey-section-intro">
              This one talks back — an AI trained on my work. Ask it about my
              experience, my stack, or grab my resume.
            </p>
          </div>
        </div>
      </div>

      {/* Terminal frame */}
      <div
        ref={frameRef}
        className={`mx-auto w-full max-w-6xl transition-all duration-700 ease-out motion-reduce:transition-none ${
          revealed
            ? "translate-y-0 opacity-100"
            : "translate-y-6 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100"
        }`}
      >
        <div className="overflow-hidden rounded-xl border border-border bg-card/60 backdrop-blur-sm">
          {/* Title bar */}
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <div className="flex items-center gap-3">
              <span className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
              </span>
              <span className="journey-mono-label !text-[11px] text-muted-foreground">
                tejas@portfolio:~ — ask me anything
              </span>
            </div>
            <span className="journey-mono-label flex items-center gap-2 !text-[11px] text-muted-foreground">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              online
            </span>
          </div>

          {/* Messages */}
          <div
            ref={messagesRef}
            className="hide-scrollbar h-[56vh] space-y-7 overflow-y-auto px-5 py-6 md:h-[62vh] md:px-8"
          >
            {messages.map((msg, index) =>
              msg.role === "assistant" ? (
                <div key={index} className="max-w-[85%]">
                  <p className="journey-mono-label mb-2 !text-[10px] text-muted-foreground">
                    Tejas · {formatTime(msg.ts)}
                  </p>
                  <div className="border-l border-white/20 pl-4">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        a: (props: React.ComponentProps<"a">) => (
                          <a {...props} download />
                        ),
                      }}
                      className="prose prose-invert prose-sm max-w-none prose-p:my-1 prose-pre:bg-black/40 prose-code:rounded prose-code:bg-black/30 prose-code:px-1 prose-code:py-0.5"
                    >
                      {msg.content}
                    </ReactMarkdown>
                  </div>
                </div>
              ) : (
                <div key={index} className="flex flex-col items-end">
                  <p className="journey-mono-label mb-2 !text-[10px] text-muted-foreground">
                    You · {formatTime(msg.ts)}
                  </p>
                  <div className="max-w-[85%] rounded-lg bg-white px-4 py-3 text-sm leading-relaxed text-black">
                    {msg.content}
                  </div>
                </div>
              )
            )}

            {isTyping && (
              <div className="max-w-[85%]">
                <p className="journey-mono-label mb-2 !text-[10px] text-muted-foreground">
                  Tejas is typing
                </p>
                <div className="border-l border-white/20 pl-4">
                  <div className="typing text-foreground">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Suggestions — shown until the first question is asked */}
          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-2 border-t border-border px-5 py-3 md:px-8">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="journey-tag cursor-pointer transition-colors hover:border-white/60 hover:text-white"
                  onClick={() => sendMessage(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-3 border-t border-border px-5 py-4 md:px-8"
          >
            <span className="journey-mono-label !text-sm text-white">&gt;</span>
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type your message…"
              className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md bg-white text-black transition-transform hover:scale-105 disabled:opacity-40"
              disabled={isTyping || !message.trim()}
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-14 flex items-center justify-center gap-6">
        <span className="hidden h-px w-24 bg-border sm:block" />
        <p className="journey-mono-label !text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} Tejas M — Bengaluru
        </p>
        <span className="hidden h-px w-24 bg-border sm:block" />
      </div>

      <style jsx>{`
        .typing {
          display: flex;
          gap: 6px;
          align-items: center;
          padding: 6px 0;
        }
        .typing span {
          width: 7px;
          height: 7px;
          border-radius: 9999px;
          background: currentColor;
          opacity: 0.3;
          display: inline-block;
          animation: typing-blink 1.4s infinite ease-in-out;
        }
        .typing span:nth-child(2) {
          animation-delay: 0.2s;
        }
        .typing span:nth-child(3) {
          animation-delay: 0.4s;
        }
        @keyframes typing-blink {
          0%,
          80%,
          100% {
            opacity: 0.3;
            transform: translateY(0);
          }
          40% {
            opacity: 1;
            transform: translateY(-3px);
          }
        }
      `}</style>
    </section>
  );
}
