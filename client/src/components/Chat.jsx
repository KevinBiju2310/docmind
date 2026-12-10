import { useEffect, useRef, useState } from "react";
import Message from "./Message";
import { streamAnswer, getMessages, clearMessages } from "../api";

export default function Chat({ doc }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const bottomRef = useRef(null);

  const ready = doc.status === "ready";

  // Load saved chat history once the document is ready
  useEffect(() => {
    if (!ready) {
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    getMessages(doc._id)
      .then((saved) =>
        setMessages(
          saved.map((m) => ({ role: m.role, text: m.text, sources: m.sources || [] }))
        )
      )
      .catch(() => {}) // if history fails to load, start with an empty chat
      .finally(() => setHistoryLoading(false));
  }, [doc._id, ready]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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

  const handleClear = async () => {
    if (!window.confirm("Clear this chat?")) return;
    await clearMessages(doc._id);
    setMessages([]);
  };

  let emptyText = "Ask anything about this document.";
  if (historyLoading) emptyText = "Loading chat…";
  else if (doc.status === "processing") emptyText = "Processing the document… this takes a few seconds.";
  else if (doc.status === "failed") emptyText = "Processing failed. Please upload the file again.";

  return (
    <div className="chat">
      <header className="chat-header">
        <div>
          <h2>{doc.name}</h2>
          <span>{doc.pageCount} pages</span>
        </div>
        {messages.length > 0 && !loading && (
          <button className="clear-btn" onClick={handleClear}>
            Clear chat
          </button>
        )}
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
