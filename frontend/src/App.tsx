import { Navigate, Route, Routes } from 'react-router'
import Layout from './components/Layout.tsx'
import ExamPage from './pages/ExamPage.tsx'
import StudySetupPage from './pages/StudySetupPage.tsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/study" replace />} />
        {/* 출제 설정 + 문제 생성 중 */}
        <Route path="/study" element={<StudySetupPage />} />
        {/* 시험지 + 채점 결과 + 다시 풀기. 새로고침해도 exam_id 로 이어서 본다 */}
        <Route path="/study/exams/:examId" element={<ExamPage />} />
        <Route path="*" element={<Navigate to="/study" replace />} />
      </Route>
    </Routes>
  )
}
