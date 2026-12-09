import { useRef, useState } from "react";
import { uploadDocument } from "../api";

export default function Sidebar({
  documents,
  selectedId,
  onSelect,
  onUploaded,
}) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");

  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ""; // lets you upload the same file again
    if (!file) return;

    setError("");
    setProgress(0);
    try {
      const doc = await uploadDocument(file, setProgress);
      onUploaded(doc);
    } catch (err) {
      setError(err.response?.data?.error || "Upload failed");
    } finally {
      setProgress(null);
    }
  };

  return (
    <aside className="sidebar">
      <h1 className="logo">DocMind</h1>

      <button
        className="upload-btn"
        onClick={() => inputRef.current.click()}
        disabled={progress !== null}
      >
        {progress !== null ? `Uploading ${progress}%` : "+ Upload PDF"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        hidden
        onChange={handleFile}
      />
      {error && <p className="upload-error">{error}</p>}

      <div className="doc-list">
        {documents.map((doc) => (
          <button
            key={doc._id}
            className={`doc-item ${doc._id === selectedId ? "active" : ""}`}
            onClick={() => onSelect(doc._id)}
          >
            <span className="doc-name">{doc.name}</span>
            <span className={`status ${doc.status}`}>{doc.status}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
