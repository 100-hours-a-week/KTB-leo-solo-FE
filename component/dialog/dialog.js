/*
 * 확인창 — 「그래픽 매거진」
 *
 * 위험한 동작에 붙는 화면이라 두 가지를 지킨다.
 *  1. 실행 버튼만 붉게 채우고 취소는 테두리만 — 두 버튼의 무게가 같아 보이면 안 된다.
 *  2. 되돌릴 수 없는 동작에는 표제 위에 붉은 「되돌릴 수 없음 / DANGER」 라벨을 붙인다.
 */

const KICKER = {
    danger: '되돌릴 수 없음 / Danger',
    confirm: '확인 / Confirm',
    notice: '알림 / Notice',
};

/**
 * @param {string} title 표제
 * @param {string} text 설명
 * @param {Function} [onConfirm] 실행 버튼 콜백. 넘기지 않으면 버튼 하나짜리 알림창이 된다
 * @param {{danger?: boolean, confirmLabel?: string, kicker?: string}} [options]
 */
const Dialog = (title, text, onConfirm, options = {}) => {
    const { danger = false, confirmLabel, kicker, notice = false } = options;
    // 콜백이 없거나, 있어도 되돌릴 선택지가 없는 안내라면 버튼 하나만 둔다.
    const isNotice = notice || typeof onConfirm !== 'function';

    const backdrop = document.createElement('div');
    backdrop.className = 'dialogBackdrop';

    const dialog = document.createElement('div');
    dialog.className = 'dialog';
    if (danger) dialog.classList.add('isDanger');
    if (isNotice) dialog.classList.add('isNotice');
    dialog.setAttribute('role', isNotice ? 'alertdialog' : 'dialog');
    dialog.setAttribute('aria-modal', 'true');

    const kickerElement = document.createElement('div');
    kickerElement.className = 'dialogKicker';
    kickerElement.textContent =
        kicker || (danger ? KICKER.danger : isNotice ? KICKER.notice : KICKER.confirm);

    const titleElement = document.createElement('h2');
    titleElement.className = 'dialogTitle';
    titleElement.textContent = title;

    const actions = document.createElement('div');
    actions.className = 'dialogActions';

    dialog.append(kickerElement, titleElement);

    if (text) {
        const textElement = document.createElement('p');
        textElement.className = 'dialogText';
        textElement.textContent = text;
        dialog.appendChild(textElement);
    }

    const close = () => {
        backdrop.remove();
        document.removeEventListener('keydown', onKeyDown);
    };

    function onKeyDown(event) {
        if (event.key === 'Escape') close();
    }

    if (!isNotice) {
        const cancelButton = document.createElement('button');
        cancelButton.type = 'button';
        cancelButton.className = 'dialogCancel';
        cancelButton.textContent = '취소';
        cancelButton.addEventListener('click', close);
        actions.appendChild(cancelButton);
    }

    const confirmButton = document.createElement('button');
    confirmButton.type = 'button';
    confirmButton.className = 'dialogConfirm';
    confirmButton.textContent = confirmLabel || (isNotice ? '확인' : '확인');
    confirmButton.addEventListener('click', () => {
        close();
        if (typeof onConfirm === 'function') onConfirm();
    });
    actions.appendChild(confirmButton);

    dialog.appendChild(actions);
    backdrop.appendChild(dialog);

    // 바깥을 눌러도 닫힌다. 실행은 버튼으로만 한다.
    backdrop.addEventListener('click', event => {
        if (event.target === backdrop) close();
    });

    document.addEventListener('keydown', onKeyDown);
    document.body.appendChild(backdrop);
    confirmButton.focus();
};

export default Dialog;
