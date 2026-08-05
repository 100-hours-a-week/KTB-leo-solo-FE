import CommentItem from '../component/comment/comment.js';
import Dialog from '../component/dialog/dialog.js';
import Header from '../component/header/header.js';
import {
    authCheck,
    prependChild,
    padTo2Digits,
    resolveImageUrl,
} from '../utils/function.js';
import {
    getPost,
    deletePost,
    writeComment,
    getComments,
    togglePostLike,
} from '../api/boardRequest.js';
import { getPosts } from '../api/indexRequest.js';

const DEFAULT_PROFILE_IMAGE = '/public/profile_default.svg';
const MAX_COMMENT_LENGTH = 1000;
const HTTP_NOT_AUTHORIZED = 401;
const HTTP_OK = 200;
// 우측 단(앞뒤 이동·같은 작가)은 목록 순서를 알아야 한다.
// 전용 API 가 없어 기존 목록 API 를 한 번 읽되, 범위를 이만큼으로 묶는다.
const CONTEXT_SIZE = 60;
const ASIDE_MAX = 3;

const formatCount = value => {
    const count = Number(value);
    if (!Number.isFinite(count)) return value ?? '';
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toLocaleString();
};

const frameNo = index => `No.${String(index + 1).padStart(3, '0')}`;

const setLikeButtonState = (button, isLiked) => {
    button.classList.toggle('is-active', isLiked);
    button.setAttribute('aria-pressed', isLiked ? 'true' : 'false');
};

const getQueryString = name => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(name);
};

const getBoardDetail = async postId => {
    const { ok, data } = await getPost(postId);
    if (!ok) return null;
    return data.post;
};

// 사라진 글에 들어온 경우 — 오류는 통보다. 검은 표제에 테두리 버튼.
const setMissingState = () => {
    const inner = document.querySelector('.detailInner');
    if (!inner) return;

    const head = inner.querySelector('.detailHead');
    const panel = inner.querySelector('.detailPanel');
    if (head) head.remove();
    if (panel) panel.remove();

    const block = document.createElement('div');
    block.className = 'stateBlock isError';
    block.innerHTML = `
        <span class="label">Error 404</span>
        <p class="headline">사라진 사진입니다</p>
        <a class="btnGhost" href="/html/index.html">목록으로</a>
    `;
    inner.appendChild(block);
};

/* ---- 표제 · 본문 ---- */

const setBoardDetail = data => {
    document.querySelector('.title').textContent = data.title;

    const date = new Date(data.created_at);
    const stamp = `${date.getFullYear()}.${padTo2Digits(date.getMonth() + 1)}.${padTo2Digits(date.getDate())} ${padTo2Digits(date.getHours())}:${padTo2Digits(date.getMinutes())}`;

    // 크레딧 줄 — 작가 · 시각 · 조회 · 좋아요
    document.querySelector('.creditBar .nickname').textContent = data.author
        ? data.author.nickname
        : '';
    document.querySelector('.creditBar .createdAt').textContent = stamp;
    document.querySelector('.creditBar .viewCount').textContent =
        `조회 ${formatCount(data.view_count)}`;
    document.querySelector('.creditBar .likeCount').textContent =
        `♡ ${formatCount(data.like_count)}`;

    // 사진이 없으면 빈 액자를 걸지 않는다
    const contentImgElement = document.querySelector('.contentImg');
    const fileUrl = data.image_url;
    if (fileUrl) {
        const img = document.createElement('img');
        img.src = resolveImageUrl(fileUrl);
        img.alt = data.title || '게시글 이미지';
        contentImgElement.appendChild(img);
    } else {
        contentImgElement.remove();
    }

    document.querySelector('.content').textContent = data.content;
    document.querySelector('.commentHead .commentCount').textContent =
        `댓글 ${data.comment_count.toLocaleString()}`;

    const likeButtonElement = document.querySelector('.likeButton');
    const likeCountElement = likeButtonElement.querySelector('h3');
    let isLiked = Boolean(data.is_liked);
    let isLikeLoading = false;

    likeCountElement.textContent = formatCount(data.like_count);
    setLikeButtonState(likeButtonElement, isLiked);

    likeButtonElement.addEventListener('click', async () => {
        if (isLikeLoading) return;
        isLikeLoading = true;

        try {
            const { ok, status, data: likeData } = await togglePostLike(data.post_id);

            if (ok) {
                isLiked = likeData.is_liked;
                setLikeButtonState(likeButtonElement, isLiked);
                likeCountElement.textContent = formatCount(likeData.like_count);
                document.querySelector('.creditBar .likeCount').textContent =
                    `♡ ${formatCount(likeData.like_count)}`;
            } else if (status === HTTP_NOT_AUTHORIZED) {
                window.location.href = '/html/login.html';
            } else {
                Dialog('좋아요 실패', '좋아요 처리에 실패하였습니다.');
            }
        } finally {
            isLikeLoading = false;
        }
    });
};

