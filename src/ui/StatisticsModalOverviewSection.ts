import type { DailyOverview } from "../domain/DailyOverview";
import type { GoalProgress } from "../domain/GoalProgress";
import { formatDate, formatSigned } from "./StatsPresentation";

// 渲染统计弹窗的日期、今日摘要和目标进度；不负责数据查询

export function renderStatisticsModalOverviewSection(
    container: HTMLElement,
    date: string,
    overview: DailyOverview
): void {
    const { summary, goal } = overview;

    container.createDiv({
        cls: "writer-stats-modal__date",
        text: formatDate(date)
    });

    const grid = container.createDiv({
        cls: "writer-stats-modal__summary"
    });

    renderMetric(grid, "新增", `+${summary.added.total}`);
    renderMetric(grid, "删除", summary.deleted.total > 0 ? `-${summary.deleted.total}` : "0");
    renderMetric(grid, "净增长", formatSigned(summary.net.total));
    renderMetric(grid, "活跃文件", String(summary.activeFiles));

    renderGoalSection(container, goal);
}

function renderMetric(
    container: HTMLElement,
    label: string,
    value: string
): void {
    const card = container.createDiv({
        cls: "writer-stats-modal__metric"
    });

    card.createDiv({
        cls: "writer-stats-modal__metric-label",
        text: label
    });

    card.createDiv({
        cls: "writer-stats-modal__metric-value",
        text: value
    });
}

function renderGoalSection(
    container: HTMLElement,
    goal: GoalProgress
): void {
    const section = container.createDiv({
        cls: "writer-stats-modal__goal"
    });

    const header = section.createDiv({
        cls: "writer-stats-modal__goal-header"
    });

    header.createSpan({
        cls: "writer-stats-modal__goal-title",
        text: "今日目标"
    });

    header.createSpan({
        cls: "writer-stats-modal__goal-percentage",
        text: `${goal.percentage}%`
    });

    const numbers = section.createDiv({
        cls: "writer-stats-modal__goal-numbers"
    });

    numbers.createSpan({
        text: `${goal.current} / ${goal.goal}`
    });

    const track = section.createDiv({
        cls: "writer-stats-modal__goal-track"
    });

    const bar = track.createDiv({
        cls: "writer-stats-modal__goal-bar"
    });

    bar.style.width = `${Math.min(goal.percentage, 100)}%`;
    
    section.createDiv({
        cls: "writer-stats-modal__goal-footer",
        text: goal.completed
            ? `今日目标已完成 · ${goal.percentage}%`
            : `还差 ${goal.remaining}`
    });
}