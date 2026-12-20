import type { DailyHistoryService } from "../core/DailyHistoryService";
import type { DailyHistorySummary } from "../domain/DailyHistorySummary";
import { formatDeleted, formatSigned } from "./StatsPresentation";
import { renderTrendChartSection } from "./TrendChartSection";
import { renderYearHeatmapSection } from "./YearHeatmapSection";

type HistoryRange = 7 | 30;

export interface StatisticsModalHistorySectionHandle {
    readonly ready: Promise<void>;
    dispose(): void;
}

/**
 * 统计弹窗内的历史摘要、范围切换和最近一年热力图。
 * 每个实例管理自己的请求版本与销毁状态。
 */

export function renderStatisticsModalHistorySection(
    container: HTMLElement,
    date: string,
    historyService: DailyHistoryService
): StatisticsModalHistorySectionHandle {
    let disposed = false;
    let requestVersion = 0;
    let hasSummary = false;

    const section = container.createDiv({
        cls: "writer-stats-modal__history"
    });

    const header = section.createDiv({
        cls: "writer-stats-modal__history-header"
    });

    header.createEl("h3", {
        text: "历史摘要"
    });

    const selector = header.createDiv({
        cls: "writer-stats-modal__history-range"
    });

    const content = section.createDiv({
        cls: "writer-stats-modal__history-content"
    });

    const buttons = new Map<HistoryRange, HTMLButtonElement>();

    const setActiveRange = (activeDays: HistoryRange): void => {
        for (const [days, button] of buttons) {
            const active = days === activeDays;

            button.classList.toggle("is-active", active);
            button.setAttribute("aria-pressed", String(active));
        }
    };

    const setLoading = (loading: boolean): void => {
        content.setAttribute("aria-busy", String(loading));
        content.classList.toggle("is-refreshing", loading && hasSummary);
    }

    const renderRange = async (days: HistoryRange): Promise<void> => {
        if (disposed) return;

        setActiveRange(days);

        const version = ++requestVersion;

        setLoading(true);

        if (!hasSummary) {
            content.empty();

            content.createDiv({
                cls: "writer-stats-modal__history-loading",
                text: "正在统计...."
            });
        }

        try {
            const summary = await historyService.getRecentSummary(date, days);

            if (disposed || version !== requestVersion) return;

            content.empty();
            renderHistorySummary(content, summary);
            hasSummary = true;
        } catch (error) {
            if (disposed || version !== requestVersion) return;

            console.error(
                "[Writer Stats] 历史数据加载失败",
                error
            );

            hasSummary = false;
            content.empty();

            content.createDiv({
                cls: "writer-stats-modal__history-error",
                text: "历史数据加载失败，请重试"
            });
        } finally {
            if (!disposed && version === requestVersion) {
                setLoading(false);
            }
        }
    };

    const createRangeButton = (days: HistoryRange): void => {
        const button = selector.createEl("button", {
            cls: "writer-stats-modal__history-range-button",
            text: `${days} 天`
        });

        button.setAttribute("type", "button");
        buttons.set(days, button);
        button.addEventListener("click", () => {
            void renderRange(days);
        });
    };

    createRangeButton(7);
    createRangeButton(30);

    const ready = (async (): Promise<void> => {
        await renderRange(7);

        if (disposed) return;

        try {
            const yearlySummary = await historyService.getRecentSummary(date, 365);

            if (disposed) return;

            renderYearHeatmapSection(
                section,
                yearlySummary,
                "最近一年"
            );
        } catch (error) {
            if (disposed) return;

            console.error(
                "[Writer Stats] 年度热力图加载失败",
                error
            );

            section.createDiv({
                cls: "writer-stats-modal__history-error",
                text: "年度热力图加载失败"
            });
        }
    })();

    return {
        ready,
        dispose(): void {
            disposed = true;
            ++requestVersion;
            setLoading(false);
        }
    };
}

function renderHistorySummary(
    container: HTMLElement,
    summary: DailyHistorySummary
): void {
    container.createDiv({
        cls: "writer-stats-modal__history-dates",
        text: `${summary.startDate} ~ ${summary.endDate}`
    });

    const grid = container.createDiv({
        cls: "writer-stats-modal__history-grid"
    });

    createHistoryMetric(
        grid,
        "新增",
        formatSigned(summary.added)
    );

    createHistoryMetric(
        grid,
        "删除",
        formatDeleted(summary.deleted)
    );

    createHistoryMetric(
        grid,
        "净增长",
        formatSigned(summary.net)
    );

    createHistoryMetric(
        grid,
        "活跃天数",
        `${summary.activeDays} / ${summary.totalDays}`
    );

    createHistoryMetric(
        grid,
        "连续写作",
        `${summary.writingStreak} 天`
    );

    createHistoryMetric(
        grid,
        "最长连续",
        `${summary.longesWritingStreak} 天`
    );

    renderTrendChartSection(
        container,
        summary,
        { variant: "modal" }
    );

    const bestDay = container.createDiv({
        cls: "writer-stats-modal__best-day"
    });

    bestDay.createDiv({
        cls: "writer-stats-modal__best-day-label",
        text: "最佳写作日"
    });

    bestDay.createDiv({
        cls: summary.bestWritingDay
            ? "writer-stats-modal__best-day-value"
            : "writer-stats-modal__best-day-value is-empty",
        text: summary.bestWritingDay
            ? `${summary.bestWritingDay.date} · +${summary.bestWritingDay.added}`
            : "暂无写作记录"
    });
}

function createHistoryMetric(
    container: HTMLElement,
    label: string,
    value: string
): void {
    const metric = container.createDiv({
        cls: "writer-stats-modal__history-metric"
    });

    metric.createDiv({
        cls: "writer-stats-modal__history-metric-label",
        text: label
    });

    metric.createDiv({
        cls: "writer-stats-modal__history-metric-value",
        text: value
    });
}

