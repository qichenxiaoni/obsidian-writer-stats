import {
    ItemView,
    WorkspaceLeaf
} from "obsidian";

import type {
    DailyOverviewService
} from "../core/DailyOverviewService";

import type {
    DailyHistoryService
} from "../core/DailyHistoryService";

import type {
    DailyOverview
} from "../domain/DailyOverview";

import {
    getLocalDateKey
} from "../utils/DateService";

import type {
    FileRankingService,
    FileRankingSort
} from "../core/FileRankingService";

import type {
    FileWritingDetailService
} from "../core/FileWritingDetailService";

import {
    renderAnnualHeatmapSection,
    type AnnualHeatmapSectionHandle
} from "./AnnualHeatmapSection";

import type {
    MonthlyCsvExportService
} from "../core/MonthlyCsvExportService";

import type {
    WritingTimeAnalysisService
} from "../core/WritingTimeAnalysisService";

import { renderMonthlySupplementaryContent } from "./MonthlySupplementarySection";

import {
    formatDate,
    formatSigned
} from "./StatsPresentation";

import {
    renderMonthlyStatsSection,
    type MonthlyStatsSectionHandle
} from "./MonthlyStatsSection";

import {
    renderHistorySection,
    type HistorySectionHandle
} from "./HistorySection";

export const WRITER_STATS_VIEW_TYPE =
    "writer-stats-dashboard";


