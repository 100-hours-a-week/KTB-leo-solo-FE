import {
    escapeHtml,
    padTo2Digits,
    resolveImageUrl,
} from '../../utils/function.js';

const DEFAULT_PROFILE_IMAGE = '/public/profile_default.svg';

// 올해 사진은 월·일만. 지난해 것부터 연도를 붙인다.
const formatDate = date => {
    const dateObj = new Date(date);
    if (Number.isNaN(dateObj.getTime())) return '';

    const month = padTo2Digits(dateObj.getMonth() + 1);
    const day = padTo2Digits(dateObj.getDate());
    const year = dateObj.getFullYear();

    if (year === new Date().getFullYear()) return `${month}.${day}`;
    return `${year}.${month}.${day}`;
};

const truncate = (value, maxLength = 150) => {
    const text = String(value ?? '').trim();
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trim()}…`;
};

const HEART_ICON = `<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.3A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.7C19 15.6 12 20 12 20z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`;
const COMMENT_ICON = `<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><path d="M20 15.2a2 2 0 0 1-2 2H8l-4 3.3V5.8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>`;

// 벽 라벨 — 프린트 아래 깊은 여백에 놓이는 표식.
// 제목은 사람의 말(산세리프), 날짜와 수치는 기계의 말(모노).
const wallLabel = ({ safeTitle, safeWriter, profileUrl, date, likeCount, commentCount }) => `
                <div class="printLabel">
                    <h2 class="printTitle">${safeTitle}</h2>
                    <div class="printMeta">
                        <span class="printCredit">
                            <img class="printAvatar" src="${profileUrl}" alt="" loading="lazy" />
                            <span class="printWriter">${safeWriter}</span>
                            <time class="printDate">${date}</time>
                        </span>
                        <span class="printCounts">
                            <span class="printCount" aria-label="좋아요 ${likeCount}">${HEART_ICON}${likeCount}</span>
                            <span class="printCount" aria-label="댓글 ${commentCount}">${COMMENT_ICON}${commentCount}</span>
                        </span>
                    </div>
                </div>`;

const BoardItem = ({
    postId,
    date,
    title,
    content,
    imageUrl,
    profileImageUrl,
    writer,
    commentCount,
    likeCount,
}) => {
    if (!postId || !date || !title || !writer) return '';

    const label = wallLabel({
        safeTitle: escapeHtml(title),
        safeWriter: escapeHtml(writer),
        profileUrl: resolveImageUrl(profileImageUrl, DEFAULT_PROFILE_IMAGE),
        date: formatDate(date),
        likeCount: likeCount ?? 0,
        commentCount: commentCount ?? 0,
    });

    const photoUrl = resolveImageUrl(imageUrl, null);
    const safeTitle = escapeHtml(title);

    // 사진이 있으면 프린트, 없으면 벽에 붙인 쪽지.
    const print = photoUrl
        ? `<article class="print">
            <figure class="printWindow">
                <img class="printImage" src="${photoUrl}" alt="${safeTitle}" loading="lazy" />
            </figure>
            ${label}
        </article>`
        : `<article class="print isNote">
            <div class="printWindow noteWindow">
                <p class="noteExcerpt">${escapeHtml(truncate(content)) || '내용 없음'}</p>
            </div>
            ${label}
        </article>`;

    return `
    <a class="printLink" href="/html/board.html?id=${postId}" aria-label="${safeTitle} 자세히 보기">
        ${print}
    </a>
`;
};

export default BoardItem;
