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

const DEFAULT_PROFILE_IMAGE = '/public/profile_default.svg';
const MAX_COMMENT_LENGTH = 1000;
const HTTP_NOT_AUTHORIZED = 401;
const HTTP_OK = 200;

const formatCount = value => {
    const count = Number(value);
    if (!Number.isFinite(count)) return value ?? '';
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toLocaleString();
};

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
    if (!ok)
        return new Error('게시글 정보를 가져오는데 실패하였습니다.');
    return data.post;
};

const FEED_CONTEXT_KEY = 'leoPhotos.feedContext';

const readFeedContext = () => {
    try {
        const raw = sessionStorage.getItem(FEED_CONTEXT_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed.posts) ? parsed.posts : null;
    } catch (error) {
        return null;
    }
};

const asideThumbnail = post => {
    const link = document.createElement('a');
    link.href = `/html/board.html?id=${post.postId}`;

    const image = document.createElement('img');
    image.src = resolveImageUrl(post.imageUrl, DEFAULT_PROFILE_IMAGE);
    image.alt = '';
    image.loading = 'lazy';

    const caption = document.createElement('span');
    caption.textContent = post.title;

    link.appendChild(image);
    link.appendChild(caption);
    return link;
};

const adjacentButton = (post, direction) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = direction === 'prev' ? 'prevPost' : 'nextPost';

    const label = document.createElement('small');
    label.textContent = direction === 'prev' ? '← 이전' : '다음 →';

    const title = document.createElement('strong');
    title.textContent = post.title;

    button.appendChild(label);
    button.appendChild(title);
    button.addEventListener('click', () => {
        location.href = `/html/board.html?id=${post.postId}`;
    });

    return button;
};

/*
 * 우측 단 — 같은 작가의 사진과 앞뒤 이동.
 * 피드가 sessionStorage 에 남긴 목록을 그대로 쓴다. 추가 API 호출이 없다.
 * 목록을 거치지 않고 바로 들어온 경우에는 기준이 될 순서가 없으므로 단을 접는다.
 */
const setDetailAside = data => {
    const aside = document.querySelector('.detailAside');
    if (!aside) return;

    const posts = readFeedContext();
    const writer = data.author ? data.author.nickname : null;
    const currentId = data.post_id;

    if (!posts || !writer) return;

    const currentIndex = posts.findIndex(post => post.postId === currentId);

    const sameAuthor = posts
        .filter(post => post.writer === writer && post.postId !== currentId)
        .slice(0, 3);

    const previous = currentIndex > 0 ? posts[currentIndex - 1] : null;
    const next =
        currentIndex >= 0 && currentIndex < posts.length - 1
            ? posts[currentIndex + 1]
            : null;

    if (!sameAuthor.length && !previous && !next) return;

    const titleElement = aside.querySelector('.asideTitle');
    const moreElement = aside.querySelector('.authorMore');
    const adjacentElement = aside.querySelector('.adjacent');

    if (sameAuthor.length) {
        titleElement.textContent = `${writer}의 사진`;
        sameAuthor.forEach(post => moreElement.appendChild(asideThumbnail(post)));
    } else {
        titleElement.remove();
        moreElement.remove();
    }

    if (previous) adjacentElement.appendChild(adjacentButton(previous, 'prev'));
    if (next) adjacentElement.appendChild(adjacentButton(next, 'next'));
    if (!previous && !next) adjacentElement.remove();

    aside.classList.remove('isHidden');
};

