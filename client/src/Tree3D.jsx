import { ornament } from './ui.jsx';

const MAX_HUNG = 20;
// 오너먼트가 달리는 자리 (가로 %, 세로 %). 앞에서부터 채운다.
const SPOTS = [
  [40, 44], [58, 55], [42, 70], [56, 32], [30, 60], [66, 74], [50, 82], [68, 58], [32, 80], [50, 58],
  [46, 24], [62, 43], [36, 34], [24, 75], [76, 82], [60, 68], [38, 56], [52, 44], [22, 87], [68, 88],
];

// 트리를 비스듬히 감싸는 빛줄 (트리 그림을 100x100 으로 본 좌표)
const GARLAND = ['M34 37 Q50 46 66 33', 'M27 57 Q50 69 73 50', 'M21 77 Q52 92 79 69'];

// 원래 디자인의 트리 그림 주위로 은은한 빛줄이 감기고, 편지 오너먼트는 제자리에서 살랑인다. onPick 이 있으면 눌러서 편지를 고른다.
export default function Tree3D({ items, onPick, label }) {
  const Tag = onPick ? 'button' : 'span';
  return (
    <>
      <img className="big-tree" src="/img/tree.png" alt={label} />
      <svg className="garland" viewBox="0 0 100 100" aria-hidden="true">
        {GARLAND.map((d) => <path key={d} d={d} />)}
      </svg>
      {items.slice(0, MAX_HUNG).map((item, i) => (
        <Tag key={i} className="hung" style={{ left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%`, animationDelay: `${-(i % 6) * 0.5}s` }} {...(onPick && { type: 'button', onClick: () => onPick(i), 'aria-label': `${item.sender}의 편지` })}>
          <img src={ornament(item.ornament).src} alt="" />
        </Tag>
      ))}
      {items.length > MAX_HUNG && <b className="more">+{items.length - MAX_HUNG}</b>}
    </>
  );
}
