"use client";

import { useState } from "react";
import Link from "next/link";
import { isActivityType, type ActivityType } from "@/features/activities/types";
import { EditRoomButton } from "./edit-room-button";
import { DeleteRoomButton } from "./delete-room-button";

export interface ClassRoomCard {
  id: string;
  title: string;
  topic: string;
  topic_description: string;
  subject_type: string | null;
  activity_type: string | null;
  is_active: boolean;
  created_at: string;
}

// 한자 활용 문장은 새로 만들 수 없지만 옛 활동이 남아 있을 수 있다 — 전에는 `글 개요짜기`로 잘못 적혔다.
const KIND_LABEL: Record<ActivityType, string> = {
  outline_builder: "글 개요 짜기",
  question_generator: "질문 만들기",
  question_voting: "좋은 질문 고르기",
  one_line_share: "한줄모아",
  hanja_writing: "한자 활용 문장",
};

const kindOf = (room: ClassRoomCard): ActivityType => (
  isActivityType(room.activity_type) ? room.activity_type : "outline_builder"
);

/**
 * 학급의 활동 목록 — 아지트 `선생님 과제`와 같은 짜임(2026-12-13).
 * 진행 중·종료는 위 구간 단추로 바꾸고, 활동 종류는 있는 것만 칩으로 거른다.
 * 전에는 진행 중·종료가 같은 거르기 줄을 하나씩 달고 위아래로 놓여 종료 활동까지 길게 내려가야 했다.
 */
export function RoomsBoard({ rooms, classId }: { rooms: ClassRoomCard[]; classId: string }) {
  const activeRooms = rooms.filter((room) => room.is_active);
  const closedRooms = rooms.filter((room) => !room.is_active);
  const [showClosed, setShowClosed] = useState(false);
  const [kind, setKind] = useState<ActivityType | "all">("all");

  // 종료 활동을 다 지우면 그 구간이 사라지므로 진행 중으로 돌아온다.
  const closedView = showClosed && closedRooms.length > 0;
  const shown = closedView ? closedRooms : activeRooms;
  const kinds = (Object.keys(KIND_LABEL) as ActivityType[])
    .map((type) => ({ type, count: shown.filter((room) => kindOf(room) === type).length }))
    .filter((item) => item.count > 0);
  const activeKind = kinds.some((item) => item.type === kind) ? kind : "all";
  const filtered = activeKind === "all" ? shown : shown.filter((room) => kindOf(room) === activeKind);

  return (
    <section aria-label="활동 목록" className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="lab-segment" role="group" aria-label="활동 상태">
          <button type="button" aria-pressed={!closedView} onClick={() => setShowClosed(false)}>
            진행 중 {activeRooms.length}
          </button>
          {closedRooms.length > 0 && (
            <button type="button" aria-pressed={closedView} onClick={() => setShowClosed(true)}>
              종료 {closedRooms.length}
            </button>
          )}
        </div>
        {kinds.length > 1 && (
          <div className="lab-chips" role="group" aria-label="활동 종류">
            <button type="button" aria-pressed={activeKind === "all"} onClick={() => setKind("all")}>전체</button>
            {kinds.map((item) => (
              <button key={item.type} type="button" aria-pressed={activeKind === item.type} onClick={() => setKind(item.type)}>
                {KIND_LABEL[item.type]} {item.count}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="lab-panel lab-empty">
          <p className="text-base text-gray-500">진행 중인 활동이 없어요.</p>
          <Link href={`/dashboard/room/new?class_id=${classId}`} className="lab-button mt-4">
            새 활동 만들기
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((room) => (
            <article key={room.id} className="lab-panel lab-room-card">
              <Link href={`/dashboard/room/${room.id}`} className="lab-room-card__link">
                <span className="lab-room-card__kind">{KIND_LABEL[kindOf(room)]}</span>
                <h2 className="lab-room-card__title">{room.title}</h2>
                <p className="lab-room-card__topic">{room.topic}</p>
                <p className="lab-room-card__date">
                  {new Date(room.created_at).toLocaleDateString("ko-KR")}
                  {room.subject_type && room.subject_type !== "null" && ` · ${room.subject_type}`}
                </p>
              </Link>
              <div className="lab-room-card__action">
                {room.is_active ? (
                  <EditRoomButton
                    roomId={room.id}
                    title={room.title}
                    topic={room.topic}
                    topicDescription={room.topic_description}
                  />
                ) : (
                  <DeleteRoomButton roomId={room.id} />
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
