import { useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Mascot from './Mascot.jsx';
import Tree3D from './Tree3D.jsx';
import { api, session } from './api.js';
import { Bubble, Button, Footer, Header, NextButton, Screen, Snow, TreeCard, Fireworks, ORNAMENTS, ornament } from './ui.jsx';

function useLoad(path) {
  const [state, setState] = useState({});
  useEffect(() => {
    let alive = true;
    setState({});
    api(path).then((data) => alive && setState({ data }), (error) => alive && setState({ error: error.message }));
    return () => { alive = false; };
  }, [path]);
  return state;
}

const Status = ({ error }) => (
  <Screen>
    <Header />
    <p className="status">{error || '불러오는 중…'}</p>
  </Screen>
);

// 같은 목록을 두 번 이어 붙여 끊김 없이 흐르게 한다.
function Marquee({ trees, back }) {
  if (!trees.length) return null;
  // 화면보다 넓어야 빈틈이 없으므로 한 묶음을 최소 4장으로 채운다.
  const set = Array.from({ length: Math.max(4, trees.length) }, (_, i) => trees[i % trees.length]);
  return (
    <div className={back ? 'marquee back' : 'marquee'}>
      <div className="track" style={{ animationDuration: `${set.length * (back ? 6 : 4.5)}s` }}>
        {[0, 1].map((copy) => (
          <div key={copy} className="set" aria-hidden={copy === 1}>
            {set.map((tree, i) => <TreeCard key={i} tree={tree} index={tree.id - 1} hidden={copy === 1 || i >= trees.length} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

function Invite() {
  const navigate = useNavigate();
  const { data: trees = [] } = useLoad('/trees');
  return (
    <Screen>
      <Header />
      <div className="stage-envelope">
        {['s1', 's2', 's3', 's4', 's5', 's6'].map((s) => <i key={s} className={`sparkle ${s}`}>✦</i>)}
        <div className="envelope">
          <img className="envelope-shadow" src="/img/envelope-shadow.svg" alt="" />
          <img className="envelope-back" src="/img/envelope-back.svg" alt="" />
          <div className="paper">
            <span className="bubble hello">고마웠어!</span>
            <img src="/img/mascot.png" alt="산타 사자" />
            <span className="bubble best">14기 최고</span>
          </div>
        </div>
      </div>
      <h1 className="invite-title">한해동안 고마웠던 멋사에게<br />편지를 남겨주세요</h1>
      <Button onClick={() => navigate(session.get() ? '/town' : '/login')}>멋사 타운으로 입장하기</Button>
      <div className="marquees">
        <Marquee trees={trees.slice(0, Math.ceil(trees.length / 2))} />
        <Marquee trees={trees.slice(Math.ceil(trees.length / 2))} back />
      </div>
      <Footer />
    </Screen>
  );
}

const PAGE_SIZE = 8;

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function Town() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const { data, error } = useLoad('/trees');
  // 타운에 들어올 때마다 새로 섞고, 머무는 동안에는 순서를 유지한다.
  const me = useLoad('/me');
  const written = me.data?.written;
  // 섞은 뒤, 내가 편지를 남긴 트리만 뒤로 보낸다.
  const trees = useMemo(() => {
    const done = new Set(written);
    return shuffle(data || []).sort((a, b) => done.has(a.id) - done.has(b.id));
  }, [data, written]);
  const bios = useLoad('/bios').data ?? {};
  if (!data || !written) return <Status error={error || me.error} />;
  // 말풍선을 아직 안 적었으면 먼저 적게 한다.
  if (!me.data.bio.length) return <Navigate to="/login" replace />;
  const found = trees.filter((tree) => tree.fullName.includes(query.trim()) || tree.name.includes(query.trim()));
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const shown = found.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  return (
    <Screen>
      <Header />
      <div className="pad">
        <h1 className="title">멋사 타운</h1>
        <p className="sub">편지를 남기고 싶은 멋사 트리를 방문하세요.</p>
        <input className="field search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} placeholder="동아리원 이름으로 찾기" aria-label="동아리원 이름으로 찾기" />
        <div className="grid">
          {shown.map((tree) => <TreeCard key={tree.id} tree={tree} index={tree.id - 1} done={written.includes(tree.id)} bio={bios[tree.id]} />)}
        </div>
        {!found.length && <p className="status">찾는 트리가 없어요.</p>}
      </div>
      <div className="actions split">
        <Link className="outline" to="/my">내 트리 열기</Link>
        <span className="page-count">{page + 1} / {pages}</span>
        <NextButton label="다음 동아리원 보기" disabled={pages === 1} onClick={() => setPage((page + 1) % pages)} />
      </div>
      <Footer />
    </Screen>
  );
}

function TreeStage({ name, promos, ornaments, bio }) {
  return (
    <div className="tree-stage">
      <Snow />
      <h1>{name} 트리</h1>
      <div className="tree-art">
        <div className="tree-3d">
          <Tree3D label={`${name}의 크리스마스 트리`} items={ornaments.map((id) => ({ ornament: id }))} />
        </div>
        <Mascot key={bio.join()} bio={bio} />
      </div>
      {promos.length > 0 && (
        <ul className="promos">
          {promos.map((p) => {
            // 홍보한 사람을 알 수 있으면 눌러서 그 트리로 간다.
            const Guest = p.fromId ? Link : 'div';
            return (
              <li key={p.id}>
                <Guest {...(p.fromId && { to: `/trees/${p.fromId}`, 'aria-label': `${p.message} 눌러서 방문하기` })}>
                  <Bubble tail>{p.message}</Bubble>
                  <img src="/img/snowman.png" alt="" />
                </Guest>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Tree() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [picked, setPicked] = useState(ORNAMENTS[0].id);
  const { data, error } = useLoad(`/trees/${id}`);
  if (!data) return <Status error={error} />;
  return (
    <Screen tone="tree">
      <Header back="/town" light />
      <TreeStage name={data.name} promos={data.promos} ornaments={data.ornaments} bio={data.bio} />
      <div className="pad">
        <h2>편지지를 골라 주세요</h2>
        <div className="ornaments">
          {ORNAMENTS.map((o) => (
            <button key={o.id} className={picked === o.id ? 'on' : ''} aria-pressed={picked === o.id} aria-label={o.label} onClick={() => setPicked(o.id)}>
              <img src={o.src} alt="" />
            </button>
          ))}
        </div>
        <p className="secret">🔒 편지는 17일 목요일 저녁 8시까지 비밀!</p>
      </div>
      <div className="actions split">
        <Link className="outline" to={`/trees/${id}/promo`}>내 트리 홍보하고 가기</Link>
        <NextButton label="편지 쓰기" onClick={() => navigate(`/trees/${id}/write?o=${picked}`)} />
      </div>
      <Footer />
    </Screen>
  );
}

// 편지 쓰기와 홍보 문구 작성이 함께 쓰는 전송 처리
function useSend(path, onDone) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (body) => {
    setBusy(true);
    setError('');
    try {
      await api(path, { body });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return { send, error, busy };
}

function Write() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const paper = ornament(params.get('o'));
  const [sender, setSender] = useState('');
  const [body, setBody] = useState('');
  const tree = useLoad(`/trees/${id}`);
  const { send, error, busy } = useSend(`/trees/${id}/letters`, () => navigate(`/trees/${id}/sent`, { replace: true }));
  if (!tree.data) return <Status error={tree.error} />;
  const submit = (e) => {
    e.preventDefault();
    send({ ornament: paper.id, sender, body });
  };
  return (
    <Screen as="form" onSubmit={submit}>
      <Header back={`/trees/${id}`} />
      <div className="pad">
        <h1 className="title">{tree.data.name}에게 편지 쓰기</h1>
        <div className="preview">
          <Bubble tail>나한테 할 말 이찌...?</Bubble>
          <img src={paper.src} alt={paper.label} />
        </div>
        <label>보내는 이름
          <input className="field" value={sender} onChange={(e) => setSender(e.target.value)} maxLength={20} required placeholder="이름 또는 별명을 적어 주세요" />
        </label>
        <label>편지
          <textarea className="field" rows={6} value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
      <div className="actions">
        <NextButton type="submit" label="편지 보내기" disabled={busy} />
      </div>
      <Footer />
    </Screen>
  );
}

function Sent() {
  const navigate = useNavigate();
  return (
    <Screen tone="sunset">
      <Header />
      <div className="center">
        <div className="flying">
          {Array.from({ length: 12 }, (_, n) => <i key={n} className="burst" style={{ '--angle': `${n * 30}deg` }} aria-hidden="true">✦</i>)}
          <div className="spin">
            <img className="sealed" src="/img/envelope.svg" alt="" />
          </div>
        </div>
        <h1 className="title">편지 전송 완료</h1>
        <p>12월 17일 목요일 저녁 8시가 되면 내 트리와<br />친구들이 남긴 편지를 볼 수 있어요.</p>
        <Button onClick={() => navigate('/town')}>멋사 타운으로 돌아가기</Button>
      </div>
      <Footer />
    </Screen>
  );
}

function Promo() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const me = useLoad('/me');
  const example = `${me.data?.name ?? '예한'} 트리 방문해보세요!`;
  const { send, error, busy } = useSend(`/trees/${id}/promos`, () =>
    navigate(`/trees/${id}/promoted`, { replace: true }));
  const submit = (e) => {
    e.preventDefault();
    send({ message });
  };
  return (
    <Screen as="form" onSubmit={submit}>
      <Header back={`/trees/${id}`} />
      <div className="pad">
        <h1 className="title">내 트리 홍보하고 가기</h1>
        <div className="preview">
          <Bubble tail>{message || example}</Bubble>
          <img src="/img/snowman.png" alt="눈사자" />
        </div>
        <label>말풍선 문구
          <input className="field" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={20} required placeholder={`예) ${example}`} />
        </label>
        <p className="hint">20자까지 쓸 수 있어요.</p>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
      <div className="actions">
        <NextButton type="submit" label="말풍선 두고 가기" disabled={busy} />
      </div>
      <Footer />
    </Screen>
  );
}

function Promoted() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error } = useLoad(`/trees/${id}`);
  if (!data) return <Status error={error} />;
  return (
    <Screen tone="sunset">
      <Header back={`/trees/${id}`} light />
      <TreeStage name={data.name} promos={data.promos} ornaments={data.ornaments} bio={data.bio} />
      <div className="center compact">
        <h2>내 트리를 두고 왔어요!</h2>
        <p>친구들이 말풍선을 클릭하고 찾아올 거예요.</p>
        <Button onClick={() => navigate('/town')}>멋사 타운으로 돌아가기</Button>
      </div>
      <Footer />
    </Screen>
  );
}

function Login() {
  const navigate = useNavigate();
  // /login?test : 처음 설정하는 화면을 다시 보여준다. 아무것도 저장하지 않는다.
  const [params] = useSearchParams();
  const test = params.has('test');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [lines, setLines] = useState(['', '', '']);
  const { data: trees = [] } = useLoad('/trees');
  const found = trees.find((t) => t.fullName === name.trim());
  const first = test || (!!found && !found.claimed);
  const needsBio = test || (!!found && !found.hasBio);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (test) return navigate('/town');
    try {
      const { token } = await api('/login', { body: { name, code, confirm } });
      session.set(token);
      // 말풍선이 아직 없으면 함께 적은 것을 저장한다.
      if (needsBio) await api('/me/bio', { body: { lines } });
      navigate('/town', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <Screen as="form" onSubmit={submit}>
      <Header back="/" />
      <div className="pad">
        <h1 className="title">개인 번호 설정</h1>
        <label>이름
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="username" placeholder="성까지 포함한 이름을 적어 주세요" />
        </label>
        <label>개인 코드 4자리
          <input className="field" type="password" inputMode="numeric" pattern="[0-9]{4}" value={code} onChange={(e) => setCode(e.target.value)} maxLength={4} required autoComplete="current-password" />
        </label>
        {first && (
          <label>코드 한 번 더
          <input className="field" type="password" inputMode="numeric" pattern="[0-9]{4}" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={4} required autoComplete="new-password" />
        </label>
        )}
        <p className="hint">{first ? '번호는 지금 한 번만 정할 수 있어요.' : found ? '이미 정한 번호를 입력해 주세요.' : '번호는 처음 한 번만 정해요.'}</p>
        {needsBio && (
          <>
            <b className="bio-title">내 트리에 방문한 멋사에게 보여줄 말풍선을 작성해주세요.</b>
            <p className="hint">무슨 프로젝트, 파트를 맡았는지,<br />어떤 사람인지 다른 멋사들이 떠올릴 수 있도록 10자 내로 적어주세요.</p>
            {lines.map((line, i) => (
              <input key={i} className="field" value={line} maxLength={10} required={i === 0} aria-label={`말풍선 ${i + 1}`}
                placeholder={['파트나 프로젝트', '말풍선 2 (선택)', '말풍선 3 (선택)'][i]}
                onChange={(e) => setLines(lines.map((l, n) => (n === i ? e.target.value : l)))} />
            ))}
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
      <div className="actions">
        <NextButton type="submit" label="입장하기" />
      </div>
      <Footer />
    </Screen>
  );
}

// 가영 계정 전용 미리보기에 쓰는 가짜 편지. 실제 편지는 서버가 공개일까지 보내지 않는다.
const SAMPLE_LETTERS = [
  { id: 1, ornament: 'pink', sender: '익명의 멋사', body: '멋사 가지 마라...'.repeat(10) },
  { id: 2, ornament: 'hood', sender: '치이카와', body: '한 해 동안 고마웠어! 메리 크리스마스' },
  { id: 3, ornament: 'orange', sender: '기니피그', body: '내년에도 같이 재미있게 하자!' },
];

function Mine() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data, error } = useLoad('/me/letters');
  const [index, setIndex] = useState(0);
  const strip = useRef(null);
  // 선택한 보낸이가 목록 밖으로 나가면, 그 사람이 맨 앞에 오도록 목록을 넘긴다.
  useEffect(() => {
    const box = strip.current;
    const item = box?.children[index];
    if (!item) return;
    const b = box.getBoundingClientRect();
    const i = item.getBoundingClientRect();
    if (i.left < b.left || i.right > b.right) box.scrollTo({ left: box.scrollLeft + i.left - b.left, behavior: 'smooth' });
  }, [index, data]);
  if (!data) return <Status error={error} />;

  const { tree } = data;
  const preview = tree.name === '가영' && params.has('preview');
  const isOpen = preview || data.isOpen;
  const letters = preview ? SAMPLE_LETTERS : data.letters;
  if (!isOpen) {
    return (
      <Screen tone="sunset">
        <Header />
        <div className="center">
          <img className="sealed" src="/img/envelope.svg" alt="" />
          <h1 className="title">아직은 비밀이에요</h1>
          <p>12월 17일 목요일 저녁 8시가 되면 내 트리와<br />친구들이 남긴 편지를 볼 수 있어요.</p>
          <Button className="ghost" onClick={() => navigate('/town')}>멋사 타운으로 돌아가기</Button>
          {tree.name === '가영' && <Link className="preview-link" to="/my?preview">오픈 화면 미리보기</Link>}
        </div>
        <Footer />
      </Screen>
    );
  }

  const letter = letters[index];
  return (
    <Screen tone="tree">
      <Header light />
      <Fireworks id={tree.id} replay={preview} />
      <div className="tree-stage open">
        <Snow />
        <h1>크리스마스 {tree.name} 트리 오픈!</h1>
        <p>{preview ? '미리보기예요. 편지는 예시예요.' : letters.length ? '편지를 확인해보세요.' : '아직 도착한 편지가 없어요.'}</p>
        <div className="tree-art">
          <div className="tree-3d">
            <Tree3D label={`${tree.name}의 크리스마스 트리`} items={letters} onPick={setIndex} />
          </div>
        </div>
      </div>
      {letter && (
        <div className="pad">
          <h2>받은 편지</h2>
          <div className="senders" ref={strip}>
            {letters.map((l, i) => (
              <button key={l.id} className={i === index ? 'on' : ''} onClick={() => setIndex(i)}>
                <img src={ornament(l.ornament).src} alt="" />{l.sender}
              </button>
            ))}
          </div>
          <article className="letter">
            <h3>{letter.sender}</h3>
            <p>{letter.body}</p>
          </article>
        </div>
      )}
      <div className="actions">
        {letters.length > 1 && <NextButton label="다음 편지" onClick={() => setIndex((index + 1) % letters.length)} />}
      </div>
      <Footer />
    </Screen>
  );
}

// 로그인(번호 설정)을 해야 볼 수 있는 화면
const Private = ({ children }) => (session.get() ? children : <Navigate to="/login" replace />);

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Invite />} />
        <Route path="/login" element={<Login />} />
        <Route path="/town" element={<Private><Town /></Private>} />
        <Route path="/trees/:id" element={<Private><Tree /></Private>} />
        <Route path="/trees/:id/write" element={<Private><Write /></Private>} />
        <Route path="/trees/:id/sent" element={<Private><Sent /></Private>} />
        <Route path="/trees/:id/promo" element={<Private><Promo /></Private>} />
        <Route path="/trees/:id/promoted" element={<Private><Promoted /></Private>} />
        <Route path="/my" element={<Private><Mine /></Private>} />
        <Route path="*" element={<Invite />} />
      </Routes>
    </BrowserRouter>
  );
}
