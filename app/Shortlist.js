'use client';
import { useEffect, useState } from 'react';

// 지켜 낸 곳과 그때 그 이름을 부른 AI의 수. 다음에 왔을 때 견준다. 이 브라우저에만 남는다.
const KEY = 'genesis-shortlist';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const mapUrl = (name) => `https://map.naver.com/p/search/${encodeURIComponent(name)}`;

export function useShortlist() {
  const [list, setList] = useState([]);
  useEffect(() => { setList(read()); }, []);
  const add = (more) => {
    const next = [...list, ...more.filter((m) => !list.some((x) => x.slug === m.slug)).map(({ slug, name, in: then }) => ({ slug, name, in: then }))];
    setList(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  return [list, add];
}
