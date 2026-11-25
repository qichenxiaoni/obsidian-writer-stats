import { App, Modal, TFile } from "obsidian";
import type { DailyStatsService } from "../core/DailyStatsService";
import type { DailyFileActivity } from "../domain/DailyFileActivity";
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


        // =========================
        // 当前文件
        // =========================

        if (activeFile) {
            const currentSection =
                contentEl.createDiv({
                    cls:
                        "writer-stats-modal__section"
                });

            currentSection.createEl(
                "h3",
                {
                    text: "当前文件"
                }
            );

            if (currentActivity) {
                const currentList =
                    currentSection.createDiv({
                        cls:
                            "writer-stats-modal__files"
                    });

                this.createActivityRow(
                    currentList,
                    currentActivity,
                    true
                );
            } else {
                currentSection.createDiv({
                    cls:
                        "writer-stats-modal__empty writer-stats-modal__empty--compact",

                    text:
                        "当前文件今天暂无写作活动"
                });
            }
        }


        // =========================
        // 今日文件
        // =========================

        const section =
            contentEl.createDiv({
                cls:
                    "writer-stats-modal__section"
            });

        section.createEl(
            "h3",
            {
                text: "今日文件"
            }
        );

        if (
            activities.length === 0
        ) {
            section.createDiv({
                cls:
                    "writer-stats-modal__empty",

                text:
                    "今天还没有记录到写作活动"
            });

            return;
        }

        const list =
            section.createDiv({
                cls:
                    "writer-stats-modal__files"
            });

        for (
            const activity
            of activities
        ) {
            this.createActivityRow(
                list,
                activity,
                false
            );
        }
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

    private createActivityRow(
        container: HTMLElement,
        activity: DailyFileActivity,
        isCurrentFile: boolean
    ): void {
        const row =
            container.createDiv({
                cls: "writer-stats-modal__file"
            });

        if (isCurrentFile) {
            row.addClass(
                "writer-stats-modal__file--current"
            );
        }

        const main =
            row.createDiv({
                cls: "writer-stats-modal__file-main"
            });

        const file =
            this.app.vault
                .getAbstractFileByPath(
                    activity.filePath
                );

        if (file instanceof TFile) {
            const name =
                main.createEl(
                    "button",
                    {
                        cls:
                            "writer-stats-modal__file-name writer-stats-modal__file-link",
                        text: activity.filePath
                    }
                );

            name.addEventListener(
                "click",
                () => {
                    void this.openFile(file);
                }
            );
        } else {
            const nameRow =
                main.createDiv({
                    cls:
                        "writer-stats-modal__file-name-row"
                });

            nameRow.createSpan({
                cls:
                    "writer-stats-modal__file-name",
                text: activity.filePath
            });

            nameRow.createSpan({
                cls:
                    "writer-stats-modal__file-missing",
                text: "已删除"
            });
        }

        const stats =
            row.createDiv({
                cls: "writer-stats-modal__file-stats"
            });

        this.createSmallStat(
            stats,
            "新增",
            `+${activity.added.total}`
        );

        this.createSmallStat(
            stats,
            "删除",
            activity.deleted.total > 0
                ? `-${activity.deleted.total}`
                : "0"
        );

        this.createSmallStat(
            stats,
            "净增",
            formatSigned(
                activity.net.total
            )
        );
    }

    private createSmallStat(
        container: HTMLElement,
        label: string,
        value: string
    ): void {
        const item = container.createDiv({
            cls: "writer-stats-modal__file-stat"
        });

        item.createSpan({
            cls: "writer-stats-modal__file-stat-label",
            text: label
        });

        item.createSpan({
            cls: "writer-stats-modal__file-stat-value",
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