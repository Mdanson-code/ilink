import { useState, KeyboardEvent } from 'react';
import { Send, Paperclip, Smile } from 'lucide-react';

interface ChatInputProps {
  onSend: (message: string) => void;
  onTyping: () => void;
  disabled?: boolean;
}

export default function ChatInput({ onSend, onTyping, disabled = false }: ChatInputProps) {
  const [message, setMessage] = useState('');

  const handleSend = () => {
    if (message.trim() && !disabled) {
      onSend(message.trim());
      setMessage('');
    }
  };

  const handleKeyPress = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    } else {
      onTyping();
    }
  };

  return (
    <div className="bg-white border-t border-gray-200 p-4">
      <div className="flex items-end gap-2">
        <button
          className="p-2.5 hover:bg-gray-100 rounded-full transition-colors flex-shrink-0 mb-1"
          title="Attach file"
        >
          <Paperclip className="w-5 h-5 text-gray-600" />
        </button>
        <div className="flex-1 bg-gray-100 rounded-3xl px-4 py-2 flex items-center gap-2">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Type a message..."
            disabled={disabled}
            rows={1}
            className="flex-1 bg-transparent border-none outline-none resize-none disabled:opacity-50 text-[15px] max-h-32 overflow-y-auto py-1"
            style={{ 
              minHeight: '24px',
              maxHeight: '128px',
            }}
          />
          <button
            className="p-1.5 hover:bg-gray-200 rounded-full transition-colors flex-shrink-0"
            title="Add emoji"
          >
            <Smile className="w-5 h-5 text-gray-600" />
          </button>
        </div>
        <button
          onClick={handleSend}
          disabled={!message.trim() || disabled}
          className="w-11 h-11 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 text-white flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed hover:from-blue-600 hover:to-indigo-700 transition-all shadow-lg flex-shrink-0"
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
