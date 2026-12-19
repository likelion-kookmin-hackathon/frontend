"use client";
import { useState } from "react";
import TimerSheet from "@/components/TimerSheet";
import { useRequireProfile } from "@/components/useRequireProfile";
import Icon from "@/components/Icon";

// TODO: 스터디룸은 백엔드 API가 없어서 화면 안에서만 동작하는 예시 데이터예요. API가 생기면 이 상수들만 교체하세요.
interface Goal {
  id: number;
  text: string;
  likes: number;
  liked: boolean;
}
const GOALS: Goal[] = [
  { id: 1, text: "오늘 1시간 이상 독서하기", likes: 1, liked: false },
  { id: 2, text: "보고서 초안 마무리하고 자요", likes: 3, liked: false },
  { id: 3, text: "데이터 구조 정리한 끝내고 자야지 화이팅", likes: 24, liked: false },
];
const RANKING = [
  { name: "운영체제 (1분반)", pct: 90 },
  { name: "데이터 구조 (2분반)", pct: 90 },
  { name: "미디어디자인 (1분반)", pct: 80 },
  { name: "언어의 이해 (3분반)", pct: 80 },
];
const RANK_CLS = ["gold", "blue", "peach", "gray"];
interface Friend {
  name: string;
  status: "study" | "rest";
}
const FRIENDS: Friend[] = [
  { name: "민지", status: "study" },
  { name: "지우", status: "study" },
  { name: "예린", status: "study" },
  { name: "현우", status: "rest" },
];
interface Room {
  id: number;
  name: string;
  members: string[];
}
const ROOMS: Room[] = [
  { id: 1, name: "운영 체제 모임", members: ["민지", "지우"] },
  { id: 2, name: "데이터 구조 모임", members: ["예린", "현우", "민지"] },
];

function Heart(_: { on?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true">
      <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.5 3 5 6.4 5c2 0 3.7 1.1 5.6 3.2C13.900 6.100 15.600 5 17.600 5 21 5 22.800 8.500 21.500 11.800 19.500 16.400 12 21 12 21z" />
    </svg>
  );
}

