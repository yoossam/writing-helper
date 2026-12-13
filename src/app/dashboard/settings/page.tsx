"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import {
  deleteQuestionCardSetting,
  getQuestionCardSettings,
  saveQuestionCardSetting,
  resetDefaultQuestionCardSettings,
} from "@/app/actions/settings-actions";
import AiGenerationModal from "./ai-generation-modal";
import type { QuestionCardSet } from "@/features/activities/types";
import {
  QUESTION_AREAS,
  getCardKeywordBadge,
  getQuestionAreaId,
} from "@/features/activities/question-generator/areas";

type EditableQuestionCardSet = {
  id: string;
  label: string;
  description: string;
  prompts: string[];
  roleId: string | null;
  isNew?: boolean;
  isEditing?: boolean;
  isExpanded?: boolean;
};

// 카테고리 기준의 원본은 features/activities/question-generator/areas.ts 하나다(학생 화면과 같은 기준).
const KEYWORD_TAGS = [
  { id: "all", label: "전체" },
  ...QUESTION_AREAS.map((area) => ({ id: area.id as string, label: area.label })),
] as const;

// 한 줄에 몇 장씩 볼지(2026-12-13 선생님 "2,3,4열로"). 이 기기에만 기억한다. 화면이 좁으면 CSS(lab-card-grid)가 알아서 줄인다.
const COLUMN_CHOICES = [2, 3, 4] as const;
const DEFAULT_COLUMNS = 3;
const COLUMNS_STORAGE_KEY = "lab-question-card-columns";

function readSavedColumns(): number {
  try {
    const saved = Number(window.localStorage.getItem(COLUMNS_STORAGE_KEY));
    return COLUMN_CHOICES.some((choice) => choice === saved) ? saved : DEFAULT_COLUMNS;
  } catch {
    return DEFAULT_COLUMNS;
  }
}

const subscribeNothing = () => () => {};

function getCardCategory(label: string): string {
  return getQuestionAreaId(label);
}

function getCardBadge(label: string): string {
  return getCardKeywordBadge(label);
}

