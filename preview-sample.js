/*
 * 리뷰용 확인 이미지 생성기. 실제 서비스 코드가 아니라 preview*.html 전용이다.
 *
 * 도형을 그리면 클립아트로 보인다. 그래서 도형 대신
 * 흐린 색면 + 필름 그레인(feTurbulence) + 비네팅으로 만든다.
 * 초점 나간 사진에 가깝게 보여서, 레이아웃과 색 판단을 방해하지 않는다.
 */

const svgUri = svg => `data:image/svg+xml,${encodeURIComponent(svg)}`;

export const plate = ({ w, h, sky, mid, earth, seed }) => {
    const r = Math.min(w, h);
    return svgUri(
        `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'>` +
            `<defs>` +
            `<linearGradient id='g' x1='0' y1='0' x2='0.2' y2='1'>` +
            `<stop offset='0' stop-color='${sky}'/>` +
            `<stop offset='0.52' stop-color='${mid}'/>` +
            `<stop offset='1' stop-color='${earth}'/>` +
            `</linearGradient>` +
            `<radialGradient id='v' cx='0.5' cy='0.46' r='0.75'>` +
            `<stop offset='0.55' stop-color='#000' stop-opacity='0'/>` +
            `<stop offset='1' stop-color='#000' stop-opacity='0.34'/>` +
            `</radialGradient>` +
            `<filter id='soft' x='-25%' y='-25%' width='150%' height='150%'>` +
            `<feGaussianBlur stdDeviation='${(r * 0.13).toFixed(1)}'/>` +
            `</filter>` +
            `<filter id='grain' x='0' y='0' width='100%' height='100%'>` +
            `<feTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='3' seed='${seed}' result='n'/>` +
            `<feColorMatrix in='n' type='saturate' values='0' result='m'/>` +
            `<feComponentTransfer in='m'><feFuncA type='linear' slope='0.5'/></feComponentTransfer>` +
            `</filter>` +
            `</defs>` +
            `<rect width='${w}' height='${h}' fill='url(#g)'/>` +
            `<g filter='url(#soft)' opacity='0.62'>` +
            `<ellipse cx='${w * 0.26}' cy='${h * 0.32}' rx='${r * 0.36}' ry='${r * 0.27}' fill='${sky}'/>` +
            `<ellipse cx='${w * 0.78}' cy='${h * 0.63}' rx='${r * 0.42}' ry='${r * 0.31}' fill='${earth}'/>` +
            `<ellipse cx='${w * 0.56}' cy='${h * 0.18}' rx='${r * 0.24}' ry='${r * 0.17}' fill='${mid}'/>` +
            `<ellipse cx='${w * 0.12}' cy='${h * 0.82}' rx='${r * 0.28}' ry='${r * 0.2}' fill='${mid}'/>` +
            `</g>` +
            `<rect width='${w}' height='${h}' fill='url(#v)'/>` +
            `<rect width='${w}' height='${h}' filter='url(#grain)' opacity='0.34'/>` +
            `</svg>`,
    );
};

// 아바타도 사람 아이콘을 그리면 촌스럽다. 흐린 색면으로 둔다.
export const avatar = (a, b) =>
    svgUri(
        `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'>` +
            `<defs><linearGradient id='a' x1='0' y1='0' x2='0.6' y2='1'>` +
            `<stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/>` +
            `</linearGradient></defs>` +
            `<rect width='48' height='48' fill='url(#a)'/>` +
            `<ellipse cx='30' cy='16' rx='17' ry='13' fill='${a}' opacity='0.55'/>` +
            `</svg>`,
    );

export const samples = [
    { postId: 1, title: '안개 낀 새벽의 남산', writer: '김레오', days: 0, likeCount: 128, commentCount: 24,
      w: 1500, h: 1000, sky: '#9aa7b4', mid: '#c3ccd3', earth: '#e2e6e6', seed: 3,
      tone: ['#7c8b99', '#aab4bd'] },
    { postId: 2, title: '해질 무렵 을지로', writer: '박서준', days: 1, likeCount: 47, commentCount: 8,
      w: 900, h: 1200, sky: '#d99b57', mid: '#a45f38', earth: '#4a2a22', seed: 11,
      tone: ['#b0703f', '#d8a26a'] },
    { postId: 3, title: '비 온 다음 날 아침', writer: '이하늘', days: 2, likeCount: 62, commentCount: 11,
      w: 1000, h: 1000, sky: '#7d9a8e', mid: '#a9bdb2', earth: '#dfe5e0', seed: 7,
      tone: ['#5f7d71', '#93aa9d'] },
    { postId: 4, title: '첫눈', writer: '정민서', days: 3, likeCount: 210, commentCount: 39,
      w: 1400, h: 900, sky: '#b9c4d1', mid: '#dde3e9', earth: '#f0f2f3', seed: 19,
      tone: ['#6f7a88', '#a3adb8'] },
    { postId: 5, title: '현상소에 맡긴 필름 두 롤', writer: '최유진', days: 4, likeCount: 5, commentCount: 2,
      w: 0, h: 0, seed: 0, tone: ['#7a6a8c', '#a695b5'],
      content: '오늘은 사진을 못 찍었다. 대신 필름 두 롤을 현상소에 맡기고 왔다. 목요일에 나온다고 한다. 스캔본이 나오면 여기 올릴 예정.' },
    { postId: 6, title: '한강 다리 아래', writer: '윤도현', days: 5, likeCount: 88, commentCount: 15,
      w: 1000, h: 1250, sky: '#39516b', mid: '#5d7691', earth: '#93a7ba', seed: 23,
      tone: ['#3c5570', '#71879e'] },
    { postId: 7, title: '골목 끝의 낡은 간판', writer: '한지우', days: 7, likeCount: 33, commentCount: 6,
      w: 1200, h: 800, sky: '#c9a878', mid: '#9c7c56', earth: '#5b4634', seed: 31,
      tone: ['#8a6c4b', '#bda078'] },
];
