import { useState, useEffect, useCallback, useRef } from 'react';
import type { MessageWithReactions, ConversationWithLastMessage } from '@/shared/types';

type ConnectionMode = 'lan' | 'mesh' | 'disconnected';

export function useMessaging(userId: string | undefined) {
  const [conversations, setConversations] = useState<ConversationWithLastMessage[]>([]);
  const [currentConversation, setCurrentConversation] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageWithReactions[]>([]);
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('disconnected');
  const [isTyping, setIsTyping] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const loadConversations = useCallback(async () => {
    if (!userId) return;
    
    try {
      const response = await fetch('/api/conversations');
      const data = await response.json();
      setConversations(data);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  }, [userId]);

  const loadMessages = useCallback(async (conversationId: number) => {
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`);
      const data = await response.json();
      setMessages(data);
      setCurrentConversation(conversationId);

      await fetch(`/api/conversations/${conversationId}/read`, {
        method: 'POST',
      });
      
      await loadConversations();
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  }, [loadConversations]);

  const connectWebSocket = useCallback(() => {
    if (!userId) return;

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

      ws.onopen = () => {
        setConnectionMode('lan');
        console.log('WebSocket connected');
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'message') {
            // Add new message to current conversation
            setMessages((prev) => [...prev, data.data]);
            loadConversations();
          } else if (data.type === 'typing') {
            // Show typing indicator only for current conversation
            if (data.data.conversation_id === currentConversation) {
              setIsTyping(data.data.isTyping);
              
              // Clear any existing timeout
              if (typingTimeoutRef.current) {
                clearTimeout(typingTimeoutRef.current);
              }
              
              // Auto-hide after 3 seconds
              if (data.data.isTyping) {
                typingTimeoutRef.current = setTimeout(() => {
                  setIsTyping(false);
                }, 3000);
              }
            }
          } else if (data.type === 'reaction') {
            // Update message reactions
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === data.data.message_id
                  ? { ...msg, reactions: data.data.reactions }
                  : msg
              )
            );
          } else if (data.type === 'delete') {
            // Remove deleted message
            setMessages((prev) => prev.filter((msg) => msg.id !== data.data.messageId));
          } else if (data.type === 'pong') {
            // Handle ping/pong
          }
        } catch (error) {
          console.error('WebSocket message error:', error);
        }
      };

      ws.onerror = () => {
        console.error('WebSocket error');
        setConnectionMode('mesh');
      };

      ws.onclose = () => {
        console.log('WebSocket closed, reconnecting...');
        setConnectionMode('disconnected');
        setTimeout(connectWebSocket, 3000);
      };

      wsRef.current = ws;

      // Send periodic ping to keep connection alive
      const pingInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 30000);

      return () => clearInterval(pingInterval);
    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
      setConnectionMode('mesh');
    }
  }, [userId, loadConversations, currentConversation]);

  const sendMessage = useCallback(async (content: string) => {
    if (!currentConversation) return;

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: currentConversation,
          content,
        }),
      });

      const message = await response.json();
      setMessages((prev) => [...prev, message]);
      loadConversations();
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  }, [currentConversation, loadConversations]);

  const createConversation = useCallback(async (participantIds: string[], title?: string) => {
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participant_ids: participantIds,
          title,
        }),
      });

      const data = await response.json();
      await loadConversations();
      return data.id;
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  }, [loadConversations]);

  const deleteMessage = useCallback(async (messageId: number) => {
    try {
      await fetch(`/api/messages/${messageId}`, {
        method: 'DELETE',
      });

      setMessages((prev) => prev.filter((msg) => msg.id !== messageId));
    } catch (error) {
      console.error('Failed to delete message:', error);
    }
  }, []);

  const addReaction = useCallback(async (messageId: number, emoji: string) => {
    try {
      const response = await fetch(`/api/messages/${messageId}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      });

      const reactions = await response.json();
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId ? { ...msg, reactions } : msg
        )
      );
    } catch (error) {
      console.error('Failed to add reaction:', error);
    }
  }, []);

  const sendTyping = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'typing',
        data: { conversation_id: currentConversation, isTyping: true },
      }));
    }
  }, [currentConversation]);

  useEffect(() => {
    if (userId) {
      loadConversations();
      connectWebSocket();
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [userId, loadConversations, connectWebSocket]);

  return {
    conversations,
    currentConversation,
    messages,
    connectionMode,
    isTyping,
    loadConversations,
    loadMessages,
    sendMessage,
    createConversation,
    deleteMessage,
    addReaction,
    sendTyping,
  };
}
