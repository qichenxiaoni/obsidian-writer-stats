import { App, Modal, Notice, TFile } from "obsidian";
import type { DailyStatsService } from "../core/DailyStatsService";
import { renderStatisticsModalFilesSection } from "./StatisticsModalFilesSection";
import { getLocalDateKey } from "../utils/DateService";
import type { DailyOverviewService } from "../core/DailyOverviewService";
import { renderStatisticsModalOverviewSection } from "./StatisticsModalOverviewSection";
import type { DailyHistoryService } from "../core/DailyHistoryService";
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
        const renderVersion = ++this.renderVersion;

        this.disposeHistorySection();
        this.contentEl.empty();
        this.titleEl.setText("今日写作");
        this.containerEl.addClass(
            "writer-stats-modal"
        );

        void this.render(renderVersion)
            .catch(error => {
                if (renderVersion !== this.renderVersion) return;

                this.disposeHistorySection();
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
        this.disposeHistorySection();
        this.contentEl.empty();
    }

    private disposeHistorySection(): void {
        this.historySection?.dispose();
        this.historySection = null;
    }

    private async render(renderVersion: number): Promise<void> {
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

        const { contentEl } = this;

        renderStatisticsModalOverviewSection(contentEl, this.date,overview);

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
                    ? () => { void this.openFile(file, renderVersion); }
                    : undefined;
            }
        });
    }

    private async openFile(
        file: TFile,
        renderVersion: number
    ): Promise<void> {
        if (renderVersion !== this.renderVersion) return;

        try {
            await this.app.workspace.getLeaf(false).openFile(file);
        } catch (error) {
            if (renderVersion !== this.renderVersion) return;

            console.error("[Writer Stats] Failed to open file", error);
            
            new Notice("打开笔记失败，请重试");

            return;
        }

        if (renderVersion === this.renderVersion) {
            this.close();
        }
    }
}