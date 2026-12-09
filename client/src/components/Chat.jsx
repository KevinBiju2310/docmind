import { useEffect, useRef, useState } from "react";
import Message from "./Message";
import { streamAnswer } from "../api";

export default function Chat({ doc }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  // Auto-scroll as new text arrives
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Update the last message (the assistant reply being streamed)
  const updateLast = (changes) =>
    setMessages((prev) => {
      const copy = [...prev];
      const last = copy[copy.length - 1];
      const update = typeof changes === "function" ? changes(last) : changes;
      copy[copy.length - 1] = { ...last, ...update };
      return copy;
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setInput("");
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { role: "user", text: question },
      { role: "assistant", text: "", sources: [], streaming: true },
    ]);

    try {
      await streamAnswer(doc._id, question, {
        onToken: (text) => updateLast((last) => ({ text: last.text + text })),
        onSources: (sources) => updateLast({ sources }),
      });
    } catch (err) {
      updateLast({ text: err.message, error: true });
    } finally {
      updateLast({ streaming: false });
      setLoading(false);
    }
  };

  const ready = doc.status === "ready";

  let emptyText = "Ask anything about this document.";
  if (doc.status === "processing")
    emptyText = "Processing the document… this takes a few seconds.";
  if (doc.status === "failed")
    emptyText = "Processing failed. Please upload the file again.";

  return (
    <div className="chat">
      <header className="chat-header">
        <h2>{doc.name}</h2>
        <span>{doc.pageCount} pages</span>
      </header>

      <div className="messages">
        {messages.length === 0 && <p className="placeholder">{emptyText}</p>}
        {messages.map((message, i) => (
          <Message key={i} message={message} />
        ))}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input" onSubmit={handleSubmit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={ready ? "Ask a question…" : "Waiting for the document…"}
          disabled={!ready || loading}
          maxLength={500}
        />
        <button type="submit" disabled={!ready || loading || !input.trim()}>
          {loading ? "…" : "Send"}
        </button>
      </form>
    </div>
  );
}
