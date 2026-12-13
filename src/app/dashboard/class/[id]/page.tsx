import Link from "next/link";
import { notFound } from "next/navigation";
import { getClasses, getClassWorkspace } from "@/app/actions/class-actions";
import { isActivityType } from "@/features/activities/types";
import { DraftSessionsPanel } from "./draft-sessions-panel";
import { RoomsBoard, type ClassRoomCard } from "./rooms-board";

export default async function ClassDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const integratedRoster = process.env.LAB_SSO_ENABLED === "true";
  const [workspace, classes] = await Promise.all([getClassWorkspace(id), getClasses()]);
  if (!workspace) notFound();

  // 학급이 하나뿐인 선생님에게는 `학급 목록` 으로 가는 길이 제자리걸음이다.
  // `/dashboard` 는 학급이 1개면 곧바로 그 학급으로 되돌려 보내기 때문이다(dashboard/page.tsx).
  // 즉 눌러도 화면만 깜빡이고 같은 자리로 돌아온다. 2026-09-09 기준 승인 교사 526명 중
  // 506명이 학급 1개라, 대부분에게는 아무 일도 하지 않는 버튼이었다.
  // 학급이 여럿인 선생님에게는 다른 학급으로 넘어가는 유일한 길이므로 그대로 둔다.
  const canSwitchClass = classes.length > 1;
  const { class: cls, rooms } = workspace;

  const cards: ClassRoomCard[] = rooms
    .filter((room) => room.activity_type == null || isActivityType(room.activity_type))
    .map((room) => ({
      id: room.id,
      title: room.title,
      topic: room.topic,
      topic_description: room.topic_description ?? "",
      subject_type: room.subject_type ?? null,
      activity_type: room.activity_type ?? null,
      is_active: room.is_active,
      created_at: room.created_at,
    }))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <main className="lab-page">
      <div className="lab-page__content">
        {canSwitchClass && (
          <Link href="/dashboard" className="lab-breadcrumb">← 학급 목록</Link>
        )}
        <div className="lab-page-heading">
          <div>
            <div className="flex items-center gap-3">
              <h1>{cls.name}</h1>
              <span className="lab-chip">{cls.grade_level}</span>
            </div>
            <p>
              {integratedRoster
                ? "아지트 학생 명단으로 글쓰기 활동을 운영합니다."
                : "학생 명단과 글쓰기 활동 세션을 한곳에서 관리합니다."}
            </p>
          </div>
          <Link href={`/dashboard/room/new?class_id=${id}`} className="lab-button lab-button--primary">
            + 활동 만들기
          </Link>
        </div>

        {/* 학생 명단 칸을 없앴다(2026-08-19). 학생은 아지트에서 바로 들어오므로 QR·번호 입장을
            쓰지 않고, 명단은 아지트 학급이 원본이라 여기서 관리할 일이 없다.
            활동 목록이 화면 전체를 쓴다. */}
        <div className="space-y-7">
          <DraftSessionsPanel classId={id} />

          <RoomsBoard rooms={cards} classId={id} />
        </div>
      </div>
    </main>
  );
}
