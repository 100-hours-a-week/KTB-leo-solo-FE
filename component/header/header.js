import { getServerUrl, padTo2Digits } from '../../utils/function.js';

const BOARD_LIST_PATH = '/html/index.html';
const WRITE_PATH = '/html/board-write.html';

// 현재 보고 있는 페이지가 게시글 목록(메인) 페이지인지 확인
const isBoardListPage = () => {
    const path = location.pathname.replace(/\/+$/, '') || '/';
    return path === '/' || path === BOARD_LIST_PATH;
};

const today = () => {
    const now = new Date();
    return `${now.getFullYear()}.${padTo2Digits(now.getMonth() + 1)}.${padTo2Digits(now.getDate())}`;
};

/*
 * 좌측 단. 피드에서는 오늘 날짜, 그 밖에서는 목록으로 돌아가는 활자.
 * 비로그인 상태에서는 목록이 인증에 막혀 되돌아오므로 비워 둔다.
 */
const headerLeft = canGoToList => {
    const wrap = document.createElement('div');
    wrap.classList.add('headerLeft');

    if (isBoardListPage()) {
        wrap.textContent = today();
        return wrap;
    }

    if (canGoToList) {
        const link = document.createElement('a');
        link.classList.add('toList');
        link.href = BOARD_LIST_PATH;
        link.textContent = '← Index';
        link.setAttribute('aria-label', '게시글 목록으로 이동');
        wrap.appendChild(link);
    }

    return wrap;
};

// 워드마크. 목록 페이지에서는 현재 위치라서 링크가 아닌 표식으로 둔다.
const wordmark = canGoToList => {
    const onList = isBoardListPage();
    const isLink = canGoToList && !onList;
    const element = document.createElement(isLink ? 'a' : 'span');

    element.classList.add('wordmark');
    element.textContent = 'LEO PHOTOS';

    if (isLink) {
        element.href = BOARD_LIST_PATH;
    } else if (onList) {
        element.setAttribute('aria-current', 'page');
    }

    return element;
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

    wrap.appendChild(modifyInfoLink);
    wrap.appendChild(modifyPasswordLink);
    wrap.appendChild(logoutLink);

    return wrap;
};

// 우측 단. 사진 올리기와 내 프로필.
const headerRight = profileImage => {
    const wrap = document.createElement('div');
    wrap.classList.add('profile');

    const writeLink = document.createElement('a');
    writeLink.classList.add('headerWrite');
    writeLink.href = WRITE_PATH;
    writeLink.textContent = '사진 올리기';

    const profileElement = document.createElement('img');
    profileElement.classList.add('profile');
    profileElement.loading = 'eager';
    profileElement.alt = '내 프로필';
    profileElement.src = profileImage;

    const drop = headerDropdownMenu();
    drop.classList.add('none');

    profileElement.addEventListener('click', e => {
        drop.classList.toggle('none');
        e.stopPropagation();
    });

    wrap.appendChild(writeLink);
    wrap.appendChild(profileElement);
    wrap.appendChild(drop);

    return wrap;
};

/*
 * 매거진 판본 헤더는 3분할이다.
 * 좌: 날짜 또는 ← Index / 중앙: 워드마크 / 우: 사진 올리기 + 프로필.
 * 현재 위치를 알리는 표제는 쓰지 않는다. 각 페이지가 스스로 제목을 갖는다.
 */
const Header = (profileImage = null) => {
    const isLoggedIn = Boolean(profileImage);
    const headerElement = document.createElement('header');

    headerElement.appendChild(headerLeft(isLoggedIn));
    headerElement.appendChild(wordmark(isLoggedIn));
    if (isLoggedIn) headerElement.appendChild(headerRight(profileImage));

    return headerElement;
};

window.addEventListener('click', () => {
    const dropMenu = document.querySelector('.drop');
    if (dropMenu && !dropMenu.classList.contains('none')) {
        dropMenu.classList.add('none');
    }
});

export default Header;
