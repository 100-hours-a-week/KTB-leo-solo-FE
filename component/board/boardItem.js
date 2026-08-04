import {
    escapeHtml,
    padTo2Digits,
    resolveImageUrl,
} from '../../utils/function.js';

/*
 * 프린트 한 장 — 매거진 판본.
 * 기존 v3에서 바뀐 곳만 표시했다: printIndex(일련번호), printExcerpt(발췌),
 * printCount의 data-label(아이콘 없이 수치만), index 인자 추가.
 * 클래스명·구조는 그대로 유지해 CSS 교체만으로 나머지 화면이 깨지지 않게 했다.
 */

const DEFAULT_PROFILE_IMAGE = '/public/profile_default.svg';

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

// 발췌는 개행을 공백으로 눕힌 뒤 84자에서 끊는다. 편집 지면의 리드 문장 역할.
const excerpt = (value, maxLength = 84) =>
    truncate(String(value ?? '').replace(/\s*\n+\s*/g, ' '), maxLength);

const frameNo = index =>
    `No.${padTo2Digits(index + 1).padStart(3, '0')}`;

// 표제 단 — 일련번호 · 제목(명조) · 발췌 · 크레딧 한 줄.
const wallLabel = ({ no, safeTitle, safeWriter, profileUrl, date, likeCount, commentCount, lead }) => `
                <div class="printLabel">
                    <span class="printIndex">${no}</span>
                    <h2 class="printTitle">${safeTitle}</h2>
                    ${lead ? `<p class="printExcerpt">${lead}</p>` : ''}
                    <div class="printMeta">
                        <span class="printCredit">
                            <img class="printAvatar" src="${profileUrl}" alt="" loading="lazy" />
                            <span class="printWriter">${safeWriter}</span>
                            <time class="printDate">${date}</time>
                        </span>
                        <span class="printCounts">
                            <span class="printCount" data-label="♡ ${likeCount}" aria-label="좋아요 ${likeCount}"></span>
                            <span class="printCount" data-label="댓글 ${commentCount}" aria-label="댓글 ${commentCount}"></span>
                        </span>
                    </div>
                </div>`;

const BoardItem = (
    {
        postId,
        date,
        title,
        content,
        imageUrl,
        profileImageUrl,
        writer,
        commentCount,
        likeCount,
    },
    index = 0,
) => {
    if (!postId || !date || !title || !writer) return '';

    const photoUrl = resolveImageUrl(imageUrl, null);
    const safeTitle = escapeHtml(title);

    const label = wallLabel({
        no: frameNo(index),
        safeTitle,
        safeWriter: escapeHtml(writer),
        profileUrl: resolveImageUrl(profileImageUrl, DEFAULT_PROFILE_IMAGE),
        date: formatDate(date),
        likeCount: likeCount ?? 0,
        commentCount: commentCount ?? 0,
        // 사진 없는 글은 발췌가 사진 자리에 이미 들어가므로 표제 단에서는 생략한다.
        lead: photoUrl ? escapeHtml(excerpt(content)) : '',
    });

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
