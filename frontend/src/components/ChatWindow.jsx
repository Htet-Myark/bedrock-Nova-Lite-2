import { useState, useRef, useEffect } from "react";

const LAMBDA_URL = import.meta.env.VITE_LAMBDA_URL;
const SYSTEM_PROMPT = "You are a helpful, knowledgeable assistant. Answer questions directly and accurately. You may freely discuss public figures, current events, history, science, technology, finance, and general knowledge. Never use emojis in your responses.";

function Avatar({ role }) {
  return (
    <div className={`avatar ${role}`}>
      {role === "user" ? "U" : "N"}
    </div>
  );
}

function Message({ role, content, isStreaming }) {
  const isUser = role === "user";
  return (
    <div className={`message ${isUser ? "user" : "assistant"}`}>
      {!isUser && <Avatar role="assistant" />}
      <div className="bubble-wrap">
        <span className="role-label">{isUser ? "You" : "Nova Lite"}</span>
        <div className="bubble">
          {content || (isStreaming ? "" : <span className="empty-bubble">…</span>)}
          {isStreaming && <span className="cursor">▋</span>}
        </div>
      </div>
      {isUser && <Avatar role="user" />}
    </div>
  );
}

function ErrorMessage({ text }) {
  return (
    <div className="message assistant">
      <Avatar role="assistant" />
      <div className="bubble-wrap">
        <span className="role-label">Nova Lite</span>
        <div className="bubble error-bubble">{text}</div>
      </div>
    </div>
  );
}

export default function ChatWindow() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    const userMessage = { role: "user", content: text };
    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    setInput("");
    setIsLoading(true);

    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    try {
      const response = await fetch(LAMBDA_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system: SYSTEM_PROMPT,
          messages: updatedMessages.map((m) => ({
            role: m.role,
            content: [{ text: m.content }],
          })),
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Lambda error");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6);
          if (data === "[DONE]") break;

          try {
            const parsed = JSON.parse(data);
            if (parsed.text) {
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                updated[updated.length - 1] = {
                  ...last,
                  content: last.content + parsed.text,
                };
                return updated;
              });
            }
          } catch {
            // ignore parse errors mid-stream
          }
        }
      }
    } catch (err) {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: "assistant",
          content: `[Error] ${err.message}`,
        };
        return updated;
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    if (!isLoading) setMessages([]);
  };

  return (
    <div className="chat-container">
      <header className="chat-header">
        <div className="header-left">
          <div className="header-dot" />
          <span className="header-title">Bedrock Chat</span>
        </div>
        <div className="header-right">
          <span className="secure-badge">
            <svg width="10" height="12" viewBox="0 0 10 12" fill="none">
              <path d="M5 0L9.33 2V5.5C9.33 8.08 7.45 10.49 5 11C2.55 10.49 0.67 8.08 0.67 5.5V2L5 0Z" fill="currentColor"/>
            </svg>
            Secure
          </span>
          <span className="model-tag">amazon.nova-lite</span>
        </div>
      </header>

      <div className="messages-area">
        {messages.length === 0 && (
          <div className="empty-state">
            <div className="empty-logo">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                <rect width="40" height="40" rx="10" fill="#1a1a1a" stroke="#2a2a2a"/>
                <path d="M20 8L30 13V20C30 25.5 25.5 30.5 20 32C14.5 30.5 10 25.5 10 20V13L20 8Z" fill="#FF9900" opacity="0.15" stroke="#FF9900" strokeWidth="1.5"/>
                <circle cx="20" cy="19" r="3" fill="#FF9900"/>
                <path d="M20 22V26" stroke="#FF9900" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </div>
            <p className="empty-title">Nova Lite is ready</p>
            <p className="empty-sub">AWS Bedrock &middot; End-to-end encrypted</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <Message
            key={i}
            role={msg.role}
            content={msg.content}
            isStreaming={
              isLoading && i === messages.length - 1 && msg.role === "assistant"
            }
          />
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="input-area">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message Nova Lite… (Enter to send)"
          rows={1}
          disabled={isLoading}
        />
        <div className="input-actions">
          {messages.length > 0 && (
            <button
              className="clear-btn"
              onClick={clearChat}
              disabled={isLoading}
              title="Clear conversation"
              aria-label="Clear conversation"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </button>
          )}
          <button
            className="send-btn"
            onClick={sendMessage}
            disabled={isLoading || !input.trim()}
            title="Send message"
            aria-label="Send message"
          >
            {isLoading ? (
              <span className="spinner" />
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M8 13V3M3 8L8 3L13 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
