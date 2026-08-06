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
const RED_PANEL_DAYS = 7;
// 처음 두 페이지는 사용자가 '더 볼지'를 직접 고르게 하고, 그 뒤부터 자동으로 잇는다.
const MANUAL_PAGES = 2;
const ITEMS_PER_LOAD = 12;
const DEFAULT_SORT = 'recent';
const COVER_LEAD_LENGTH = 84;
const RED_PANEL_SIZE = 3;
// 이보다 글이 적으면 표지가 곧 목록 전체다. 표지를 내용 높이에 맞춰 줄인다.
const SPARSE_LIMIT = 4;

let currentKeyword = '';
let currentSort = DEFAULT_SORT;
let cursor = 0;
let isEnd = false;
let isProcessing = false;

// 표지가 목록의 첫 글을 가져가므로, 일련번호를 위해 전체 순서를 들고 있어야 한다.
let loadedPosts = [];
let isCoverTaken = false;
let pagesLoaded = 0;
let autoObserver = null;

const isSearching = () => currentKeyword.trim().length > 0;

/*
 * 검색은 주소에 남는다.
 * 남기지 않으면 히스토리에 항목이 생기지 않아, 검색 결과에서 '뒤로'가
 * 검색 취소가 아니라 이 페이지를 떠나는 동작이 된다(직전 문서가 로그인이면 거기로 빠진다).
 * 덤으로 새로고침·공유에도 검색 상태가 유지된다.
 */
const readStateFromUrl = () => {
    const params = new URLSearchParams(location.search);
    currentKeyword = (params.get('keyword') || '').trim();
    currentSort = params.get('sort') || DEFAULT_SORT;
};

const writeStateToUrl = ({ replace = false } = {}) => {
    const params = new URLSearchParams();
    if (isSearching()) {
        params.set('keyword', currentKeyword.trim());
        if (currentSort !== DEFAULT_SORT) params.set('sort', currentSort);
    }
    const query = params.toString();
    const url = query ? `${location.pathname}?${query}` : location.pathname;
    history[replace ? 'replaceState' : 'pushState']({ keyword: currentKeyword }, '', url);
};

// 주소가 바뀌었을 때 입력칸·정렬을 그 상태로 되돌린다
const syncControlsFromState = () => {
    const searchInput = document.querySelector('.searchInput');
    if (searchInput) searchInput.value = currentKeyword;

    const sortSelect = document.querySelector('#searchSortSelect');
    if (sortSelect) sortSelect.value = currentSort;
};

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

const updateSearchStatus = () => {
    const searching = isSearching();

    // 검색 중에는 표지를 접는다. 검색 결과에는 '오늘의 한 장'이 없다.
    // 지면이 .wrap 두 덩이로 나뉘어 있어 공통 조상인 body 에 표시를 건다.
    document.body.classList.toggle('isSearching', searching);

    // 정렬은 검색 결과에만 적용되므로, 검색 중이 아니면 감춘다.
    const sortField = document.querySelector('.sortField');
    if (sortField) sortField.classList.toggle('isHidden', !searching);

    const status = document.querySelector('.searchStatus');
    if (!status) return;

    status.classList.toggle('isHidden', !searching);
    if (searching) {
        status.querySelector('.keyword').textContent = `“${currentKeyword.trim()}”`;
        status.querySelector('.resultCount').textContent = `결과 ${loadedPosts.length}`;
    }
};

const clearSearch = async () => {
    currentKeyword = '';
    writeStateToUrl();
    syncControlsFromState();
    updateSearchStatus();
    await loadBoardItems({ reset: true });
};

/* ---- 표지 ---- */

/*
 * 튀어나온 정사각 조각은 세로 사진에만 붙인다 — 가로 사진에 붙으면 붕 떠 보인다.
 * 원본 크기는 이미지가 로드돼야 알 수 있으므로, 캐시로 이미 끝난 경우와 나눠 본다.
 */
const markPortrait = (photoLink, image) => {
    const sync = () => {
        photoLink.classList.toggle(
            'isPortrait',
            image.naturalWidth > 0 && image.naturalWidth < image.naturalHeight,
        );
    };

    photoLink.classList.remove('isPortrait');
    if (image.complete) sync();
    else image.addEventListener('load', sync, { once: true });
};

