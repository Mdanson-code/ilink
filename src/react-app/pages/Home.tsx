import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Plus, LogOut, User, Menu, X, Search, Settings } from 'lucide-react';
import { useAuth } from '@getmocha/users-service/react';
import { useMessaging } from '@/react-app/hooks/useMessaging';
import ConversationListItem from '@/react-app/components/ConversationListItem';
import MessageBubble from '@/react-app/components/MessageBubble';
import ChatInput from '@/react-app/components/ChatInput';
import TypingAnimation from '@/react-app/components/TypingAnimation';
import ConnectionStatus from '@/react-app/components/ConnectionStatus';
import NewConversationModal from '@/react-app/components/NewConversationModal';
import UserProfileModal from '@/react-app/components/UserProfileModal';

export default function Home() {
  const { user, logout } = useAuth();
  const {
    conversations,
    currentConversation,
    messages,
    connectionMode,
    isTyping,
    loadMessages,
    sendMessage,
    createConversation,
    deleteMessage,
    addReaction,
    sendTyping,
  } = useMessaging(user?.id);

  const [showNewConversation, setShowNewConversation] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const groupedMessages = messages.reduce((acc, message, index) => {
    const prevMessage = messages[index - 1];
    const isGrouped = prevMessage && 
      prevMessage.sender_id === message.sender_id && 
      new Date(message.created_at).getTime() - new Date(prevMessage.created_at).getTime() < 60000;

    acc.push({
      ...message,
      isGrouped,
      showTimestamp: !isGrouped || index === messages.length - 1,
    });
    return acc;
  }, [] as any[]);

  const currentConversationData = conversations.find((c) => c.id === currentConversation);
  const getConversationTitle = () => {
    if (!currentConversationData) return 'Conversation';
    if (currentConversationData.title) return currentConversationData.title;
    
    const otherParticipants = currentConversationData.participants?.filter(
      (p) => p.user_id !== user?.id
    );
    
    if (otherParticipants && otherParticipants.length > 0) {
      return otherParticipants.map((p) => p.display_name || p.user_id).join(', ');
    }
    
    return 'Conversation';
  };

  const handleCreateConversation = async (participantIds: string[], title?: string) => {
    const conversationId = await createConversation(participantIds, title);
    if (conversationId) {
      await loadMessages(conversationId);
      setShowNewConversation(false);
      setShowMobileMenu(false);
    }
  };

  const filteredConversations = conversations.filter((conv) => {
    if (!searchQuery) return true;
    const title = conv.title || conv.participants
      ?.filter(p => p.user_id !== user?.id)
      .map(p => p.display_name || p.user_id)
      .join(', ') || '';
    return title.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="flex flex-col h-screen bg-white">
      <ConnectionStatus mode={connectionMode} />
      
      {/* Top Navbar */}
      <nav className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowMobileMenu(!showMobileMenu)}
            className="lg:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            {showMobileMenu ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold text-gray-900 hidden sm:block">iLink</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowNewConversation(true)}
            className="hidden sm:flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-colors shadow-sm"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden md:inline">New Chat</span>
          </button>
          <button
            onClick={() => setShowProfile(true)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            title="Profile"
          >
            <User className="w-5 h-5 text-gray-600" />
          </button>
          <button
            onClick={logout}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            title="Logout"
          >
            <LogOut className="w-5 h-5 text-gray-600" />
          </button>
        </div>
      </nav>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar - Desktop always visible, Mobile toggled */}
        <div className={`
          ${showMobileMenu ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0
          fixed lg:relative
          inset-y-0 left-0
          w-full sm:w-80 lg:w-80
          bg-white border-r border-gray-200
          flex flex-col
          transition-transform duration-300 ease-in-out
          z-30
          mt-[57px] lg:mt-0
        `}>
          {/* Search Bar */}
          <div className="p-4 border-b border-gray-100">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 rounded-xl border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
          </div>

          {/* Mobile New Conversation Button */}
          <div className="p-4 lg:hidden">
            <button
              onClick={() => {
                setShowNewConversation(true);
                setShowMobileMenu(false);
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-colors shadow-sm"
            >
              <Plus className="w-5 h-5" />
              New Conversation
            </button>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto">
            {filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-500 px-4">
                <MessageSquare className="w-12 h-12 mb-2 opacity-40" />
                <p className="text-center">
                  {searchQuery ? 'No conversations found' : 'No conversations yet'}
                </p>
                {!searchQuery && (
                  <p className="text-sm text-center mt-1">Start a new conversation</p>
                )}
              </div>
            ) : (
              filteredConversations.map((conversation) => (
                <ConversationListItem
                  key={conversation.id}
                  conversation={conversation}
                  currentUserId={user?.id}
                  isActive={currentConversation === conversation.id}
                  onClick={() => {
                    loadMessages(conversation.id);
                    setShowMobileMenu(false);
                  }}
                />
              ))
            )}
          </div>
        </div>

        {/* Overlay for mobile menu */}
        {showMobileMenu && (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden mt-[57px]"
            onClick={() => setShowMobileMenu(false)}
          />
        )}

        {/* Messages Area */}
        <div className="flex-1 flex flex-col bg-gray-50">
          {currentConversation ? (
            <>
              {/* Chat Header */}
              <div className="bg-white border-b border-gray-200 px-4 py-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-semibold flex-shrink-0">
                    {getConversationTitle().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-gray-900 truncate">
                      {getConversationTitle()}
                    </h2>
                    {currentConversationData?.participants && (
                      <p className="text-sm text-gray-500 truncate">
                        {currentConversationData.participants.length} participant
                        {currentConversationData.participants.length !== 1 ? 's' : ''}
                      </p>
                    )}
                  </div>
                  <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                    <Settings className="w-5 h-5 text-gray-600" />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4">
                {groupedMessages.map((message) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    isOwn={message.sender_id === user?.id}
                    showTimestamp={message.showTimestamp}
                    isGrouped={message.isGrouped}
                    onDelete={deleteMessage}
                    onReact={addReaction}
                  />
                ))}
                {isTyping && <TypingAnimation />}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <ChatInput
                onSend={sendMessage}
                onTyping={sendTyping}
              />
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-8">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-full flex items-center justify-center mb-4">
                <MessageSquare className="w-10 h-10 text-blue-500" />
              </div>
              <p className="text-xl font-medium text-gray-600 text-center">
                Select a conversation
              </p>
              <p className="text-sm text-gray-500 mt-2 text-center">
                Choose a chat from the sidebar to start messaging
              </p>
            </div>
          )}
        </div>
      </div>

      {showNewConversation && (
        <NewConversationModal
          currentUserId={user?.id}
          onClose={() => setShowNewConversation(false)}
          onCreate={handleCreateConversation}
        />
      )}

      {showProfile && (
        <UserProfileModal
          onClose={() => setShowProfile(false)}
        />
      )}
    </div>
  );
}
