import { useState } from 'react';
import { X, Search, Users, UserPlus } from 'lucide-react';

interface NewConversationModalProps {
  currentUserId?: string;
  onClose: () => void;
  onCreate: (participantIds: string[], title?: string) => void;
}

export default function NewConversationModal({
  currentUserId,
  onClose,
  onCreate,
}: NewConversationModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<any[]>([]);
  const [groupTitle, setGroupTitle] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`);
      const results = await response.json();
      setSearchResults(results.filter((u: any) => u.user_id !== currentUserId));
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setIsSearching(false);
    }
  };

  const toggleUser = (user: any) => {
    setSelectedUsers((prev) => {
      const exists = prev.find((u) => u.user_id === user.user_id);
      if (exists) {
        return prev.filter((u) => u.user_id !== user.user_id);
      } else {
        return [...prev, user];
      }
    });
  };

  const handleCreate = () => {
    if (selectedUsers.length === 0) return;
    
    const participantIds = selectedUsers.map((u) => u.user_id);
    const title = selectedUsers.length > 1 ? groupTitle : undefined;
    
    onCreate(participantIds, title);
  };

  const isGroup = selectedUsers.length > 1;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
              <UserPlus className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">New Conversation</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white rounded-xl transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {/* Search */}
          <div className="relative mb-4">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search users..."
              className="w-full pl-12 pr-4 py-3 bg-gray-50 rounded-2xl border-2 border-transparent outline-none focus:border-blue-500 focus:bg-white transition-all"
            />
          </div>

          {/* Group Title */}
          {isGroup && (
            <div className="mb-4 p-4 bg-blue-50 rounded-2xl border border-blue-100">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-blue-600" />
                <label className="text-sm font-semibold text-gray-700">Group Name</label>
              </div>
              <input
                type="text"
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder="Enter group name (optional)"
                className="w-full px-4 py-2.5 bg-white rounded-xl border-2 border-transparent outline-none focus:border-blue-500 transition-all"
              />
            </div>
          )}

          {/* Selected Users */}
          {selectedUsers.length > 0 && (
            <div className="mb-4">
              <p className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs">
                  {selectedUsers.length}
                </span>
                Selected
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedUsers.map((user) => (
                  <div
                    key={user.user_id}
                    className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl shadow-sm"
                  >
                    <span className="text-sm font-medium">{user.display_name || user.user_id}</span>
                    <button
                      onClick={() => toggleUser(user)}
                      className="hover:bg-white hover:bg-opacity-20 rounded-full p-0.5 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Search Results */}
          <div className="space-y-2">
            {isSearching ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : searchResults.length > 0 ? (
              <>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Results</p>
                {searchResults.map((user) => {
                  const isSelected = selectedUsers.find((u) => u.user_id === user.user_id);
                  return (
                    <button
                      key={user.user_id}
                      onClick={() => toggleUser(user)}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all ${
                        isSelected 
                          ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200' 
                          : 'hover:bg-gray-50 border-2 border-transparent'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0 shadow-md">
                        {(user.display_name || user.user_id).charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 text-left min-w-0">
                        <p className="font-semibold text-gray-900 truncate">
                          {user.display_name || user.user_id}
                        </p>
                        {user.bio && (
                          <p className="text-sm text-gray-600 truncate">{user.bio}</p>
                        )}
                      </div>
                      {isSelected && (
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md flex-shrink-0">
                          <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
                          </svg>
                        </div>
                      )}
                    </button>
                  );
                })}
              </>
            ) : searchQuery.length >= 2 ? (
              <div className="text-center py-12 text-gray-400">
                <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No users found</p>
                <p className="text-sm mt-1">Try a different search term</p>
              </div>
            ) : (
              <div className="text-center py-12 text-gray-400">
                <Search className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">Search for users</p>
                <p className="text-sm mt-1">Type at least 2 characters to search</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-gray-100 bg-gray-50">
          <button
            onClick={onClose}
            className="flex-1 px-6 py-3 border-2 border-gray-200 rounded-xl hover:bg-white hover:border-gray-300 transition-all font-semibold text-gray-700"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={selectedUsers.length === 0}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl hover:from-blue-600 hover:to-indigo-700 transition-all font-semibold disabled:opacity-50 disabled:cursor-not-allowed shadow-lg disabled:shadow-none"
          >
            Create Chat
          </button>
        </div>
      </div>
    </div>
  );
}
