import { useState } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import { Trash2, Smile, MoreVertical } from 'lucide-react';
import type { MessageWithReactions } from '@/shared/types';

interface MessageBubbleProps {
  message: MessageWithReactions;
  isOwn: boolean;
  showTimestamp?: boolean;
  isGrouped?: boolean;
  onDelete?: (messageId: number) => void;
  onReact?: (messageId: number, emoji: string) => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

export default function MessageBubble({
  message,
  isOwn,
  showTimestamp = false,
  isGrouped = false,
  onDelete,
  onReact,
}: MessageBubbleProps) {
  const [showActions, setShowActions] = useState(false);
  const [showReactions, setShowReactions] = useState(false);

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    if (isToday(date)) {
      return format(date, 'h:mm a');
    } else if (isYesterday(date)) {
      return `Yesterday ${format(date, 'h:mm a')}`;
    } else {
      return format(date, 'MMM d, h:mm a');
    }
  };

  const groupedReactions = message.reactions?.reduce((acc, reaction) => {
    if (!acc[reaction.emoji]) {
      acc[reaction.emoji] = { count: 0, users: [] };
    }
    acc[reaction.emoji].count++;
    acc[reaction.emoji].users.push(reaction.user_id);
    return acc;
  }, {} as Record<string, { count: number; users: string[] }>);

  return (
    <div
      className={`flex ${isOwn ? 'justify-end' : 'justify-start'} ${isGrouped ? 'mt-1' : 'mt-4'} group`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => {
        setShowActions(false);
        setShowReactions(false);
      }}
    >
      <div className="max-w-[85%] sm:max-w-[70%] relative">
        {/* Message Actions */}
        {showActions && (
          <div className={`absolute ${isOwn ? 'left-0' : 'right-0'} -top-10 flex gap-1 bg-white shadow-lg rounded-xl p-1.5 z-10 border border-gray-100`}>
            <button
              onClick={() => setShowReactions(!showReactions)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="React"
            >
              <Smile className="w-4 h-4 text-gray-600" />
            </button>
            {isOwn && onDelete && (
              <button
                onClick={() => onDelete(message.id)}
                className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                title="Delete"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
              </button>
            )}
            <button
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="More"
            >
              <MoreVertical className="w-4 h-4 text-gray-600" />
            </button>
          </div>
        )}

        {/* Quick Reactions */}
        {showReactions && onReact && (
          <div className={`absolute ${isOwn ? 'left-0' : 'right-0'} -top-20 flex gap-2 bg-white shadow-xl rounded-2xl p-3 z-20 border border-gray-100`}>
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => {
                  onReact(message.id, emoji);
                  setShowReactions(false);
                }}
                className="text-2xl hover:scale-125 transition-transform hover:bg-gray-50 rounded-lg p-1"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Message Bubble */}
        <div
          className={`
            px-4 py-2.5 rounded-[20px] break-words shadow-sm
            ${isOwn 
              ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-br-[6px]' 
              : 'bg-white text-gray-900 rounded-bl-[6px] border border-gray-100'
            }
            ${isGrouped && isOwn ? 'rounded-br-[20px]' : ''}
            ${isGrouped && !isOwn ? 'rounded-bl-[20px]' : ''}
          `}
        >
          {!isOwn && !isGrouped && message.sender_name && (
            <p className="text-xs font-semibold mb-1.5 text-blue-600">
              {message.sender_name}
            </p>
          )}
          <p className="text-[15px] leading-[22px] whitespace-pre-wrap">{message.content}</p>
        </div>

        {/* Reactions Display */}
        {groupedReactions && Object.keys(groupedReactions).length > 0 && (
          <div className={`flex flex-wrap gap-1.5 mt-1.5 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {Object.entries(groupedReactions).map(([emoji, data]) => (
              <button
                key={emoji}
                onClick={() => onReact?.(message.id, emoji)}
                className="flex items-center gap-1 px-2.5 py-1 bg-white border border-gray-200 rounded-full text-xs hover:bg-gray-50 hover:border-blue-300 transition-all shadow-sm"
              >
                <span className="text-sm">{emoji}</span>
                <span className="text-gray-600 font-medium">{data.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Timestamp */}
        {showTimestamp && (
          <div className={`text-[11px] text-gray-500 mt-1.5 px-1 ${isOwn ? 'text-right' : 'text-left'}`}>
            {formatTime(message.created_at)}
            {isOwn && message.is_delivered === 1 && (
              <span className="ml-1.5 text-blue-600 font-medium">
                {message.is_read === 1 ? '✓✓' : '✓'}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