// 공유는 이 주소를 복사하는 것으로 끝난다. 서버가 관여하지 않는다.
const addShareEvent = () => {
    const shareButton = document.querySelector('.shareButton');
    if (!shareButton) return;

    shareButton.addEventListener('click', async () => {
        const url = location.href;
        try {
            await navigator.clipboard.writeText(url);
            const original = shareButton.textContent;
            shareButton.textContent = '주소 복사됨';
            setTimeout(() => {
                shareButton.textContent = original;
            }, 1600);
        } catch (error) {
            Dialog('주소 복사 실패', url);
        }
    });
};

/* ---- 우측 단 ---- */

const asideThumbnail = post => {
    const link = document.createElement('a');
    link.href = `/html/board.html?id=${post.post_id}`;

    const image = document.createElement('img');
    image.src = resolveImageUrl(post.image_url);
    image.alt = '';
    image.loading = 'lazy';

    const title = document.createElement('strong');
    title.textContent = post.title;

    const meta = document.createElement('small');
    meta.textContent = `${post.author ? post.author.nickname : ''} · ♡ ${post.like_count ?? 0}`;

    link.append(image, title, meta);
    return link;
};

const adjacentButton = (post, direction) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = direction === 'prev' ? 'prevPost' : 'nextPost';

    const label = document.createElement('small');
    label.textContent = direction === 'prev' ? '← Prev' : 'Next →';

    const title = document.createElement('strong');
    title.textContent = post.title;

    button.append(label, title);
    button.addEventListener('click', () => {
        location.href = `/html/board.html?id=${post.post_id}`;
    });

    return button;
};

/*
 * 앞뒤 이동과 같은 작가의 사진.
 * 전용 API 가 없어 목록 API 를 최신 CONTEXT_SIZE 개까지만 읽어 계산한다.
 * 그 범위 밖의 오래된 글에서는 단이 접힌다.
 */
const setDetailAside = async data => {
    const aside = document.querySelector('.detailAside');
    if (!aside) return;

    let posts = [];
    try {
        const result = await getPosts(0, CONTEXT_SIZE);
        if (result.ok && result.data && Array.isArray(result.data.posts)) {
            posts = result.data.posts;
        }
    } catch (error) {
        console.warn('Could not load list context for the aside:', error);
        return;
    }

    const currentId = data.post_id;
    const writer = data.author ? data.author.nickname : null;
    const currentIndex = posts.findIndex(post => post.post_id === currentId);

    // 표제 옆 번호와 헤더 중앙 라벨도 이 순서에서 나온다
    if (currentIndex >= 0) {
        document.querySelector('.detailNo').textContent = frameNo(currentIndex);
        const headerCenter = document.querySelector('.headerCenter');
        if (headerCenter) {
            headerCenter.textContent = `${frameNo(currentIndex)} / ${posts.length}`;
        }
    }

    const withPhoto = posts.filter(post => post.image_url && post.post_id !== currentId);
    const sameAuthor = withPhoto.filter(
        post => writer && post.author && post.author.nickname === writer,
    );
    const picks = sameAuthor.length ? sameAuthor : withPhoto;
    const shown = picks.slice(0, ASIDE_MAX);

    const previous = currentIndex > 0 ? posts[currentIndex - 1] : null;
    const next =
        currentIndex >= 0 && currentIndex < posts.length - 1 ? posts[currentIndex + 1] : null;

    if (!shown.length && !previous && !next) return;

    const titleElement = aside.querySelector('.asideTitle');
    const moreElement = aside.querySelector('.authorMore');
    const adjacentElement = aside.querySelector('.adjacent');

    if (shown.length) {
        titleElement.textContent = sameAuthor.length ? `${writer} / More` : '다른 사진 / More';
        shown.forEach(post => moreElement.appendChild(asideThumbnail(post)));
    } else {
        titleElement.remove();
        moreElement.remove();
    }

    if (previous) adjacentElement.appendChild(adjacentButton(previous, 'prev'));
    if (next) adjacentElement.appendChild(adjacentButton(next, 'next'));
    if (!previous && !next) adjacentElement.remove();

    aside.classList.remove('isHidden');
};

