import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export const ORNAMENTS = [
  ['pink', '핑크 산타'],
  ['hood', '초록 후드'],
  ['holly', '홀리 산타'],
  ['tree', '초록 트리'],
  ['orange', '귤빛 산타'],
  ['startree', '별 트리'],
].map(([id, label]) => ({ id, label, src: `/img/orn-${id}.png` }));

export const ornament = (id) => ORNAMENTS.find((o) => o.id === id) || ORNAMENTS[0];

export const Screen = ({ as: Tag = 'main', tone = 'soft', children, ...props }) => (
  <Tag className={`screen ${tone}`} {...props}>
    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <i key={n} className={`sparkle t${n}`} aria-hidden="true">✦</i>)}
    {children}
  </Tag>
);

export const Header = ({ back, light }) => (
  <header className={light ? 'header light' : 'header'}>
    {back && <Link to={back} aria-label="뒤로가기">←</Link>}
    <Link to="/" aria-label="홈"><img src="/img/lion-head.png" alt="" /></Link>
  </header>
);

export const Footer = () => (
  <footer><img src="/img/logo.svg" alt="LIKELION" /></footer>
);

export const Button = ({ className = '', ...props }) => <button type="button" className={`primary ${className}`} {...props} />;

export const NextButton = ({ label, type = 'button', ...props }) => (
  <button type={type} className="next" aria-label={label} title={label} {...props}>→</button>
);

export const Bubble = ({ tail, children }) => <span className={tail ? 'bubble tail' : 'bubble'}>{children}</span>;

export const Snow = () => (
  <div className="snow" aria-hidden="true">
    {Array.from({ length: 14 }, (_, i) => (
      <i key={i} style={{ left: `${(i * 37 + 7) % 100}%`, top: `${(i * 53 + 11) % 90}%`, animationDelay: `${(i % 5) * 0.6}s` }} />
    ))}
  </div>
);

export function TreeCard({ tree, index, hidden, done, bio }) {
  const [open, setOpen] = useState(false);
  // 마우스가 없는 기기에서는 처음 누르면 말풍선을 보여주고, 한 번 더 누르면 트리로 간다.
  const tap = (e) => {
    if (bio && !open && window.matchMedia('(hover: none)').matches) {
      e.preventDefault();
      setOpen(true);
    }
  };
  return (
    <Link className={`card tint${index % 4}${done ? ' done' : ''}${open ? ' show-bio' : ''}`} to={`/trees/${tree.id}`} tabIndex={hidden ? -1 : undefined} onClick={tap} onBlur={() => setOpen(false)}>
      <div><img src="/img/tree.png" alt="" /></div>
      <b>{tree.name} 트리{done && <small>편지 보냄</small>}</b>
      {bio && <span className="card-bio">{bio.map((line, i) => <Bubble key={i}>{line}</Bubble>)}</span>}
    </Link>
  );
}

// 트리 오픈 화면의 폭죽. [가로 %, 세로 px, 색, 시작 지연 초]
const BURSTS = [
  [18, 150, '#ff5a5f', 0], [82, 120, '#ffd23f', 0.5], [50, 70, '#ffffff', 1], [14, 310, '#3ddc97', 1.4],
  [86, 300, '#ff8fd2', 0.8], [30, 90, '#7cc6ff', 1.9], [70, 210, '#ff9f1c', 2.3],
];

export function Fireworks({ id, replay }) {
  // 이 기기에서 처음 열 때 한 번만 터뜨린다.
  const key = `likelion-fireworks-${id}`;
  const [show] = useState(() => replay || !localStorage.getItem(key));
  useEffect(() => { if (!replay) localStorage.setItem(key, '1'); }, [key, replay]);
  if (!show) return null;
  return (
    <div className="fireworks" aria-hidden="true">
      {BURSTS.map(([x, y, color, delay]) => (
        <div key={`${x}-${y}`} style={{ left: `${x}%`, top: y, color, '--delay': `${delay}s` }}>
          {Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--angle': `${i * 22.5}deg`, '--reach': `${i % 2 ? 44 : 68}px` }} />)}
        </div>
      ))}
    </div>
  );
}
