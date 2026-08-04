import BoardItem from '../component/board/boardItem.js';
import Dialog from '../component/dialog/dialog.js';
import Header from '../component/header/header.js';
import {
    authCheck,
    escapeHtml,
    prependChild,
    resolveImageUrl,
} from '../utils/function.js';
import { getPosts, searchPosts } from '../api/indexRequest.js';

const DEFAULT_PROFILE_IMAGE = '/public/profile_default.svg';
const HTTP_NOT_AUTHORIZED = 401;
const SCROLL_THRESHOLD = 0.88;
const ITEMS_PER_LOAD = 12;
const DEFAULT_SORT = 'recent';
let currentKeyword = '';
let currentSort = DEFAULT_SORT;
let cursor = 0;
let isEnd = false;
let isProcessing = false;

const updateSortVisibility = () => {
    const isSearching = currentKeyword.trim().length > 0;

    const sortRow = document.querySelector('#searchSortRow');
    if (sortRow) {
        sortRow.classList.toggle('isHidden', !isSearching);
        sortRow.setAttribute('aria-hidden', String(!isSearching));
    }

    // 검색 결과의 첫 항목은 대표작이 아니라 그냥 첫 번째 결과다.
    // 전폭 리드 편집은 피드에서만 적용한다.
    const boardList = document.querySelector('.boardList');
    if (boardList) boardList.classList.toggle('isSearching', isSearching);
};

const getBoardItem = async (cursorValue = 0, sizeValue = ITEMS_PER_LOAD) => {
    const result =
        currentKeyword.trim() === ''
            ? await getPosts(cursorValue, sizeValue)
            : await searchPosts(
                  currentKeyword,
                  cursorValue,
                  sizeValue,
                  currentSort,
              );
    if (!result.ok) {
        throw new Error('Failed to load post list.');
    }
    return result.data;
};

/*
 * 상세 화면의 우측 단(같은 작가의 사진 · 이전/다음)이 쓰는 목록 문맥.
 * 피드가 이미 받아 둔 데이터라 추가 API 호출 없이 그대로 넘긴다.
 */
const FEED_CONTEXT_KEY = 'leoPhotos.feedContext';
let loadedPosts = [];

const saveFeedContext = () => {
    try {
        sessionStorage.setItem(
            FEED_CONTEXT_KEY,
            JSON.stringify({ keyword: currentKeyword, sort: currentSort, posts: loadedPosts }),
        );
    } catch (error) {
        // 저장 공간이 없어도 피드 자체는 계속 동작해야 한다.
        console.warn('Feed context was not saved:', error);
    }
};

const setBoardItem = posts => {
    const boardList = document.querySelector('.boardList');
    if (!boardList || !posts) return;

    // 일련번호는 목록 전체 기준이므로 이미 그려진 개수에서 이어 붙인다.
    const startIndex = boardList.querySelectorAll('a.printLink').length;

    const itemsHtml = posts
        .map((post, offset) =>
            BoardItem(
                {
                    postId: post.post_id,
                    date: post.created_at,
                    title: post.title,
                    content: post.content,
                    imageUrl: post.image_url,
                    viewCount: post.view_count,
                    profileImageUrl: post.author ? post.author.profile_image_url : null,
                    writer: post.author ? post.author.nickname : null,
                    commentCount: post.comment_count,
                    likeCount: post.like_count,
                },
                startIndex + offset,
            ),
        )
        .join('');

    boardList.innerHTML += itemsHtml;

    loadedPosts = loadedPosts.concat(
        posts.map(post => ({
            postId: post.post_id,
            title: post.title,
            imageUrl: post.image_url,
            writer: post.author ? post.author.nickname : null,
        })),
    );
    saveFeedContext();
};

// 빈 화면은 다음 행동으로의 초대. 검색 결과 없음과 아직 아무것도 없음은 다른 상황이다.
const setEmptyState = () => {
    const boardList = document.querySelector('.boardList');
    if (!boardList) return;

    const keyword = currentKeyword.trim();

    boardList.innerHTML = keyword
        ? `
        <div class="emptyState">
            <p>'${escapeHtml(keyword)}'에 해당하는 사진이 없습니다.<br />다른 검색어로 찾아보세요.</p>
        </div>
    `
        : `
        <div class="emptyState">
            <p>아직 올라온 사진이 없습니다.</p>
            <a href="/html/board-write.html">첫 사진 올리기</a>
        </div>
    `;
};

// 실패는 사과가 아니라 안내. 무엇이 안 됐고 무엇을 하면 되는지 말한다.
const setErrorState = () => {
    const boardList = document.querySelector('.boardList');
    if (!boardList) return;

    boardList.innerHTML = `
        <div class="emptyState">
            <p>사진을 불러오지 못했습니다.<br />네트워크 연결을 확인한 뒤 다시 시도해주세요.</p>
            <button type="button" id="retryLoad">다시 시도</button>
        </div>
    `;

    const retryButton = document.querySelector('#retryLoad');
    if (retryButton) {
        retryButton.addEventListener('click', () =>
            loadBoardItems({ reset: true }),
        );
    }
};

const resetBoardList = () => {
    const boardList = document.querySelector('.boardList');
    if (boardList) {
        boardList.innerHTML = '';
    }
};

const loadBoardItems = async ({ reset = false } = {}) => {
    if (isProcessing || (!reset && isEnd)) return;
    isProcessing = true;

    try {
        if (reset) {
            cursor = 0;
            isEnd = false;
            loadedPosts = [];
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
    if (!moreButton) return;
    moreButton.addEventListener('click', () => loadBoardItems());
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
        if (currentKeyword.trim().length === 0) return;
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

const init = async () => {
    try {
        const response = await authCheck();
        const data = await response.json();
        if (response.status === HTTP_NOT_AUTHORIZED) {
            window.location.href = '/html/login.html';
            return;
        }

        const profileImageUrl = resolveImageUrl(
            data.data.profile_image_url,
            DEFAULT_PROFILE_IMAGE,
        );

        prependChild(document.body, Header(profileImageUrl));

        updateSortVisibility();
        await loadBoardItems({ reset: true });

        addSearchEvent();
        addSortEvent();
        addMoreEvent();
        addInfinityScrollEvent();
    } catch (error) {
        console.error('Initialization failed:', error);
        // 초기화가 실패해도 빈 화면으로 두지 않는다. 무엇이 잘못됐는지 보여준다.
        if (!document.querySelector('header')) {
            prependChild(document.body, Header());
        }
        setErrorState();
    }
};

init();
