export type PieceTypeKey = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

export interface SkillMetadata {
  id: string;
  piece: PieceTypeKey;
  isDefault: boolean;
  icon: string;
  tags: string[];
  name: { vi: string; en: string };
  summary: { vi: string; en: string };
  tradeoff: { vi: string; en: string };
  since: string;
}

export const SKILLS_METADATA: SkillMetadata[] = [
  // Pawn
  {
    id: 'pawn_default',
    piece: 'P',
    isDefault: true,
    icon: 'pawn-default',
    tags: ['standard'],
    name: { vi: 'Mặc định', en: 'Standard Pawn' },
    summary: { vi: 'Luật Tốt cờ vua chuẩn.', en: 'Standard chess Pawn rules.' },
    tradeoff: { vi: 'Không có.', en: 'None.' },
    since: '1.0.0',
  },
  {
    id: 'pawn_crown',
    piece: 'P',
    isDefault: false,
    icon: 'pawn-crown',
    tags: ['defensive', 'once-per-game', 'king-swap'],
    name: { vi: 'Đăng quang', en: 'Coronation' },
    summary: {
      vi: 'Khi Vua đang bị chiếu, Tốt ăn quân địch sẽ trở thành Vua mới, còn Vua cũ thành Tốt tại ô cũ (nếu Vua mới không bị chiếu).',
      en: 'While your King is in check, a Pawn capturing an enemy becomes the new King and the old King becomes a Pawn (if safe).',
    },
    tradeoff: {
      vi: 'Mất bắt tốt qua đường và chỉ dùng 1 lần mỗi trận.',
      en: 'Loses en passant and usable once per game.',
    },
    since: '1.0.0',
  },
  {
    id: 'pawn_retreat',
    piece: 'P',
    isDefault: false,
    icon: 'pawn-retreat',
    tags: ['mobility'],
    name: { vi: 'Tiến thoái', en: 'Step Back' },
    summary: {
      vi: 'Tốt được lùi 1 ô thẳng vào ô trống (không ăn quân khi lùi).',
      en: 'Pawns can retreat 1 square straight backward into an empty square (non-capturing).',
    },
    tradeoff: {
      vi: 'Mất nước đi 2 ô ở lượt đầu.',
      en: 'Loses the initial 2-square advance.',
    },
    since: '1.0.0',
  },

  // Rook
  {
    id: 'rook_default',
    piece: 'R',
    isDefault: true,
    icon: 'rook-default',
    tags: ['standard', 'castling'],
    name: { vi: 'Mặc định', en: 'Standard Rook' },
    summary: { vi: 'Luật Xe chuẩn, được nhập thành.', en: 'Standard chess Rook rules, can castle.' },
    tradeoff: { vi: 'Không có.', en: 'None.' },
    since: '1.0.0',
  },
  {
    id: 'rook_pierce',
    piece: 'R',
    isDefault: false,
    icon: 'rook-pierce',
    tags: ['capture', 'line'],
    name: { vi: 'Xuyên giáp', en: 'Piercing Rook' },
    summary: {
      vi: 'Xe có thể ăn quân địch đầu tiên nằm sau đúng 1 quân phe mình trên cùng hàng hoặc cột.',
      en: 'Can capture the first enemy piece behind exactly 1 allied piece along a rank or file.',
    },
    tradeoff: { vi: 'Mất quyền nhập thành.', en: 'Cannot castle.' },
    since: '1.0.0',
  },
  {
    id: 'rook_guard',
    piece: 'R',
    isDefault: false,
    icon: 'rook-guard',
    tags: ['mobility', 'defensive'],
    name: { vi: 'Thủ thành', en: 'Bastion Rook' },
    summary: {
      vi: 'Được đi thêm 1 ô chéo vào ô trống (không ăn quân).',
      en: 'May also step 1 square diagonally onto an empty square (non-capturing).',
    },
    tradeoff: {
      vi: 'Tầm đi thẳng tối đa 4 ô, mất quyền nhập thành.',
      en: 'Orthogonal range limited to 4 squares; cannot castle.',
    },
    since: '1.0.0',
  },

  // Bishop
  {
    id: 'bishop_default',
    piece: 'B',
    isDefault: true,
    icon: 'bishop-default',
    tags: ['standard'],
    name: { vi: 'Mặc định', en: 'Standard Bishop' },
    summary: { vi: 'Luật Tượng cờ vua chuẩn.', en: 'Standard chess Bishop rules.' },
    tradeoff: { vi: 'Không có.', en: 'None.' },
    since: '1.0.0',
  },
  {
    id: 'bishop_switch',
    piece: 'B',
    isDefault: false,
    icon: 'bishop-switch',
    tags: ['swap', 'cooldown'],
    name: { vi: 'Hoán Vị', en: 'Transposition' },
    summary: {
      vi: 'Có thể đổi vị trí với 1 quân phe mình nằm trên đường chéo.',
      en: 'Can swap positions with an allied piece along a diagonal.',
    },
    tradeoff: {
      vi: 'Tầm đi tối đa 5 ô và cần Tượng đó di chuyển 2 lần để hồi chiêu.',
      en: 'Maximum range 5 squares; 2-move cooldown on that Bishop after swapping.',
    },
    since: '1.0.0',
  },
  {
    id: 'bishop_slip',
    piece: 'B',
    isDefault: false,
    icon: 'bishop-slip',
    tags: ['mobility', 'once-per-game'],
    name: { vi: 'Thoát ảnh', en: 'Phase Slip' },
    summary: {
      vi: 'Được đi thêm 1 ô ngang hoặc dọc vào ô trống (không ăn quân).',
      en: 'May step 1 square orthogonally onto an empty square (non-capturing).',
    },
    tradeoff: {
      vi: 'Tầm đi chéo tối đa 4 ô và chỉ dùng 1 lần mỗi trận.',
      en: 'Diagonal range limited to 4 squares; usable once per game.',
    },
    since: '1.0.0',
  },

  // Knight
  {
    id: 'knight_default',
    piece: 'N',
    isDefault: true,
    icon: 'knight-default',
    tags: ['standard'],
    name: { vi: 'Mặc định', en: 'Standard Knight' },
    summary: { vi: 'Luật Mã cờ vua chuẩn.', en: 'Standard chess Knight rules.' },
    tradeoff: { vi: 'Không có.', en: 'None.' },
    since: '1.0.0',
  },
  {
    id: 'knight_lancer',
    piece: 'N',
    isDefault: false,
    icon: 'knight-lancer',
    tags: ['mobility', 'leap', 'capture'],
    name: { vi: 'Xung Kích', en: 'Vanguard Knight' },
    summary: {
      vi: 'Ngoài chữ L (2,1), Mã còn có thể nhảy thẳng 2 ô ngang hoặc dọc (2,0) xuyên qua mọi quân (đi và ăn quân).',
      en: 'In addition to (2,1), the Knight can leap 2 squares orthogonally (2,0) over any piece (move or capture).',
    },
    tradeoff: { vi: 'Không thể bắt Hậu địch.', en: 'Cannot capture the enemy Queen.' },
    since: '1.2.0',
  },
  {
    id: 'knight_leap',
    piece: 'N',
    isDefault: false,
    icon: 'knight-leap',
    tags: ['mobility', 'leap'],
    name: { vi: 'Phi ngựa', en: 'Camel Leap' },
    summary: {
      vi: 'Ngoài chữ L (2,1), được nhảy thêm kiểu (3,1) qua mọi quân.',
      en: 'In addition to (2,1), can also leap (3,1) over any piece.',
    },
    tradeoff: { vi: 'Không thể chiếu Vua địch.', en: 'Cannot deliver check.' },
    since: '1.0.0',
  },

  // Queen
  {
    id: 'queen_default',
    piece: 'Q',
    isDefault: true,
    icon: 'queen-default',
    tags: ['standard'],
    name: { vi: 'Mặc định', en: 'Standard Queen' },
    summary: { vi: 'Luật Hậu cờ vua chuẩn.', en: 'Standard chess Queen rules.' },
    tradeoff: { vi: 'Không có.', en: 'None.' },
    since: '1.0.0',
  },
  {
    id: 'queen_guard',
    piece: 'Q',
    isDefault: false,
    icon: 'queen-guard',
    tags: ['defensive', 'swap'],
    name: { vi: 'Hộ Giá', en: 'Royal Guard' },
    summary: {
      vi: 'Khi Vua đang bị chiếu, Hậu có thể hoán đổi vị trí với Vua.',
      en: 'While your King is in check, the Queen can swap positions with the King.',
    },
    tradeoff: { vi: 'Tầm đi tối đa 4 ô.', en: 'Maximum range limited to 4 squares.' },
    since: '1.0.0',
  },
  {
    id: 'queen_aura',
    piece: 'Q',
    isDefault: false,
    icon: 'queen-aura',
    tags: ['immunity', 'defensive'],
    name: { vi: 'Uy Áp', en: 'Sovereign Aura' },
    summary: {
      vi: 'Hậu không thể bị Tốt địch bắt.',
      en: 'Cannot be captured by enemy Pawns.',
    },
    tradeoff: {
      vi: 'Tầm đi tối đa 5 ô và không thể di chuyển trong 5 lượt đầu.',
      en: 'Maximum range 5 squares; cannot move during the first 5 turns.',
    },
    since: '1.0.0',
  },

  // King
  {
    id: 'king_default',
    piece: 'K',
    isDefault: true,
    icon: 'king-default',
    tags: ['standard', 'castling'],
    name: { vi: 'Mặc định', en: 'Standard King' },
    summary: { vi: 'Luật Vua chuẩn, được nhập thành.', en: 'Standard chess King rules, can castle.' },
    tradeoff: { vi: 'Không có.', en: 'None.' },
    since: '1.0.0',
  },
  {
    id: 'king_awakening',
    piece: 'K',
    isDefault: false,
    icon: 'king-awakening',
    tags: ['late-game', 'mobility'],
    name: { vi: 'Thức Tỉnh', en: 'Awakened King' },
    summary: {
      vi: 'Khi đã mất ít nhất 1 Tốt, Xe, Mã, Tượng, Hậu, Vua đi được Ngang, Dọc, Chéo và Chữ L trong phạm vi 2 ô.',
      en: 'After losing at least 1 Pawn, Rook, Knight, Bishop, and Queen, the King moves orthogonally, diagonally, and in L-shapes within range 2.',
    },
    tradeoff: {
      vi: 'Không thể chiếu, mất nhập thành, phạm vi tối đa 2 ô và tạm vô hiệu hóa khả năng khi đang bị chiếu.',
      en: 'Cannot deliver check; loses castling; range capped at 2; temporarily disabled while in check.',
    },
    since: '1.0.0',
  },
  {
    id: 'king_domain',
    piece: 'K',
    isDefault: false,
    icon: 'king-domain',
    tags: ['defensive', 'zone'],
    name: { vi: 'Lĩnh Vực Quân Vương', en: 'Royal Domain' },
    summary: {
      vi: 'Quân địch không thể đi vào phạm vi 1 ô xung quanh Vua (nhưng vẫn có thể chiếu từ xa).',
      en: 'Enemy pieces cannot move within 1 square of your King (remote checks still apply).',
    },
    tradeoff: { vi: 'Mất quyền nhập thành.', en: 'Cannot castle.' },
    since: '1.0.0',
  },
];

const METADATA_MAP = new Map<string, SkillMetadata>(SKILLS_METADATA.map((s) => [s.id, s]));

export function getSkillMetadata(id: string): SkillMetadata | undefined {
  return METADATA_MAP.get(id);
}

export function getSkillsMetadataForPiece(piece: PieceTypeKey): SkillMetadata[] {
  return SKILLS_METADATA.filter((s) => s.piece === piece);
}
