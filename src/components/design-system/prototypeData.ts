export type PhoneScreen = 'today' | 'journal' | 'tree' | 'me';
export type GoodnessType = 'diterima' | 'dilakukan' | 'disaksikan' | 'disadari';

export interface SandboxEntry {
  id: string;
  date: string;
  type: GoodnessType;
  text: string;
  reflection: string | null;
  continuations: string[];
  dotPos: { cx: number; cy: number };
}

export const DEFAULT_ENTRIES: SandboxEntry[] = [
  {
    id: 'e1',
    date: '22 Des',
    type: 'diterima',
    text: 'Tadi sore rekan kerja mendengarkan ceritaku tanpa terburu-buru.',
    reflection: 'Didengarkan dengan utuh sering kali jadi kebaikan yang paling terasa.',
    continuations: ['Aku jadi sadar aku juga ingin lebih hadir waktu orang lain bercerita.'],
    dotPos: { cx: 196, cy: 108 },
  },
  {
    id: 'e2',
    date: '19 Des',
    type: 'diterima',
    text: 'Ibu menelepon hanya untuk memastikan aku sudah makan malam.',
    reflection: 'Perhatian sederhana yang tetap hangat.',
    continuations: [],
    dotPos: { cx: 116, cy: 126 },
  },
  {
    id: 'e3',
    date: '14 Des',
    type: 'disaksikan',
    text: 'Melihat petugas parkir membantu seorang nenek menyeberang saat gerimis mulai turun.',
    reflection: 'Kebaikan sering tumbuh paling tulus di sela rutinitas yang sibuk.',
    continuations: [],
    dotPos: { cx: 228, cy: 146 },
  },
  {
    id: 'e4',
    date: '8 Des',
    type: 'disadari',
    text: 'Ternyata kegagalan proyek bulan lalu mengajariku cara berhenti dan menyusun ulang prioritas dengan lebih tenang.',
    reflection: 'Beberapa makna memang baru terlihat setelah kita memberi waktu pada diri sendiri.',
    continuations: [],
    dotPos: { cx: 148, cy: 92 },
  },
  {
    id: 'e5',
    date: '2 Des',
    type: 'dilakukan',
    text: 'Mengalah di antrean pagi agar seorang ayah dengan anaknya bisa lebih cepat sampai.',
    reflection: null,
    continuations: [],
    dotPos: { cx: 92, cy: 158 },
  },
];

export const REFLECTIONS_POOL = [
  'Hal kecil seperti ini layak punya tempat untuk diingat kembali.',
  'Terima kasih sudah berhenti sejenak dan menyimpannya untuk dirimu sendiri.',
  'Mungkin momen ini akan terasa lebih hangat saat kamu membacanya lagi nanti.',
  'Ada ketulusan yang tenang dalam apa yang baru saja kamu perhatikan.',
  'Tidak setiap perasaan perlu disimpulkan sekarang — cukup diakui bahwa ia hadir.',
];

export const EXTRA_DOT_POSITIONS = [
  { cx: 164, cy: 64 },
  { cx: 212, cy: 86 },
  { cx: 106, cy: 96 },
  { cx: 242, cy: 122 },
  { cx: 134, cy: 158 },
  { cx: 192, cy: 166 },
  { cx: 170, cy: 118 },
  { cx: 82, cy: 130 },
];
