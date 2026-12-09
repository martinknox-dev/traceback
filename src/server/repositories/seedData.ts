import type { ItemCategory, ItemRecord } from '@/features/items/schemas';
import type { MatchRecord } from '@/features/matching/schemas';
import type { NotificationRecord } from '@/features/notifications/schemas';

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export function buildCategoryPlaceholderSvg(
  category: ItemCategory,
  accent = '#A1A1AA',
): string {
  const glyphs: Record<ItemCategory, string> = {
    ELECTRONICS:
      '<rect x="44" y="34" width="72" height="52" rx="14" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><path d="M56 54h48" stroke="#71717A" stroke-width="1.5"/><circle cx="80" cy="68" r="3" fill="' +
      accent +
      '"/>',
    ID_CARDS:
      '<rect x="42" y="42" width="76" height="48" rx="5" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><circle cx="62" cy="66" r="9" fill="none" stroke="' +
      accent +
      '" stroke-width="1.5"/><path d="M78 59h28M78 68h20" stroke="#A1A1AA" stroke-width="1.5" stroke-linecap="round"/>',
    ACCESSORIES:
      '<circle cx="80" cy="62" r="20" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><rect x="71" y="30" width="18" height="10" rx="2" fill="none" stroke="#71717A" stroke-width="1.5"/><rect x="71" y="84" width="18" height="10" rx="2" fill="none" stroke="#71717A" stroke-width="1.5"/><path d="M80 51v11l7 4" stroke="' +
      accent +
      '" stroke-width="1.5" stroke-linecap="round"/>',
    BAGS:
      '<rect x="48" y="36" width="64" height="58" rx="8" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><path d="M64 36v-6a16 16 0 0 1 32 0v6" fill="none" stroke="' +
      accent +
      '" stroke-width="1.5"/><path d="M48 62h64" stroke="#71717A" stroke-width="1.5"/>',
    BOTTLES:
      '<rect x="64" y="34" width="32" height="62" rx="7" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><rect x="68" y="24" width="24" height="10" rx="2.5" fill="none" stroke="' +
      accent +
      '" stroke-width="1.5"/><path d="M64 56h32" stroke="#71717A" stroke-width="1.5"/>',
    STATIONERY:
      '<rect x="40" y="48" width="80" height="28" rx="6" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><path d="M48 62h64" stroke="' +
      accent +
      '" stroke-width="1.5" stroke-dasharray="4 3"/>',
    KEYS:
      '<circle cx="62" cy="60" r="13" fill="none" stroke="' +
      accent +
      '" stroke-width="1.5"/><path d="M75 60h40M102 60v9M111 60v6" stroke="#E4E4E7" stroke-width="1.5" stroke-linecap="round"/>',
    OTHER:
      '<rect x="48" y="36" width="64" height="52" rx="8" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><circle cx="80" cy="62" r="9" fill="none" stroke="' +
      accent +
      '" stroke-width="1.5"/>',
  };

  return svgToDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#161619"/>${glyphs[category]}</svg>`,
  );
}

