import type { DailySummary } from "../domain/DailySummary";
import type { DailyOverview } from "../domain/DailyOverview";
import { formatDeleted, formatSigned } from "./StatsPresentation";

export function formatStatusBarText(
    summary: DailySummary
): string {
    return (
        `今日 +${summary.added.total}` +
        ` · 净增 ${formatSigned(summary.net.total)}`
    );
}

export function formatStatusBarTooltip(
    summary: DailySummary
): string {
    return [
        `新增：${summary.added.total}`,
        `删除：${formatDeleted(summary.deleted.total)}`,
        `净增：${formatSigned(summary.net.total)}`,
        `活跃文件：${summary.activeFiles}`
    ].join("\n");
}

export function formatGoalStatusBarText(
  overview: DailyOverview
): string {
  const {
    goal
  } = overview;

  return (
    `今日 +${goal.current}` +
    ` / ${goal.goal}` +
    ` · ${goal.percentage}%`
  );
}


export function formatGoalStatusBarTooltip(
  overview: DailyOverview
): string {
  const {
    summary,
    goal
  } = overview;

  const net = formatSigned(summary.net.total);

  return [
    `今日新增：${summary.added.total}`,
    `今日删除：${formatDeleted(summary.deleted.total)}`,
    `今日净增：${net}`,
    `活跃文件：${summary.activeFiles}`,
    "",
    `每日目标：${goal.goal}`,
    `完成进度：${goal.percentage}%`,
    goal.completed
      ? "今日目标：已完成"
      : `还差：${goal.remaining}`
  ].join("\n");
}