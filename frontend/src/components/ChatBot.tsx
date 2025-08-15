import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ArrowRight, X } from "lucide-react";
import supabase from "../lib/supabaseClient";
import { Session } from "@supabase/supabase-js";
import ReactMarkdown from "react-markdown";
import { JobApplication } from "../types/jobs";

const LoadingDots: React.FC = () => {
  return (
    <div className="flex space-x-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          animate={{ opacity: [0.2, 1, 0.2] }}
          transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.3 }}
          className="text-xl"
        >
          .
        </motion.span>
      ))}
    </div>
  );
};

const Chatbot: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);

  const [mentionList, setMentionList] = useState<JobApplication[]>([]);
  const [showMentions, setShowMentions] = useState(false);
  const [referenceIds, setReferenceIds] = useState<number[]>([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isStreaming, setStreaming] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: "bot",
      content:
        "Hello! I'm SummitBot, your friendly job application assistant. \n\nI can provide insights into your job applications & help you find new opportunities. How can I help you?",
    },
  ]);
  const [threadId, setThreadId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const toggleChat = () => setIsOpen(!isOpen);

  interface StreamMessage {
    type: string;
    delta: string | Array<{ content?: string }>;
    response?: string;
  }

  const sendMessage = async () => {
    if (!input.trim() || isStreaming) return;
    setStreaming(true);

    const userMessage = { sender: "user", content: input };
    const loadingMessage = { sender: "bot", content: "..." };

    setMessages((prev) => [...prev, userMessage, loadingMessage]);

    let queryToSend = input;

    if (referenceIds.length > 0) {
      const referencedApps = mentionList.filter((app) =>
        referenceIds.includes(app.id),
      );

      const contextString = referencedApps
        .map(
          (app, idx) =>
            `(${idx + 1}) Company: ${app.company_name}, Position: ${app.job_name}, Job ID: ${app.job_id}`,
        )
        .join("\n");

      queryToSend = `The following question relates to these job applications:\n${contextString}\nPlease provide an insightful response tailored to the company only in a few sentences\nUser query: ${input}`;
    }
    setInput("");
    setReferenceIds([]);

    const apiUrl = import.meta.env.VITE_API_URL;

    try {
      const response = await fetch(`${apiUrl}/chatbot_view/`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(session && { Authorization: `Bearer ${session.access_token}` }),
        },
        body: JSON.stringify({ query: queryToSend, thread_id: threadId }),
      });
      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      // optional: not being used for now
      const rid = response.headers.get("X-Thread-Id");
      if (rid) setThreadId(rid);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buf += decoder.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop()!;

        for (const part of parts) {
          if (!part.startsWith("data:")) continue;
          const json = part.replace(/^data:\s*/, "");
          let msg;
          try {
            msg = JSON.parse(json) as StreamMessage;
          } catch {
            continue;
          }

          // normalize delta to string
          let textDelta = "";
          if (msg.type === "text") {
            if (typeof msg.delta === "string") {
              textDelta = msg.delta;
            } else if (Array.isArray(msg.delta)) {
              textDelta = msg.delta.map((d) => d.content ?? "").join("");
            }
          } else {
            textDelta = msg.response || "";
          }

          if (textDelta) {
            // append to last message
            setMessages((prev) => {
              const copy = [...prev];
              const last = copy.length - 1;
              const current = copy[last].content;
              const cleaned =
                current === "..." ? "" : current.replace(/^\.{3}\s*/, "");
              copy[last] = {
                sender: "bot",
                content: cleaned + textDelta,
              };
              return copy;
            });
          }
        }
      }
    } catch (err: unknown) {
      console.error(err);
      setMessages((prev) => {
        const copy = [...prev];
        const last = copy.length - 1;
        copy[last] = {
          sender: "bot",
          content: "Sorry. Try again Later.",
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  };

  const fetchMatchingApplications = async (query: string) => {
    const { data, error } = await supabase
      .from("applications")
      .select("*") // selects all fields
      .or(
        `company_name.ilike.%${query}%,job_name.ilike.%${query}%,job_id.ilike.%${query}%`,
      )
      .eq("user_id", session?.user.id);

    if (!error && data) {
      setMentionList(data); // store full objects if needed later
      setShowMentions(true);
    } else {
      setMentionList([]);
      setShowMentions(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInput(value);

    const match = value.match(/@(\w*)$/);
    if (match) {
      const query = match[1];
      if (query.length > 0) {
        fetchMatchingApplications(query);
      } else {
        setShowMentions(false);
      }
    } else {
      setShowMentions(false);
    }
  };

  const selectMention = (id: number) => {
    const selected = mentionList.find((app) => app.id === id);
    if (selected) {
      const newInput = input.replace(/@\w*$/, `@${selected.company_name} `);
      setInput(newInput);
      setShowMentions(false);

      setReferenceIds((prev) => (prev.includes(id) ? prev : [...prev, id])); // add if not already referenced
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <AnimatePresence mode="wait">
        {isOpen ? (
          <motion.div
            key="chat"
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            transition={{ duration: 0.3 }}
            className="w-[360px] h-[600px] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <img src="/mounticon.png" className="w-6 h-6" alt="logo" />
                <h2 className="text-sm font-semibold">SummitBot</h2>
              </div>
              <Button size="icon" variant="ghost" onClick={toggleChat}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex-1 p-4 space-y-4 overflow-y-auto text-sm">
              {messages.map((msg, idx) => (
                <div key={idx} className="flex w-full">
                  <div
                    className={`rounded-xl px-4 py-3 max-w-[80%] whitespace-pre-line ${
                      msg.sender === "bot"
                        ? "bg-gray-100 text-gray-900 mr-auto"
                        : "bg-[#c09454] text-white ml-auto"
                    }`}
                  >
                    {msg.content === "..." ? (
                      <LoadingDots />
                    ) : (
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
            <div className="flex items-center gap-2 relative px-4 py-3 border-t bg-white">
              <Input
                placeholder="Ask a question..."
                className="flex-1 rounded-full border-1 px-4"
                value={input}
                disabled={isStreaming}
                onChange={handleInputChange}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
              />
              <Button
                onClick={sendMessage}
                disabled={isStreaming || !input.trim()}
                className="rounded-full bg-[#c09454] text-white w-10 h-10 flex items-center justify-center"
              >
                <ArrowRight className="w-5 h-5" />
              </Button>
              {showMentions && mentionList.length > 0 && (
                <div className="absolute bottom-14 left-0 w-full bg-white border rounded-lg shadow-lg z-10 max-h-40 overflow-y-auto">
                  {mentionList.map((app) => (
                    <div
                      key={app.id}
                      onClick={() => selectMention(app.id)}
                      className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                    >
                      {app.company_name} - {app.job_name}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="toggle"
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Button
              className="rounded-full w-14 h-14 shadow-xl bg-white text-white hover:bg-gray-200 transition duration-300 flex items-center justify-center"
              onClick={toggleChat}
            >
              <img src="/mounticon.png" alt="Chat Icon" className="w-6 h-6" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Chatbot;
