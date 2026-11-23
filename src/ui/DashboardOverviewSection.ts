import type { DailyOverview } from "../domain/DailyOverview";
import { formatDate, formatSigned } from "./StatsPresentation";

/**
 * Dashboard 顶部的标题、今日指标和目标进度。
 * 只负责同步 DOM 渲染；数据获取与刷新由 WriterStatsView 管理。
 */

export function renderDashboardOverview (
    container: HTMLElement,
    date: string,
    overview: DailyOverview
): HTMLElement {
    const header = container.createDiv({
        cls: "writer-stats-dashboard__header"
    });

    const titleGroup  = header.createDiv({
        cls: "writer-stats-dashboard__title-group"
    });

    titleGroup.createEl("h1", {
        cls: "writer-stats-dashboard__title",
        text: "Writer Stats"
    });

    titleGroup.createDiv({
        cls: "writer-stats-dashboard__subtitle",
        text: `${formatDate(date)} · 写作数据概览`
    });

    const content = container.createDiv({
        cls: "writer-stats-dashboard__content"
    });

    const todaySection = content.createDiv({
        cls: "writer-stats-dashboard__section"
    });

    todaySection.createEl("h2", {
        cls: "writer-stats-dashboard__section-title",
        text: "今天"
    });

    const metricGrid = todaySection.createDiv({
        cls: "writer-stats-dashboard__metrics"
    });

    renderMetricCard(
        metricGrid,
        "新增",
        `+${overview.summary.added.total}`,
        "今天写入的内容"
    );

    renderMetricCard(
        metricGrid,
        "删除",
        overview.summary.deleted.total > 0
            ? `-${overview.summary.deleted.total}`
            : "0",
        "今天删除的内容"
    );

    renderMetricCard(
        metricGrid,
        "净增长",
        formatSigned(overview.summary.net.total),
        "新增减去删除"
    );

    renderMetricCard(
        metricGrid,
        "活跃文件",
        String(overview.summary.activeFiles),
        "今天有写作活动的文件"
    );

    renderGoalCard(todaySection,overview);

    return content;
}

function renderMetricCard(
    container: HTMLElement,
    label: string,
    value: string,
    description: string
): void {
    const card = container.createDiv({
        cls: "writer-stats-dashboard__metric"
    });

    card.createDiv({
        cls: "writer-stats-dashboard__metric-label",
        text: label
    });

    card.createDiv({
        cls: "writer-stats-dashboard__metric-value",
        text: value
    });

    card.createDiv({
        cls: "writer-stats-dashboard__metric-description",
        text: description
    });
}

function renderGoalCard(
    container: HTMLElement,
    overview: DailyOverview
): void {
    const { goal } = overview;

    const card = container.createDiv({
        cls: "writer-stats-dashboard__goal"
    });

    const header = card.createDiv({
        cls: "writer-stats-dashboard__goal-header"
    });

    const title = header.createDiv();

    title.createDiv({
        cls: "writer-stats-dashboard__goal-title",
        text: "今日目标"
    });

    title.createDiv({
        cls: "writer-stats-dashboard__goal-count",
        text: `${goal.current} / ${goal.goal}`
    });

    header.createDiv({
        cls: "writer-stats-dashboard__goal-percentage",
        text: `${goal.percentage}%`
    });

    const track = card.createDiv({
        cls: "writer-stats-dashboard__goal-track"
    });

    const bar = track.createDiv({
        cls: "writer-stats-dashboard__goal-bar"
    });

    bar.style.width = `${Math.min(goal.percentage,100)}%`;

    card.createDiv({
        cls: "writer-stats-dashboard__goal-footer",
        text: goal.completed
            ? `今日目标已完成 · ${goal.percentage}%`
            : `还差 ${goal.remaining}`
    });
}