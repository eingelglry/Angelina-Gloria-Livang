
export enum MachineStatus {
  AVAILABLE = 'AVAILABLE',
  BUSY = 'BUSY'
}

export enum MachineType {
  WASHER = 'WASHER',
  DRYER = 'DRYER'
}

export interface Machine {
  id: string;
  name: string;
  type: MachineType;
  status: MachineStatus;
  busyUntil?: number | null;
  remainingMinutes?: number;
  bookedBy?: string | null; // ID of the user/tab that booked it
}

export type Page = 'HOME' | 'AVAILABILITY' | 'CONFIRM_BOOKING' | 'USER_GUIDE' | 'VISUAL_GUIDE' | 'SUCCESS' | 'TIMER_VIEW' | 'THANK_YOU';

export interface ActiveBooking {
  machineId: string;
  machineName: string;
  type: MachineType;
  startTime: number;
  durationMinutes: number;
}

export interface VisualStep {
  id: string;
  title: string;
  description: string;
  image: string;
  machineType: MachineType;
}
