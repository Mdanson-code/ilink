export default function TypingAnimation() {
  return (
    <div className="flex justify-start mt-3">
      <div className="bg-[#E9E9EB] px-4 py-3 rounded-[18px] rounded-bl-[4px]">
        <div className="flex items-center gap-1">
          <div 
            className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" 
            style={{ animationDelay: '0ms' }} 
          />
          <div 
            className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" 
            style={{ animationDelay: '150ms' }} 
          />
          <div 
            className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" 
            style={{ animationDelay: '300ms' }} 
          />
        </div>
      </div>
    </div>
  );
}