/*
 * 글이 적으면 표지 아래로 빈 지면이 길게 남아 '덜 만든 화면'처럼 보인다.
 * 더 불러올 글이 없다고 확정된 뒤에만 판단한다.
 * (isSearching 과 마찬가지로 지면이 .wrap 두 덩이라 공통 조상인 body 에 건다)
 */
const updateSparse = () => {
    document.body.classList.toggle(
        'isSparse',
        !isSearching() && isEnd && loadedPosts.length < SPARSE_LIMIT,
    );
};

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
        const photo = photoLink.querySelector('.photo');
        photoLink.href = href;
        photo.src = photoUrl;
        photo.alt = post.title || '';
        photoLink.querySelector('.coverPhotoInset').src = photoUrl;
        markPortrait(photoLink, photo);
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

    const byLikes = list =>
        list.slice().sort((a, b) => (b.like_count ?? 0) - (a.like_count ?? 0));

    const withPhoto = loadedPosts.filter(post => post.image_url);
    const since = Date.now() - RED_PANEL_DAYS * 24 * 60 * 60 * 1000;
    const recent = withPhoto.filter(post => new Date(post.created_at).getTime() >= since);

    // 최근 7일 안에서 고르되, 그 안에 좋아요가 없으면 전체 기간으로 물러난다
    const pool = byLikes(recent).some(post => (post.like_count ?? 0) > 0)
        ? recent
        : withPhoto;
    const top = byLikes(pool).slice(0, RED_PANEL_SIZE);

    if (top.length < RED_PANEL_SIZE) {
        panel.classList.add('isHidden');
        return;
    }

    panel.querySelector('.redPanelRange').textContent =
        pool === recent ? '최근 7일' : '전체 기간';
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

/*
 * 상태 블록 — 비어 있음은 권유(붉은 표제 + 붉은 버튼),
 * 오류는 통보(검은 표제 + 테두리 버튼). 톤이 섞이면 안 된다.
 */
const renderState = ({ tone, label, headline, note, action }) => {
    const boardList = document.querySelector('.boardList');
    if (!boardList) return;

    boardList.innerHTML = `
        <div class="stateBlock ${tone}">
            <span class="label">${escapeHtml(label)}</span>
            <p class="headline">${escapeHtml(headline)}</p>
            ${note ? `<p class="stateNote">${escapeHtml(note)}</p>` : ''}
            ${action ? action : ''}
        </div>
    `;
};

const setEmptyState = () => {
    const keyword = currentKeyword.trim();

    if (keyword) {
        renderState({
            tone: 'isEmpty',
            label: 'No result',
            headline: `“${keyword}”에 맞는 사진이 없어요`,
            action: '<button type="button" class="btnGhost" id="clearSearch">전체 보기</button>',
        });
        const clear = document.querySelector('#clearSearch');
        if (clear) clear.addEventListener('click', clearSearch);
        return;
    }

    renderState({
        tone: 'isEmpty',
        label: 'Empty',
        headline: '아직 올라온 사진이 없어요',
        action: '<a class="btnPrimary" href="/html/board-write.html">첫 사진 올리기 →</a>',
    });
};

const setErrorState = () => {
    renderState({
        tone: 'isError',
        label: 'Error 500',
        headline: '사진을 불러오지 못했습니다',
        note: '잠시 후 다시 시도해 주세요.',
        action: '<button type="button" class="btnGhost" id="retryLoad">다시 시도</button>',
    });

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
            pagesLoaded = 0;
            stopAutoLoad();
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
        pagesLoaded += 1;

        cursor = pagination.next_cursor;
        isEnd = !pagination.has_next;
    } catch (error) {
        console.error('Error fetching items:', error);
        if (reset) setErrorState();
        isEnd = true;
    } finally {
        isProcessing = false;
        updateMoreVisibility();
        updateSearchStatus();
        updateSparse();
    }
};

/*
 * 페이징은 혼합이다.
 *  1~2페이지 : 버튼으로 넘긴다 — 더 볼지를 한 번은 사용자가 고르게.
 *  3페이지~  : isAuto 가 붙어 버튼이 사라지고 관찰자가 이어붙인다.
 *  끝        : isDone 으로 요소를 걷고 푸터에 마침표를 찍는다.
 */
