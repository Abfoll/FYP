export interface ManagedRoute {
  id: string;
  name: string;
  corridor: string;
  bus: string;
  status: 'active' | 'review';
  stops: string[];
}

export interface ManagedDriver {
  id: string;
  name: string;
  phone: string;
  bus: string;
  assignedRouteId: string;
  status: 'on_trip' | 'idle' | 'offline';
}

export interface ManagedStudent {
  id: string;
  name: string;
  grade: string;
  parentName: string;
  routeId: string;
  pickupStop: string;
  attendanceStatus: 'present' | 'late' | 'absent';
}

export interface ManagedParent {
  id: string;
  name: string;
  children: number;
  routeId: string;
  preferredChannel: 'Telebirr' | 'Bank' | 'Apollo';
  feeStatus: 'paid' | 'due' | 'overdue';
}

export const managedRoutes: ManagedRoute[] = [
  {
    id: 'RT-01',
    name: 'Shiromeda Path',
    corridor: 'Shiromeda',
    bus: 'Bus 01',
    status: 'active',
    stops: ['Shiromeda', 'Entoto Junction', 'School Gate']
  },
  {
    id: 'RT-02',
    name: 'Meskel Square Path',
    corridor: 'Meskel Square',
    bus: 'Bus 04',
    status: 'active',
    stops: ['Meskel Square', 'Mexico', 'School Gate']
  },
  {
    id: 'RT-03',
    name: '4 Killo Path',
    corridor: '4 Killo',
    bus: 'Bus 07',
    status: 'review',
    stops: ['4 Killo', 'Arat Kilo Campus', 'School Gate']
  },
  {
    id: 'RT-04',
    name: 'Megenagna Path',
    corridor: 'Megenagna',
    bus: 'Bus 09',
    status: 'active',
    stops: ['Megenagna', 'Bole Bridge', 'School Gate']
  }
];

export const managedDrivers: ManagedDriver[] = [
  {
    id: 'DRV-01',
    name: 'Abebe G.',
    phone: '+251911000111',
    bus: 'Bus 01',
    assignedRouteId: 'RT-01',
    status: 'on_trip'
  },
  {
    id: 'DRV-02',
    name: 'Marta B.',
    phone: '+251911000222',
    bus: 'Bus 04',
    assignedRouteId: 'RT-02',
    status: 'idle'
  },
  {
    id: 'DRV-03',
    name: 'Tesfaye K.',
    phone: '+251911000333',
    bus: 'Bus 07',
    assignedRouteId: 'RT-03',
    status: 'on_trip'
  },
  {
    id: 'DRV-04',
    name: 'Rahel M.',
    phone: '+251911000444',
    bus: 'Bus 09',
    assignedRouteId: 'RT-04',
    status: 'offline'
  }
];

export const managedStudents: ManagedStudent[] = [
  {
    id: 'STD-01',
    name: 'Mekdes A.',
    grade: '8A',
    parentName: 'Alemu T.',
    routeId: 'RT-01',
    pickupStop: 'Shiromeda',
    attendanceStatus: 'present'
  },
  {
    id: 'STD-02',
    name: 'Hana B.',
    grade: '7B',
    parentName: 'Sara K.',
    routeId: 'RT-02',
    pickupStop: 'Meskel Square',
    attendanceStatus: 'late'
  },
  {
    id: 'STD-03',
    name: 'Yonas M.',
    grade: '6C',
    parentName: 'Kebede M.',
    routeId: 'RT-03',
    pickupStop: '4 Killo',
    attendanceStatus: 'present'
  },
  {
    id: 'STD-04',
    name: 'Selam T.',
    grade: '5A',
    parentName: 'Getu T.',
    routeId: 'RT-04',
    pickupStop: 'Megenagna',
    attendanceStatus: 'absent'
  }
];

export const managedParents: ManagedParent[] = [
  {
    id: 'PR-01',
    name: 'Alemu T.',
    children: 2,
    routeId: 'RT-01',
    preferredChannel: 'Telebirr',
    feeStatus: 'due'
  },
  {
    id: 'PR-02',
    name: 'Sara K.',
    children: 1,
    routeId: 'RT-02',
    preferredChannel: 'Bank',
    feeStatus: 'paid'
  },
  {
    id: 'PR-03',
    name: 'Kebede M.',
    children: 3,
    routeId: 'RT-03',
    preferredChannel: 'Apollo',
    feeStatus: 'overdue'
  },
  {
    id: 'PR-04',
    name: 'Getu T.',
    children: 1,
    routeId: 'RT-04',
    preferredChannel: 'Telebirr',
    feeStatus: 'due'
  }
];