/* ---- 수정 · 삭제 ---- */

const setBoardModify = async data => {
    if (!data.is_author) return;

    const modifyElement = document.querySelector('.hidden');
    modifyElement.classList.remove('hidden');

    const postId = getQueryString('id');

    document.querySelector('#deleteBtn').addEventListener('click', () => {
        Dialog(
            '사진을 삭제할까요',
            '삭제하면 사진과 댓글이 함께 사라지고 복구할 수 없습니다.',
            async () => {
                const { ok } = await deletePost(postId);
                if (ok) {
                    window.location.href = '/html/index.html';
                } else {
                    Dialog('삭제하지 못했습니다', '잠시 후 다시 시도해 주세요.');
                }
            },
            { danger: true, confirmLabel: '삭제' },
        );
    });

    document.querySelector('#modifyBtn').addEventListener('click', () => {
        window.location.href = `/html/board-modify.html?postId=${data.post_id}`;
    });
};

/* ---- 댓글 ---- */

const getBoardComment = async id => {
    const { ok, status, data } = await getComments(id);
    if (!ok) return [];
    if (status !== HTTP_OK) return [];
    return data.comments || [];
};

const setBoardComment = (comments, postId, postAuthorNickname = null) => {
    const commentListElement = document.querySelector('.commentList');
    if (!commentListElement) return;

    commentListElement.innerHTML = '';

    comments.forEach(comment => {
        commentListElement.appendChild(
            CommentItem(comment, postId, postAuthorNickname),
        );
    });
};

const addComment = async () => {
    const comment = document.querySelector('textarea').value;
    const pageId = getQueryString('id');

    const { ok } = await writeComment(pageId, comment);

    if (ok) {
        window.location.reload();
    } else {
        Dialog('댓글 등록 실패', '댓글 등록에 실패하였습니다.');
    }
};

const inputComment = async () => {
    const textareaElement = document.querySelector('.commentInputWrap textarea');
    const commentBtnElement = document.querySelector('.commentInputBtn');

    if (textareaElement.value.length > MAX_COMMENT_LENGTH) {
        textareaElement.value = textareaElement.value.substring(0, MAX_COMMENT_LENGTH);
    }
    commentBtnElement.disabled = textareaElement.value.trim() === '';
};

const init = async () => {
    try {
        const response = await authCheck();
        const myInfoResult = await response.json();
        if (response.status !== HTTP_OK) {
            throw new Error('사용자 정보를 불러오는데 실패하였습니다.');
        }

        const myInfo = myInfoResult.data;
        const commentBtnElement = document.querySelector('.commentInputBtn');
        const textareaElement = document.querySelector('.commentInputWrap textarea');
        textareaElement.addEventListener('input', inputComment);
        commentBtnElement.addEventListener('click', addComment);
        commentBtnElement.disabled = true;

        // 헤더는 지면 안쪽 맨 위. 고정하지 않는다.
        prependChild(
            document.querySelector('.detailInner') || document.body,
            Header(resolveImageUrl(myInfo.profile_image_url, DEFAULT_PROFILE_IMAGE)),
        );

        const pageId = getQueryString('id');
        const pageData = await getBoardDetail(pageId);

        if (!pageData) {
            setMissingState();
            return;
        }

        setBoardModify(pageData);
        setBoardDetail(pageData);
        addShareEvent();

        getBoardComment(pageId).then(comments =>
            setBoardComment(
                comments,
                pageId,
                pageData.author ? pageData.author.nickname : null,
            ),
        );

        setDetailAside(pageData);
    } catch (error) {
        console.error(error);
    }
};

init();
