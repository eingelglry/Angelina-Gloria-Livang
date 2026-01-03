
import React from 'react';
import { Machine, MachineStatus } from '../types';

interface MachineCardProps {
  machine: Machine;
  customIcon: string;
  deviceId: string;
  onIconUpload: (machineId: string, base64: string) => void;
  onBook: (machine: Machine) => void;
  onCancel: (machineId: string) => void;
}

const MachineCard: React.FC<MachineCardProps> = ({ machine, customIcon, deviceId, onIconUpload, onBook, onCancel }) => {
  const isAvailable = machine.status === MachineStatus.AVAILABLE;
  const isMine = machine.bookedBy === deviceId;
  const isOccupiedByOther = !isAvailable && !isMine;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onIconUpload(machine.id, reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className={`relative bg-white rounded-[32px] p-5 shadow-sm transition-all duration-500 border
      ${isMine ? 'ring-2 ring-blue-500 ring-offset-4 scale-[1.02] border-blue-100 z-10' : ''}
      ${isOccupiedByOther ? 'border-red-500/30 bg-red-50/10' : 'border-slate-100'}
      ${!isMine && !isAvailable ? 'grayscale-[0.5]' : 'hover:shadow-xl'}
    `}>
      
      {/* Dynamic Glow for My Active Machine */}
      {isMine && (
        <div className="absolute inset-0 bg-blue-500/5 rounded-[32px] pointer-events-none animate-pulse-soft" />
      )}

      {/* Occupancy Badge */}
      <div className="absolute top-4 right-4 flex space-x-2 z-10">
        {isMine && (
          <div className="bg-blue-600 text-white px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest shadow-lg animate-bounce">
            Your Session
          </div>
        )}
        {isOccupiedByOther && (
          <div className="bg-red-600 text-white px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest flex items-center space-x-1 shadow-md">
            <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" /></svg>
            <span>Occupied</span>
          </div>
        )}
      </div>

      <div className="flex items-start space-x-5 relative z-10">
        <label className={`relative shrink-0 ${isOccupiedByOther ? 'cursor-not-allowed' : 'cursor-pointer'} group/icon`}>
          <input type="file" disabled={isOccupiedByOther} className="hidden" accept="image/*" onChange={handleFileChange} />
          <div className={`w-20 h-20 rounded-[28px] bg-slate-100 flex items-center justify-center overflow-hidden border-[3px] border-white shadow-sm transition-all duration-300
            ${isOccupiedByOther ? 'opacity-60' : 'group-hover/icon:rotate-2'}
          `}>
            <img src={customIcon} alt={machine.name} className="w-full h-full object-cover" />
          </div>
        </label>

        <div className="flex-1 pt-1">
          <h3 className={`text-lg font-black tracking-tight leading-none mb-2 ${isOccupiedByOther ? 'text-red-900/40' : 'text-slate-900'}`}>{machine.name}</h3>
          
          <div className="flex items-center">
            {isAvailable ? (
              <div className="flex items-center space-x-1.5">
                <div className="w-2 h-2 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Available</span>
              </div>
            ) : (
              <div className="flex items-center space-x-1.5">
                <div className={`w-2 h-2 rounded-full ${isMine ? 'bg-blue-500 animate-pulse' : 'bg-red-500'}`}></div>
                <span className={`text-[10px] font-black uppercase tracking-widest ${isMine ? 'text-blue-600' : 'text-red-600'}`}>
                  {machine.remainingMinutes}m remaining
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex space-x-2 mt-6 relative z-10">
        <button 
          disabled={isOccupiedByOther}
          onClick={() => onBook(machine)}
          className={`flex-1 py-4 rounded-2xl text-[9px] font-black tracking-[0.2em] uppercase transition-all
            ${isAvailable 
              ? 'bg-slate-900 text-white hover:bg-black active:scale-[0.98] shadow-xl shadow-slate-200' 
              : isMine 
                ? 'bg-blue-600 text-white shadow-xl shadow-blue-200 active:scale-[0.98]' 
                : 'bg-red-50 text-red-400 cursor-not-allowed border border-red-100'}
          `}
        >
          {isAvailable ? 'Book Machine' : isMine ? 'View Progress' : 'In Use by Other'}
        </button>
        {isMine && (
          <button 
            onClick={(e) => { e.stopPropagation(); onCancel(machine.id); }}
            className="w-14 h-14 flex items-center justify-center bg-red-50 text-red-500 rounded-2xl border border-red-100 hover:bg-red-500 hover:text-white transition-all shadow-lg active:scale-90"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default MachineCard;