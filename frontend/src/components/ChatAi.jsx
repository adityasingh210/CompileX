import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import ReactMarkdown from "react-markdown";
import axiosClient from "../utils/axiosClient";
import { Send, Bot, User } from 'lucide-react';

function ChatAi({ problem, code, language }) {
    const [messages, setMessages] = useState([
        { role: 'model', parts: [{ text: "Hi! I can see the problem you're working on. Ask me for a hint, a nudge in the right direction, or help debugging your code." }] }
    ]);
    const [sending, setSending] = useState(false);

    const { register, handleSubmit, reset, formState: { errors } } = useForm();
    const messagesEndRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, sending]);

    const onSubmit = async (data) => {
        // Build the up-to-date array locally — setMessages() below won't
        // be reflected in `messages` until the next render, so we can't
        // rely on the state variable itself when sending to the backend.
        const nextMessages = [...messages, { role: 'user', parts: [{ text: data.message }] }];

        setMessages(nextMessages);
        reset();
        setSending(true);

        try {
            const response = await axiosClient.post("/ai/chat", {
                messages: nextMessages,
                title: problem?.title,
                description: problem?.description,
                testCases: (problem?.testCases || []).filter(tc => !tc.is_hidden),
                currentCode: code,
                language: language
            });

            setMessages(prev => [...prev, {
                role: 'model',
                parts: [{ text: response.data.message }]
            }]);
        } catch (error) {
            console.error("API Error:", error);
            setMessages(prev => [...prev, {
                role: 'model',
                parts: [{ text: "Sorry, I ran into an error answering that. Please try again." }]
            }]);
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="cxa-chat-wrap">
            <div className="cxa-chat-messages">
                {messages.map((msg, index) => (
                    <div
                        key={index}
                        className={`cxa-chat-msg ${msg.role === "user" ? "cxa-chat-msg-user" : "cxa-chat-msg-model"}`}
                    >
                        <span className="cxa-chat-avatar" aria-hidden="true">
                            {msg.role === "user" ? <User size={14} /> : <Bot size={14} />}
                        </span>
                        <div className="cxa-chat-bubble">
                            {msg.role === "model" ? (
                                <ReactMarkdown>{msg.parts[0].text}</ReactMarkdown>
                            ) : (
                                <span>{msg.parts[0].text}</span>
                            )}
                        </div>
                    </div>
                ))}

                {sending && (
                    <div className="cxa-chat-msg cxa-chat-msg-model">
                        <span className="cxa-chat-avatar" aria-hidden="true"><Bot size={14} /></span>
                        <div className="cxa-chat-bubble cxa-chat-typing">
                            <span></span><span></span><span></span>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="cxa-chat-inputbar">
                <input
                    placeholder="Ask about this problem..."
                    className="cxa-chat-input"
                    disabled={sending}
                    {...register("message", { required: true, minLength: 2 })}
                />
                <button
                    type="submit"
                    className="cxa-btn cxa-btn-primary cxa-chat-send"
                    disabled={errors.message || sending}
                    aria-label="Send message"
                >
                    {sending ? <span className="cxa-spinner" aria-hidden="true"></span> : <Send size={16} />}
                </button>
            </form>
        </div>
    );
}

export default ChatAi;