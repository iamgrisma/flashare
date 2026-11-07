import React from 'react';
import { Power } from 'lucide-react';

export interface DisconnectModalProps {
  isOpen: boolean;
  isJoiner: boolean;
  roomCode: string;
  onClose: () => void;
  onConfirm: () => void;
}

export const DisconnectModal: React.FC<DisconnectModalProps> = ({
  isOpen,
  isJoiner,
  roomCode,
  onClose,
  onConfirm,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
            <Power className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              {isJoiner ? 'Leave Room?' : 'End Session?'}
            </h3>
            <p className="text-xs text-slate-400">
              Room: <span className="font-mono font-bold text-blue-400">{roomCode}</span>
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {isJoiner
            ? 'Are you sure you want to disconnect from host and leave this room? Active transfers will stop.'
            : 'Are you sure you want to end this session? Memory will be wiped and a fresh code will be generated.'}
        </p>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition shadow-md shadow-rose-600/25 active:scale-95 flex items-center justify-center gap-1.5"
          >
            <Power className="w-3.5 h-3.5" />
            <span>{isJoiner ? 'Leave Room' : 'End Session'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
