// Sahifam sozlamalari
export const APP = { name: 'Sahifam', version: '1.1.0' };

// Kitoblar ro'yxati ilova ichida bor (public/catalog.json). Yangi kitoblar qo'shilsa,
// ilovani qayta o'rnatmasdan shu manzildan olinadi.
export const REMOTE_CATALOG = 'https://cdn.jsdelivr.net/gh/Abduvahobb/Kitobim@sahifam-live/catalog.json';
export const LIVE_CDN = 'https://cdn.jsdelivr.net/gh/Abduvahobb/Kitobim@sahifam-live';

export const AUTHOR = {
  name: 'Vahobjonov Abduvahob',
  full: 'Vahobjonov Abduvahob Rustamjon o‘g‘li',
  phone: '+998 91 911 12 10',
  telegram: 'Vakhobov47'
};

// Yosh bo'limlari
export const GROUPS = [
  { id: 'k35', age: '3–5', title: 'Kichkintoylar', sub: 'She’rlar, topishmoqlar, rasmli kitoblar', color: '#FF8A3D', soft: '#FFF0E3' },
  { id: 'e57', age: '5–7', title: 'Ertaklar olami', sub: 'Xalq ertaklari va sehrli hikoyalar', color: '#E8508E', soft: '#FDE8F1' },
  { id: 'h710', age: '7–10', title: 'Hikoyalar', sub: 'Qiziqarli hikoya va qissalar', color: '#1E9BE0', soft: '#E3F3FC' },
  { id: 's1014', age: '10–14', title: 'Sarguzashtlar', sub: 'Romanlar, klassika va dostonlar', color: '#5B3FD4', soft: '#ECE8FC' }
];

