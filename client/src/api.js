const KEY = 'likelion-tree-token';

export const session = {
  get: () => localStorage.getItem(KEY),
  set: (token) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
};

export async function api(path, { body } = {}) {
  const token = session.get();
  const res = await fetch(`/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body && { 'content-type': 'application/json' }),
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  // 로그인이 풀렸으면 저장된 토큰을 지우고 로그인 화면으로 보낸다.
  if (res.status === 401 && path !== '/login') {
    session.clear();
    window.location.assign('/login');
  }
  if (!res.ok || !data) throw new Error(data?.error || '서버에 연결하지 못했어요.');
  return data;
}
