import { getServerUrl } from '../../utils/function.js';

const BOARD_LIST_PATH = '/html/index.html';

// 현재 보고 있는 페이지가 게시글 목록(메인) 페이지인지 확인
const isBoardListPage = () => {
    const path = location.pathname.replace(/\/+$/, '') || '/';
    return path === '/' || path === BOARD_LIST_PATH;
};

// 워드마크. 목록 페이지에서는 현재 위치라서, 비로그인 상태에서는 목록이
// 인증에 막혀 되돌아오게 되므로, 둘 다 링크가 아닌 표식으로 둔다.
const wordmark = (canGoToList = false) => {
    const onList = isBoardListPage();
    const isLink = canGoToList && !onList;
    const element = document.createElement(isLink ? 'a' : 'span');

    element.classList.add('wordmark');
    element.textContent = 'Leo Photos';

    if (isLink) {
        element.href = BOARD_LIST_PATH;
    } else if (onList) {
        element.setAttribute('aria-current', 'page');
    }

    return element;
};

// 게시글 목록으로 복귀하는 버튼
const boardListButton = () => {
    const link = document.createElement('a');

    link.classList.add('toList');
    link.href = BOARD_LIST_PATH;
    link.title = '게시글 목록';
    link.setAttribute('aria-label', '게시글 목록으로 이동');
    link.innerHTML = `
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
            <rect x="4" y="4" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"></rect>
            <rect x="13" y="4" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"></rect>
            <rect x="4" y="13" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"></rect>
            <rect x="13" y="13" width="7" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"></rect>
        </svg>
        <span>목록</span>`;

    return link;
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

// title : 현재 페이지 이름. 빈 문자열이면 가운데를 비운다.
// leftBtn: 헤더 좌측 기능. 0 : None , 1: back , 2 : index
// rightBtn : 헤더 우측 기능. image 주소값 들어옴
// showListBtn : 게시글 목록 버튼 노출 여부. null 이면 로그인 여부와 현재 경로로 자동 판단
const Header = (
    title,
    leftBtn = 0,
    profileImage = null,
    showListBtn = null,
) => {
    let leftBtnElement;
    let rightBtnElement;
    let headerElement;
    let h1Element;

    const needListBtn =
        showListBtn === null
            ? Boolean(profileImage) && !isBoardListPage()
            : showListBtn;

    if (leftBtn == 1 || leftBtn == 2) {
        leftBtnElement = document.createElement('button');
        leftBtnElement.type = 'button';
        leftBtnElement.classList.add('back');
        leftBtnElement.title = '뒤로';
        leftBtnElement.setAttribute('aria-label', '이전 페이지로');
        leftBtnElement.innerHTML = `
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path>
            </svg>`;
        if (leftBtn == 1) {
            leftBtnElement.addEventListener('click', () => history.back());
        } else {
            leftBtnElement.addEventListener(
                'click',
                () => (location.href = BOARD_LIST_PATH),
            );
        }
    }

    if (profileImage) {
        rightBtnElement = document.createElement('div');
        rightBtnElement.classList.add('profile');

        const profileElement = document.createElement('img');
        profileElement.classList.add('profile');
        profileElement.loading = 'eager';
        profileElement.alt = '내 프로필';
        profileElement.src = profileImage;

        const Drop = headerDropdownMenu();
        Drop.classList.add('none');

        profileElement.addEventListener('click', e => {
            Drop.classList.toggle('none');
            e.stopPropagation();
        });

        rightBtnElement.appendChild(profileElement);
        rightBtnElement.appendChild(Drop);
    }

    headerElement = document.createElement('header');

    const leftAreaElement = document.createElement('div');
    leftAreaElement.classList.add('headerLeft');

    if (leftBtnElement) leftAreaElement.appendChild(leftBtnElement);
    leftAreaElement.appendChild(wordmark(Boolean(profileImage)));
    if (needListBtn) leftAreaElement.appendChild(boardListButton());

    headerElement.appendChild(leftAreaElement);

    // 페이지가 스스로 제목을 갖는 경우가 대부분이라, 가운데는 비워두는 것이 기본.
    if (title) {
        h1Element = document.createElement('h1');
        h1Element.textContent = title;
        headerElement.appendChild(h1Element);
    }

    if (rightBtnElement) headerElement.appendChild(rightBtnElement);

    return headerElement;
};

window.addEventListener('click', () => {
    const dropMenu = document.querySelector('.drop');
    if (dropMenu && !dropMenu.classList.contains('none')) {
        dropMenu.classList.add('none');
    }
});

export default Header;
