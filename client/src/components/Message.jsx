import ReactMarkdown from "react-markdown";

export default function Message({ message }) {
  const { role, text, sources = [], streaming, error } = message;

  return (
    <div className={`message ${role} ${error ? "error" : ""}`}>
      <div className="bubble">
        {role === "assistant" ? (
          <ReactMarkdown>{text || (streaming ? "Thinking…" : "")}</ReactMarkdown>
        ) : (
          text
        )}
      </div>

      {sources.length > 0 && (
        <div className="sources">
          {sources.map((source) => (
            <details key={source.id} className="source">
              <summary>
                [{source.id}] Page {source.pageNumber}
              </summary>
              <p>{source.text}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}