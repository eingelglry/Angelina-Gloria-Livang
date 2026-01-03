
import React, { useState, useEffect, useMemo } from 'react';
import { Machine, MachineStatus, MachineType, Page, ActiveBooking, VisualStep } from './types';
import { INITIAL_MACHINES, ASSETS, INITIAL_VISUAL_STEPS } from './constants';
import MachineCard from './components/MachineCard';

const App: React.FC = () => {
  // UNIQUE IDENTITY: Simulates different users per tab/session
  const deviceId = useMemo(() => {
    const existing = sessionStorage.getItem('laundry_device_id');
    if (existing) return existing;
    const newId = 'user_' + Math.random().toString(36).substr(2, 9);
    sessionStorage.setItem('laundry_device_id', newId);
    return newId;
  }, []);

  const [currentPage, setCurrentPage] = useState<Page>('HOME');
  const [guideSubTab, setGuideSubTab] = useState<'TOKENS' | 'WASHER' | 'DRYER'>('TOKENS');
  const [activeType, setActiveType] = useState<MachineType>(MachineType.WASHER);
  const [isSyncing, setIsSyncing] = useState(false);
  
  const [machines, setMachines] = useState<Machine[]>(() => {
    const saved = localStorage.getItem('machines_state');
    return saved ? JSON.parse(saved) : INITIAL_MACHINES;
  });

  const [selectedMachine, setSelectedMachine] = useState<Machine | null>(null);
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);
  
  const myMachine = useMemo(() => {
    return machines.find(m => m.bookedBy === deviceId && m.status === MachineStatus.BUSY);
  }, [machines, deviceId]);

  const activeBooking = useMemo((): ActiveBooking | null => {
    if (!myMachine || !myMachine.busyUntil) return null;
    const duration = myMachine.type === MachineType.WASHER ? 35 : 45;
    return {
      machineId: myMachine.id,
      machineName: myMachine.name,
      type: myMachine.type,
      startTime: myMachine.busyUntil - (duration * 60 * 1000),
      durationMinutes: duration
    };
  }, [myMachine]);

  const [timeLeft, setTimeLeft] = useState<number>(0);

  const [machineIcons, setMachineIcons] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('machineIconsMap');
    return saved ? JSON.parse(saved) : {};
  });
  
  const [appLogo, setAppLogo] = useState<string>(() => localStorage.getItem('appLogo') || ASSETS.LOGO);
  const [washerImg, setWasherImg] = useState<string>(() => localStorage.getItem('washerImg') || ASSETS.WASHER);
  const [dryerImg, setDryerImg] = useState<string>(() => localStorage.getItem('dryerImg') || ASSETS.DRYER);

  // Persistence logic
  useEffect(() => {
    localStorage.setItem('machines_state', JSON.stringify(machines));
  }, [machines]);

  // Real-time synchronization across browser tabs (Multi-User Simulation)
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'machines_state' && e.newValue) {
        setMachines(JSON.parse(e.newValue));
        setIsSyncing(true);
        setTimeout(() => setIsSyncing(false), 800);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Global simulation engine for all active machines
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      
      setMachines(prev => {
        let hasChanges = false;
        const next = prev.map(m => {
          if (m.busyUntil && m.status === MachineStatus.BUSY) {
            const diffMs = m.busyUntil - now;
            if (diffMs <= 0) {
              hasChanges = true;
              return { ...m, status: MachineStatus.AVAILABLE, busyUntil: null, remainingMinutes: undefined, bookedBy: null };
            } else {
              const minutes = Math.ceil(diffMs / 60000);
              if (m.remainingMinutes !== minutes) {
                hasChanges = true;
                return { ...m, remainingMinutes: minutes };
              }
            }
          }
          return m;
        });
        return hasChanges ? next : prev;
      });

      if (myMachine?.busyUntil) {
        const diffMs = myMachine.busyUntil - now;
        if (diffMs <= 0) {
          if (currentPage === 'TIMER_VIEW') setCurrentPage('THANK_YOU');
          setTimeLeft(0);
        } else {
          setTimeLeft(Math.floor(diffMs / 1000));
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [myMachine, currentPage]);

  // Occupancy Helpers
  const getAvailability = (type: MachineType) => {
    const relevant = machines.filter(m => m.type === type);
    const available = relevant.filter(m => m.status === MachineStatus.AVAILABLE).length;
    return { available, total: relevant.length };
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: (val: string) => void, storageKey: string) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setter(base64);
        localStorage.setItem(storageKey, base64);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleMachineIconUpload = (machineId: string, base64: string) => {
    const updated = { ...machineIcons, [machineId]: base64 };
    setMachineIcons(updated);
    localStorage.setItem('machineIconsMap', JSON.stringify(updated));
  };

  const confirmBooking = () => {
    if (!selectedMachine) return;

    const latestState = JSON.parse(localStorage.getItem('machines_state') || '[]');
    const isStillAvailable = latestState.find((m: any) => m.id === selectedMachine.id)?.status === MachineStatus.AVAILABLE;

    if (!isStillAvailable) {
      alert('Someone else just booked this machine! Please choose another.');
      setCurrentPage('AVAILABILITY');
      return;
    }

    const duration = selectedMachine.type === MachineType.WASHER ? 35 : 45;
    const startTime = Date.now();
    const busyUntil = startTime + (duration * 60 * 1000);

    setMachines(prev => prev.map(m => 
      m.id === selectedMachine.id ? { 
        ...m, 
        status: MachineStatus.BUSY, 
        busyUntil: busyUntil,
        remainingMinutes: duration,
        bookedBy: deviceId 
      } : m
    ));

    setCurrentPage('SUCCESS');
  };

  const cancelBooking = (machineId: string) => {
    setMachines(prev => prev.map(m => 
      m.id === machineId ? { 
        ...m, 
        status: MachineStatus.AVAILABLE, 
        busyUntil: null,
        remainingMinutes: undefined,
        bookedBy: null 
      } : m
    ));
    setIsConfirmingCancel(false);
    setCurrentPage('HOME');
  };

  const NavigationHeader = ({ onBack, title }: { onBack?: () => void, title?: string }) => (
    <div className="absolute top-0 left-0 right-0 h-24 flex items-center justify-between px-6 z-[200] pt-[env(safe-area-inset-top)]">
      {onBack ? (
        <button onClick={onBack} className="w-12 h-12 bg-white rounded-2xl shadow-xl flex items-center justify-center border border-slate-100 text-blue-500">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      ) : <div className="w-12" />}
      <div className="flex-1 text-center">
        {title && <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">{title}</span>}
      </div>
      <button onClick={() => setCurrentPage('HOME')} className="w-12 h-12 bg-white rounded-2xl shadow-xl flex items-center justify-center border border-slate-100 text-blue-500">
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      </button>
    </div>
  );

  const renderHome = () => (
    <div className="flex flex-col h-full bg-[#FAFBFF] relative overflow-hidden">
      <div className="flex-1 overflow-y-auto px-7 py-16 scrollbar-hide animate-slide-up pt-[calc(16px+env(safe-area-inset-top))]">
        <div className="flex flex-col items-center mb-10">
          <label className="cursor-pointer relative mb-6 group">
            <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, setAppLogo, 'appLogo')} />
            <div className="w-24 h-24 rounded-[36px] bg-white shadow-2xl p-1.5 border border-slate-100 flex items-center justify-center transition-all duration-500 group-hover:scale-105 group-hover:rotate-2">
              <img src={appLogo} alt="Logo" className="w-full h-full object-contain rounded-[30px]" />
              <div className="absolute -bottom-1 -right-1 bg-blue-500 w-8 h-8 rounded-2xl flex items-center justify-center border-4 border-[#FAFBFF]">
                <div className="w-2 h-2 bg-white rounded-full animate-ping"></div>
              </div>
            </div>
          </label>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight text-center">Cempaka Laundry</h1>
          <div className="flex items-center space-x-2 mt-2">
            <p className="text-[10px] font-black text-slate-400 tracking-[0.3em] uppercase">Shared Dormitory System</p>
            {isSyncing && <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />}
          </div>
        </div>

        <div className="space-y-5">
          {[
            { label: 'Washer', color: 'blue', desc: 'Hygiene Wash System', type: MachineType.WASHER, img: washerImg, setter: setWasherImg, key: 'washerImg' },
            { label: 'Dryer', color: 'orange', desc: 'Turbo Dry Technology', type: MachineType.DRYER, img: dryerImg, setter: setDryerImg, key: 'dryerImg' },
          ].map((item, idx) => {
            const stats = getAvailability(item.type);
            const isAllFull = stats.available === 0;
            return (
              <div key={idx} className="group relative bg-white rounded-[40px] p-6 border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-500 flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-4">
                    <h3 className="text-xl font-black text-slate-900 tracking-tight leading-none">{item.label} Hub</h3>
                    {isAllFull ? (
                      <span className="text-[7px] font-black bg-red-50 text-red-600 px-2 py-0.5 rounded-full uppercase tracking-widest border border-red-100">Full</span>
                    ) : (
                      <span className="text-[7px] font-black bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full uppercase tracking-widest border border-emerald-100">Live</span>
                    )}
                  </div>
                  <button 
                    onClick={() => { setActiveType(item.type); setCurrentPage('AVAILABILITY'); }}
                    className={`px-7 py-3 rounded-2xl text-[9px] font-black uppercase tracking-[0.25em] transition-all shadow-lg shadow-${item.color}-100 bg-${item.color}-600 text-white`}
                  >
                    Select {item.label}
                  </button>
                </div>
                <label className="cursor-pointer shrink-0 ml-4">
                  <input type="file" className="hidden" accept="image/*" onChange={(e) => handleImageUpload(e, item.setter, item.key)} />
                  <div className="w-24 h-24 rounded-[32px] overflow-hidden border-[3px] border-white shadow-xl bg-slate-50 group-hover:scale-105 transition-transform duration-500">
                    <img src={item.img} className="w-full h-full object-cover" alt={item.label} />
                  </div>
                </label>
              </div>
            );
          })}
          
          <button 
            onClick={() => setCurrentPage('USER_GUIDE')}
            className="w-full bg-slate-900 text-white p-6 rounded-[40px] flex items-center justify-between shadow-2xl shadow-slate-200 mt-2"
          >
            <div className="text-left">
               <h3 className="text-sm font-black text-white tracking-tight uppercase">Manual & Guide</h3>
               <p className="text-[10px] text-blue-400 font-bold uppercase tracking-widest">Operation Procedures</p>
            </div>
            <div className="w-10 h-10 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-md">
               <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
            </div>
          </button>
        </div>

        {activeBooking && (
          <div className="mt-8 animate-fade-in">
            <button 
              onClick={() => setCurrentPage('TIMER_VIEW')}
              className="w-full bg-blue-600 text-white p-7 rounded-[48px] flex items-center justify-between shadow-2xl relative overflow-hidden group"
            >
              <div className="absolute inset-0 bg-white/10 group-hover:bg-white/20 transition-colors" />
              <div className="relative text-left z-10">
                <p className="text-[9px] font-black uppercase tracking-[0.5em] text-blue-200 mb-1.5">Your Active Cycle</p>
                <h4 className="text-lg font-black tracking-tight">{activeBooking.machineName}</h4>
              </div>
              <div className="relative px-5 py-3 glass-panel bg-white/20 rounded-3xl border border-white/10 z-10 tabular-nums font-black text-xl">
                {formatTime(timeLeft)}
              </div>
            </button>
          </div>
        )}

        <footer className="mt-16 text-center pb-8 mb-[env(safe-area-inset-bottom)]">
          <p className="text-[8px] font-black text-slate-300 uppercase tracking-[0.6em] mb-4">Smart Dormitory System</p>
          <div className="flex flex-col items-center space-y-2">
            <button 
              onDoubleClick={() => {
                localStorage.clear();
                window.location.reload();
              }}
              className="text-[9px] font-black text-slate-400 uppercase tracking-widest"
            >
              Kolej Cempaka UNIMAS
            </button>
            <div className="bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
               <span className="text-[7px] font-black text-slate-400 uppercase tracking-[0.2em]">Session: {deviceId.split('_')[1]}</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );

  const renderUserGuide = () => {
    return (
      <div className="flex flex-col h-full bg-[#FAFBFF] relative overflow-hidden">
        <NavigationHeader onBack={() => setCurrentPage('HOME')} title="Manual" />
        <div className="pt-24 px-7 pb-4 pt-[calc(96px+env(safe-area-inset-top))]">
           <h1 className="text-3xl font-black text-slate-900 tracking-tight leading-none mb-2">Step-by-Step</h1>
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Operation Manual</p>
        </div>
        <div className="px-7 py-4">
          <div className="flex bg-slate-100 p-1.5 rounded-[24px] border border-white shadow-inner">
            <button 
              onClick={() => setGuideSubTab('TOKENS')}
              className={`flex-1 py-3 rounded-[18px] text-[8px] font-black tracking-widest uppercase transition-all ${guideSubTab === 'TOKENS' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}
            >
              Tokens
            </button>
            <button 
              onClick={() => setGuideSubTab('WASHER')}
              className={`flex-1 py-3 rounded-[18px] text-[8px] font-black tracking-widest uppercase transition-all ${guideSubTab === 'WASHER' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'}`}
            >
              Washer
            </button>
            <button 
              onClick={() => setGuideSubTab('DRYER')}
              className={`flex-1 py-3 rounded-[18px] text-[8px] font-black tracking-widest uppercase transition-all ${guideSubTab === 'DRYER' ? 'bg-white text-orange-600 shadow-sm' : 'text-slate-400'}`}
            >
              Dryer
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-7 pb-32 scrollbar-hide animate-slide-up">
          {guideSubTab === 'TOKENS' && (
            <div className="space-y-6 animate-fade-in">
              <h2 className="text-xl font-black text-slate-900 mb-6">Tokens & Payment</h2>
              <div className="space-y-4">
                {[
                  { id: '1', title: 'Get Laundry Token', text: 'Put your money in the green colour money insert place to get the laundry token.' },
                  { id: '2', title: 'Collect Token', text: 'Collect your token below it.' }
                ].map((step) => (
                  <div key={step.id} className="bg-white p-6 rounded-[32px] border border-slate-100 flex space-x-5 items-start">
                    <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center font-black text-xs shrink-0 shadow-sm">{step.id}</div>
                    <div>
                      <h4 className="text-sm font-black text-slate-800 mb-1">{step.title}</h4>
                      <p className="text-xs font-bold text-slate-400 leading-relaxed">{step.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {guideSubTab === 'WASHER' && (
            <div className="space-y-6 animate-fade-in">
              <h2 className="text-xl font-black text-blue-600 mb-6">Washer Operations</h2>
              <div className="space-y-4">
                {[
                  { id: '1', title: 'Load Clothes', text: 'Place your clothes into the washer. Do not overload the machine to ensure proper washing.' },
                  { id: '2', title: 'Add Detergent & Softener', text: 'Open the drawer on the right side of the washer.\n• Left section: Detergent\n• Right section: Softener compartment (optional)' },
                  { id: '3', title: 'Insert Tokens (Blue Slot)', text: 'Check the token slot label: Blue = Washer. Insert 5 tokens into the machine you want to use. (Each token is RM1.)' },
                  { id: '4', title: 'Select Wash Cycle', text: 'Press one of the wash setting buttons (the white buttons with water level/temperature icons).' },
                  { id: '5', title: 'Start the Machine', text: 'Press the green button to start the washing cycle.' }
                ].map((step) => (
                  <div key={step.id} className="bg-white p-6 rounded-[32px] border border-slate-100 flex space-x-5 items-start">
                    <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center font-black text-xs shrink-0 shadow-sm">{step.id}</div>
                    <div className="whitespace-pre-line">
                      <h4 className="text-sm font-black text-slate-800 mb-1">{step.title}</h4>
                      <p className="text-xs font-bold text-slate-400 leading-relaxed">{step.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {guideSubTab === 'DRYER' && (
            <div className="space-y-6 animate-fade-in">
              <h2 className="text-xl font-black text-orange-600 mb-6">Dryer Operations</h2>
              <div className="space-y-4">
                {[
                  { id: '1', title: 'Load Clothes', text: 'Place your clothes into the dryer. Balance out heavier and lighter ones to ensure all dry evenly.' },
                  { id: '2', title: 'Insert Tokens (Red Slot)', text: 'Check the token slot label: Red = Dryer. Insert 5 tokens into the machine you want to use. (Each token is RM1.)' },
                  { id: '3', title: 'Select Heat Setting', text: '• High heat: Best for durable fabrics\n• Medium heat: Ideal for synthetic fabrics\n• Low heat: Suitable for delicate items\n• No heat: Uses room-temperature air' },
                  { id: '4', title: 'Start the Machine', text: 'Press the green button to start the dryer cycle.' }
                ].map((step) => (
                  <div key={step.id} className="bg-white p-6 rounded-[32px] border border-slate-100 flex space-x-5 items-start">
                    <div className="w-10 h-10 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center font-black text-xs shrink-0 shadow-sm">{step.id}</div>
                    <div className="whitespace-pre-line">
                      <h4 className="text-sm font-black text-slate-800 mb-1">{step.title}</h4>
                      <p className="text-xs font-bold text-slate-400 leading-relaxed">{step.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderTimerView = () => {
    if (!activeBooking) {
      setTimeout(() => setCurrentPage('HOME'), 0);
      return null;
    }
    const totalSeconds = activeBooking.durationMinutes * 60;
    const progressPercent = ((totalSeconds - timeLeft) / totalSeconds) * 100;
    const strokeDasharray = 2 * Math.PI * 90;
    const strokeDashoffset = strokeDasharray - (strokeDasharray * progressPercent) / 100;

    return (
      <div className="flex flex-col h-full bg-[#FAFBFF] relative overflow-hidden">
        <NavigationHeader onBack={() => setCurrentPage('HOME')} title="Live Tracking" />
        <div className="flex-1 flex flex-col items-center justify-center space-y-12 p-8 animate-fade-in">
          <div className="relative w-72 h-72 flex items-center justify-center">
            <div className="absolute inset-0 bg-blue-500/5 blur-[100px] rounded-full animate-pulse-soft"></div>
            <svg className="absolute w-full h-full -rotate-90" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="90" stroke="rgba(0,0,0,0.03)" strokeWidth="10" fill="none" />
              <circle cx="100" cy="100" r="90" stroke="#3b82f6" strokeWidth="10" fill="none" strokeLinecap="round"
                 style={{ strokeDasharray, strokeDashoffset, transition: 'stroke-dashoffset 1s linear' }} />
            </svg>
            <div className="relative z-10 flex flex-col items-center justify-center bg-white w-52 h-52 rounded-full shadow-2xl border-[12px] border-slate-50">
               <span className="text-5xl font-black tracking-tighter text-slate-900 tabular-nums leading-none">{formatTime(timeLeft)}</span>
               <p className="text-blue-500 font-black tracking-[0.4em] text-[10px] mt-4 uppercase">Running</p>
            </div>
          </div>
          
          <div className="text-center space-y-8 w-full max-w-[300px]">
            <div className="space-y-1">
              <h3 className="text-3xl font-black text-slate-900 tracking-tight">{activeBooking.machineName}</h3>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.5em]">Cycle in progress</p>
            </div>
            
            {!isConfirmingCancel ? (
              <button 
                onClick={() => setIsConfirmingCancel(true)}
                className="w-full py-5 bg-red-50 text-red-600 rounded-3xl font-black text-[11px] tracking-widest uppercase hover:bg-red-100 transition-all border border-red-100"
              >
                Cancel Session
              </button>
            ) : (
              <div className="flex space-x-3 animate-slide-up">
                 <button 
                  onClick={() => cancelBooking(activeBooking.machineId)}
                  className="flex-1 py-5 bg-red-600 text-white font-black text-[10px] tracking-widest uppercase rounded-2xl shadow-xl shadow-red-200"
                >
                  Confirm Stop
                </button>
                 <button 
                  onClick={() => setIsConfirmingCancel(false)}
                  className="flex-1 py-5 bg-slate-100 text-slate-800 font-black text-[10px] tracking-widest uppercase rounded-2xl"
                >
                  Go Back
                </button>
              </div>
            )}
          </div>
          <button 
            onClick={() => setCurrentPage('HOME')} 
            className="w-full max-w-[240px] py-4 bg-white rounded-2xl border border-slate-100 text-slate-400 font-black text-[9px] tracking-[0.4em] uppercase shadow-sm"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-md mx-auto h-screen sm:p-4 flex items-center justify-center overflow-hidden">
      <div className="w-full h-full max-h-[920px] bg-white shadow-2xl rounded-none sm:rounded-[56px] overflow-hidden relative border border-slate-100 flex flex-col">
        {currentPage === 'HOME' && renderHome()}
        
        {currentPage === 'AVAILABILITY' && (
          <div className="flex flex-col h-full bg-[#FAFBFF] relative overflow-hidden">
            <NavigationHeader onBack={() => setCurrentPage('HOME')} title="Floor Status" />
            <div className="flex-1 overflow-y-auto px-6 py-24 scrollbar-hide animate-slide-up pt-[calc(96px+env(safe-area-inset-top))]">
              <div className="mb-8 flex items-center justify-between">
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">{activeType === MachineType.WASHER ? 'Washers' : 'Dryers'}</h2>
                <div className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-full border border-slate-100 shadow-sm">
                   <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                   <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Shared Live</span>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-5 pb-20">
                {machines.filter(m => m.type === activeType).map(machine => (
                  <MachineCard 
                    key={machine.id} 
                    machine={machine} 
                    deviceId={deviceId}
                    customIcon={machineIcons[machine.id] || (activeType === MachineType.WASHER ? washerImg : dryerImg)}
                    onIconUpload={handleMachineIconUpload}
                    onCancel={cancelBooking}
                    onBook={(m) => { 
                      if (m.bookedBy === deviceId) {
                        setCurrentPage('TIMER_VIEW');
                      } else {
                        setSelectedMachine(m); 
                        setCurrentPage('CONFIRM_BOOKING'); 
                      }
                    }} 
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {currentPage === 'CONFIRM_BOOKING' && (
          <div className="flex flex-col h-full bg-white relative overflow-hidden">
            <NavigationHeader onBack={() => setCurrentPage('AVAILABILITY')} title="Booking" />
            <div className="flex-1 p-8 flex flex-col justify-center animate-slide-up">
              <div className="bg-slate-50/80 rounded-[56px] p-10 space-y-12 text-center border border-slate-100">
                  <div className="mx-auto w-32 h-32 rounded-[40px] bg-white shadow-2xl flex items-center justify-center p-2.5">
                    <img src={machineIcons[selectedMachine?.id || ''] || (selectedMachine?.type === MachineType.WASHER ? washerImg : dryerImg)} className="w-full h-full object-cover rounded-[32px]" alt="selected" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-none">Initialize Unit?</h2>
                    <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em]">Requires 5 Tokens</p>
                  </div>
                <div className="space-y-4 px-2">
                  <div className="flex justify-between items-center py-4 border-b border-slate-200/50">
                    <span className="text-slate-400 font-black uppercase text-[8px] tracking-widest">Machine</span>
                    <span className="text-sm font-black text-slate-700">{selectedMachine?.name}</span>
                  </div>
                  <div className="flex justify-between items-center py-4 border-b border-slate-200/50">
                    <span className="text-slate-400 font-black uppercase text-[8px] tracking-widest">Duration</span>
                    <span className="text-sm font-black text-blue-600">{selectedMachine?.type === MachineType.WASHER ? '35 MIN' : '45 MIN'}</span>
                  </div>
                </div>
                <button onClick={confirmBooking} className="w-full py-5 bg-slate-900 text-white rounded-[24px] font-black text-[11px] tracking-widest uppercase shadow-xl">Confirm & Start</button>
              </div>
            </div>
          </div>
        )}

        {currentPage === 'SUCCESS' && (
          <div className="flex flex-col h-full bg-white relative overflow-hidden items-center justify-center p-12 text-center animate-fade-in">
            <div className="w-24 h-24 bg-emerald-50 rounded-[36px] flex items-center justify-center mb-10 border border-emerald-100 shadow-xl">
              <svg className="w-10 h-10 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7" /></svg>
            </div>
            <h2 className="text-4xl font-black text-slate-900 mb-4 tracking-tight text-center">Cycle Locked</h2>
            <p className="text-slate-400 font-bold text-[11px] mb-14 uppercase tracking-[0.2em] leading-relaxed">Other users will now see<br/>this unit as 'Busy'.</p>
            <button onClick={() => setCurrentPage('TIMER_VIEW')} className="w-full py-5 bg-blue-600 text-white rounded-2xl font-black tracking-widest text-[10px] uppercase shadow-xl shadow-blue-100">Live View</button>
          </div>
        )}

        {currentPage === 'TIMER_VIEW' && renderTimerView()}

        {currentPage === 'THANK_YOU' && (
          <div className="flex flex-col h-full bg-slate-900 items-center justify-center p-12 text-center text-white animate-fade-in">
            <h2 className="text-4xl font-black mb-4 tracking-tight">Wash Complete</h2>
            <p className="text-slate-400 font-bold text-[11px] mb-14 uppercase tracking-[0.25em] leading-relaxed">Please clear the unit.<br/>Unit is now available for others.</p>
            <button onClick={() => setCurrentPage('HOME')} className="w-full py-5 bg-white text-slate-900 rounded-2xl font-black text-[10px] tracking-widest uppercase transition-all">Done</button>
          </div>
        )}

        {currentPage === 'USER_GUIDE' && renderUserGuide()}
      </div>
    </div>
  );
};

export default App;