const ITEM_SVGS = {
  earbuds: svgToDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#161619"/><rect x="46" y="32" width="68" height="56" rx="16" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><path d="M46 54h68" stroke="#71717A" stroke-width="1.5"/><circle cx="80" cy="66" r="3" fill="#34D399"/><rect x="64" y="41" width="32" height="3" rx="1.5" fill="#52525B"/></svg>`,
  ),
  idLanyard: svgToDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#161619"/><path d="M64 16L80 42L96 16" fill="none" stroke="#71717A" stroke-width="1.5" stroke-linecap="round"/><rect x="46" y="44" width="68" height="46" rx="5" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><circle cx="63" cy="67" r="8" fill="none" stroke="#60A5FA" stroke-width="1.5"/><path d="M78 60h25M78 68h19M78 76h13" stroke="#A1A1AA" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  ),
  charger: svgToDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#161619"/><rect x="48" y="36" width="42" height="42" rx="6" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><path d="M90 57c16 0 14 23 28 23" fill="none" stroke="#A1A1AA" stroke-width="1.5" stroke-linecap="round"/><rect x="94" y="52" width="8" height="10" rx="1.5" fill="none" stroke="#60A5FA" stroke-width="1.5"/><path d="M36 49h12M36 65h12" stroke="#A1A1AA" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  ),
  bottle: svgToDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#161619"/><rect x="64" y="34" width="32" height="62" rx="7" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><rect x="68" y="23" width="24" height="11" rx="2.5" fill="none" stroke="#A1A1AA" stroke-width="1.5"/><path d="M64 55h32" stroke="#52525B" stroke-width="1.5"/><path d="M91 74l4 2.5-3 3.5" fill="none" stroke="#60A5FA" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  ),
  wallet: svgToDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><rect width="160" height="120" fill="#161619"/><rect x="40" y="36" width="80" height="50" rx="6" fill="none" stroke="#E4E4E7" stroke-width="1.5"/><rect x="92" y="53" width="28" height="16" rx="3" fill="#111113" stroke="#A1A1AA" stroke-width="1.5"/><circle cx="101" cy="61" r="2.2" fill="#F59E0B"/></svg>`,
  ),
};

export interface SeedBundle {
  items: ItemRecord[];
  matches: MatchRecord[];
  notifications: NotificationRecord[];
}

export function createSeedBundle(baseNowMs = Date.now()): SeedBundle {
  const hoursAgo = (h: number) => new Date(baseNowMs - h * 3600_000).toISOString();

  const items: ItemRecord[] = [
    // Pair 1 (Flagship Guided Demo Match): Matte Black Wireless Earbuds Case
    {
      id: 'item-lost-earbuds',
      type: 'LOST',
      status: 'MATCHED',
      title: 'Matte Black Wireless Earbuds Case',
      description:
        'Dropped my SoundCore matte black wireless earbuds charging case near the Central Library reading tables after my 3 PM study session.',
      publicSummary:
        'Matte black wireless earbuds charging case lost near Central Library.',
      category: 'ELECTRONICS',
      zoneId: 'central-library',
      occurredAt: hoursAgo(6),
      createdAt: hoursAgo(5.5),
      updatedAt: hoursAgo(4.8),
      primaryColors: ['black'],
      brandOrModel: 'SoundCore Liberty',
      semanticTags: ['earbuds', 'charging-case', 'matte-black', 'wireless', 'audio'],
      hiddenAttributes: [
        'Small red dot sticker inside the lid hinge',
        'Fine diagonal scratch near USB-C port',
      ],
      contactHint: 'student.arjun@campus.edu',
      imageDataUrl: ITEM_SVGS.earbuds,
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Extract attributes from lost report',
          status: 'COMPLETED',
          durationMs: 42,
          summary: 'Classified as ELECTRONICS (SoundCore Liberty, matte black).',
          timestamp: hoursAgo(5.5),
        },
      ],
    },
    {
      id: 'item-found-earbuds',
      type: 'FOUND',
      status: 'MATCHED',
      title: 'Black Wireless Earbuds Charging Case',
      description:
        'Found a matte black wireless earbuds case on a quiet booth desk at Central Library. Handed to the ground floor helpdesk.',
      publicSummary:
        'Matte black wireless earbuds case recovered at Central Library quiet booth.',
      category: 'ELECTRONICS',
      zoneId: 'central-library',
      occurredAt: hoursAgo(5),
      createdAt: hoursAgo(4.9),
      updatedAt: hoursAgo(4.8),
      primaryColors: ['black'],
      brandOrModel: 'SoundCore',
      semanticTags: ['earbuds', 'charging-case', 'black', 'wireless', 'audio'],
      hiddenAttributes: [
        'Tiny red circular dot sticker stuck inside top lid',
        'Short diagonal scuff beside bottom USB-C port',
        'Right earbud has medium-blue silicone tip',
      ],
      contactHint: 'library.desk@campus.edu',
      imageDataUrl: ITEM_SVGS.earbuds,
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Extract visual & hidden clues',
          status: 'COMPLETED',
          durationMs: 38,
          summary: 'Extracted 3 server-only verification clues inside case lid.',
          timestamp: hoursAgo(4.9),
        },
      ],
    },

    // Pair 2: College ID Card in Navy Lanyard
    {
      id: 'item-lost-idcard',
      type: 'LOST',
      status: 'MATCHED',
      title: 'Student ID Card in Navy Lanyard',
      description:
        'Lost my university student ID badge attached to a navy lanyard somewhere between Tech Block A and the Innovation Lab.',
      publicSummary:
        'University ID badge in navy blue lanyard lost near Tech Block A.',
      category: 'ID_CARDS',
      zoneId: 'tech-block-a',
      occurredAt: hoursAgo(14),
      createdAt: hoursAgo(13),
      updatedAt: hoursAgo(11),
      primaryColors: ['navy', 'blue', 'white'],
      brandOrModel: 'Campus SmartID',
      semanticTags: ['id-card', 'lanyard', 'badge', 'navy', 'student-id'],
      hiddenAttributes: ['Cardholder first name starts with Maya', 'Department printed: Robotics'],
      contactHint: 'maya.r@campus.edu',
      imageDataUrl: ITEM_SVGS.idLanyard,
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Extract attributes from lost report',
          status: 'COMPLETED',
          durationMs: 31,
          summary: 'Classified as ID_CARDS (navy lanyard, Campus SmartID).',
          timestamp: hoursAgo(13),
        },
      ],
    },
    {
      id: 'item-found-idcard',
      type: 'FOUND',
      status: 'MATCHED',
      title: 'Campus ID Badge on Navy Lanyard',
      description:
        'Picked up a student ID card on a dark navy lanyard outside Innovation Lab robotics bench.',
      publicSummary:
        'Student ID card on dark navy lanyard found outside Innovation Lab.',
      category: 'ID_CARDS',
      zoneId: 'innovation-lab',
      occurredAt: hoursAgo(12),
      createdAt: hoursAgo(11.5),
      updatedAt: hoursAgo(11),
      primaryColors: ['navy', 'blue', 'white'],
      brandOrModel: 'Campus SmartID',
      semanticTags: ['id-card', 'lanyard', 'badge', 'navy', 'robotics'],
      hiddenAttributes: [
        'Printed cardholder name: Maya Rao',
        'Batch year 2027 with Robotics Lab access hologram',
      ],
      contactHint: 'maker.steward@campus.edu',
      imageDataUrl: ITEM_SVGS.idLanyard,
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Extract visual & hidden clues',
          status: 'COMPLETED',
          durationMs: 36,
          summary: 'Protected cardholder name and batch hologram in server-only clues.',
          timestamp: hoursAgo(11.5),
        },
      ],
    },

    // Pair 3: 65W USB-C Charger with Taped Cable
    {
      id: 'item-lost-charger',
      type: 'LOST',
      status: 'MATCHED',
      title: '65W USB-C Laptop Charger with Taped Cable',
      description:
        'Left my white 65W USB-C GaN charger plugged in at Main Cafeteria corner booth. Cable has tape near the plug.',
      publicSummary:
        'White 65W USB-C charger with taped cable left at Main Cafeteria.',
      category: 'ELECTRONICS',
      zoneId: 'main-cafeteria',
      occurredAt: hoursAgo(22),
      createdAt: hoursAgo(20),
      updatedAt: hoursAgo(18),
      primaryColors: ['white', 'grey'],
      brandOrModel: 'Anker 65W GaN',
      semanticTags: ['charger', 'usb-c', '65w', 'laptop', 'adapter', 'cable'],
      hiddenAttributes: ['Blue electrical tape wrapped near USB-C tip'],
      contactHint: 'liam.t@campus.edu',
      imageDataUrl: ITEM_SVGS.charger,
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Extract attributes from lost report',
          status: 'COMPLETED',
          durationMs: 28,
          summary: 'Classified as ELECTRONICS (Anker 65W GaN, white).',
          timestamp: hoursAgo(20),
        },
      ],
    },
    {
      id: 'item-found-charger',
      type: 'FOUND',
      status: 'MATCHED',
      title: 'White 65W USB-C Power Brick & Cable',
      description:
        'Found a white compact 65W USB-C adapter left under a table at Main Cafeteria.',
      publicSummary:
        'Compact white 65W USB-C adapter found under Main Cafeteria table.',
      category: 'ELECTRONICS',
      zoneId: 'main-cafeteria',
      occurredAt: hoursAgo(19),
      createdAt: hoursAgo(18.5),
      updatedAt: hoursAgo(18),
      primaryColors: ['white'],
      brandOrModel: 'Anker 65W',
      semanticTags: ['charger', 'usb-c', '65w', 'power-brick', 'cable'],
      hiddenAttributes: [
        'Neon blue electrical tape collar right below the USB-C connector',
        'Initials L.T. written faintly on underside prong side',
      ],
      contactHint: 'union.desk@campus.edu',
      imageDataUrl: ITEM_SVGS.charger,
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Extract visual & hidden clues',
          status: 'COMPLETED',
          durationMs: 34,
          summary: 'Isolated tape color and underside initials as hidden clues.',
          timestamp: hoursAgo(18.5),
        },
      ],
    },

    // Standalone Open Items (for fresh live matching demos)
    {
      id: 'item-lost-bottle',
      type: 'LOST',
      status: 'OPEN',
      title: 'Blue Insulated Steel Water Bottle',
      description:
        'Left my ocean-blue 750ml insulated stainless steel bottle by the Sports Complex bleachers after evening practice.',
      publicSummary:
        'Ocean-blue 750ml stainless steel insulated bottle lost at Sports Complex.',
      category: 'BOTTLES',
      zoneId: 'sports-complex',
      occurredAt: hoursAgo(10),
      createdAt: hoursAgo(9),
      updatedAt: hoursAgo(9),
      primaryColors: ['blue', 'silver'],
      brandOrModel: 'HydroFlask 750ml',
      semanticTags: ['water-bottle', 'insulated', 'steel', 'sports', 'blue'],
      hiddenAttributes: ['Small dent on lower right rim', 'Hexagonal mountain sticker on base'],
      contactHint: 'noah.k@campus.edu',
      imageDataUrl: ITEM_SVGS.bottle,
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Extract attributes from lost report',
          status: 'COMPLETED',
          durationMs: 25,
          summary: 'Classified as BOTTLES (HydroFlask 750ml, blue).',
          timestamp: hoursAgo(9),
        },
      ],
    },
    {
      id: 'item-found-wallet',
      type: 'FOUND',
      status: 'OPEN',
      title: 'Brown Bifold Leather Wallet',
      description:
        'Turned in a brown leather bifold wallet found near the Campus Bus Bay bench.',
      publicSummary:
        'Brown leather bifold wallet found near Campus Bus Bay bench.',
      category: 'ACCESSORIES',
      zoneId: 'bus-bay',
      occurredAt: hoursAgo(8),
      createdAt: hoursAgo(7.5),
      updatedAt: hoursAgo(7.5),
      primaryColors: ['brown'],
      brandOrModel: 'Fossil Bifold',
      semanticTags: ['wallet', 'leather', 'bifold', 'brown', 'cards'],
      hiddenAttributes: [
        'Contains metro transit pass ending in 419',
        'Small brass snap button on coin pocket',
      ],
      contactHint: 'security.gate@campus.edu',
      imageDataUrl: ITEM_SVGS.wallet,
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Extract visual & hidden clues',
          status: 'COMPLETED',
          durationMs: 29,
          summary: 'Stored transit card suffix & clasp detail in protected clue storage.',
          timestamp: hoursAgo(7.5),
        },
      ],
    },
  ];

  const matches: MatchRecord[] = [
    {
      id: 'match-demo-earbuds',
      lostItemId: 'item-lost-earbuds',
      foundItemId: 'item-found-earbuds',
      status: 'MATCHED',
      overallScore: 95,
      breakdown: {
        visualSemantic: 94,
        locationProximity: 100,
        temporalPlausibility: 100,
        distanceMeters: 0,
        hoursDelta: 1,
      },
      aiRationale:
        'Both reports describe a matte black SoundCore wireless earbuds charging case inside Central Library within a 1-hour window. Brand, finish, and exact campus zone align strongly.',
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Analyze found earbuds case & isolate private clues',
          status: 'COMPLETED',
          durationMs: 38,
          summary: 'Extracted public attributes and 3 server-only hidden clues.',
          timestamp: hoursAgo(4.9),
        },
        {
          agentName: 'MatchingDetectiveAgent',
          action: 'Score visual, spatial & temporal alignment',
          status: 'COMPLETED',
          durationMs: 22,
          summary:
            'Scored 95/100 match (Central Library, +1.0h after reported loss).',
          timestamp: hoursAgo(4.8),
        },
      ],
      createdAt: hoursAgo(4.8),
      updatedAt: hoursAgo(4.8),
    },
    {
      id: 'match-demo-idcard',
      lostItemId: 'item-lost-idcard',
      foundItemId: 'item-found-idcard',
      status: 'MATCHED',
      overallScore: 86,
      breakdown: {
        visualSemantic: 92,
        locationProximity: 72,
        temporalPlausibility: 100,
        distanceMeters: 165,
        hoursDelta: 2,
      },
      aiRationale:
        'High attribute alignment on Campus SmartID badge with a dark navy lanyard. Found at Innovation Lab just 165m from Tech Block A two hours after the loss report.',
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Analyze found ID card & redact cardholder name',
          status: 'COMPLETED',
          durationMs: 36,
          summary: 'Moved printed cardholder name into server-only clue storage.',
          timestamp: hoursAgo(11.5),
        },
        {
          agentName: 'MatchingDetectiveAgent',
          action: 'Score visual, spatial & temporal alignment',
          status: 'COMPLETED',
          durationMs: 19,
          summary: 'Scored 86/100 match across adjacent engineering buildings.',
          timestamp: hoursAgo(11),
        },
      ],
      createdAt: hoursAgo(11),
      updatedAt: hoursAgo(11),
    },
    {
      id: 'match-demo-charger',
      lostItemId: 'item-lost-charger',
      foundItemId: 'item-found-charger',
      status: 'MATCHED',
      overallScore: 91,
      breakdown: {
        visualSemantic: 88,
        locationProximity: 100,
        temporalPlausibility: 100,
        distanceMeters: 0,
        hoursDelta: 3,
      },
      aiRationale:
        'Both entries identify a white 65W Anker USB-C GaN charger at Main Cafeteria within a 3-hour window, with matching power rating and compact form factor.',
      aiEngine: 'fallback',
      agentTrace: [
        {
          agentName: 'IntakeVisionAgent',
          action: 'Analyze found 65W USB-C charger',
          status: 'COMPLETED',
          durationMs: 34,
          summary: 'Protected cable tape color and initials in server-only clues.',
          timestamp: hoursAgo(18.5),
        },
        {
          agentName: 'MatchingDetectiveAgent',
          action: 'Score visual, spatial & temporal alignment',
          status: 'COMPLETED',
          durationMs: 21,
          summary: 'Scored 91/100 match inside Main Cafeteria.',
          timestamp: hoursAgo(18),
        },
      ],
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(18),
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: 'notif-demo-1',
      type: 'MATCH_DETECTED',
      recipientRole: 'BOTH',
      title: '95% Match Found: Wireless Earbuds Case',
      message:
        'Matching Detective paired your Central Library earbuds report with a found case. Ready for ownership verification.',
      matchId: 'match-demo-earbuds',
      itemId: 'item-lost-earbuds',
      read: false,
      createdAt: hoursAgo(4.8),
    },
    {
      id: 'notif-demo-2',
      type: 'MATCH_DETECTED',
      recipientRole: 'OWNER',
      title: '91% Match Found: 65W USB-C Charger',
      message:
        'A white 65W USB-C power brick turned in at Main Cafeteria matches your lost report.',
      matchId: 'match-demo-charger',
      itemId: 'item-lost-charger',
      read: false,
      createdAt: hoursAgo(18),
    },
  ];

  return { items, matches, notifications };
}
