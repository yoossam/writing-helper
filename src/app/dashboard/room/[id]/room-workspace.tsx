import { getActivityTeacherDetail } from "@/features/activities/teacher-detail/registry";
import type { ActivityType } from "@/features/activities/types";

/**
 * 활동 세션 화면의 껍데기 — 왼쪽 `활동 내용`, 오른쪽 `참여 현황`.
 * 화면을 아래로 스크롤하지 않고도 20명 학생 현황과 활동 내용을 한눈에 볼 수 있도록 상단 여백을 컴팩트하게 최적화.
 */
export function RoomWorkspace({
  room,
  statusSlot,
  chipsSlot,
  participationSlot,
}: {
  room: {
    id: string;
    title: string;
    topic: string;
    topicDescription: string;
    subjectType: string | null;
    gradeLevel: string | null;
    activityType: string | null;
    activityConfig: unknown;
  };
  statusSlot: React.ReactNode;
  chipsSlot: React.ReactNode;
  participationSlot: React.ReactNode;
}) {
  const renderDetail = getActivityTeacherDetail(room.activityType);

  return (
    <>
      {/* 제목은 카드 없이 바탕 위에 — 아지트 교사 화면과 같은 자리·크기 */}
      <div className="lab-room-heading">
        <h1>{room.title}</h1>
        <div className="flex flex-wrap items-center gap-1.5">
          {statusSlot}
          {chipsSlot}
        </div>
        {room.topic && <p>주제: {room.topic}</p>}
      </div>

      {/* 좌우 2단 분할 레이아웃 (좌측 내용, 우측 20명 학생 현황) */}
      <div className="mt-3 grid gap-3.5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)] items-start">
        {/* 좌측: 활동 내용 */}
        <div className="space-y-2 min-w-0">
          <h2 className="lab-section-title">활동 내용</h2>
          {renderDetail ? (
            renderDetail({
              activityType: room.activityType as ActivityType,
              config: room.activityConfig,
              room: {
                id: room.id,
                title: room.title,
                topic: room.topic,
                topicDescription: room.topicDescription,
                subjectType: room.subjectType,
                gradeLevel: room.gradeLevel,
              },
            })
          ) : (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-4">
              <p className="text-sm text-gray-400">이 활동은 아직 내용 화면이 없습니다.</p>
            </div>
          )}
        </div>

        {/* 우측: 참여 현황 */}
        <div className="space-y-2 min-w-0">
          <h2 className="lab-section-title">학생 활동 현황</h2>
          {participationSlot}
        </div>
      </div>
    </>
  );
}
