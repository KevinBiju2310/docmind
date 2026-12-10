import { useCallback, useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import Chat from "./components/Chat";
import AuthPage from "./components/AuthPage";
import {
  getDocuments,
  getDocument,
  getMe,
  getToken,
  clearToken,
  setUnauthorizedHandler,
} from "./api";
import "./App.css";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [documents, setDocuments] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  const handleLogout = useCallback(() => {
    clearToken();
    setUser(null);
    setDocuments([]);
    setSelectedId(null);
  }, []);

  // Any 401 from the API logs the user out
  useEffect(() => {
    setUnauthorizedHandler(handleLogout);
  }, [handleLogout]);

  // On page load, check whether a saved token is still valid
  useEffect(() => {
    if (!getToken()) {
      setCheckingAuth(false);
      return;
    }
    getMe()
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setCheckingAuth(false));
  }, []);

  // Load documents once logged in
  useEffect(() => {
    if (user) getDocuments().then(setDocuments).catch(() => {});
  }, [user]);

  // While any document is processing, check its status every 2 seconds
  useEffect(() => {
    const processing = documents.filter((d) => d.status === "processing");
    if (processing.length === 0) return;

    const timer = setTimeout(async () => {
      try {
        const updated = await Promise.all(processing.map((d) => getDocument(d._id)));
        setDocuments((prev) =>
          prev.map((d) => updated.find((u) => u._id === d._id) || d)
        );
      } catch {
        // ignore; the next poll will try again
      }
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

  if (checkingAuth) return <div className="placeholder full">Loading…</div>;
  if (!user) return <AuthPage onAuth={setUser} />;

  const selected = documents.find((d) => d._id === selectedId);

  return (
    <div className="app">
      <Sidebar
        user={user}
        documents={documents}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onUploaded={handleUploaded}
        onDeleted={handleDeleted}
        onLogout={handleLogout}
      />
      <main className="main">
        {selected ? (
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