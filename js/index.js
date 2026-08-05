import BoardItem from '../component/board/boardItem.js';
import Dialog from '../component/dialog/dialog.js';
import Header from '../component/header/header.js';
import {
    authCheck,
    escapeHtml,
    padTo2Digits,
    prependChild,
    resolveImageUrl,
} from '../utils/function.js';
import { getPosts, searchPosts } from '../api/indexRequest.js';

const DEFAULT_PROFILE_IMAGE = '/public/profile_default.svg';
const HTTP_NOT_AUTHORIZED = 401;
const SCROLL_THRESHOLD = 0.88;
const ITEMS_PER_LOAD = 12;
const DEFAULT_SORT = 'recent';
const COVER_LEAD_LENGTH = 84;
const RED_PANEL_SIZE = 3;

let currentKeyword = '';
let currentSort = DEFAULT_SORT;
let cursor = 0;
let isEnd = false;
let isProcessing = false;

// 표지가 목록의 첫 글을 가져가므로, 일련번호를 위해 전체 순서를 들고 있어야 한다.
let loadedPosts = [];
let isCoverTaken = false;

const isSearching = () => currentKeyword.trim().length > 0;

const frameNo = index => `No.${String(index + 1).padStart(3, '0')}`;

const shortDate = value => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${padTo2Digits(date.getMonth() + 1)}.${padTo2Digits(date.getDate())}`;
};

const lead = (value, maxLength = COVER_LEAD_LENGTH) => {
    const text = String(value ?? '')
        .replace(/\s*\n+\s*/g, ' ')
        .trim();
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trim()}…`;
};

const toBoardItemInput = post => ({
    postId: post.post_id,
    date: post.created_at,
    title: post.title,
    content: post.content,
    imageUrl: post.image_url,
    writer: post.author ? post.author.nickname : null,
    commentCount: post.comment_count,
    likeCount: post.like_count,
});

const updateSortVisibility = () => {
    const searching = isSearching();

    const sortRow = document.querySelector('#searchSortRow');
    if (sortRow) {
        sortRow.classList.toggle('isHidden', !searching);
        sortRow.setAttribute('aria-hidden', String(!searching));
    }

    // 검색 중에는 표지를 접는다. 검색 결과에는 '오늘의 한 장'이 없다.
    const wrap = document.querySelector('.wrap');
    if (wrap) wrap.classList.toggle('isSearching', searching);
};

/* ---- 표지 ---- */

const setCover = (post, index) => {
    const cover = document.querySelector('.cover');
    if (!cover || !post) return;

    const href = `/html/board.html?id=${post.post_id}`;
    const writer = post.author ? post.author.nickname : '';
    const photoUrl = resolveImageUrl(post.image_url, null);

    cover.querySelector('.coverRail.isLeft').textContent = writer
        ? `Photography by ${writer}`
        : 'Leo Photos';
    cover.querySelector('.coverRail.isRight').textContent =
        `${frameNo(index)} — 오늘의 한 장`;
    cover.querySelector('.coverKicker .isMuted').textContent = shortDate(post.created_at);

    const photoLink = cover.querySelector('.coverPhoto');
    if (photoUrl) {
        photoLink.href = href;
        photoLink.querySelector('.photo').src = photoUrl;
        photoLink.querySelector('.photo').alt = post.title || '';
        photoLink.querySelector('.coverPhotoInset').src = photoUrl;
        photoLink.classList.remove('isHidden');
    } else {
        // 사진이 없으면 빈 액자를 걸지 않는다
        photoLink.classList.add('isHidden');
    }

    const title = cover.querySelector('.coverTitle');
    title.textContent = post.title || '';
    title.href = href;

    cover.querySelector('.coverLead p').textContent = lead(post.content);
    cover.querySelector('.coverMeta .isName').textContent = writer;
    cover.querySelector('.coverLikes').textContent = `♡ ${post.like_count ?? 0}`;
    cover.querySelector('.coverComments').textContent = `댓글 ${post.comment_count ?? 0}`;

    cover.classList.remove('isHidden');
};

