import { useEffect, useRef, useState } from 'react';
import { Bubble } from './ui.jsx';

const LAP = 12000; // 한 바퀴 (styles.css 의 orbit 시간과 같아야 한다)
const SHOW = 2500;
const LINES = ['왔구나! 기다렸어.', '별이 반짝이면 소원 빌어 봐!', '쉿, 편지는 17일 저녁 8시에 열려!', '어서 와!'];

// 트리 밑동을 도는 산타 사자. 트리 주인이 적은 말을 차례로 전하고, 한 바퀴 다 말하면 인사를 한 번 섞는다.
export default function Mascot({ bio = [] }) {
  const ref = useRef(null);
  const turn = useRef(0);
  const hide = useRef(0);
  const [line, setLine] = useState(bio[0] ?? '어서 와!');

  const say = () => {
    turn.current += 1;
    const spot = turn.current % (bio.length + 1);
    // 말풍선을 안 적은 트리는 인사말만 한다.
    setLine(bio[spot] ?? LINES[Math.floor(Math.random() * LINES.length)]);
    clearTimeout(hide.current);
    hide.current = setTimeout(() => setLine(null), SHOW);
  };

  useEffect(() => {
    hide.current = setTimeout(() => setLine(null), SHOW);
    let timer = 0;
    // 동작 줄이기를 켠 기기에서는 눌렀을 때만 인사한다.
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const schedule = (ms) => {
        timer = setTimeout(() => {
          if (document.hidden) return schedule(2000);
          const time = ref.current?.getAnimations()[0]?.currentTime ?? 0;
          const phase = Number(time) % LAP;
          // 앞쪽(전반부)에 있고 말풍선이 끝날 때까지 앞에 남을 때만 보여준다.
          if (phase > LAP / 2 - SHOW) return schedule(LAP - phase + 200);
          say();
          schedule(8000 + Math.random() * 7000);
        }, ms);
      };
      schedule(8000 + Math.random() * 7000);
    }
    return () => { clearTimeout(timer); clearTimeout(hide.current); };
  }, []);

  return (
    <button ref={ref} type="button" className="mascot" onClick={say} aria-label="산타 사자에게 인사하기">
      {line && <Bubble tail>{line}</Bubble>}
      <img src="/img/mascot.png" alt="" />
    </button>
  );
}