const stopAutoLoad = () => {
    if (autoObserver) {
        autoObserver.disconnect();
        autoObserver = null;
    }
};

const startAutoLoad = () => {
    const loadMore = document.querySelector('.loadMore');
    if (!loadMore || autoObserver || typeof IntersectionObserver === 'undefined') return;

    autoObserver = new IntersectionObserver(
        entries => {
            if (entries.some(entry => entry.isIntersecting)) loadBoardItems();
        },
        { rootMargin: '400px 0px' },
    );
    autoObserver.observe(loadMore);
};

const updateMoreVisibility = () => {
    const loadMore = document.querySelector('.loadMore');
    const footEnd = document.querySelector('.feedEnd');
    if (!loadMore) return;

    if (isEnd) {
        stopAutoLoad();
        loadMore.classList.add('isDone');
        loadMore.classList.remove('isAuto');
        if (footEnd) footEnd.textContent = pagesLoaded ? 'Vol. 1 · 끝' : '';
        return;
    }

    loadMore.classList.remove('isDone');
    if (footEnd) footEnd.textContent = '';

    const isAuto = pagesLoaded >= MANUAL_PAGES;
    loadMore.classList.toggle('isAuto', isAuto);

    const note = loadMore.querySelector('.loadMoreNote');
    if (note) {
        note.textContent = isAuto ? '' : `Page ${pagesLoaded} / ${MANUAL_PAGES}`;
    }

    if (isAuto) startAutoLoad();
    else stopAutoLoad();
};

const addMoreEvent = () => {
    const moreButton = document.querySelector('.loadMoreBtn');
    if (moreButton) moreButton.addEventListener('click', () => loadBoardItems());
};

// 뒤로/앞으로 누르면 그 시점의 검색 상태로 되돌린다.
const addHistoryEvent = () => {
    window.addEventListener('popstate', async () => {
        readStateFromUrl();
        syncControlsFromState();
        await loadBoardItems({ reset: true });
    });
};

const addSearchEvent = () => {
    const searchInput = document.querySelector('.searchInput');
    const searchSubmit = document.querySelector('.searchSubmit');
    const searchClear = document.querySelector('.searchClear');
    if (!searchInput || !searchSubmit) return;

    const runSearch = async () => {
        const trimmedKeyword = searchInput.value.trim();
        if (trimmedKeyword.length > 0 && trimmedKeyword.length < 2) {
            Dialog('검색어가 짧습니다', '두 글자 이상 입력해 주세요.');
            return;
        }
        if (trimmedKeyword === currentKeyword) return;
        currentKeyword = trimmedKeyword;
        writeStateToUrl();
        await loadBoardItems({ reset: true });
    };

    searchSubmit.addEventListener('click', runSearch);
    searchInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            runSearch();
        }
    });
    if (searchClear) searchClear.addEventListener('click', clearSearch);
};

const addSortEvent = () => {
    const sortSelect = document.querySelector('#searchSortSelect');
    if (!sortSelect) return;
    sortSelect.value = currentSort;

    sortSelect.addEventListener('change', async () => {
        currentSort = sortSelect.value || DEFAULT_SORT;
        if (!isSearching()) return;
        writeStateToUrl({ replace: true });
        await loadBoardItems({ reset: true });
    });
};

// 헤더는 지면 컨테이너 바깥에 둔다. 안에 두면 그 컨테이너를 벗어나는 순간 붙기를 멈춘다.
const mountHeader = profileImage => {
    prependChild(document.body, Header(profileImage));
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

        readStateFromUrl();
        syncControlsFromState();
        writeStateToUrl({ replace: true });
        updateSearchStatus();
        await loadBoardItems({ reset: true });

        addSearchEvent();
        addSortEvent();
        addMoreEvent();
        addHistoryEvent();
    } catch (error) {
        console.error('Initialization failed:', error);
        // 초기화가 실패해도 빈 화면으로 두지 않는다. 무엇이 잘못됐는지 보여준다.
        if (!document.querySelector('header')) mountHeader(null);
        setErrorState();
    }
};

init();