/* ---- 붉은 패널: 좋아요 상위 ---- */

const setRedPanel = () => {
    const panel = document.querySelector('.redPanel');
    if (!panel) return;

    const grid = panel.querySelector('.redPanelGrid');

    if (isSearching()) {
        panel.classList.add('isHidden');
        return;
    }

    const top = loadedPosts
        .filter(post => post.image_url)
        .slice()
        .sort((a, b) => (b.like_count ?? 0) - (a.like_count ?? 0))
        .slice(0, RED_PANEL_SIZE);

    if (top.length < RED_PANEL_SIZE) {
        panel.classList.add('isHidden');
        return;
    }

    panel.querySelector('.redPanelCount').textContent = `${loadedPosts.length} frames`;
    grid.innerHTML = top
        .map(
            post => `
        <a href="/html/board.html?id=${post.post_id}">
            <img class="photo" src="${resolveImageUrl(post.image_url)}" alt="${escapeHtml(post.title)}" loading="lazy" />
            <h3>${escapeHtml(post.title)}</h3>
            <div class="meta">${escapeHtml(post.author ? post.author.nickname : '')} · ♡ ${post.like_count ?? 0}</div>
        </a>`,
        )
        .join('');

    panel.classList.remove('isHidden');
};

/* ---- 그리드 ---- */

const setBoardItem = posts => {
    const boardList = document.querySelector('.boardList');
    if (!boardList || !posts) return;

    const startIndex = loadedPosts.length;
    loadedPosts = loadedPosts.concat(posts);

    let entries = posts.map((post, offset) => ({ post, index: startIndex + offset }));

    if (!isSearching() && !isCoverTaken && entries.length) {
        setCover(entries[0].post, entries[0].index);
        isCoverTaken = true;
        entries = entries.slice(1);
    }

    boardList.innerHTML += entries
        .map(({ post, index }) => BoardItem(toBoardItemInput(post), index))
        .join('');

    setRedPanel();
};

// 빈 화면은 다음 행동으로의 초대. 검색 결과 없음과 아직 아무것도 없음은 다른 상황이다.
const setEmptyState = () => {
    const boardList = document.querySelector('.boardList');
    if (!boardList) return;

    const keyword = currentKeyword.trim();

    boardList.innerHTML = keyword
        ? `
        <div class="emptyState">
            <p>'${escapeHtml(keyword)}'에 해당하는<br />사진이 없습니다</p>
        </div>
    `
        : `
        <div class="emptyState">
            <p>아직 올라온<br />사진이 없습니다</p>
            <a href="/html/board-write.html">첫 사진 올리기 →</a>
        </div>
    `;
};

// 실패는 사과가 아니라 안내. 무엇이 안 됐고 무엇을 하면 되는지 말한다.
const setErrorState = () => {
    const boardList = document.querySelector('.boardList');
    if (!boardList) return;

    boardList.innerHTML = `
        <div class="emptyState">
            <p>사진을 불러오지<br />못했습니다</p>
            <button type="button" id="retryLoad">다시 시도 →</button>
        </div>
    `;

    const retryButton = document.querySelector('#retryLoad');
    if (retryButton) {
        retryButton.addEventListener('click', () => loadBoardItems({ reset: true }));
    }
};

const resetBoardList = () => {
    const boardList = document.querySelector('.boardList');
    if (boardList) boardList.innerHTML = '';

    loadedPosts = [];
    isCoverTaken = false;

    const cover = document.querySelector('.cover');
    if (cover) cover.classList.add('isHidden');

    const panel = document.querySelector('.redPanel');
    if (panel) panel.classList.add('isHidden');
};

const getBoardItem = async (cursorValue = 0, sizeValue = ITEMS_PER_LOAD) => {
    const result =
        currentKeyword.trim() === ''
            ? await getPosts(cursorValue, sizeValue)
            : await searchPosts(currentKeyword, cursorValue, sizeValue, currentSort);
    if (!result.ok) {
        throw new Error('Failed to load post list.');
    }
    return result.data;
};

