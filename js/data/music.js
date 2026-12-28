// 배경 음악. 모두 만든 사람이 CC0(퍼블릭 도메인 기증)로 공개한 곡이라 앱과 함께 나눠도 된다. [종류, 파일, 곡 이름, 만든 사람, 받은 곳]
export const KINDS = [['', '끄기'], ['calm', '요가'], ['lofi', '편안한'], ['up', '신나는']];
export const TRACKS = [
  ['calm', 'calm-0161f023.m4a', '20 Minute Meditation 1', 'HoliznaCC0', 'https://archive.org/details/holizna-cc-0-20-minute-meditation-1'],
  ['calm', 'calm-286ae160.m4a', '20 Minute Meditation 3', 'HoliznaCC0', 'https://archive.org/details/holizna-cc-0-20-minute-meditation-2'],
  ['calm', 'calm-d21cb3da.m4a', '20 Minute Meditation 6', 'HoliznaCC0', 'https://archive.org/details/holizna-cc-0-20-minute-meditation-2'],
  ['lofi', 'lofi-3ab2b4ca.m4a', 'A Cup of Tea', 'TAD', 'https://opengameart.org/content/lofi-compilation'],
  ['lofi', 'lofi-8a793c84.m4a', 'Cat Caffe', 'TAD', 'https://opengameart.org/content/lofi-compilation'],
  ['lofi', 'lofi-9485935a.m4a', 'Countryside', 'TAD', 'https://opengameart.org/content/lofi-compilation'],
  ['up', 'up-165da85a.m4a', 'Virtual Rush', 'vitalezzz', 'https://opengameart.org/content/virtual-rush'],
  ['up', 'up-f03b924e.m4a', 'Midnight Cruiser', 'Zane Little Music', 'https://opengameart.org/content/midnight-cruiser'],
  ['up', 'up-171d8070.m4a', 'Funky House', 'Of Far Different Nature', 'https://opengameart.org/content/funky-house'],
  ['up', 'up-1ec5ddf1.m4a', 'Hella Bumps', 'The Cynic Project', 'https://opengameart.org/content/hella-bumps-menu-music'],
].map(([kind, file, name, by, from]) => ({ kind, file, name, by, from }));
