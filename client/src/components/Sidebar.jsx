import { useRef, useState } from "react";
import { uploadDocument, deleteDocument } from "../api";

export default function Sidebar({
  user,
  documents,
  selectedId,
  onSelect,
  onUploaded,
  onDeleted,
  onLogout,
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

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.name}" and its chat history?`)) return;
    try {
      await deleteDocument(doc._id);
      onDeleted(doc._id);
    } catch (err) {
      setError(err.response?.data?.error || "Delete failed");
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
          <div
            key={doc._id}
            className={`doc-item ${doc._id === selectedId ? "active" : ""}`}
          >
            <button className="doc-select" onClick={() => onSelect(doc._id)}>
              <span className="doc-name">{doc.name}</span>
              <span className={`status ${doc.status}`}>{doc.status}</span>
            </button>
            <button
              className="doc-delete"
              onClick={() => handleDelete(doc)}
              aria-label={`Delete ${doc.name}`}
              title="Delete"
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <div className="sidebar-footer">
        <div className="user-info">
          <span className="user-name">{user.name}</span>
          <span className="user-email">{user.email}</span>
        </div>
        <button className="logout-btn" onClick={onLogout}>
          Log out
        </button>
      </div>
    </aside>
  );
}
