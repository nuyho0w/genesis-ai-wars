'use client';
import { useEffect, useState } from 'react';

// 게임에서 본 곳을 '다음에 할 일'로 잇는다. 담은 목록은 이 브라우저에만 남는다.
const KEY = 'genesis-shortlist';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const SITE = 'https://www.genrank.com/ko-kr';
export const mapUrl = (name) => `https://map.naver.com/p/search/${encodeURIComponent(name)}`;

export function useShortlist() {
  const [list, setList] = useState([]);
  useEffect(() => { setList(read()); }, []);
  const toggle = ({ slug, name, in: then }) => {
    const next = list.some((x) => x.slug === slug) ? list.filter((x) => x.slug !== slug) : [...list, { slug, name, in: then }];
    setList(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  const add = (more) => {
    const next = [...list, ...more.filter((m) => !list.some((x) => x.slug === m.slug)).map(({ slug, name, in: then }) => ({ slug, name, in: then }))];
    setList(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  return [list, toggle, add];
}

export default function Shortlist({ places, saved, toggle, seen = {} }) {
  const [note, setNote] = useState('');
  const copy = async () => {
    const text = saved.map((x) => `${x.name}\n지도 ${mapUrl(x.name)}\n근거 ${SITE}/e/${encodeURIComponent(x.slug)}`).join('\n\n');
    try { await navigator.clipboard.writeText(`${text}\n\n출처: GenRank.com`); setNote('복사했습니다.'); } catch { setNote(text); }
  };
  return (
    <div className="shortlist">
      {places.length === 0 ? <p>담은 곳이 없습니다.</p> : (
        <ul>
          {places.map((p) => (
            <li key={p.slug}>
              <b>{p.name}</b>
              {seen[p.slug] && <small>{p.in != null && p.in !== seen[p.slug].in && `담을 때 ${p.in}곳 → `}AI {seen[p.slug].of}곳 중 {seen[p.slug].in}곳의 답에 나옴</small>}
              <span>
                <a href={mapUrl(p.name)} target="_blank" rel="noreferrer">지도에서 찾기</a>
                <a href={`${SITE}/e/${encodeURIComponent(p.slug)}`} target="_blank" rel="noreferrer">GenRank 근거</a>
                <button type="button" aria-pressed={saved.some((x) => x.slug === p.slug)} onClick={() => toggle(p)}>{saved.some((x) => x.slug === p.slug) ? '담음' : '후보에 담기'}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {saved.length > 0 && <button type="button" className="again" onClick={copy}>담은 후보 {saved.length}곳 복사</button>}
      {note && <p className="shared" role="status">{note}</p>}
    </div>
  );
}

