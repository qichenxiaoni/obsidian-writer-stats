import { App, Modal, TFile } from "obsidian";
import type { DailyStatsService } from "../core/DailyStatsService";
import { renderStatisticsModalFilesSection } from "./StatisticsModalFilesSection";
import { getLocalDateKey } from "../utils/DateService";
import type { DailyOverviewService } from "../core/DailyOverviewService";
import type { GoalProgress } from "../domain/GoalProgress";
import type { DailyHistoryService } from "../core/DailyHistoryService";
import {
    formatDate,
    formatSigned
} from "./StatsPresentation";
import {
    renderStatisticsModalHistorySection,
    type StatisticsModalHistorySectionHandle
} from "./StatisticsModalHistorySection";

export class StatisticsModal extends Modal {
    private historySection: StatisticsModalHistorySectionHandle | null = null;
    private renderVersion = 0;

    constructor(
        app: App,
        private readonly statsService: DailyStatsService,
        private readonly overviewService: DailyOverviewService,
        private readonly historyService: DailyHistoryService,
        private readonly date: string = getLocalDateKey()
    ) {
        super(app);
    }

    onOpen(): void {
        this.titleEl.setText("今日写作");

        this.containerEl.addClass(
            "writer-stats-modal"
        );

        void this.render()
            .catch(error => {
                console.error(
                    "[Writer Stats] Failed to render statistics modal",
                    error
                );

                this.contentEl.empty();

                this.contentEl.createDiv({
                    cls: "writer-stats-modal__empty",
                    text: "统计数据加载失败"
                });
            });
    }

    onClose(): void {
        ++this.renderVersion;
        this.historySection?.dispose();
        this.historySection = null;
        this.contentEl.empty();
    }

    private async render(): Promise<void> {
        const renderVersion = ++this.renderVersion;

        const activeFile =
            this.app.workspace.getActiveFile();

        const [
            overview,
            activities,
            currentActivity
        ] = await Promise.all([
            this.overviewService.getOverview(
                this.date
            ),

            this.statsService.getActivities(
                this.date
            ),

            activeFile
                ? this.statsService.getFileActivity(
                    this.date,
                    activeFile.path
                )
                : Promise.resolve(undefined)
        ]);

        if (renderVersion !== this.renderVersion) return;

        const {
            summary,
            goal
        } = overview;

        const {
            contentEl
        } = this;

        contentEl.empty();

        // 日期
        contentEl.createDiv({
            cls:
                "writer-stats-modal__date",

            text:
                formatDate(this.date)
        });


        // =========================
        // 今日摘要
        // =========================

        const summaryGrid =
            contentEl.createDiv({
                cls:
                    "writer-stats-modal__summary"
            });

        this.createMetric(
            summaryGrid,
            "新增",
            `+${summary.added.total}`
        );

        this.createMetric(
            summaryGrid,
            "删除",
            summary.deleted.total > 0
                ? `-${summary.deleted.total}`
                : "0"
        );

        this.createMetric(
            summaryGrid,
            "净增长",
            formatSigned(
                summary.net.total
            )
        );

        this.createMetric(
            summaryGrid,
            "活跃文件",
            String(
                summary.activeFiles
            )
        );

        this.createGoalSection(
            contentEl,
            goal
        );

        this.historySection?.dispose();

        const historySection = renderStatisticsModalHistorySection(
            contentEl,
            this.date,
            this.historyService
        );

        this.historySection = historySection;

        await historySection.ready;

        if (renderVersion !== this.renderVersion) return;

        renderStatisticsModalFilesSection(contentEl, {
            hasActiveFile: activeFile !== null,
            currentActivity,
            activities,
            resolveOpenFile: (filePath) => {
                const file = this.app.vault.getAbstractFileByPath(filePath);

                return file instanceof TFile
                    ? () => { void this.openFile(file); }
                    : undefined;
            }
        });
    }

    private createMetric(
        container: HTMLElement,
        label: string,
        value: string
    ): void {
        const card =
            container.createDiv({
                cls: "writer-stats-modal__mertic"
            });

        // 先显示指标名称
        card.createDiv({
            cls: "writer-stats-modal__metric-label",
            text: label
        });

        // 再显示指标数值
        card.createDiv({
            cls: "writer-stats-modal__metric-value",
            text: value
        });
    }

    private async openFile(
        file: TFile
    ): Promise<void> {
        await this.app.workspace
            .getLeaf(false)
            .openFile(file)

        this.close();
    }

    private createGoalSection(
        container: HTMLElement,
        goal: GoalProgress
    ): void {
        const section =
            container.createDiv({
                cls:
                    "writer-stats-modal__goal"
            });

        const header =
            section.createDiv({
                cls:
                    "writer-stats-modal__goal-header"
            });

        header.createSpan({
            cls:
                "writer-stats-modal__goal-title",
            text:
                "今日目标"
        });

        header.createSpan({
            cls:
                "writer-stats-modal__goal-percentage",
            text:
                `${goal.percentage}%`
        });

        const numbers =
            section.createDiv({
                cls:
                    "writer-stats-modal__goal-numbers"
            });

        numbers.createSpan({
            text:
                `${goal.current} / ${goal.goal}`
        });

        // 进度条
        const track =
            section.createDiv({
                cls:
                    "writer-stats-modal__goal-track"
            });

        const bar =
            track.createDiv({
                cls:
                    "writer-stats-modal__goal-bar"
            });

        // 视觉宽度最高100%，但 percentage 本身就可以继续超过100
        const visualPercentage =
            Math.min(
                goal.percentage,
                100
            );

        bar.style.width =
            `${visualPercentage}%`;

        const footer =
            section.createDiv({
                cls:
                    "writer-stats-modal__goal-footer"
            });

        footer.setText(
            goal.completed
                ? `今日目标已完成 · ${goal.percentage}%`
                : `还差 ${goal.remaining}`
        );
    }
}