import {
    escapeHtml,
    padTo2Digits,
    resolveImageUrl,
} from '../../utils/function.js';

/*
 * 그리드 한 칸 — 그래픽 매거진 판본.
 * 사진 → 일련번호/날짜 줄 → 큰 제목 → 크레딧. 아바타와 발췌는 쓰지 않는다.
 * 판형 변주(2열 붉은 오프셋, 3열 세로)는 CSS의 :nth-child가 담당한다.
 */

const truncate = (value, maxLength = 150) => {
    const text = String(value ?? '').trim();
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trim()}…`;
};

const formatDate = date => {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    return `${padTo2Digits(d.getMonth() + 1)}.${padTo2Digits(d.getDate())}`;
};

const frameNo = index => `No.${String(index + 1).padStart(3, '0')}`;

const BoardItem = (
    { postId, date, title, content, imageUrl, writer, commentCount, likeCount },
    index = 0,
) => {
    if (!postId || !date || !title || !writer) return '';

    const photoUrl = resolveImageUrl(imageUrl, null);
    const safeTitle = escapeHtml(title);

    const window_ = photoUrl
        ? `<figure class="printWindow">
                <img class="printImage" src="${photoUrl}" alt="${safeTitle}" loading="lazy" />
            </figure>`
        : `<div class="printWindow noteWindow">
                <p class="noteExcerpt">${escapeHtml(truncate(content)) || '내용 없음'}</p>
            </div>`;

    return `
    <a class="printLink" href="/html/board.html?id=${postId}" aria-label="${safeTitle} 자세히 보기">
        <article class="print">
            ${window_}
            <div class="printIndexRow">
                <span class="printIndex">${frameNo(index)}</span>
                <span class="printDate">${formatDate(date)}</span>
            </div>
            <h2 class="printTitle">${safeTitle}</h2>
            <div class="printMeta">${escapeHtml(writer)} · ♡ ${likeCount ?? 0} · 댓글 ${commentCount ?? 0}</div>
        </article>
    </a>
`;
};

export default BoardItem;