const loadBoardItems = async ({ reset = false } = {}) => {
    if (isProcessing || (!reset && isEnd)) return;
    isProcessing = true;

    try {
        if (reset) {
            cursor = 0;
            isEnd = false;
            resetBoardList();
        }

        const pageData = await getBoardItem(cursor, ITEMS_PER_LOAD);
        const posts = pageData.posts;
        const pagination = pageData.pagination;

        if (!posts || posts.length === 0) {
            isEnd = true;
            if (reset) setEmptyState();
            return;
        }

        setBoardItem(posts);

        cursor = pagination.next_cursor;
        isEnd = !pagination.has_next;
    } catch (error) {
        console.error('Error fetching items:', error);
        if (reset) setErrorState();
        isEnd = true;
    } finally {
        isProcessing = false;
        updateMoreVisibility();
    }
};

// 라벨은 라벨의 일만 한다. 더 불러올 것이 없으면 '더 보기'는 사라진다.
const updateMoreVisibility = () => {
    const moreButton = document.querySelector('#feedMore');
    if (moreButton) moreButton.classList.toggle('isHidden', isEnd);
};

const addMoreEvent = () => {
    const moreButton = document.querySelector('#feedMore');
    if (moreButton) moreButton.addEventListener('click', () => loadBoardItems());
};

const addSearchEvent = () => {
    const searchInput = document.querySelector('#searchInput');
    const searchButton = document.querySelector('.searchButton');
    if (!searchInput || !searchButton) return;

    const runSearch = async () => {
        const trimmedKeyword = searchInput.value.trim();
        if (trimmedKeyword.length > 0 && trimmedKeyword.length < 2) {
            Dialog('검색 실패', '검색어는 2글자 이상 입력해주세요.');
            return;
        }
        currentKeyword = trimmedKeyword;
        updateSortVisibility();
        await loadBoardItems({ reset: true });
    };

    searchButton.addEventListener('click', runSearch);
    searchInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            runSearch();
        }
    });
};

const addSortEvent = () => {
    const sortSelect = document.querySelector('#searchSortSelect');
    if (!sortSelect) return;
    sortSelect.value = currentSort;

    sortSelect.addEventListener('change', async () => {
        currentSort = sortSelect.value || DEFAULT_SORT;
        if (!isSearching()) return;
        await loadBoardItems({ reset: true });
    });
};

const addInfinityScrollEvent = () => {
    window.addEventListener('scroll', async () => {
        const hasScrolledToThreshold =
            window.scrollY + window.innerHeight >=
            document.documentElement.scrollHeight * SCROLL_THRESHOLD;
        if (hasScrolledToThreshold) {
            loadBoardItems();
        }
    });
};

// 헤더는 지면(.wrap) 안쪽 맨 위에 놓인다. 표지의 라벨 줄이라 고정하지 않는다.
const mountHeader = profileImage => {
    const host = document.querySelector('.wrap') || document.body;
    prependChild(host, Header(profileImage));
};

const init = async () => {
    try {
        const response = await authCheck();
        const data = await response.json();
        if (response.status === HTTP_NOT_AUTHORIZED) {
            window.location.href = '/html/login.html';
            return;
        }

        mountHeader(
            resolveImageUrl(data.data.profile_image_url, DEFAULT_PROFILE_IMAGE),
        );

        updateSortVisibility();
        await loadBoardItems({ reset: true });

        addSearchEvent();
        addSortEvent();
        addMoreEvent();
        addInfinityScrollEvent();
    } catch (error) {
        console.error('Initialization failed:', error);
        // 초기화가 실패해도 빈 화면으로 두지 않는다. 무엇이 잘못됐는지 보여준다.
        if (!document.querySelector('header')) mountHeader(null);
        setErrorState();
    }
};

init();
