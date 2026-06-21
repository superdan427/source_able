import React from 'react';
import { Message } from './types';
import { ResultsPanel } from './components';

interface MessageThreadProps {
  messages: Message[];
  scrollRef: React.RefObject<HTMLDivElement>;
}

const MessageBubble: React.FC<{ msg: Message }> = ({ msg }) => {
  const isUser = msg.role === 'user';

  return (
    <div 
      style={{
        alignSelf: isUser ? 'flex-end' : 'flex-start',
        maxWidth: '85%'
      }}
    >
      <div style={{ 
        fontSize: '0.7rem', 
        textTransform: 'uppercase', 
        marginBottom: '4px',
        letterSpacing: '0.05em',
        textAlign: isUser ? 'right' : 'left'
      }}>
        {msg.role}
      </div>
      <div style={{ 
        padding: '12px', 
        backgroundColor: isUser ? '#1B2A35' : 'transparent',
        color: isUser ? '#F2EDE4' : '#1B2A35',
        border: !isUser ? '1px solid #1B2A35' : 'none',
        borderRadius: '2px'
      }}>
        <div style={{ fontSize: '0.95rem', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
          {msg.content}
        </div>
        {msg.image && (
          <img 
            src={msg.image} 
            alt="User attachment" 
            style={{ 
              maxWidth: '100%', 
              marginTop: '10px', 
              display: 'block',
              border: '1px solid rgba(242, 237, 228, 0.2)' 
            }} 
          />
        )}
      </div>
      {msg.role === 'assistant' && msg.suppliers && (
        <ResultsPanel suppliers={msg.suppliers} />
      )}
    </div>
  );
};

export const MessageThread: React.FC<MessageThreadProps> = ({ messages, scrollRef }) => {
  if (!messages) return null;

  return (
    <main 
      ref={scrollRef} 
      style={{ 
        flex: 1, 
        overflowY: 'auto', 
        padding: '16px', 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '20px' 
      }}
    >
      {messages.map(msg => (
        <MessageBubble key={msg.id} msg={msg} />
      ))}
    </main>
  );
};