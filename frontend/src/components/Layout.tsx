import { NavLink, Outlet } from 'react-router'

const SOON = ['면접 코치', '문서함', '학습 기록']

export default function Layout() {
  return (
    <div className="app">
      <header className="header">
        <strong className="brand">AI 코치</strong>
        <nav className="nav">
          <NavLink to="/study" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            학습 코치
          </NavLink>
          {SOON.map((name) => (
            <span key={name} className="nav-link disabled" title="준비 중">
              {name}
            </span>
          ))}
        </nav>
        {/* 로그인 단계에서 사용자 이름과 로그아웃 버튼으로 바꾼다 */}
        <span className="user">로그인 전</span>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
