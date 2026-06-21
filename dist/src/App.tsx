import React, { useState, useRef, useEffect } from 'react';
import { Send, Paperclip, X } from 'lucide-react';
import { Message } from './types';
import { getAnthropicResponse } from './MockResponder';
import { MessageThread } from './ChatThread';

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: 'assistant', content: 'Welcome. Upload a fabric swatch or ask about suppliers.' }
  ]);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages]);

  const handleSend = async () => {
    const trimmedInput = input.trim();
    if (!trimmedInput && !attachment) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmedInput,
      image: attachment || undefined
    };

    const loadingId = 'loading';
    const loadingMsg: Message = { id: loadingId, role: 'assistant', content: 'Analysing suppliers…' };

    setMessages(prev => [...prev, userMsg, loadingMsg]);
    setInput('');
    setAttachment(null);

    try {
      const response = await getAnthropicResponse(trimmedInput);
      setMessages(prev => [
        ...prev.filter(m => m.id !== loadingId),
        { id: (Date.now() + 1).toString(), role: 'assistant', content: response.content || '', suppliers: response.suppliers }
      ]);
    } catch (error) {
      console.error('Anthropic API error:', error);
      setMessages(prev => [
        ...prev.filter(m => m.id !== loadingId),
        { id: (Date.now() + 1).toString(), role: 'assistant', content: 'API error — check the console and your VITE_ANTHROPIC_API_KEY.' }
      ]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        alert("Error: Please select an image file.");
        return;
      }
      // Create a preview URL for the AttachmentPreview
      const reader = new FileReader();
      reader.onloadend = () => {
        setAttachment(reader.result as string);
      };
      reader.onerror = () => {
        console.error("Failed to read file for preview.");
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div style={{
      maxWidth: '480px',
      margin: '0 auto',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      backgroundColor: '#F2EDE4', // Muslin
      color: '#1B2A35', // Ink
      fontFamily: '"IBM Plex Sans", sans-serif',
      borderLeft: '1px solid rgba(27, 42, 53, 0.1)',
      borderRight: '1px solid rgba(27, 42, 53, 0.1)'
    }}>
      {/* Header */}
      <header style={{ padding: '16px', borderBottom: '1px solid rgba(27, 42, 53, 0.1)' }}>
        <h1 style={{ 
          margin: 0, 
          fontSize: '1.5rem', 
          fontFamily: 'Fraunces, serif',
          color: '#1B2A35'
        }}>ThreadSource</h1>
      </header>

      {/* MessageThread */}
      <MessageThread messages={messages} scrollRef={scrollRef} />

      {/* Input Bar */}
      <footer style={{ 
        padding: '16px', 
        borderTop: '1px solid rgba(27, 42, 53, 0.1)', 
        backgroundColor: '#F2EDE4' 
      }}>
        {/* AttachmentPreview */}
        {attachment && (
          <div style={{ 
            marginBottom: '12px', 
            position: 'relative', 
            display: 'inline-block',
            padding: '4px',
            backgroundColor: 'white',
            border: '1px solid #1B2A35'
          }}>
            <img 
              src={attachment} 
              alt="Preview"
              style={{ height: '80px', width: '80px', objectFit: 'cover', display: 'block' }} 
            />
            <button 
              onClick={() => setAttachment(null)}
              aria-label="Remove attachment"
              style={{ 
                position: 'absolute', 
                top: '-8px', 
                right: '-8px', 
                background: '#BE3D26', // Vermillion
                color: '#F2EDE4', 
                border: 'none', 
                borderRadius: '50%', 
                width: '20px', 
                height: '20px', 
                cursor: 'pointer', 
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={12} />
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          {/* ImageUploadButton */}
          <label style={{ 
            cursor: 'pointer', 
            color: '#1B2A35',
            padding: '8px',
            display: 'flex',
            alignItems: 'center'
          }}>
            <Paperclip size={22} />
            <input 
              type="file" 
              hidden 
              accept="image/*" 
              onChange={handleFileChange} 
            />
          </label>

          <input 
            style={{ 
              flex: 1, 
              padding: '12px', 
              background: 'transparent', 
              border: '1px solid #1B2A35', 
              color: '#1B2A35',
              fontFamily: '"IBM Plex Sans", sans-serif',
              fontSize: '1rem'
            }}
            placeholder="Ask about fabrics..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />

          <button 
            onClick={handleSend}
            disabled={!input.trim() && !attachment}
            style={{ 
              background: '#BE3D26', // Vermillion
              color: '#F2EDE4', 
              border: 'none', 
              padding: '12px',
              cursor: (!input.trim() && !attachment) ? 'not-allowed' : 'pointer',
              opacity: (!input.trim() && !attachment) ? 0.5 : 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Send size={20} />
          </button>
        </div>
      </footer>
    </div>
  );
}