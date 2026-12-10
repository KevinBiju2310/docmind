import { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Chat from "./components/Chat";
import { getDocuments, getDocument } from "./api";
import "./App.css";

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    getDocuments().then(setDocuments);
  }, []);

  // While any document is processing, check its status every 2 seconds
  useEffect(() => {
    const processing = documents.filter((d) => d.status === "processing");
    if (processing.length === 0) return;

    const timer = setTimeout(async () => {
      const updated = await Promise.all(
        processing.map((d) => getDocument(d._id)),
      );
      setDocuments((prev) =>
        prev.map((d) => updated.find((u) => u._id === d._id) || d),
      );
    }, 2000);

    return () => clearTimeout(timer);
  }, [documents]);

  const handleUploaded = (doc) => {
    setDocuments((prev) => [doc, ...prev]);
    setSelectedId(doc._id);
  };

  const handleDeleted = (id) => {
    setDocuments((prev) => prev.filter((d) => d._id !== id));
    if (selectedId === id) setSelectedId(null);
  };

  const selected = documents.find((d) => d._id === selectedId);

  return (
    <div className="app">
      <Sidebar
        documents={documents}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onUploaded={handleUploaded}
        onDeleted={handleDeleted}
      />
      <main className="main">
        {selected ? (
          // key resets the chat when you switch documents
          <Chat key={selected._id} doc={selected} />
        ) : (
          <div className="placeholder">
            Upload a PDF or pick a document to start chatting.
          </div>
        )}
      </main>
    </div>
  );
}
