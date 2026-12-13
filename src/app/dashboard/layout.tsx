import { redirect } from "next/navigation";
import { getTeacherProfile, signOut } from "@/app/actions/auth-actions";
import { DashboardNav, DashboardBrandLink } from "./dashboard-nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await getTeacherProfile();
  if (!profile) redirect("/access-denied");

  return (
    <div className="lab-shell">
      {/* 아지트 교사 화면과 같은 왼쪽 기둥: 브랜드 → 메뉴 → 계정(2026-12-13). 1023px 이하에서는 위로 편다. */}
      <header className="lab-shell__side">
        {/* 끄적끄적 아지트 글쓰기 연구소 브랜드 링크 (활성 학급 유지) */}
        <DashboardBrandLink />
        <DashboardNav />
        <div className="lab-shell__account">
          <span className="lab-profile">{profile?.name} 선생님</span>
          <form action={signOut}>
            <button type="submit" className="lab-button lab-button--quiet">로그아웃</button>
          </form>
        </div>
      </header>
      <div className="lab-shell__body">{children}</div>
    </div>
  );
}