/** 스터디룸: 커뮤니티 랭킹, 실시간 입장, 목표 게시판, 수업별 랭킹, 친구, 친구방 */
export default function StudyPage() {
  const { state } = useRequireProfile();
  const [goals, setGoals] = useState<Goal[]>(GOALS);
  const [draft, setDraft] = useState("");
  const [friends, setFriends] = useState<Friend[]>(FRIENDS);
  const [rooms, setRooms] = useState<Room[]>(ROOMS);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState("");
  const [makingRoom, setMakingRoom] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [toast, setToast] = useState("");
  const [timerOpen, setTimerOpen] = useState(false);

  if (!state.profile) return <main className="app muted">불러오는 중…</main>;

  const top = [...goals].sort((a, b) => b.likes - a.likes)[0];
  const say = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(""), 1800);
  };

  function post() {
    if (!draft.trim()) return;
    setGoals([{ id: Date.now(), text: draft.trim(), likes: 0, liked: false }, ...goals]);
    setDraft("");
  }
  function like(id: number) {
    setGoals(goals.map((g) => (g.id === id ? { ...g, liked: !g.liked, likes: g.likes + (g.liked ? -1 : 1) } : g)));
  }
  function search() {
    const q = query.trim();
    if (!q) return;
    const found = friends.find((f) => f.name.includes(q));
    if (found) setResult(`${found.name}님은 이미 친구예요.`);
    else {
      setFriends([...friends, { name: q, status: "rest" }]);
      setResult(`${q}님을 친구로 추가했어요.`);
      setQuery("");
    }
  }
  function addRoom() {
    if (!roomName.trim()) return;
    setRooms([...rooms, { id: Date.now(), name: roomName.trim(), members: [] }]);
    setRoomName("");
    setMakingRoom(false);
  }

  return (
    <main className="app study">
      <header className="home-top">
        <h1 style={{ margin: 0, fontSize: 24 }}>스터디룸</h1>
        <div className="row" style={{ gap: 0 }}>
          <button className="icon-btn" aria-label="다크모드" disabled><Icon name="moon" /></button>
          <button className="icon-btn" aria-label="알림" disabled><Icon name="bell" /></button>
        </div>
      </header>

      <section className="rank-banner" aria-label="커뮤니티 랭킹">
        <span className="flag"><Icon name="flag" /></span>
        <div className="txt">
          <span>커뮤니티 랭킹</span>
          <b>{top?.text ?? "오늘의 목표를 올려 보세요"}</b>
        </div>
        {top && <span className="heart-n"><Heart on /> {top.likes}</span>}
      </section>

      <section className="live-card">
        <div className="txt">
          <small>스터디 1</small>
          <b>실시간 스터디룸 입장</b>
          <span>친구들과 함께 집중해 보세요</span>
        </div>
        <div className="live-ph">문</div>
        <button className="go" aria-label="스터디룸 입장" onClick={() => setTimerOpen(true)}>
          <Icon name="arrow" />
        </button>
      </section>

      <div className="sec-head">
        <h2>목표 게시판</h2>
        <button className="icon-btn small" aria-label="전체 보기" onClick={() => say("전체 보기는 준비 중이에요")}><Icon name="chevron" /></button>
      </div>
      <section className="card goal-board">
        {goals.slice(0, 4).map((g) => (
          <div key={g.id} className="goal-row">
            <span className="av"><Icon name="user" /></span>
            <span className="anon">익명</span>
            <span className="gt">{g.text}</span>
            <button className={`likes${g.liked ? " on" : ""}`} onClick={() => like(g.id)} aria-label="좋아요" aria-pressed={g.liked}>
              <Heart on /> {g.likes}
            </button>
          </div>
        ))}
        <div className="goal-input">
          <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && post()} placeholder="오늘의 목표를 작성해 보세요" aria-label="오늘의 목표" />
          <button onClick={post} disabled={!draft.trim()}>게시</button>
        </div>
      </section>

      <div className="sec-head">
        <h2>수업별 주간 랭킹</h2>
        <button className="link-gray" onClick={() => say("전체 랭킹은 준비 중이에요")}>전체보기 ›</button>
      </div>
      <section className="card rank-list">
        {RANKING.map((r, i) => (
          <div key={r.name} className="rk-row">
            <span className={`rk-no ${RANK_CLS[i]}`}>{i + 1}</span>
            <b>{r.name}</b>
            <span className="muted pct">{r.pct}%</span>
          </div>
        ))}
      </section>

      <div className="sec-head">
        <h2>친구</h2>
        <button className="link-gray" onClick={() => document.getElementById("friend-search")?.focus()}>
          친구추가 <Icon name="userplus" />
        </button>
      </div>
      <div className="friends">
        {friends.map((f) => (
          <div key={f.name} className="friend">
            <span className="ph-box">프로필</span>
            <b>{f.name}</b>
            <span className={f.status === "study" ? "st on" : "st"}>{f.status === "study" ? "공부하기" : "휴식중"}</span>
          </div>
        ))}
      </div>

      <div className="sec-head">
        <h2>친구방</h2>
        <button className="link-blue" onClick={() => setMakingRoom(!makingRoom)}>+ 만들기</button>
      </div>
      {makingRoom && (
        <div className="goal-input" style={{ marginBottom: 10 }}>
          <input value={roomName} onChange={(e) => setRoomName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addRoom()} placeholder="방 이름을 입력해 주세요" aria-label="방 이름" />
          <button onClick={addRoom} disabled={!roomName.trim()}>만들기</button>
        </div>
      )}
      {rooms.map((r) => (
        <button key={r.id} className="room" onClick={() => say("친구방 입장은 준비 중이에요")}>
          <span className="ph-box sm">방</span>
          <span className="rt">
            <b>{r.name}</b>
            <span className="muted">{r.members.length ? r.members.join(", ") : "아직 멤버가 없어요"}</span>
          </span>
          <span className="cnt"><Icon name="users" /> {r.members.length}</span>
        </button>
      ))}

      <h2 style={{ marginTop: 26 }}>친구 이름 검색</h2>
      <div className="goal-input search">
        <span className="si"><Icon name="search" /></span>
        <input id="friend-search" value={query} onChange={(e) => { setQuery(e.target.value); setResult(""); }} onKeyDown={(e) => e.key === "Enter" && search()} placeholder="친구 이름" aria-label="친구 이름 검색" />
        <button onClick={search} disabled={!query.trim()}>검색</button>
      </div>
      {result && <p className="muted" style={{ marginTop: 8 }}>{result}</p>}

      {toast && <div className="toast" role="status">{toast}</div>}
      {timerOpen && <TimerSheet onClose={() => setTimerOpen(false)} />}
    </main>
  );
}
