import { getServerUrl, padTo2Digits } from '../../utils/function.js';

const BOARD_LIST_PATH = '/html/index.html';
const WRITE_PATH = '/html/board-write.html';

// 현재 보고 있는 페이지가 게시글 목록(표지) 페이지인지 확인
const isBoardListPage = () => {
    const path = location.pathname.replace(/\/+$/, '') || '/';
    return path === '/' || path === BOARD_LIST_PATH;
};

const today = () => {
    const now = new Date();
    return `${now.getFullYear()}.${padTo2Digits(now.getMonth() + 1)}.${padTo2Digits(now.getDate())}`;
};

const headerDropdownMenu = () => {
    const wrap = document.createElement('div');

    const modifyInfoLink = document.createElement('a');
    const modifyPasswordLink = document.createElement('a');
    const logoutLink = document.createElement('a');

    modifyInfoLink.textContent = '회원정보 수정';
    modifyPasswordLink.textContent = '비밀번호 변경';
    logoutLink.textContent = '로그아웃';

    modifyInfoLink.href = '/html/modifyInfo.html';
    modifyPasswordLink.href = '/html/modifyPassword.html';
    logoutLink.addEventListener('click', async () => {
        try {
            await fetch(`${getServerUrl()}/auth`, {
                method: 'DELETE',
                credentials: 'include',
            });
        } finally {
            location.href = '/html/login.html';
        }
    });

    wrap.classList.add('drop');
    wrap.append(modifyInfoLink, modifyPasswordLink, logoutLink);

    return wrap;
};

const headerRight = profileImage => {
    const wrap = document.createElement('span');
    wrap.classList.add('profile');

    const writeLink = document.createElement('a');
    writeLink.href = WRITE_PATH;
    writeLink.textContent = '사진 올리기';

    const avatar = document.createElement('img');
    avatar.loading = 'eager';
    avatar.alt = '프로필';
    avatar.src = profileImage;

    const drop = headerDropdownMenu();
    drop.classList.add('none');

    avatar.addEventListener('click', event => {
        drop.classList.toggle('none');
        event.stopPropagation();
    });

    wrap.append(writeLink, avatar, drop);
    return wrap;
};

// 제자리에서 벗어나 붙는 순간부터 배경을 깐다.
const watchPinned = headerElement => {
    const sync = () => {
        headerElement.classList.toggle('isPinned', window.scrollY > 4);
    };
    window.addEventListener('scroll', sync, { passive: true });
    sync();
};

/*
 * 표지의 라벨 줄.
 * 처음에는 지면 맨 위 제자리에 얹혀 있고, 스크롤해 내려가면 그 자리에 붙어 남는다.
 * 표지 위를 떠다니지는 않되, 무한 스크롤에서 올리기·목록으로 돌아갈 길이 사라지지 않게 한다.
 *
 * 표지(피드) : 서비스명 2줄 · 날짜/도시 2줄 · 사진 올리기 + 프로필
 * 그 밖의 화면 : ← Index · (호출 측이 채우는 중앙 라벨) · 사진 올리기 + 프로필
 *
 * 중앙 라벨은 상세에서 'No.001 / 9' 처럼 나중에야 값이 정해지므로 비워 둔 채 만들고,
 * board.js 가 .headerCenter 를 찾아 채운다.
 */
const Header = (profileImage = null) => {
    const isLoggedIn = Boolean(profileImage);
    const onCover = isBoardListPage();

    const headerElement = document.createElement('header');
    if (!onCover) headerElement.classList.add('isDetail');

    const center = document.createElement('span');
    center.classList.add('headerCenter');

    if (onCover) {
        const left = document.createElement('span');
        left.classList.add('headerLeft');
        left.append(
            document.createTextNode('Leo Photos'),
            document.createElement('br'),
            '사진 커뮤니티',
        );
        headerElement.appendChild(left);

        center.append(
            document.createTextNode(today()),
            document.createElement('br'),
            'Seoul',
        );
    } else if (isLoggedIn) {
        const back = document.createElement('a');
        back.classList.add('toList');
        back.href = BOARD_LIST_PATH;
        back.textContent = '← Index';
        back.setAttribute('aria-label', '게시글 목록으로 이동');
        headerElement.appendChild(back);
    } else {
        // 비로그인 화면에서는 목록이 인증에 막혀 되돌아오므로 표식만 남긴다
        const left = document.createElement('span');
        left.classList.add('headerLeft');
        left.textContent = 'Leo Photos';
        headerElement.appendChild(left);
    }

    headerElement.appendChild(center);
    if (isLoggedIn) headerElement.appendChild(headerRight(profileImage));

    watchPinned(headerElement);

    return headerElement;
};

window.addEventListener('click', () => {
    const dropMenu = document.querySelector('.drop');
    if (dropMenu && !dropMenu.classList.contains('none')) {
        dropMenu.classList.add('none');
    }
});

export default Header;