export default function SettingsPage() {
  const [cardSets, setCardSets] = useState<EditableQuestionCardSet[]>([]);
  const [cardSettingsLoading, setCardSettingsLoading] = useState(true);
  const [cardSettingsError, setCardSettingsError] = useState("");
  const [savingCardId, setSavingCardId] = useState<string | null>(null);
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const savedColumns = useSyncExternalStore(subscribeNothing, readSavedColumns, () => DEFAULT_COLUMNS);
  const [pickedColumns, setPickedColumns] = useState<number | null>(null);
  const columns = pickedColumns ?? savedColumns;

  function changeColumns(next: number) {
    setPickedColumns(next);
    try { window.localStorage.setItem(COLUMNS_STORAGE_KEY, String(next)); } catch { /* 기억 못 해도 지금 화면은 바뀐다 */ }
  }

  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  function refreshSettings() {
    setCardSettingsLoading(true);
    getQuestionCardSettings().then((result) => {
      if (result.error) {
        setCardSettingsError(result.error);
      } else {
        setCardSets(result.cardSets.map(toEditableCardSet));
      }
      setCardSettingsLoading(false);
    });
  }

  async function handleResetDefaultRoles() {
    if (!confirm("기본 질문 카드 세트를 원본 기본값으로 되돌릴까요?\n(직접 수정한 기본 질문 내용이 초기화됩니다. 새로 추가한 카드는 유지됩니다.)")) {
      return;
    }

    setResetting(true);
    setCardSettingsError("");
    const result = await resetDefaultQuestionCardSettings();
    if (result.error) {
      setCardSettingsError(result.error);
    } else {
      refreshSettings();
    }
    setResetting(false);
  }

  useEffect(() => {
    let active = true;
    getQuestionCardSettings().then((result) => {
      if (!active) return;
      if (result.error) {
        setCardSettingsError(result.error);
      } else {
        setCardSets(result.cardSets.map(toEditableCardSet));
      }
      setCardSettingsLoading(false);
    });
    return () => { active = false; };
  }, []);

  const totalPrompts = useMemo(
    () => cardSets.reduce((count, c) => count + c.prompts.filter(Boolean).length, 0),
    [cardSets]
  );

  function updateCardSet(id: string, patch: Partial<EditableQuestionCardSet>) {
    setCardSets((prev) => prev.map((cardSet) => cardSet.id === id ? { ...cardSet, ...patch } : cardSet));
  }

  function addCardSet() {
    const nextIndex = cardSets.length + 1;
    const newCard: EditableQuestionCardSet = {
      id: `draft-card-${Date.now()}`,
      label: `새 질문 카드 ${nextIndex}`,
      description: "질문의 목적이나 방향을 적어주세요.",
      prompts: ["질문 힌트 문장 1", "질문 힌트 문장 2"],
      roleId: null,
      isNew: true,
      isEditing: true,
      isExpanded: true,
    };
    setCardSets((prev) => [newCard, ...prev]);
  }

  async function handleSaveCardSet(cardSet: EditableQuestionCardSet, index: number) {
    const validPrompts = cardSet.prompts.map((p) => p.trim()).filter(Boolean);
    if (!cardSet.label.trim()) {
      setCardSettingsError("카드 제목을 입력해주세요.");
      return;
    }
    if (validPrompts.length === 0) {
      setCardSettingsError("최소 1개 이상의 질문 힌트를 입력해주세요.");
      return;
    }

    setSavingCardId(cardSet.id);
    setCardSettingsError("");
    const result = await saveQuestionCardSetting({
      id: cardSet.isNew ? undefined : cardSet.id,
      label: cardSet.label.trim(),
      description: cardSet.description.trim(),
      prompts: validPrompts,
      roleId: cardSet.roleId,
      sortOrder: index,
    });

    if (result.error || !result.cardSet) {
      setCardSettingsError(result.error ?? "질문 카드를 저장하지 못했습니다.");
      setSavingCardId(null);
      return;
    }

    setCardSets((prev) => prev.map((item) => (
      item.id === cardSet.id
        ? { ...toEditableCardSet(result.cardSet!), isNew: false, isEditing: false, isExpanded: true }
        : item
    )));
    setSavingCardId(null);
  }

  async function handleDeleteCardSet(cardSet: EditableQuestionCardSet) {
    if (cardSet.isNew) {
      setCardSets((prev) => prev.filter((item) => item.id !== cardSet.id));
      return;
    }
    if (!confirm(`「${cardSet.label}」 카드를 삭제할까요?`)) return;

    setDeletingCardId(cardSet.id);
    setCardSettingsError("");
    const result = await deleteQuestionCardSetting(cardSet.id);
    if (result.error) {
      setCardSettingsError(result.error);
      setDeletingCardId(null);
      return;
    }

    setCardSets((prev) => prev.filter((item) => item.id !== cardSet.id));
    setDeletingCardId(null);
  }

  // 필터링된 카드 목록
  const filteredCardSets = useMemo(() => {
    return cardSets.filter((card) => {
      const category = getCardCategory(card.label);
      const matchesTag = activeTag === "all" || category === activeTag;
      const matchesSearch =
        !searchQuery.trim() ||
        card.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        card.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        card.prompts.some((p) => p.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesTag && matchesSearch;
    });
  }, [cardSets, activeTag, searchQuery]);

  const allExpanded = filteredCardSets.length > 0 && filteredCardSets.every((card) => card.isExpanded || card.isEditing);

  function toggleAllExpanded() {
    const shownIds = new Set(filteredCardSets.map((card) => card.id));
    setCardSets((prev) => prev.map((card) => (
      shownIds.has(card.id) && !card.isEditing ? { ...card, isExpanded: !allExpanded } : card
    )));
  }

  return (
    <main className="lab-page">
      <div className="lab-page__content space-y-6">
        {/* 제목은 바탕 위에. 카드 수는 제목 옆 한 줄이면 충분하다(전에는 색 상자 셋) */}
        <div className="lab-page-heading">
          <div>
            <h1>질문 카드</h1>
            <p>카드 {cardSets.length}개 · 질문 힌트 {totalPrompts}개. 학생에게 보여 줄 질문 힌트를 고치거나 더할 수 있어요.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={addCardSet} className="lab-button">
              + 새 카드 추가
            </button>
            <button type="button" onClick={() => setIsAiModalOpen(true)} className="lab-button lab-button--primary">
              AI 질문 카드 생성
            </button>
          </div>
        </div>

        {/* 액션 및 필터 바 */}
        <div className="lab-panel p-6 space-y-5">
          {/* 검색 및 키워드 탭 */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-1">
            {/* 키워드 필터 탭 */}
            <div className="lab-chips lab-chips--on-card" role="group" aria-label="질문 키워드">
              {KEYWORD_TAGS.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => setActiveTag(tag.id)}
                  aria-pressed={activeTag === tag.id}
                >
                  {tag.label}
                </button>
              ))}
            </div>

            {/* 검색창 */}
            <input
              type="text"
              placeholder="질문 또는 키워드 검색..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3.5 py-1.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300 w-full sm:w-56"
            />
          </div>

          {cardSettingsError && (
            <p className="text-red-500 text-sm bg-red-50 p-4 rounded-xl font-medium">{cardSettingsError}</p>
          )}

          {!cardSettingsLoading && filteredCardSets.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={toggleAllExpanded} aria-pressed={allExpanded} className="lab-button">
                {allExpanded ? "질문 모두 접기" : "질문 모두 보기"}
              </button>
              {/* 폰은 늘 한 줄에 한 장이라 고를 것이 없다 */}
              <div className="max-sm:hidden">
                <div className="lab-segment" role="group" aria-label="한 줄에 보이는 카드 수">
                  {COLUMN_CHOICES.map((choice) => (
                    <button key={choice} type="button" aria-pressed={columns === choice} onClick={() => changeColumns(choice)}>
                      {choice}열
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 질문 카드 목록 — 고른 열 수만큼 나란히, 고치는 카드는 한 줄을 다 쓴다 */}
          {cardSettingsLoading ? (
            <div className="rounded-2xl border border-dashed border-gray-200 px-6 py-12 text-center text-gray-400">
              질문 카드를 불러오고 있어요...
            </div>
          ) : filteredCardSets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 px-6 py-12 text-center text-gray-400">
              해당하는 질문 카드가 없습니다.
            </div>
          ) : (
            <div className={`lab-card-grid ${filteredCardSets.some((card) => card.isExpanded) ? "items-start" : ""}`} style={{ "--lab-card-columns": columns } as CSSProperties}>
              {filteredCardSets.map((card, index) => {
                const badge = getCardBadge(card.label);

                return (
                  <div
                    key={card.id}
                    className={`flex flex-col rounded-2xl border bg-white shadow-2xs transition-colors overflow-hidden ${card.isEditing ? "col-span-full" : ""} ${
                      card.isNew
                        ? "border-indigo-400 ring-2 ring-indigo-100"
                        : card.isEditing
                          ? "border-indigo-300 shadow-sm"
                          : "border-gray-200/90 hover:border-gray-300"
                    }`}
                  >
                    {/* 카드 요약 헤더 바 */}
                    <div className="p-4 flex flex-1 flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="min-w-0 font-bold text-gray-900 text-base leading-snug [word-break:keep-all] [overflow-wrap:anywhere]">
                          {card.label}
                        </h3>
                        <span className="text-sm text-gray-500 shrink-0">질문 {card.prompts.length}개</span>
                      </div>
                      {/* 이름표가 제목과 같은 말이면(기본 카드 12장) 두 번 쓰지 않는다 */}
                      {badge !== card.label.trim() && (
                        <span className="lab-chip self-start rounded-full">
                          <span>{badge}</span>
                        </span>
                      )}
                      <p className="text-sm text-gray-500 leading-relaxed [word-break:keep-all] [overflow-wrap:anywhere]">
                        {card.description || "설명 없음"}
                      </p>

                      {/* 액션 버튼 */}
                      <div className="-mx-2 mt-auto flex flex-wrap items-center gap-1">
                        {!card.isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => updateCardSet(card.id, { isExpanded: !card.isExpanded })}
                              className="lab-text-button"
                            >
                              {card.isExpanded ? "질문 접기" : "질문 보기"}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateCardSet(card.id, { isEditing: true, isExpanded: true })}
                              className="lab-text-button"
                            >
                              수정
                            </button>
                          </>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => handleDeleteCardSet(card)}
                          disabled={deletingCardId === card.id}
                          className="lab-text-button lab-text-button--danger"
                        >
                          삭제
                        </button>
                      </div>
                    </div>

                    {/* 1. 조회 모드: 질문 힌트 목록 펼침 */}
                    {card.isExpanded && !card.isEditing && (
                      <div className="px-4 py-3 border-t border-gray-100 bg-gray-50/50">
                        <ol aria-label={`${card.label} 질문 힌트`} className="space-y-1.5">
                          {card.prompts.map((prompt, pIdx) => (
                            <li key={pIdx} className="flex items-start gap-2 text-sm text-gray-800 leading-relaxed">
                              <span className="shrink-0 font-bold text-indigo-700">{pIdx + 1}</span>
                              <span className="min-w-0 flex-1 [word-break:keep-all] [overflow-wrap:anywhere]">{prompt}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* 2. 편집 모드: 개별 질문 수정 입력 패널 */}
                    {card.isEditing && (
                      <div className="px-5 pb-5 pt-3 border-t border-indigo-100 bg-indigo-50/20 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">카드 제목</label>
                            <input
                              type="text"
                              value={card.label}
                              onChange={(e) => updateCardSet(card.id, { label: e.target.value })}
                              className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 font-bold text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-300"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">카드 설명</label>
                            <input
                              type="text"
                              value={card.description}
                              onChange={(e) => updateCardSet(card.id, { description: e.target.value })}
                              className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 text-gray-600 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-300"
                            />
                          </div>
                        </div>

                        {/* 개별 질문 리스트 수정 */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="block text-sm font-bold text-gray-700">
                              질문 힌트 문장 ({card.prompts.length}개)
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                updateCardSet(card.id, {
                                  prompts: [...card.prompts, "새 질문 힌트를 입력하세요."],
                                });
                              }}
                              className="text-sm font-bold text-indigo-600 hover:text-indigo-800 bg-white border border-indigo-200 px-2.5 py-1 rounded-lg transition-colors"
                            >
                              + 질문 추가
                            </button>
                          </div>

                          <div className="space-y-2">
                            {card.prompts.map((prompt, pIdx) => (
                              <div key={pIdx} className="flex items-center gap-2 bg-white p-2 rounded-xl border border-gray-200">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-600 text-sm font-bold">
                                  {pIdx + 1}
                                </span>
                                <input
                                  type="text"
                                  value={prompt}
                                  onChange={(e) => {
                                    const nextPrompts = [...card.prompts];
                                    nextPrompts[pIdx] = e.target.value;
                                    updateCardSet(card.id, { prompts: nextPrompts });
                                  }}
                                  className="w-full text-sm text-gray-800 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextPrompts = card.prompts.filter((_, idx) => idx !== pIdx);
                                    updateCardSet(card.id, { prompts: nextPrompts });
                                  }}
                                  className="text-gray-400 hover:text-red-500 text-sm px-1.5 py-0.5 rounded"
                                  title="질문 삭제"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* 저장 및 취소 버튼 */}
                        <div className="flex justify-end gap-2 pt-2 border-t border-gray-200/60">
                          <button
                            type="button"
                            onClick={() => {
                              if (card.isNew) {
                                setCardSets((prev) => prev.filter((item) => item.id !== card.id));
                              } else {
                                updateCardSet(card.id, { isEditing: false });
                              }
                            }}
                            className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-800 bg-white border border-gray-200 rounded-xl"
                          >
                            취소
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveCardSet(card, index)}
                            disabled={savingCardId === card.id}
                            className="px-5 py-2 text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-2xs transition-all disabled:opacity-50"
                          >
                            {savingCardId === card.id ? "저장 중..." : "저장 완료"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex justify-end border-t border-gray-100 pt-3">
            <button
              type="button"
              onClick={handleResetDefaultRoles}
              disabled={resetting}
              className="lab-text-button lab-text-button--danger"
            >
              {resetting ? "되돌리는 중..." : "모든 카드를 기본값으로 되돌리기"}
            </button>
          </div>
        </div>
      </div>

      {isAiModalOpen && (
        <AiGenerationModal
          isOpen={isAiModalOpen}
          onClose={() => setIsAiModalOpen(false)}
          onSuccess={() => {
            setIsAiModalOpen(false);
            refreshSettings();
          }}
        />
      )}
    </main>
  );
}

function toEditableCardSet(cardSet: QuestionCardSet): EditableQuestionCardSet {
  return {
    id: cardSet.id,
    label: cardSet.label,
    description: cardSet.description,
    prompts: [...cardSet.prompts],
    roleId: null,
    isEditing: false,
    isExpanded: false,
  };
}
