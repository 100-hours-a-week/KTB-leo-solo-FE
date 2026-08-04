import { getServerUrl } from '../utils/function.js';
import { requestJson } from '../utils/request.js';

export const getPosts = (cursor = 0, size = 10) => {
    const result = requestJson(
        `${getServerUrl()}/posts?cursor=${cursor}&size=${size}`,
        {
            credentials: 'include',
        },
    );
    return result;
};

export const searchPosts = (
    keyword,
    cursor = 0,
    size = 12,
    sort = 'recent',
) => {
    const query = new URLSearchParams({
        keyword,
        cursor,
        size,
        sort,
    });

    return requestJson(
        `${getServerUrl()}/posts/search?${query.toString()}`,
        {
            credentials: 'include',
        },
    );
};