const setBoardDetail = data => {
    // 헤드 정보
    const titleElement = document.querySelector('.title');
    const createdAtElement = document.querySelector('.createdAt');
    const imgElement = document.querySelector('.img');
    const nicknameElement = document.querySelector('.nickname');

    titleElement.textContent = data.title;
    const date = new Date(data.created_at);
    const formattedDate = `${date.getFullYear()}-${padTo2Digits(date.getMonth() + 1)}-${padTo2Digits(date.getDate())} ${padTo2Digits(date.getHours())}:${padTo2Digits(date.getMinutes())}:${padTo2Digits(date.getSeconds())}`;
    createdAtElement.textContent = formattedDate;

    // 촬영 시각은 표제 위 눈썹 활자로도 올라간다 (.head::before 가 attr 로 읽는다)
    const headElement = document.querySelector('.head');
    if (headElement) {
        headElement.dataset.stamp = `${date.getFullYear()}.${padTo2Digits(date.getMonth() + 1)}.${padTo2Digits(date.getDate())} ${padTo2Digits(date.getHours())}:${padTo2Digits(date.getMinutes())}`;
    }

    imgElement.src = resolveImageUrl(
        data.author ? data.author.profile_image_url : null,
        DEFAULT_PROFILE_IMAGE,
    );

    nicknameElement.textContent = data.author ? data.author.nickname : '';

    // 바디 정보
    const contentImgElement = document.querySelector('.contentImg');
    const fileUrl = data.image_url;
    if (fileUrl) {
        const img = document.createElement('img');
        img.src = resolveImageUrl(fileUrl);
        img.alt = data.title || '게시글 이미지';
        contentImgElement.appendChild(img);
    } else {
        contentImgElement.classList.add('isEmpty');
        contentImgElement.textContent = '사진 없음';
    }
    const contentElement = document.querySelector('.content');
    contentElement.textContent = data.content;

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
            } else if (status === HTTP_NOT_AUTHORIZED) {
                window.location.href = '/html/login.html';
            } else {
                Dialog('좋아요 실패', '좋아요 처리에 실패하였습니다.');
            }
        } finally {
            isLikeLoading = false;
        }
    });

    const viewCountElement = document.querySelector('.viewCount h3');
    viewCountElement.textContent = formatCount(data.view_count);

    const commentCountElement = document.querySelector('.commentCount h3');
    commentCountElement.textContent = data.comment_count.toLocaleString();

    setDetailAside(data);
};

const setBoardModify = async data => {
    if (data.is_author) {
        const modifyElement = document.querySelector('.hidden');
        modifyElement.classList.remove('hidden');

        const modifyBtnElement = document.querySelector('#deleteBtn');
        const postId = getQueryString('id');
        modifyBtnElement.addEventListener('click', () => {
            Dialog(
                '게시글을 삭제하시겠습니까?',
                '삭제한 내용은 복구 할 수 없습니다.',
                async () => {
                    const { ok } = await deletePost(postId);
                    if (ok) {
                        window.location.href = '/';
                    } else {
                        Dialog('삭제 실패', '게시글 삭제에 실패하였습니다.');
                    }
                },
            );
        });

        const modifyBtnElement2 = document.querySelector('#modifyBtn');
        modifyBtnElement2.addEventListener('click', () => {
            window.location.href = `/html/board-modify.html?postId=${data.post_id}`;
        });
    }
};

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
        const item = CommentItem(comment, postId, postAuthorNickname);
        commentListElement.appendChild(item);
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
    const textareaElement = document.querySelector(
        '.commentInputWrap textarea',
    );
    const commentBtnElement = document.querySelector('.commentInputBtn');

    if (textareaElement.value.length > MAX_COMMENT_LENGTH) {
        textareaElement.value = textareaElement.value.substring(
            0,
            MAX_COMMENT_LENGTH,
        );
    }
    if (textareaElement.value === '') {
        commentBtnElement.disabled = true;
    } else {
        commentBtnElement.disabled = false;
    }
};

const init = async () => {
    try {
        const data = await authCheck();
        const myInfoResult = await data.json();
        if (data.status !== HTTP_OK) {
            throw new Error('사용자 정보를 불러오는데 실패하였습니다.');
        }

        const myInfo = myInfoResult.data;
        const commentBtnElement = document.querySelector('.commentInputBtn');
        const textareaElement = document.querySelector(
            '.commentInputWrap textarea',
        );
        textareaElement.addEventListener('input', inputComment);
        commentBtnElement.addEventListener('click', addComment);
        commentBtnElement.disabled = true;
        if (data.status === HTTP_NOT_AUTHORIZED) {
            window.location.href = '/html/login.html';
        }
        const profileImage = resolveImageUrl(
            myInfo.profile_image_url,
            DEFAULT_PROFILE_IMAGE,
        );

        prependChild(document.body, Header(profileImage));

        const pageId = getQueryString('id');

        const pageData = await getBoardDetail(pageId);

        setBoardModify(pageData);
        setBoardDetail(pageData);

        getBoardComment(pageId).then(comments =>
            setBoardComment(
                comments,
                pageId,
                pageData.author ? pageData.author.nickname : null,
            ),
        );
    } catch (error) {
        console.error(error);
    }
};

init();
