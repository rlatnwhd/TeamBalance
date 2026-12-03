import { Brand } from './ui';
import './landing.css';

export function Landing({signedIn}: {signedIn: boolean}) {
  const accountLink = signedIn ? '#/workspace' : '#/login';
  return <div className="landing">
    <header className="landing-top"><div>
      <a className="wordmark" href="#/" aria-label="TeamBalance 홈"><Brand /></a>
      <a className="landing-login" href={accountLink}>{signedIn ? '작업실 열기' : '로그인'}</a>
    </div></header>
    <main id="main">
      <section className="landing-intro">
        <p className="landing-kicker">대학 팀 프로젝트 작업실</p>
        <h1>함께 시작하고,<br />제때 끝내는 팀플.</h1>
        <p>과제를 공유하고, 팀원과 역할을 나누고,<br className="desktop-break" /> 모두가 같은 진행판에서 다음에 할 일을 확인해요.</p>
      </section>
      <figure className="landing-overview">
        <img src="/workroom-overview.webp" width="1370" height="810" alt="TeamBalance 교수 작업실 예시. 과제 마감일, 팀별 진행률, 진행 중인 업무가 한 화면에 표시됩니다." fetchPriority="high" />
        <figcaption>교수 작업실 · 전체 팀의 업무와 진행률</figcaption>
      </figure>
      <section className="landing-story">
        <div><h2>정한 역할을<br />진행판에서 함께 확인해요.</h2><p>업무를 맡을 사람과 예상 시간을 확정하면 할 일, 진행 중, 완료로 일의 흐름을 볼 수 있어요.</p></div>
        <figure><img src="/workroom-board.webp" width="1370" height="810" alt="팀 진행판 예시. 할 일, 진행 중, 완료 열에 담당자와 예상 시간이 표시됩니다." loading="lazy" /><figcaption>팀 진행판 · 역할 배정 후 업무 상태 관리</figcaption></figure>
      </section>
    </main>
    <footer className="site-footer"><Brand /><a href={accountLink}>{signedIn ? '작업실 열기' : '로그인'}</a></footer>
  </div>;
}
