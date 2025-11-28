import { format, isToday, isYesterday } from 'date-fns';
import type { ConversationWithLastMessage } from '@/shared/types';

interface ConversationListItemProps {
  conversation: ConversationWithLastMessage;
  currentUserId?: string;
  isActive: boolean;
  onClick: () => void;
}

export default function ConversationListItem({
  conversation,
  currentUserId,
  isActive,
  onClick,
}: ConversationListItemProps) {
  const getTitle = () => {
    if (conversation.title) return conversation.title;
    
    const otherParticipants = conversation.participants?.filter(
      (p) => p.user_id !== currentUserId
    );
    
    if (otherParticipants && otherParticipants.length > 0) {
      return otherParticipants.map((p) => p.display_name || p.user_id).join(', ');
    }
    
    return 'New Conversation';
  };

  const getInitials = (title: string) => {
    return title
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  const formatTime = (dateString: string | null) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isToday(date)) {
      return format(date, 'h:mm a');
    } else if (isYesterday(date)) {
      return 'Yesterday';
    } else {
      return format(date, 'MMM d');
    }
  };

  const lastMessageTime = (conversation as any).last_message_time;
  const lastMessageContent = (conversation as any).last_message_content;
  const unreadCount = (conversation as any).unread_count || 0;
  const title = getTitle();

  return (
    <div
      onClick={onClick}
      className={`
        flex items-center gap-3 p-3 cursor-pointer transition-all
        ${isActive 
          ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-blue-500' 
          : 'hover:bg-gray-50 border-l-4 border-transparent'
        }
      `}
    >
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-semibold text-base flex-shrink-0 shadow-md">
        {getInitials(title)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <h3 className={`font-semibold truncate ${unreadCount > 0 ? 'text-gray-900' : 'text-gray-700'}`}>
            {title}
          </h3>
          {lastMessageTime && (
            <span className={`text-xs ml-2 flex-shrink-0 ${unreadCount > 0 ? 'text-blue-600 font-medium' : 'text-gray-500'}`}>
              {formatTime(lastMessageTime)}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between">
          <p className={`text-sm truncate ${unreadCount > 0 ? 'text-gray-900 font-medium' : 'text-gray-500'}`}>
            {lastMessageContent || 'No messages yet'}
          </p>
          {unreadCount > 0 && (
            <div className="min-w-[20px] h-5 px-1.5 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold ml-2 flex-shrink-0 shadow-sm">
              {unreadCount > 99 ? '99+' : unreadCount}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
