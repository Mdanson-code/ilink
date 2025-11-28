import { Wifi, WifiOff } from 'lucide-react';

interface ConnectionStatusProps {
  mode: 'lan' | 'mesh' | 'disconnected';
}

export default function ConnectionStatus({ mode }: ConnectionStatusProps) {
  if (mode === 'disconnected') {
    return (
      <div className="fixed top-20 right-4 px-3 py-2 rounded-full text-xs font-medium flex items-center gap-2 shadow-lg z-50 bg-red-500 text-white backdrop-blur-sm bg-opacity-95">
        <WifiOff className="w-3.5 h-3.5" />
        Offline
      </div>
    );
  }

  return (
    <div className={`
      fixed top-20 right-4 px-3 py-2 rounded-full text-xs font-medium
      flex items-center gap-2 shadow-lg z-50 backdrop-blur-sm bg-opacity-95
      ${mode === 'lan' ? 'bg-green-500 text-white' : 'bg-orange-500 text-white'}
    `}>
      <Wifi className="w-3.5 h-3.5" />
      {mode === 'lan' ? 'Connected' : 'Mesh Mode'}
    </div>
  );
}
