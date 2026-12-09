export interface CampusZone {
  id: string;
  name: string;
  shortName: string;
  building: string;
  pickupDesk: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
}

export const CAMPUS_ZONES: readonly CampusZone[] = [
  {
    id: 'central-library',
    name: 'Central Library',
    shortName: 'Library',
    building: 'Knowledge Commons',
    pickupDesk: 'Central Library Helpdesk (Ground Floor)',
    lat: 37.4275,
    lng: -122.1697,
    mapX: 48,
    mapY: 36,
  },
  {
    id: 'main-cafeteria',
    name: 'Main Cafeteria',
    shortName: 'Cafeteria',
    building: 'Student Union Pavilion',
    pickupDesk: 'Student Center Info Counter',
    lat: 37.4262,
    lng: -122.1712,
    mapX: 30,
    mapY: 56,
  },
  {
    id: 'tech-block-a',
    name: 'Tech Block A',
    shortName: 'Tech A',
    building: 'Engineering Wing A',
    pickupDesk: 'Tech Block A Dept. Reception',
    lat: 37.4288,
    lng: -122.1682,
    mapX: 68,
    mapY: 26,
  },
  {
    id: 'innovation-lab',
    name: 'Innovation Lab',
    shortName: 'Maker Lab',
    building: 'Design & Robotics Hub',
    pickupDesk: 'Innovation Lab Steward Desk',
    lat: 37.4294,
    lng: -122.1699,
    mapX: 50,
    mapY: 16,
  },
  {
    id: 'auditorium',
    name: 'Campus Auditorium',
    shortName: 'Auditorium',
    building: 'Memorial Hall',
    pickupDesk: 'Auditorium Lobby Desk',
    lat: 37.4254,
    lng: -122.1692,
    mapX: 54,
    mapY: 70,
  },
  {
    id: 'sports-complex',
    name: 'Sports Complex',
    shortName: 'Athletics',
    building: 'Recreation Pavilion',
    pickupDesk: 'Sports Complex Equipment Counter',
    lat: 37.4244,
    lng: -122.1731,
    mapX: 16,
    mapY: 74,
  },
  {
    id: 'main-gate-security',
    name: 'Main Gate Security',
    shortName: 'Security',
    building: 'North Gatehouse',
    pickupDesk: 'Main Gate 24/7 Security Desk',
    lat: 37.4268,
    lng: -122.1665,
    mapX: 84,
    mapY: 46,
  },
  {
    id: 'bus-bay',
    name: 'Campus Bus Bay',
    shortName: 'Bus Bay',
    building: 'West Transit Plaza',
    pickupDesk: 'Bus Bay Transit Kiosk',
    lat: 37.4259,
    lng: -122.1742,
    mapX: 14,
    mapY: 42,
  },
] as const;

export const PICKUP_DESKS: readonly string[] = [
  'Main Gate 24/7 Security Desk',
  'Central Library Helpdesk (Ground Floor)',
  'Student Center Info Counter',
  'Tech Block A Dept. Reception',
  'Innovation Lab Steward Desk',
];

export function getCampusZoneById(zoneId: string): CampusZone | undefined {
  return CAMPUS_ZONES.find((z) => z.id === zoneId);
}

export function getCampusZoneOrDefault(zoneId: string): CampusZone {
  return getCampusZoneById(zoneId) ?? CAMPUS_ZONES[0]!;
}