export class WriterStatsView
    extends ItemView {

    // 历史查询范围，初次打开默认 7 天
    private historyRangeDays:
        7 | 30 = 7;

    private historySection: HistorySectionHandle | null = null;

    // 防止多个异步 refresh 请求相互覆盖
    private refreshVersion = 0;

    // 当前选择月份： null 表示当前自然月
    private selectedMonth: string | null = null;

    // 月度模块自行管理请求版本和销毁
    private monthlySection: MonthlyStatsSectionHandle | null = null;

    // 年度模块管理独立的异步请求与生命周期
    private annualHeatmapSection: AnnualHeatmapSectionHandle | null = null;

    // null 表示初次打开使用当前年份
    private selectedHeatmapYear: number | null = null;

    // 月份切换时保留用户选择的排行榜排序
    private fileRankingSort: FileRankingSort = "added";

    // 文件夹浏览路径：空字符串表示根目录

    private folderStatsPath = "";

    // 文件夹统计排序

    private folderStatsSort: FileRankingSort = "added";

    constructor(
        leaf: WorkspaceLeaf,

        private readonly overviewService:
            DailyOverviewService,

        private readonly historyService:
            DailyHistoryService,

        private readonly fileRankingService:
            FileRankingService,

        private readonly fileWritingDetailService:
            FileWritingDetailService,

        private readonly monthlyCsvExportService:
            MonthlyCsvExportService,

        private readonly writingTimeAnalysisService:
            WritingTimeAnalysisService
    ) {
        super(leaf);
    }


    getViewType(): string {
        return WRITER_STATS_VIEW_TYPE;
    }


    getDisplayText(): string {
        return "Writer Stats";
    }


    getIcon(): string {
        return "bar-chart-3";
    }


    async onOpen(): Promise<void> {
        this.contentEl.addClass(
            "writer-stats-dashboard"
        );

        await this.refresh();
    }


    async onClose(): Promise<void> {
        ++this.refreshVersion;

        this.historySection?.dispose();
        this.historySection = null;

        this.monthlySection?.dispose();
        this.monthlySection = null;

        this.annualHeatmapSection?.dispose();
        this.annualHeatmapSection = null;

        this.contentEl.empty();
    }


    async refresh(): Promise<void> {
        const container = this.contentEl;
        const date = getLocalDateKey();

        // 标识本次刷新，避免较慢的旧请求覆盖新结果

        const currentVersion = ++this.refreshVersion;

        this.historySection?.dispose();
        this.historySection = null;

        // 整体刷新时，让上一次月度请求失败
        this.monthlySection?.dispose();
        this.monthlySection = null;

        this.annualHeatmapSection?.dispose();
        this.annualHeatmapSection = null;

        // 
        // const previousScrollTop = container.scrollTop;

        // 
        const days = this.historyRangeDays;

        // 后台刷新时保留已渲染内容，避免每次编辑都闪现加载界面，初次打开仍然显示加载提示。
        if (!container.querySelector(
            ".writer-stats-dashboard__content"
        )) {
            container.empty();

            container.createDiv({
                cls: "writer-stats-dashboard__loading",
                text: "正在加载写作统计"
            });
        }

        try {
            const [overview, history] = await Promise.all([
                this.overviewService.getOverview(date),

                this.historyService.getRecentSummary(
                    date,
                    days
                )
            ]);

            // 
            if (currentVersion !== this.refreshVersion) {
                return;
            }

            // 使用数据返回时最新的滚动位置，避免异步查询期间的滚动被覆盖
            const scrollTopBeforeRender = container.scrollTop;

            container.empty();

            this.renderHeader(
                container,
                date
            );

            // 
            const content = this.renderOverview(
                container,
                overview
            );

            // 
            this.historySection = renderHistorySection(
                content,
                date,
                history,
                {
                    historyService: this.historyService,
                    selectedDays: this.historyRangeDays,
                    onSelectDays: days => {
                        this.historyRangeDays = days;
                    }
                }
            );

            // 年度写作热力图: 加载与导航由独立模块管理
            this.annualHeatmapSection = renderAnnualHeatmapSection(
                content,
                date,
                {
                    historyService: this.historyService,
                    selectedYear: this.selectedHeatmapYear,
                    onSelectYear: year => { this.selectedHeatmapYear = year; }
                }
            );

            // 在7/30天历史模块下方显示月度统计

            this.monthlySection = renderMonthlyStatsSection(
                content,
                date,
                {
                    app: this.app,
                    historyService: this.historyService,
                    csvExportService: this.monthlyCsvExportService,
                    selectedMonth: this.selectedMonth,

                    onSelectMonth: month => {
                        this.selectedMonth = month;
                    },

                    onSupplementaryContent: (host, summary, isCurrent) => {
                        renderMonthlySupplementaryContent(
                            host,
                            summary,
                            isCurrent,
                            {
                                app: this.app,
                                writingTimeAnalysisService: this.writingTimeAnalysisService,
                                fileRankingService: this.fileRankingService,
                                fileWritingDetailService: this.fileWritingDetailService,
                                folderPath: this.folderStatsPath,
                                folderSort: this.folderStatsSort,
                                rankingSort: this.fileRankingSort,
                                onFolderPathChange: path => {
                                    this.folderStatsPath = path;
                                },
                                onFolderSortChange: sort => {
                                    this.folderStatsSort = sort;
                                },
                                onRankingSortChange: sort => {
                                    this.fileRankingSort = sort;
                                }
                            }
                        );
                    }
                }
            );



            container.scrollTop = scrollTopBeforeRender;
        } catch (error) {
            if (currentVersion !== this.refreshVersion) {
                return;
            }

            console.error(
                "[Writer Stats] Failed to render dashboard",
                error
            );

            container.empty();

            container.createDiv({
                cls: "writer-stats-dashboard__error",
                text: "写作统计加载失败"
            });
        }
    }


    /*
     * ========================================
     * Header
     * ========================================
     */

    private renderHeader(
        container: HTMLElement,
        date: string
    ): void {
        const header =
            container.createDiv({
                cls:
                    "writer-stats-dashboard__header"
            });


        const titleGroup =
            header.createDiv({
                cls:
                    "writer-stats-dashboard__title-group"
            });


        titleGroup.createEl(
            "h1",
            {
                cls:
                    "writer-stats-dashboard__title",

                text:
                    "Writer Stats"
            }
        );


        titleGroup.createDiv({
            cls:
                "writer-stats-dashboard__subtitle",

            text:
                `${formatDate(date)} · 写作数据概览`
        });
    }


    /*
     * ========================================
     * Overview
     * ========================================
     */

    private renderOverview(
        container: HTMLElement,
        overview: DailyOverview
    ): HTMLElement {
        const content =
            container.createDiv({
                cls:
                    "writer-stats-dashboard__content"
            });

        // Today
        const todaySection =
            content.createDiv({
                cls:
                    "writer-stats-dashboard__section"
            });

        todaySection.createEl(
            "h2",
            {
                cls:
                    "writer-stats-dashboard__section-title",
                text: "今天"
            }
        );

        const metricGrid =
            todaySection.createDiv({
                cls:
                    "writer-stats-dashboard__metrics"
            });

        // 今日新增
        this.createMetricCard(
            metricGrid,
            "新增",
            `+${overview.summary.added.total}`,
            "今天写入的内容"
        );

        // 今日删除
        this.createMetricCard(
            metricGrid,
            "删除",
            overview.summary.deleted.total > 0
                ? `-${overview.summary.deleted.total}`
                : "0",
            "今天删除的内容"
        );

        // 今日净增长
        this.createMetricCard(
            metricGrid,
            "净增长",
            formatSigned(
                overview.summary.net.total
            ),
            "新增减去删除"
        );

        // 今日活跃文件
        this.createMetricCard(
            metricGrid,
            "活跃文件",
            String(
                overview.summary.activeFiles
            ),
            "今天有写作活动的文件"
        );

        // Goal

        this.renderGoalCard(
            todaySection,
            overview
        );

        return content;
    }

    /*
     * ========================================
     * Metric Card
     * ========================================
     */

    private createMetricCard(
        container: HTMLElement,
        label: string,
        value: string,
        description: string
    ): void {
        const card =
            container.createDiv({
                cls:
                    "writer-stats-dashboard__metric"
            });


        card.createDiv({
            cls:
                "writer-stats-dashboard__metric-label",

            text:
                label
        });


        card.createDiv({
            cls:
                "writer-stats-dashboard__metric-value",

            text:
                value
        });


        card.createDiv({
            cls:
                "writer-stats-dashboard__metric-description",

            text:
                description
        });
    }


    /*
     * ========================================
     * Goal
     * ========================================
     */

    private renderGoalCard(
        container: HTMLElement,
        overview: DailyOverview
    ): void {
        const {
            goal
        } =
            overview;


        const card =
            container.createDiv({
                cls:
                    "writer-stats-dashboard__goal"
            });


        const header =
            card.createDiv({
                cls:
                    "writer-stats-dashboard__goal-header"
            });


        const title =
            header.createDiv();


        title.createDiv({
            cls:
                "writer-stats-dashboard__goal-title",

            text:
                "今日目标"
        });


        title.createDiv({
            cls:
                "writer-stats-dashboard__goal-count",

            text:
                `${goal.current} / ${goal.goal}`
        });


        header.createDiv({
            cls:
                "writer-stats-dashboard__goal-percentage",

            text:
                `${goal.percentage}%`
        });


        const track =
            card.createDiv({
                cls:
                    "writer-stats-dashboard__goal-track"
            });


        const bar =
            track.createDiv({
                cls:
                    "writer-stats-dashboard__goal-bar"
            });


        bar.style.width =
            `${Math.min(
                goal.percentage,
                100
            )}%`;


        card.createDiv({
            cls:
                "writer-stats-dashboard__goal-footer",

            text:
                goal.completed
                    ? `今日目标已完成 · ${goal.percentage}%`
                    : `还差 ${goal.remaining}`
        });
    }

}